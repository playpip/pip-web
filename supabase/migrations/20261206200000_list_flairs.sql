-- Flairs in the lists (src/config/flairs.ts): the leaderboard's rows, search
-- results and suggested players each say the flair after a name, the way a
-- profile and the friends list already do.
--
-- Three read-only functions gain one column, `flair`. A return type cannot be
-- altered in place, so each is dropped and made again with its grant. Nothing
-- else about them changes. An app from before this ignores the new column.

drop function if exists public.handles_for(uuid[]);
create function public.handles_for(p_users uuid[])
returns table (user_id uuid, handle text, badges text[], flair text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.user_id, p.handle, public.pip_badges(p.user_id), p.flair
  from public.player_profiles p
  where p.user_id = any (p_users[1:200])
    and not p.flagged
    and not public.social_blocked(public.social_me(), p.user_id);
$$;

drop function if exists public.search_players(text);
create function public.search_players(p_query text)
returns table (
  handle text, display_name text, avatar jsonb, ring text, relation text, badges text[],
  flair text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := public.social_me();
  q text := lower(trim(coalesce(p_query, '')));
begin
  q := ltrim(q, '@');
  if char_length(q) < 2 then
    return;
  end if;
  q := replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_');
  return query
    select p.handle, p.display_name, p.avatar, p.ring, public.social_relation(me, p.user_id),
      public.pip_badges(p.user_id), p.flair
    from public.player_profiles p
    where p.user_id <> me
      and not p.flagged
      and (p.handle like q || '%' or lower(p.display_name) like q || '%')
      and (p.searchable or public.social_relation(me, p.user_id) = 'friends')
      and not public.social_blocked(me, p.user_id)
    order by (p.handle = q) desc, (p.handle like q || '%') desc, char_length(p.handle), p.handle
    limit 20;
end;
$$;

drop function if exists public.suggested_players();
create function public.suggested_players()
returns table (
  handle text, display_name text, avatar jsonb, ring text, reason text, badges text[],
  flair text
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select public.social_me() as id),
  mine as (
    select case when f.user_a = me.id then f.user_b else f.user_a end as friend
    from public.friendships f, me
    where me.id in (f.user_a, f.user_b) and f.status = 'friends'
  ),
  linked as (
    select case when f.user_a = me.id then f.user_b else f.user_a end as other
    from public.friendships f, me
    where me.id in (f.user_a, f.user_b)
  ),
  featured as (
    select fp.user_id, fp.label as reason, 0 as tier, fp.sort as rank
    from public.featured_players fp
  ),
  mutual as (
    select
      case when f.user_a = m.friend then f.user_b else f.user_a end as user_id,
      count(*) as shared
    from public.friendships f
    join mine m on m.friend in (f.user_a, f.user_b)
    where f.status = 'friends'
    group by 1
  ),
  picks as (
    select user_id, reason, tier, rank from featured
    union all
    select user_id,
      case when shared = 1 then '1 mutual friend' else shared || ' mutual friends' end,
      1, -shared::integer
    from mutual
  )
  -- A featured player's label wins over a mutual-friends count.
  select p.handle, p.display_name, p.avatar, p.ring, (array_agg(pk.reason order by pk.tier))[1],
    public.pip_badges(p.user_id), p.flair
  from picks pk
  join public.player_profiles p on p.user_id = pk.user_id
  cross join me
  where p.user_id <> me.id
    and not p.flagged
    and (pk.tier = 0 or p.searchable)
    and p.user_id not in (select other from linked)
    and not public.social_blocked(me.id, p.user_id)
  group by p.user_id, p.handle, p.display_name, p.avatar, p.ring, p.flair
  order by min(pk.tier), min(pk.rank), p.handle
  limit 12;
$$;

do $$
declare
  f text;
begin
  foreach f in array array['handles_for(uuid[])', 'search_players(text)', 'suggested_players()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end
$$;
