-- The CMO's Monday export reads the admin numbers too (docs/admin.md → The
-- weekly export). It has no account to sign in with: it shows the admin-stats
-- function a key, and the function asks `admin_metrics()` as the service role.
-- So `is_team()` answers yes to the service role as well as to a player with
-- the `team` badge. Nothing in a browser can be the service role.

create or replace function public.is_team()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'role', '') = 'service_role'
    or exists (
      select 1 from public.player_badges
      where user_id = (select auth.uid()) and badge = 'team'
    );
$$;

revoke all on function public.is_team() from public, anon;
grant execute on function public.is_team() to authenticated, service_role;
grant execute on function public.admin_metrics(integer) to service_role;
