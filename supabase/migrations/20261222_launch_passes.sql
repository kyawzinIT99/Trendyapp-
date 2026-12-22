-- Supabase-controlled 60-day (2-month) no-email mobile launch pass.
-- Stores ONLY a SHA-256 hash of the device ID (never raw hardware IDs).
-- Reinstalling the app on the same device returns the original expires_at (never resets).
-- Live AI Voice (Gemini) remains strictly restricted to paid CLUB- codes in studio_subscriptions.

create table if not exists public.studio_app_settings (
  key text primary key,
  enabled boolean not null default true,
  days integer not null default 60 check (days between 1 and 365),
  updated_at timestamptz not null default now()
);

insert into public.studio_app_settings (key, enabled, days)
values ('launch_pass_60d', true, 60)
on conflict (key) do nothing;

create table if not exists public.studio_launch_passes (
  device_id text primary key,
  platform text not null check (platform in ('android', 'ios', 'web')),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'revoked')),
  created_at timestamptz not null default now()
);

alter table public.studio_app_settings enable row level security;
alter table public.studio_launch_passes enable row level security;

revoke all on table public.studio_app_settings from public, anon, authenticated;
revoke all on table public.studio_launch_passes from public, anon, authenticated;
grant all on table public.studio_app_settings to service_role;
grant all on table public.studio_launch_passes to service_role;
