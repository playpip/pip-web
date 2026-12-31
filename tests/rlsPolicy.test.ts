import { readFileSync, readdirSync } from 'node:fs'
import test from 'ava'

// The database's security model, checked rather than remembered.
//
// Pip holds user data. The publishable key ships in the client bundle and this
// repo is open source, so anybody can call the API as an anonymous user, and
// Row Level Security is the only thing between one player's row and everyone
// else's. `20260803203142_init_profiles.sql` says exactly that at the top, and
// `20260803211903_delete_own_account.sql` lists the four properties that make a
// `security definer` function safe to hand an anon-key client.
//
// Both of those were comments. A comment does not fail a build, and the way
// this model gets undone is not a decision somebody makes, it is a later
// migration written by somebody who did not read the earlier one. So the rules
// live here now, and they are checked against **every** migration rather than
// against the two that exist today: the file that breaks this has not been
// written yet.
//
// What this cannot do: it reads SQL as text, so it proves what we wrote, not
// what the live project is running. `supabase db push` is a separate, manual
// step. The outside-in half of the same question (can an anonymous caller
// actually read a row?) is the CTO repo's `scripts/supabase-canary.mjs`.

const dir = new URL('../supabase/migrations/', import.meta.url)

/** Every migration, comments stripped. A `--` note about a policy is not one. */
const migrations = readdirSync(dir)
  .filter((name) => name.endsWith('.sql'))
  .sort()
  .map((name) => ({
    name,
    sql: readFileSync(new URL(name, dir), 'utf-8').replace(/^\s*--.*$/gm, ' '),
  }))

const all = migrations.map((m) => m.sql).join('\n')

test('there are migrations to check', (t) => {
  // Guards the guard: a bad path here would make every test below vacuously
  // pass, which is the one failure mode a test file like this really has.
  t.true(migrations.length >= 2, `found ${migrations.length} migration files`)
})

// --- every table is protected, and stays protected -------------------------

test('every table we create has row level security turned on', (t) => {
  const tables = [...all.matchAll(/create table (?:if not exists )?public\.(\w+)/gi)].map(
    (m) => m[1],
  )
  t.true(tables.includes('profiles'), 'profiles has stopped being created here')

  for (const table of tables) {
    t.regex(
      all,
      new RegExp(`alter table public\\.${table} enable row level security`, 'i'),
      `public.${table} is created without RLS, so it is world readable`,
    )
  }
})

test('nothing ever turns row level security back off', (t) => {
  for (const { name, sql } of migrations) {
    t.notRegex(sql, /disable row level security/i, name)
    // `force`/`no force` changes whether the table owner is exempt. It is not
    // something we use, and its arrival would mean somebody was working around
    // a policy rather than writing one.
    t.notRegex(sql, /alter table[\s\S]{0,80}no force row level security/i, name)
  }
})

// --- every policy is scoped to the caller ----------------------------------

const policies = [...all.matchAll(/create policy\s+"([^"]+)"\s+on\s+public\.(\w+)([\s\S]*?);/gi)]

test('every policy names the caller, and none of them is open', (t) => {
  t.true(policies.length >= 1, 'no policies found, which cannot be right')

  for (const [, name, table, body] of policies) {
    t.regex(
      body,
      /auth\.uid\(\)/,
      `"${name}" on ${table} does not mention auth.uid(), so it is not scoped to anybody`,
    )
    // `using (true)` is the shape of an accidentally public table. It reads as
    // "no restriction" and it is the single most likely way this breaks.
    t.notRegex(body, /using\s*\(\s*true\s*\)/i, `"${name}" on ${table} is open to everyone`)
    t.notRegex(body, /with check\s*\(\s*true\s*\)/i, `"${name}" on ${table} accepts any write`)
    // A policy without `to` applies to every role, which is what we want. One
    // naming `service_role` would be granting the bypass role a policy, which
    // means somebody has misunderstood which side the webhook writes from.
    t.notRegex(body, /\bto\s+service_role\b/i, `"${name}" on ${table} mentions service_role`)
  }
})

test("a player's profile is reachable by that player and nobody else", (t) => {
  const onProfiles = policies.filter(([, , table]) => table === 'profiles')
  t.is(onProfiles.length, 1, 'profiles should have exactly one policy')

  const [, , , body] = onProfiles[0] as RegExpMatchArray
  // `using` covers reads and the pre-image of a write; `with check` stops a
  // write claiming to be somebody else's row. Both halves, or only half the
  // table is protected.
  t.regex(body, /using\s*\(\s*auth\.uid\(\) = user_id\s*\)/i)
  t.regex(body, /with check\s*\(\s*auth\.uid\(\) = user_id\s*\)/i)
})

test('deleting the account still takes the profile with it', (t) => {
  // The delete path documented on /privacy is this cascade plus
  // delete_own_account(). Losing it would leave rows behind a deleted user,
  // which is a written promise quietly becoming untrue.
  t.regex(all, /user_id\s+uuid primary key references auth\.users on delete cascade/i)
})

// --- the security definer function -----------------------------------------
//
// `security definer` means the body runs as the owner and RLS does not apply to
// it. That is the whole reason it can delete an auth user, and it is why the
// argument list is the only thing standing between "deletes my account" and
// "deletes anybody's account".

const definers = [
  ...all.matchAll(/create (?:or replace )?function public\.(\w+)\s*\(([^)]*)\)([\s\S]*?)\$\$/gi),
].filter(([, , , body]) => /security definer/i.test(body))

/**
 * The security definer functions that take arguments, and why each cannot reach
 * a row the caller has no part in. Recorded here, as the test below asks.
 *
 * The friends functions (20261122180000_social.sql) all take the caller from
 * `auth.uid()`, never from an argument. Their arguments name the *other*
 * person, or what the caller is saying about them, and every row they write or
 * delete has the caller in it: the caller's own profile, a friendship the
 * caller is half of, a block or report the caller makes, a notification the
 * caller sends or owns. The `social_*` helpers do take ids, and are revoked
 * from every client role, so only the functions above them can call them.
 */
const DEFINERS_WITH_ARGUMENTS: Record<string, string> = {
  save_player_profile: 'writes only the caller’s own profile',
  refresh_player_card: 'updates only the caller’s own profile',
  search_players: 'reads only public fields, leaving out blocks and the unsearchable',
  get_player: 'reads only public fields, null across a block',
  request_friend: 'writes a friendship the caller is half of',
  answer_friend: 'changes only a request made to the caller',
  remove_friend: 'deletes only a friendship the caller is half of',
  block_player: 'writes a block the caller makes; deletes only rows between the two',
  unblock_player: 'deletes only a block the caller made',
  report_player: 'writes a report the caller makes',
  invite_friends: 'notifies only the caller’s friends, as the caller',
  read_notifications: 'marks only the caller’s own notifications',
  clear_notifications: 'clears only the caller’s own notifications',
  ensure_player_profile: 'makes only the caller’s own profile, and only if they have none',
  pip_free_handle: 'helper, revoked from every client role',
  pip_badges: 'helper, revoked from every client role',
  handles_for: 'reads only public handles and badges, leaving out blocks and flags',
  set_member_badge: 'updates only the caller’s own profile',
  // The profile background (20261206150000_profile_backdrop.sql, docs/social.md).
  set_profile_backdrop: 'updates only the caller’s own profile, by social_me()',
  // The flair after a name (20261206180000_profile_flair.sql).
  set_profile_flair: 'updates only the caller’s own profile, by social_me()',
  social_blocked: 'helper, revoked from every client role',
  social_target: 'helper, revoked from every client role',
  social_notify: 'helper, revoked from every client role',
  social_relation: 'helper, revoked from every client role',
  // Game history (20261127120000_games.sql, docs/games.md).
  games_put: 'helper, revoked from every client role',
  games_visible: 'helper, revoked from every client role',
  save_game: 'writes only the caller’s own games, solo kinds only',
  record_room_hands: 'the room server’s, granted to the service role alone',
  // Who is due the account welcome (20261220180000_account_welcome.sql). Its
  // arguments are a time window, not a player, and no client role may call it.
  account_welcomes_due: 'the email sender’s, granted to the service role alone',
  player_games: 'reads a player’s games only where they show them, null across a block',
  get_game: 'reads one game only where its owner shows them, null across a block',
  admin_metrics: 'takes a number of days; returns totals, and only to a caller with the team badge',
  // The Players tab (20261216120000_admin_moderation.sql, docs/admin.md). These
  // do take another player's id, and reach that player's rows: that is what
  // they are for. Each refuses a caller without the team badge before it reads
  // anything, and the test below holds every `admin_*` function to that.
  admin_reports: 'reads reports, only for a caller with the team badge',
  admin_find_players: 'looks accounts up, only for a caller with the team badge',
  admin_player: 'reads one account, only for a caller with the team badge',
  admin_resolve_report: 'closes or reopens a report, only for a caller with the team badge',
  admin_act: 'flags, tidies or suspends an account, only for a caller with the team badge',
  admin_grant_membership: 'gives a membership, only for a caller with the team badge',
  admin_end_grant: 'ends a given membership, only for a caller with the team badge',
  admin_flag: 'helper, revoked from every client role',
  // The Financials tab (20261217120000_admin_finance.sql, docs/admin.md). They
  // reach no player's rows at all: only `finance_lines`, the team's own books.
  admin_finance_save: 'adds or changes a finance line, only for a caller with the team badge',
  admin_finance_delete: 'removes a finance line, only for a caller with the team badge',
}

/** Admin functions with no team check of their own, and why that is safe. */
const ADMIN_WITHOUT_CHECK: Record<string, string> = {
  admin_last_seen: 'helper, revoked from every client role',
  admin_flag: 'helper, revoked from every client role',
}

test('every admin function refuses a caller who is not on the team', (t) => {
  // Name, arguments and the body between the dollar quotes.
  const admin = [
    ...all.matchAll(
      /create (?:or replace )?function public\.(admin_\w+)\s*\(([^)]*)\)[\s\S]*?\$\$([\s\S]*?)\$\$/gi,
    ),
  ]
  t.true(admin.length >= 6, 'the admin functions have gone missing')
  for (const [, name, , body] of admin) {
    if (ADMIN_WITHOUT_CHECK[name]) {
      t.regex(
        all,
        new RegExp(
          `revoke all on function public\\.${name}\\([^)]*\\) from public, anon, authenticated`,
          'i',
        ),
        `public.${name}() has no team check, so no client role may call it`,
      )
      continue
    }
    t.regex(
      body,
      /begin\s+if not public\.is_team\(\) then\s+raise exception 'team' using errcode = '42501';/i,
      `public.${name}() does not start by refusing a caller without the team badge`,
    )
  }
})

test('a security definer function takes no arguments', (t) => {
  t.true(definers.length >= 1, 'delete_own_account() has gone missing')

  for (const [, name, args] of definers) {
    if (DEFINERS_WITH_ARGUMENTS[name]) continue
    t.is(
      args.trim(),
      '',
      `public.${name}() is security definer and takes arguments, so it can act on a row ` +
        'the caller does not own. If one ever genuinely needs a parameter, the reviewer has ' +
        'to show it cannot reach another user, and this test is the place to record that.',
    )
  }
})

test('a security definer function cannot have its references shadowed', (t) => {
  for (const [, name, , body] of definers) {
    // Without an empty search_path, a table or function planted in another
    // schema can be resolved ahead of the one we meant.
    t.regex(body, /set search_path = ''/i, `public.${name}() does not pin its search_path`)
  }
})

test('delete_own_account is callable only when signed in', (t) => {
  t.regex(all, /revoke execute on function public\.delete_own_account\(\) from public, anon/i)
  t.regex(all, /grant execute on function public\.delete_own_account\(\) to authenticated/i)
  // Belt and braces inside the body: if the grants ever stop being true, this
  // refuses rather than evaluating `id = null` and matching nothing at all.
  t.regex(all, /if uid is null then[\s\S]{0,120}raise exception/i)
  // And the delete is by the caller's own id, never by anything passed in.
  t.regex(all, /delete from auth\.users where id = uid/i)
})

/**
 * The grants to anon somebody stopped and looked at. Each is the exact line,
 * and each has its own test below pinning what it is on. Adding to this list is
 * the review, not a way round it.
 */
const ANON_GRANTS = [
  // The CMO's weekly export reads the account total with the publishable key,
  // so CI holds no database credential (cto#101, pip-web#169).
  'grant execute on function public.user_count() to anon, authenticated;',
  // The same export reads the live lifetime total (cmo#175).
  'grant execute on function public.lifetime_count() to anon, authenticated;',
]

test('nothing else in the schema is granted to anon', (t) => {
  // The anon role is every visitor. It needs no execute grant on anything, and
  // a `grant ... to anon` is worth stopping to look at whatever it is on.
  for (const { name, sql } of migrations) {
    const reviewed = ANON_GRANTS.reduce((text, line) => text.replaceAll(line, ' '), sql)
    t.notRegex(
      reviewed,
      /^\s*grant\b[^;]*\bto\b[^;]*\banon\b/im,
      `${name}: grants something to anon`,
    )
  }
})

test('user_count is the total and nothing else', (t) => {
  // It is callable by every visitor and runs as the owner, over auth.users. The
  // only thing that makes that safe is that it can say one number: a column or
  // a filter turns it into a user list or a signup-timing oracle.
  const body = all.match(
    /create (?:or replace )?function public\.user_count\(\)\s*returns bigint\s*language sql\s*stable\s*security definer\s*set search_path = ''\s*as \$\$([\s\S]*?)\$\$/i,
  )
  t.truthy(body, 'user_count() is no longer a stable, no-argument function returning bigint')
  t.is(body?.[1].trim(), 'select count(*) from auth.users;')
  t.regex(all, /revoke execute on function public\.user_count\(\) from public;/i)
})

test('lifetime_count is the live lifetime total and nothing else', (t) => {
  // Same shape as user_count, over memberships: a column or a filter argument
  // turns it into a buyer list or a purchase-timing oracle.
  // The last definition is the one that stands.
  const bodies = all.matchAll(
    /create (?:or replace )?function public\.lifetime_count\(\)\s*returns bigint\s*language sql\s*stable\s*security definer\s*set search_path = ''\s*as \$\$([\s\S]*?)\$\$/gi,
  )
  const body = [...bodies].at(-1)
  t.truthy(body, 'lifetime_count() is no longer a stable, no-argument function returning bigint')
  t.is(
    body?.[1].trim(),
    "select count(*) from public.memberships where lifetime and status = 'active' and not granted;",
  )
  t.regex(all, /revoke execute on function public\.lifetime_count\(\) from public;/i)
})
