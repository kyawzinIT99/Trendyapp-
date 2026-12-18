-- Free-tier Supabase Paid Packs schema & private Storage bucket
-- Keeps public free assets on GitHub Pages and reserves Supabase for paid PDFs and unlock codes.

create extension if not exists pgcrypto;

create table if not exists public.paid_packs (
  id text primary key,
  title_en text not null,
  title_my text not null,
  summary_en text not null default '',
  summary_my text not null default '',
  price_aud_cents integer not null default 99 check (price_aud_cents >= 0),
  price_thb integer not null default 35 check (price_thb >= 0),
  price_mmk integer not null default 3500 check (price_mmk >= 0),
  page_count integer not null default 12 check (page_count > 0),
  cover_path text not null default '',
  storage_path text not null,
  stripe_payment_link text not null default '',
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.paid_packs enable row level security;

revoke all on table public.paid_packs from public, anon, authenticated;
grant select (
  id,
  title_en,
  title_my,
  summary_en,
  summary_my,
  price_aud_cents,
  price_thb,
  price_mmk,
  page_count,
  cover_path,
  stripe_payment_link,
  active,
  sort_order,
  created_at
) on table public.paid_packs to anon, authenticated;
grant all on table public.paid_packs to service_role;

drop policy if exists paid_packs_public_read on public.paid_packs;
create policy paid_packs_public_read
  on public.paid_packs
  for select
  to anon, authenticated
  using (active = true);

create table if not exists public.pack_orders (
  id uuid primary key default gen_random_uuid(),
  pack_id text not null references public.paid_packs(id) on delete cascade,
  unlock_code text not null unique,
  buyer_email text not null default '',
  channel text not null default 'manual' check (channel in ('manual', 'stripe', 'telegram', 'qr')),
  payment_ref text,
  status text not null default 'paid' check (status in ('paid', 'revoked')),
  download_count integer not null default 0 check (download_count >= 0),
  max_downloads integer not null default 15 check (max_downloads > 0),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  last_downloaded_at timestamptz
);

create unique index if not exists idx_pack_orders_payment_ref
  on public.pack_orders (payment_ref)
  where payment_ref is not null;

alter table public.pack_orders enable row level security;

revoke all on table public.pack_orders from public, anon, authenticated;
grant all on table public.pack_orders to service_role;

create table if not exists public.studio_daily_metrics (
  metric_date date primary key default current_date,
  catalog_views integer not null default 0 check (catalog_views >= 0),
  pack_unlocks integer not null default 0 check (pack_unlocks >= 0),
  updated_at timestamptz not null default now()
);

alter table public.studio_daily_metrics enable row level security;

revoke all on table public.studio_daily_metrics from public, anon, authenticated;
grant all on table public.studio_daily_metrics to service_role;

-- Private bucket for paid printable PDFs; accessed only via short-lived service_role signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('paid-packs', 'paid-packs', false, 52428800, array['application/pdf'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Starter paid packs
insert into public.paid_packs (
  id,
  title_en,
  title_my,
  summary_en,
  summary_my,
  price_aud_cents,
  price_thb,
  price_mmk,
  page_count,
  cover_path,
  storage_path,
  stripe_payment_link,
  active,
  sort_order
) values
  (
    'future-worlds-deluxe',
    'Future Worlds Deluxe Print Pack',
    'အနာဂတ်ကမ္ဘာ အထူးပုံနှိပ်စာအုပ်',
    '16 high-res A4 coloring pages: cyber cities, hoverboards, mech dragons, and lunar cafes.',
    'ဆိုက်ဘာမြို့တော်၊ စက်နဂါးနှင့် လကမ္ဘာကဖေး အပါအဝင် A4 ပုံကြီး ၁၆ ပုံပါ ပုံနှိပ်စာအုပ်။',
    99,
    35,
    3500,
    16,
    '/cover-cyber.jpg',
    'packs/future-worlds-deluxe.pdf',
    '',
    true,
    1
  ),
  (
    'mega-bilingual-bundle',
    'Mega Bilingual Reading & Coloring Bundle',
    'နှစ်ဘာသာ ပုံပြင်နှင့် ဆေးခြယ်စာအုပ် အစုံလိုက်',
    '48 printable A4 pages pairing bilingual storybooks, extra futuristic scenes, and bonus reward certificates.',
    'မြန်မာ-အင်္ဂလိပ် ပုံပြင်များ၊ အနာဂတ်ပုံသစ်များနှင့် ဂုဏ်ပြုလက်မှတ်ပါ A4 ၄၈ မျက်နှာ အစုံလိုက်။',
    299,
    99,
    9500,
    48,
    '/cover-galaxy.jpg',
    'packs/mega-bilingual-bundle.pdf',
    '',
    true,
    2
  )
on conflict (id) do update
set title_en = excluded.title_en,
    title_my = excluded.title_my,
    summary_en = excluded.summary_en,
    summary_my = excluded.summary_my,
    price_aud_cents = excluded.price_aud_cents,
    price_thb = excluded.price_thb,
    price_mmk = excluded.price_mmk,
    page_count = excluded.page_count,
    cover_path = excluded.cover_path,
    storage_path = excluded.storage_path,
    active = excluded.active,
    sort_order = excluded.sort_order;
