-- Trendy Studio Club all-access subscriptions & verified customer satisfaction feedback
-- Preserves Supabase Free-tier limits by keeping public browsing on GitHub Pages.

create extension if not exists pgcrypto;

create table if not exists public.studio_subscriptions (
  id uuid primary key default gen_random_uuid(),
  member_code text not null unique,
  plan_id text not null check (plan_id in ('club-monthly', 'club-yearly')),
  member_name text not null default '',
  buyer_email text not null default '',
  contact text not null default '',
  channel text not null default 'telegram' check (channel in ('manual', 'stripe', 'telegram', 'qr')),
  status text not null default 'active' check (status in ('active', 'paused', 'cancelled')),
  started_at timestamptz not null default now(),
  renews_at timestamptz not null,
  last_unlocked_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.studio_subscriptions enable row level security;

revoke all on table public.studio_subscriptions from public, anon, authenticated;
grant all on table public.studio_subscriptions to service_role;

create table if not exists public.studio_feedback (
  id uuid primary key default gen_random_uuid(),
  service_type text not null check (service_type in ('club_subscription', 'birthday_card', 'story_books', 'painting', 'paid_pack')),
  rating integer not null check (rating between 1 and 5),
  display_name text not null default '',
  comment text not null default '',
  lang text not null default 'en',
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.studio_feedback enable row level security;

revoke all on table public.studio_feedback from public, anon, authenticated;
grant select (
  id,
  display_name,
  service_type,
  rating,
  comment,
  created_at
) on table public.studio_feedback to anon, authenticated;
grant all on table public.studio_feedback to service_role;

drop policy if exists studio_feedback_public_approved on public.studio_feedback;
create policy studio_feedback_public_approved
  on public.studio_feedback
  for select
  to anon, authenticated
  using (approved = true);
