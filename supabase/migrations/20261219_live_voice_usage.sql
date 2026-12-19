-- Trendy Studio Club VIP: Daily Gemini Live Voice usage tracker
-- Protects owner API balance by capping live voice sessions per active CLUB- code.

create extension if not exists pgcrypto;

create table if not exists public.studio_voice_usage (
  id uuid primary key default gen_random_uuid(),
  member_code text not null,
  usage_date date not null,
  sessions_used integer not null default 0 check (sessions_used >= 0),
  seconds_budgeted integer not null default 0 check (seconds_budgeted >= 0),
  updated_at timestamptz not null default now(),
  unique (member_code, usage_date)
);

alter table public.studio_voice_usage enable row level security;

revoke all on table public.studio_voice_usage from public, anon, authenticated;
grant all on table public.studio_voice_usage to service_role;
