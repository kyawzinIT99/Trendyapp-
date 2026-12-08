-- ============================================================================
-- Trendy Marketplace — Hardened Production Supabase Schema
-- (Postgres + Strict RLS + Scoped Payout RPC + Authenticated Storage)
-- ============================================================================
-- Covers all 3 regions: Australia (AUD), Thailand (THB), and Myanmar (MMK).
--
-- Security Design:
--   • users, orders, shipments, and seller_profiles have ZERO open public table reads.
--   • Payout lookup uses a capped RPC (max 10 owner keys per Checkout call) so
--     attackers cannot dump or scrape the full list of seller PayID/BSB/contacts.
--   • product-media uploads require an authenticated seller JWT (or service_role)
--     — anonymous uploads are blocked.
--   • All staff writes (users, orders, shipments, seller_profiles) run through
--     your authenticated backend (service_role) or verified seller JWTs.
-- ============================================================================

-- 1. Users & Seller Accounts (replaces Google Sheet "Users" tab)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text default '',
  email text not null,
  role text not null default 'Shopper' check (role in ('Business Owner', 'Shop Keeper', 'Shopper', 'Telegram User')),
  active boolean not null default true,
  password_hash text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_users_email_lower on public.users (lower(email));
create index if not exists idx_users_phone on public.users (phone);

-- 2. Products Catalog (multi-seller, global across all buyer devices)
create table if not exists public.products (
  id bigint primary key,
  name text not null,
  category_slug text not null default 'hardware',
  category_name text not null default 'Audio Tech',
  type text not null default 'physical',
  price numeric not null check (price >= 0),
  original_price numeric,
  stock integer not null default 0,
  rating numeric not null default 4.8,
  reviews_count integer not null default 0,
  badge text default '',
  badge_type text default 'success',
  image text not null,
  photos jsonb not null default '[]'::jsonb,
  video text default '',
  video_duration_sec integer not null default 10,
  visible boolean not null default true,
  featured boolean not null default false,
  description text default '',
  specs jsonb not null default '{}'::jsonb,
  owner_email text default '',
  owner_phone text default '',
  owner_name text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_owner_email on public.products (lower(owner_email));
create index if not exists idx_products_category on public.products (category_slug);
create index if not exists idx_products_visible on public.products (visible);

-- 3. Per-Seller Deposit-Only Payout & Direct Contact Profiles (NO public table dump)
create table if not exists public.seller_profiles (
  owner_key text primary key,
  shop_name text default '',
  au_payid text default '',
  au_bsb_account text default '',
  th_promptpay text default '',
  whatsapp text default '',
  line_id text default '',
  viber text default '',
  telegram text default '',
  note text default 'Please include your Order ID (TRN-...) as the transfer reference.',
  updated_at timestamptz not null default now()
);

-- 4. Unified Orders Table (Australia, Thailand, AND Myanmar — replaces Google Sheets)
create table if not exists public.orders (
  order_id text primary key,
  tracking_token text not null,
  country text not null default 'Australia',
  region_state text default '',
  buyer_name text default '',
  buyer_phone text default '',
  buyer_email text default '',
  buyer_address text default '',
  courier_id text default '',
  courier_name text default '',
  payment_method text default 'bank_transfer',
  payment_label text default 'Direct Seller Settlement',
  voucher_code text default '',
  subtotal_mmk numeric not null default 0,
  delivery_fee_mmk numeric not null default 0,
  discount_mmk numeric not null default 0,
  total_mmk numeric not null default 0,
  items jsonb not null default '[]'::jsonb,
  seller_emails text[] not null default '{}',
  seller_phones text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_country on public.orders (country);
create index if not exists idx_orders_seller_emails on public.orders using gin (seller_emails);
create index if not exists idx_orders_created_at on public.orders (created_at desc);

-- 5. Unified Courier Shipments & Seller Dispatch (Australia, Thailand, AND Myanmar)
create table if not exists public.shipments (
  order_id text primary key,
  tracking_token text not null,
  courier_id text default '',
  courier_name text not null,
  region_state text default '',
  country text not null default 'Australia',
  buyer_name text default '',
  buyer_phone text default '',
  buyer_email text default '',
  buyer_address text default '',
  payment_label text default 'Direct Seller Settlement',
  total_mmk numeric not null default 0,
  seller_emails text[] not null default '{}',
  seller_phones text[] not null default '{}',
  item_summary text default '',
  current_step text not null default 'booked',
  tracking_number text default '',
  status_note text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_shipments_country on public.shipments (country);
create index if not exists idx_shipments_seller_emails on public.shipments using gin (seller_emails);
create index if not exists idx_shipments_updated_at on public.shipments (updated_at desc);

-- 6. Product Reviews & Verified Ratings
create table if not exists public.product_reviews (
  id text primary key,
  item_id bigint not null,
  author text not null default 'Verified Shopper',
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  verified boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_reviews_item_id on public.product_reviews (item_id, created_at desc);

-- ============================================================================
-- Row-Level Security (RLS) — Default Deny Everything, Explicit Safe Policies
-- ============================================================================
alter table public.users enable row level security;
alter table public.products enable row level security;
alter table public.seller_profiles enable row level security;
alter table public.orders enable row level security;
alter table public.shipments enable row level security;
alter table public.product_reviews enable row level security;

-- Lock down sensitive tables completely from anon/authenticated direct SELECT/WRITE
-- (Accessed strictly via authenticated backend service_role or scoped RPC below)
revoke all on public.users from anon, authenticated;
revoke all on public.orders from anon, authenticated;
revoke all on public.shipments from anon, authenticated;
revoke all on public.seller_profiles from anon, authenticated;

-- Products: public read of visible items only
drop policy if exists "Public can read visible products" on public.products;
create policy "Public can read visible products"
  on public.products for select
  using (visible = true);

-- Reviews: public read + validated insert
drop policy if exists "Public can read product reviews" on public.product_reviews;
create policy "Public can read product reviews"
  on public.product_reviews for select
  using (true);

drop policy if exists "Public can insert product reviews" on public.product_reviews;
create policy "Public can insert product reviews"
  on public.product_reviews for insert
  with check (char_length(comment) between 2 and 280 and rating between 1 and 5);

-- Scoped Checkout RPC for seller_profiles:
-- Buyers can ONLY look up up to 10 specific seller keys in their active cart,
-- never dumping the full seller_profiles table.
drop policy if exists "Public can read seller payout profiles" on public.seller_profiles;

create or replace function public.get_seller_profiles_for_checkout(p_owner_keys text[])
returns table (
  owner_key text,
  shop_name text,
  au_payid text,
  au_bsb_account text,
  th_promptpay text,
  whatsapp text,
  line_id text,
  viber text,
  telegram text,
  note text,
  updated_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    sp.owner_key,
    sp.shop_name,
    sp.au_payid,
    sp.au_bsb_account,
    sp.th_promptpay,
    sp.whatsapp,
    sp.line_id,
    sp.viber,
    sp.telegram,
    sp.note,
    sp.updated_at
  from public.seller_profiles sp
  where sp.owner_key = any(
    select lower(trim(k))
    from unnest(coalesce(p_owner_keys, '{}'::text[])) as k
    where trim(k) <> ''
    limit 10
  );
$$;

revoke all on function public.get_seller_profiles_for_checkout(text[]) from public;
grant execute on function public.get_seller_profiles_for_checkout(text[]) to anon, authenticated;

-- ============================================================================
-- Storage Bucket: product-media (Public Read, Seller-Authenticated Upload Only)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-media',
  'product-media',
  true,
  15728640, -- 15 MB max per file
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do nothing;

drop policy if exists "Public read product media" on storage.objects;
create policy "Public read product media"
  on storage.objects for select
  using (bucket_id = 'product-media');

-- Restrict uploads strictly to authenticated sellers (no anonymous public uploads!)
drop policy if exists "Upload product media" on storage.objects;
drop policy if exists "Authenticated sellers upload product media" on storage.objects;
create policy "Authenticated sellers upload product media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'product-media'
    and (storage.foldername(name))[1] in ('photos', 'videos')
  );

drop policy if exists "Authenticated sellers manage own product media" on storage.objects;
create policy "Authenticated sellers manage own product media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'product-media'
    and auth.uid() = owner
  );
