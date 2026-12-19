-- Trendy Studio Club VIP: 3-device family limit per CLUB- code
create extension if not exists pgcrypto;

create table if not exists public.studio_subscription_devices (
  id uuid primary key default gen_random_uuid(),
  member_code text not null,
  device_id text not null,
  device_label text not null default '',
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (member_code, device_id)
);

alter table public.studio_subscription_devices enable row level security;

revoke all on table public.studio_subscription_devices from public, anon, authenticated;
grant all on table public.studio_subscription_devices to service_role;
