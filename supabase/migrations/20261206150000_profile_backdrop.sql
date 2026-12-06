-- The painting behind a profile (docs/social.md → "Background").
--
-- One nullable column, the id of a painting in src/config/backdrops.ts. Null
-- keeps the old rule (the venue that matches a shown rank). The app looks the
-- id up and ignores one it does not know, so the database only checks its
-- shape. Set by its own function, so `save_player_profile` keeps its
-- signature and an older app still saves.

alter table public.player_profiles add column if not exists backdrop text;

create or replace function public.set_profile_backdrop(p_backdrop text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := public.social_me();
  b text := nullif(trim(coalesce(p_backdrop, '')), '');
begin
  if b is not null and b !~ '^[a-z0-9-]{1,40}$' then
    raise exception 'backdrop-shape';
  end if;
  update public.player_profiles set backdrop = b, updated_at = now() where user_id = me;
  if not found then
    raise exception 'no-profile';
  end if;
end;
$$;

revoke all on function public.set_profile_backdrop(text) from public, anon;
grant execute on function public.set_profile_backdrop(text) to authenticated;

-- The profile card, with its background. Same as before otherwise.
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
    'backdrop', p.backdrop
  );
end;
$$;
