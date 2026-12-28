-- Clearing the inbox (docs/social.md → The screens).
--
-- Cleared, not deleted: `invite_friends` reads this table to stop one person
-- being asked to the same game twice and to hold a sender to its hourly limit,
-- and a row somebody deleted would hand both back.

alter table public.notifications add column if not exists cleared_at timestamptz;

create or replace function public.my_notifications()
returns table (
  id bigint, kind text, payload jsonb, created_at timestamptz, read_at timestamptz,
  handle text, display_name text, avatar jsonb, ring text, relation text
)
language sql
stable
security definer
set search_path = ''
as $$
  select n.id, n.kind, n.payload, n.created_at, n.read_at,
    p.handle, p.display_name, p.avatar, p.ring,
    -- Where things stand now, so a request already answered shows as such.
    public.social_relation(public.social_me(), n.actor)
  from public.notifications n
  join public.player_profiles p on p.user_id = n.actor
  where n.user_id = public.social_me()
    and n.cleared_at is null
    and n.created_at > now() - interval '30 days'
    and not p.flagged
  order by n.id desc
  limit 60;
$$;

create or replace function public.clear_notifications(p_ids bigint[])
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications
  set cleared_at = now(), read_at = coalesce(read_at, now())
  where user_id = public.social_me()
    and cleared_at is null
    and id = any (p_ids);
$$;

revoke all on function public.my_notifications() from public, anon;
grant execute on function public.my_notifications() to authenticated;
revoke all on function public.clear_notifications(bigint[]) from public, anon;
grant execute on function public.clear_notifications(bigint[]) to authenticated;
