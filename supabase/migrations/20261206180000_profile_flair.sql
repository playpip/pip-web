-- The flair after a name (src/config/flairs.ts, docs/shop.md → "Flairs").
--
-- One nullable column, the id of a flair. The app looks the id up and ignores
-- one it does not know, so the database only checks its shape. Like every
-- other cosmetic, what a player owns lives on their device and is not checked
-- here (docs/shop.md, docs/sync.md). Set by its own function, so
-- `save_player_profile` keeps its signature and an older app still saves.

alter table public.player_profiles add column if not exists flair text;

create or replace function public.set_profile_flair(p_flair text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.social_me();
  f text := nullif(trim(coalesce(p_flair, '')), '');
begin
  if f is not null and f !~ '^[a-z0-9-]{1,40}$' then
    raise exception 'flair-shape';
  end if;
  -- No profile yet is not an error: the flair is sent again when one is made.
  update public.player_profiles set flair = f, updated_at = now() where user_id = me;
end;
$$;

revoke all on function public.set_profile_flair(text) from public, anon;
grant execute on function public.set_profile_flair(text) to authenticated;

-- The profile card, with its flair. Same as before otherwise.
create or replace function public.get_player(p_handle text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := public.social_me();
  p public.player_profiles;
  r public.ratings;
  rel text;
  since timestamptz;
begin
  select * into p from public.player_profiles where handle = lower(trim(ltrim(p_handle, '@')));
  if p.user_id is null or (p.user_id <> me and (p.flagged or public.social_blocked(me, p.user_id))) then
    return null;
  end if;
  rel := public.social_relation(me, p.user_id);
  select accepted_at into since from public.friendships
  where user_a = least(me, p.user_id) and user_b = greatest(me, p.user_id) and status = 'friends';
  if 'rating' = any (p.shown) then
    select * into r from public.ratings where user_id = p.user_id and not hidden and not flagged;
  end if;
  return jsonb_build_object(
    'handle', p.handle,
    'name', p.display_name,
    'avatar', p.avatar,
    'ring', p.ring,
    'bio', p.bio,
    'shown', to_jsonb(p.shown),
    'card', p.card,
    'rating', case when r.user_id is null then null
      else jsonb_build_object('rating', r.rating, 'peak', r.peak, 'decisions', r.rated_decisions) end,
    'relation', rel,
    'friendsSince', since,
    'searchable', p.searchable,
    'badges', to_jsonb(public.pip_badges(p.user_id)),
    'backdrop', p.backdrop,
    'flair', p.flair
  );
end;
$$;

-- The friends list, with each friend's flair. A return type cannot be altered
-- in place, so the function is dropped and made again, and its grant with it.
drop function if exists public.my_friends();
create function public.my_friends()
returns table (
  handle text, display_name text, avatar jsonb, ring text, status text, since timestamptz,
  badges text[], rating integer, flair text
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
    p.flair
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
