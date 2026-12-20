-- Dedicated refillable minute-credit wallet for Trendy Live Translate AI.
-- Strictly separate from free tier and CLUB- all-services VIP subscriptions.

create table if not exists public.studio_translate_credits (
  code text primary key,
  label text,
  total_seconds integer not null check (total_seconds >= 0),
  used_seconds integer not null default 0 check (used_seconds >= 0),
  status text not null default 'active' check (status in ('active', 'paused', 'revoked')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.studio_translate_daily_usage (
  bucket text not null,
  usage_date date not null,
  used_seconds integer not null default 0,
  sessions integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (bucket, usage_date)
);

alter table public.studio_translate_credits enable row level security;
alter table public.studio_translate_daily_usage enable row level security;
-- No public anon policies: accessed only through the trendy-translate Edge Function using service_role.
grant all on table public.studio_translate_credits to service_role;
grant all on table public.studio_translate_daily_usage to service_role;
