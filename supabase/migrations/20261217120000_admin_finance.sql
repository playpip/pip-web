-- The admin panel's Financials tab (/game/admin; docs/admin.md → Financials).
-- Team Pip only (Will, 2026-12-17).
--
-- What Pip costs to run and what it brings in, typed in by the team and kept
-- here, so profit can be read month by month.
--
--   finance_lines                 one cost or one piece of income
--   admin_finance()               every line
--   admin_finance_save(id, line)  add one (id null) or change one
--   admin_finance_delete(id)      remove one
--
-- A line is in pounds, as pence, and is one of three kinds of timing:
--
--   monthly   counts in full every month from `starts` to `ends`
--   yearly    counts a twelfth every month from `starts` to `ends`
--   once      counts in full in the month of `starts`, and `ends` is null
--
-- `starts` and `ends` are the first day of a month. `ends` is the last month
-- the line counts in, and null means it is still running.
--
-- Treat this as security-sensitive, as the rest of the admin functions are:
-- they are `security definer`, and the `is_team()` check at the top of each is
-- the only thing between the company's books and any signed-in player.

create table if not exists public.finance_lines (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Null once the team member's account is gone.
  created_by uuid references auth.users on delete set null,
  kind text not null check (kind in ('cost', 'income')),
  name text not null check (char_length(name) between 1 and 80),
  category text not null default '' check (char_length(category) <= 40),
  -- Pounds, in pence. Never zero or negative: a refund is income, not a negative cost.
  pence integer not null check (pence > 0 and pence <= 100000000),
  cadence text not null check (cadence in ('monthly', 'yearly', 'once')),
  starts date not null check (extract(day from starts) = 1),
  ends date check (ends is null or (extract(day from ends) = 1 and ends >= starts)),
  note text check (note is null or char_length(note) <= 500),
  check (cadence <> 'once' or ends is null)
);

-- No policies: read and written only by the functions below.
alter table public.finance_lines enable row level security;

create or replace function public.admin_finance()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_team() then
    raise exception 'team' using errcode = '42501';
  end if;
  return coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'id', l.id,
          'kind', l.kind,
          'name', l.name,
          'category', l.category,
          'pence', l.pence,
          'cadence', l.cadence,
          'starts', to_char(l.starts, 'YYYY-MM'),
          'ends', to_char(l.ends, 'YYYY-MM'),
          'note', l.note
        )
        order by l.kind, l.pence desc, l.id
      )
      from public.finance_lines l
    ),
    '[]'::jsonb
  );
end;
$$;

-- Add a line (`p_id` null) or change one. The months arrive as 'YYYY-MM'. What
-- is wrong with a line is said by name ('name', 'amount', 'months'), so the
-- page can say it in words; anything else is refused by the table's checks.
create or replace function public.admin_finance_save(p_id bigint, p_line jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kind text := p_line->>'kind';
  v_name text := left(trim(coalesce(p_line->>'name', '')), 80);
  v_category text := left(trim(coalesce(p_line->>'category', '')), 40);
  v_pence integer;
  v_cadence text := p_line->>'cadence';
  v_starts date;
  v_ends date;
  v_note text := nullif(left(trim(coalesce(p_line->>'note', '')), 500), '');
  v_id bigint;
begin
  if not public.is_team() then
    raise exception 'team' using errcode = '42501';
  end if;
  if v_name = '' then
    raise exception 'name';
  end if;
  if coalesce(p_line->>'pence', '') !~ '^[0-9]{1,9}$' then
    raise exception 'amount';
  end if;
  v_pence := (p_line->>'pence')::integer;
  if v_pence <= 0 or v_pence > 100000000 then
    raise exception 'amount';
  end if;
  if coalesce(p_line->>'starts', '') !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'months';
  end if;
  v_starts := ((p_line->>'starts') || '-01')::date;
  if v_cadence <> 'once' and coalesce(p_line->>'ends', '') <> '' then
    if (p_line->>'ends') !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
      raise exception 'months';
    end if;
    v_ends := ((p_line->>'ends') || '-01')::date;
    if v_ends < v_starts then
      raise exception 'months';
    end if;
  end if;

  if p_id is null then
    insert into public.finance_lines
      (created_by, kind, name, category, pence, cadence, starts, ends, note)
    values
      ((select auth.uid()), v_kind, v_name, v_category, v_pence, v_cadence, v_starts, v_ends, v_note)
    returning id into v_id;
  else
    update public.finance_lines
    set kind = v_kind, name = v_name, category = v_category, pence = v_pence,
        cadence = v_cadence, starts = v_starts, ends = v_ends, note = v_note,
        updated_at = now()
    where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'not-found';
    end if;
  end if;
  return v_id;
end;
$$;

create or replace function public.admin_finance_delete(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_team() then
    raise exception 'team' using errcode = '42501';
  end if;
  delete from public.finance_lines where id = p_id;
end;
$$;

-- --- who may call what ------------------------------------------------------

do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_finance()',
    'admin_finance_save(bigint, jsonb)',
    'admin_finance_delete(bigint)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end
$$;
