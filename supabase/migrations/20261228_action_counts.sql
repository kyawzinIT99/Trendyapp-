-- How many times each tool was used on trendyshop.app each day (Bangkok days). Totals only:
-- there is no column for a person, a device, a name or an address, so nobody can be followed.
create table if not exists public.trendy_action_counts (
  day date not null,
  action text not null check (action ~ '^[a-z]{2,12}[.][a-z]{2,12}$'),
  n bigint not null default 0 check (n >= 0),
  primary key (day, action)
);
alter table public.trendy_action_counts enable row level security;
revoke all on table public.trendy_action_counts from public, anon, authenticated;
grant select, insert, update on table public.trendy_action_counts to service_role;

create or replace function public.trendy_count_action(p_action text)
returns void language sql set search_path = '' as $$
  insert into public.trendy_action_counts as c (day, action, n)
  values ((now() at time zone 'Asia/Bangkok')::date, p_action, 1)
  on conflict (day, action) do update set n = c.n + 1;
$$;
revoke all on function public.trendy_count_action(text) from public, anon, authenticated;
grant execute on function public.trendy_count_action(text) to service_role;
