-- One email when an account is made (Will, 2026-12-20).
--
-- Until now Pip emailed only players who had turned email on, and 30 of 405
-- accounts had. Nobody else ever heard that their account existed, what it
-- kept, or that there was a reminder to turn on. This is the one exception to
-- opt-in (docs/email.md rule 1): a single email saying the account is ready,
-- sent once, never followed up.
--
-- `account_welcomes` is the record that it went, so it can never go twice, and
-- it holds the unsubscribe code for that email: the player has no `email_prefs`
-- row yet, which is where the other emails keep theirs. Using that code writes
-- an `email_prefs` row with both switches off, which is "do not email me" said
-- once and kept.
--
-- Service role only. No policy grants a player anything on it: there is
-- nothing in it they need to read, and nothing they may write.

create table if not exists public.account_welcomes (
  user_id           uuid primary key references auth.users on delete cascade,
  unsubscribe_token uuid not null default gen_random_uuid() unique,
  sent_at           timestamptz not null default now()
);

alter table public.account_welcomes enable row level security;
revoke all on public.account_welcomes from anon, authenticated;

-- Who is due one: an account with an address, made inside the window, that
-- has had none and has never answered about email. A player who ticked the box
-- at sign-up has an `email_prefs` row and gets that welcome instead, so
-- `p_until` leaves the row a few minutes to land before anybody is counted.
create or replace function public.account_welcomes_due(p_since timestamptz, p_until timestamptz)
returns table (user_id uuid, email text)
language sql
security definer
set search_path = ''
as $$
  select u.id, u.email::text
  from auth.users u
  where u.created_at >= p_since
    and u.created_at <= p_until
    and u.email is not null
    and not exists (select 1 from public.account_welcomes w where w.user_id = u.id)
    and not exists (select 1 from public.email_prefs e where e.user_id = u.id)
  order by u.created_at
  limit 500
$$;

revoke all on function public.account_welcomes_due(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.account_welcomes_due(timestamptz, timestamptz) to service_role;
