-- Each friend's Pip Rating in the friends list (docs/social.md, docs/rating.md).
--
-- `my_friends()` gains one column, `rating`. It is the same number, under the
-- same rule, as the one on that friend's profile (`get_player`): only when they
-- show their rating on their profile, and only when their row on the board is
-- neither hidden nor flagged. A provisional rating (under 50 rated decisions)
-- is left out as well: a list has no room to say "provisional" beside it.
-- Null otherwise, and the list shows no number.
-- Nothing else about the function changes.
--
-- A return type cannot be altered in place, so the function is dropped and
-- made again, and its grant with it. An app from before this simply ignores
-- the new column.

drop function if exists public.my_friends();
create function public.my_friends()
returns table (
  handle text, display_name text, avatar jsonb, ring text, status text, since timestamptz,
  badges text[], rating integer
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
    end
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
