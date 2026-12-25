-- One VIP code shared by a whole organization, up to max_devices phones or computers.
-- Empty max_devices keeps the normal family limit, so older codes do not change.
alter table public.studio_subscriptions
  add column if not exists max_devices integer check (max_devices between 1 and 100);

-- Joins one device. Returns the places in use, or -1 when the code is full.
-- New devices queue on the code's row, so people joining together cannot pass the limit.
create or replace function public.trendy_join_club(p_code text, p_device text, p_label text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_max integer;
  v_used integer;
begin
  update public.studio_subscription_devices
    set last_seen_at = now(), device_label = p_label
    where member_code = p_code and device_id = p_device;
  if not found then
    select max_devices into v_max from public.studio_subscriptions where member_code = p_code for update;
    if v_max is null then
      raise exception 'Not an organization code';
    end if;
    select count(*) into v_used from public.studio_subscription_devices
      where member_code = p_code and device_id <> p_device;
    if v_used >= v_max then
      return -1;
    end if;
    insert into public.studio_subscription_devices (member_code, device_id, device_label)
      values (p_code, p_device, p_label)
      on conflict (member_code, device_id) do update set last_seen_at = now();
  end if;
  select count(*) into v_used from public.studio_subscription_devices where member_code = p_code;
  return v_used;
end;
$$;

create or replace function public.trendy_club_places(p_codes text[])
returns table (member_code text, used bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select d.member_code, count(*) from public.studio_subscription_devices d
  where d.member_code = any (p_codes) group by d.member_code;
$$;

revoke all on function public.trendy_join_club(text, text, text) from public, anon, authenticated;
revoke all on function public.trendy_club_places(text[]) from public, anon, authenticated;
grant execute on function public.trendy_join_club(text, text, text) to service_role;
grant execute on function public.trendy_club_places(text[]) to service_role;
