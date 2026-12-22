-- Add active/reinstall tracking columns to studio_launch_passes
-- plus one-time milestone guard table & atomic RPC (service_role only).

alter table public.studio_launch_passes
  add column if not exists last_seen_at timestamptz not null default now(),
  add column if not exists open_count integer not null default 1 check (open_count >= 1);

create table if not exists public.studio_milestones (
  key text primary key,
  total_devices integer not null default 0,
  android_devices integer not null default 0,
  ios_devices integer not null default 0,
  active_passes integer not null default 0,
  reinstall_events integer not null default 0,
  reached_at timestamptz not null default now()
);

alter table public.studio_milestones enable row level security;
revoke all on table public.studio_milestones from public, anon, authenticated;
grant all on table public.studio_milestones to service_role;

create or replace function public.check_launch_pass_milestone()
returns table (
  should_alert boolean,
  milestone text,
  total_devices integer,
  android_devices integer,
  ios_devices integer,
  active_passes integer,
  reinstall_events integer
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total integer := 0;
  v_android integer := 0;
  v_ios integer := 0;
  v_active integer := 0;
  v_reinstalls integer := 0;
  v_key text := null;
  v_inserted integer := 0;
begin
  select
    count(*)::integer,
    count(*) filter (where p.platform = 'android')::integer,
    count(*) filter (where p.platform = 'ios')::integer,
    count(*) filter (where p.status = 'active' and p.expires_at > now())::integer,
    coalesce(sum(greatest(0, p.open_count - 1)), 0)::integer
  into v_total, v_android, v_ios, v_active, v_reinstalls
  from public.studio_launch_passes p;

  if v_total >= 5000 then
    v_key := 'reached_5000';
  elsif v_total >= 1000 then
    v_key := 'reached_1000';
  elsif v_total >= 500 then
    v_key := 'reached_500';
  elsif v_total >= 100 then
    v_key := 'reached_100';
  elsif v_total >= 1 then
    v_key := 'under_100';
  end if;

  if v_key is null then
    return query select false, ''::text, v_total, v_android, v_ios, v_active, v_reinstalls;
    return;
  end if;

  insert into public.studio_milestones (key, total_devices, android_devices, ios_devices, active_passes, reinstall_events)
  values (v_key, v_total, v_android, v_ios, v_active, v_reinstalls)
  on conflict (key) do nothing;

  get diagnostics v_inserted = row_count;

  return query
  select (v_inserted > 0), v_key, v_total, v_android, v_ios, v_active, v_reinstalls;
end;
$$;

revoke all on function public.check_launch_pass_milestone() from public, anon, authenticated;
grant execute on function public.check_launch_pass_milestone() to service_role;
