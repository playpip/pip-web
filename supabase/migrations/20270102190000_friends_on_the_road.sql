-- Your friends on the ladder and on Webb's road (Will, 2027-01-02: "sharing by
-- default should be on"; docs/road.md, docs/social.md).
--
-- One more thing a profile can show, `road`: how many steps along each road a
-- player is, Webb's exams passed and the month's count, whole numbers in `card`
-- like the other shown values. It says
-- nothing about the Roll.
--
-- On by default, and switched on for the profiles there are, except for anybody
-- who keeps out of search: they chose to be hard to find. The switch is "Your
-- progress" in Your profile. Nobody's place shows until their own app
-- has sent it, which the release that reads this does.
--
-- `my_friends()` gains one column and only for friends, never for a request
-- still waiting. An app from before this ignores the column.

alter table public.player_profiles alter column shown set default '{rating,games,road}';
update public.player_profiles set shown = array_append(shown, 'road')
where searchable and not ('road' = any (shown));

-- As 20261127120000_games.sql, with the road added.
create or replace function public.ensure_player_profile(p_name text, p_avatar jsonb, p_ring text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.social_me();
  hidden boolean;
  n text := public.pip_clean_name(p_name);
begin
  if exists (select 1 from public.player_profiles where user_id = me) then
    return;
  end if;
  if p_avatar is not null and (jsonb_typeof(p_avatar) <> 'object' or pg_column_size(p_avatar) > 2048) then
    p_avatar := null;
  end if;
  select r.hidden into hidden from public.ratings r where r.user_id = me;
  insert into public.player_profiles (user_id, handle, display_name, avatar, ring, shown, searchable)
  values (
    me,
    public.pip_free_handle(n),
    n,
    p_avatar,
    left(p_ring, 40),
    case when coalesce(hidden, false) then '{}'::text[] else '{rating,games,road}'::text[] end,
    not coalesce(hidden, false)
  )
  on conflict (user_id) do nothing;
exception
  -- Two tabs claiming the same handle at once: the second just tries again later.
  when unique_violation then
    return;
end;
$$;

revoke all on function public.ensure_player_profile(text, jsonb, text) from public, anon;
grant execute on function public.ensure_player_profile(text, jsonb, text) to authenticated;

-- As 20261206180000_profile_flair.sql, with the road added.
drop function if exists public.my_friends();
create function public.my_friends()
returns table (
  handle text, display_name text, avatar jsonb, ring text, status text, since timestamptz,
  badges text[], rating integer, flair text, road jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.handle, p.display_name, p.avatar, p.ring,
    case when f.status = 'friends' then 'friends'
         when f.requested_by = public.social_me() then 'sent'
         else 'received' end,
    coalesce(f.accepted_at, f.created_at),
    public.pip_badges(p.user_id),
    case when 'rating' = any (p.shown) then
      (select r.rating::integer from public.ratings r
        where r.user_id = p.user_id and not r.hidden and not r.flagged
          and r.rated_decisions >= 50)
    end,
    p.flair,
    case when f.status = 'friends' and 'road' = any (p.shown) then p.card->'road' end
  from public.friendships f
  join public.player_profiles p
    on p.user_id = case when f.user_a = public.social_me() then f.user_b else f.user_a end
  where public.social_me() in (f.user_a, f.user_b)
    and not p.flagged
    and not public.social_blocked(public.social_me(), p.user_id)
  order by f.status, lower(p.display_name);
$$;

revoke all on function public.my_friends() from public, anon;
grant execute on function public.my_friends() to authenticated;
