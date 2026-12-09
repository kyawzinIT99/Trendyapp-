-- ============================================================================
-- Trendy Marketplace — Hardened Production Supabase Schema (Initial Rollout)
-- (Postgres + Strict Opt-In Grants + Seller Membership + Scoped Storage RLS)
-- ============================================================================
-- Covers all 3 regions: Australia (AUD), Thailand (THB), and Myanmar (MMK).
--
-- Security Model:
--   1. Opt-in Data API grants: REVOKE ALL first, then grant minimal explicit rights.
--   2. users, orders, shipments, and seller_profiles: ZERO browser access
--      (server-only via backend service_role).
--   3. get_seller_profiles_for_checkout RPC: server-only (revoked from public,
--      anon, and authenticated; EXECUTE granted only to service_role).
--   4. products: anon/authenticated SELECT granted ONLY on safe storefront
--      columns (owner_email and owner_phone are excluded).
--   5. product_reviews: public SELECT only; anonymous INSERT removed.
--   6. seller_memberships: keyed to auth.users(id), provisioned by backend
--      (service_role) only; authenticated users can SELECT only their own row.
--   7. product-media Storage: public SELECT; INSERT & DELETE require an active
--      seller_memberships row AND path photos/<auth.uid()>/... or
--      videos/<auth.uid()>/... (no upsert/overwrite policy).
-- ============================================================================

-- 1. Users & Seller Accounts (server-only; replaces Google Sheet "Users" tab)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text default '',
  social_contact text default '',
  email text not null,
  role text not null default 'Shopper' check (role in ('Business Owner', 'Shop Keeper', 'Shopper', 'Telegram User')),
  active boolean not null default true,
  password_hash text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_users_email_lower on public.users (lower(email));
create index if not exists idx_users_phone on public.users (phone);

-- 2. Seller Memberships (keyed to auth.users.id, backend-provisioned only)
create table if not exists public.seller_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'Business Owner' check (role in ('Business Owner', 'Shop Keeper')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_seller_memberships_active on public.seller_memberships (user_id) where active = true;

-- 3. Products Catalog (multi-seller; safe storefront columns exposed read-only)
create table if not exists public.products (
  id bigint primary key,
  name text not null,
  category_slug text not null default 'hardware',
  category_name text not null default 'Audio Tech',
  type text not null default 'physical',
  condition text not null default 'new',
  local_collect boolean not null default false,
  pickup_area text default '',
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

-- 4. Per-Seller Deposit-Only Payout & Direct Contact Profiles (server-only)
create table if not exists public.seller_profiles (
  owner_key text primary key,
  shop_name text default '',
  au_payid text default '',
  au_bsb_account text default '',
  th_promptpay text default '',
  qr_pay_label text default '',
  payment_qr text default '',
  whatsapp text default '',
  line_id text default '',
  viber text default '',
  telegram text default '',
  note text default 'Please include your Order ID (TRN-...) as the transfer reference.',
  updated_at timestamptz not null default now()
);

-- 5. Unified Orders Table (Australia, Thailand, and Myanmar — server-only)
create table if not exists public.orders (
  order_id text primary key,
  tracking_token text not null,
  country text not null default 'Australia',
  region_state text default '',
  buyer_name text default '',
  buyer_phone text default '',
  buyer_email text default '',
  buyer_contact text default '',
  buyer_address text default '',
  courier_id text default '',
  courier_name text default '',
  payment_method text default 'bank_transfer',
  payment_label text default 'Direct Seller Settlement',
  delivery_status text not null default 'Order Placed',
  payment_status text not null default 'Pending',
  status_note text default '',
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

-- 6. Unified Courier Shipments & Seller Dispatch (Australia, Thailand, Myanmar — server-only)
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
  buyer_contact text default '',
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

-- 7. Product Reviews & Verified Ratings (read-only from browser; server-only writes)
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
-- Row-Level Security (RLS) & Explicit Opt-In Data API Table Grants
-- ============================================================================
alter table public.users enable row level security;
alter table public.seller_memberships enable row level security;
alter table public.products enable row level security;
alter table public.seller_profiles enable row level security;
alter table public.orders enable row level security;
alter table public.shipments enable row level security;
alter table public.product_reviews enable row level security;

-- Explicit schema usage for opt-in Data API
grant usage on schema public to anon, authenticated, service_role;

-- Default deny: revoke all browser privileges on every table first
revoke all on public.users from public, anon, authenticated;
revoke all on public.seller_memberships from public, anon, authenticated;
revoke all on public.products from public, anon, authenticated;
revoke all on public.seller_profiles from public, anon, authenticated;
revoke all on public.orders from public, anon, authenticated;
revoke all on public.shipments from public, anon, authenticated;
revoke all on public.product_reviews from public, anon, authenticated;

-- Backend service_role full access across all tables
grant all on public.users to service_role;
grant all on public.seller_memberships to service_role;
grant all on public.products to service_role;
grant all on public.seller_profiles to service_role;
grant all on public.orders to service_role;
grant all on public.shipments to service_role;
grant all on public.product_reviews to service_role;

-- seller_memberships: authenticated user can SELECT only their own membership
grant select (user_id, role, active, updated_at) on public.seller_memberships to authenticated;

drop policy if exists "Authenticated user reads own seller membership" on public.seller_memberships;
create policy "Authenticated user reads own seller membership"
  on public.seller_memberships for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- products: anon/authenticated SELECT only on safe storefront columns
-- (owner_email and owner_phone are explicitly EXCLUDED)
grant select (
  id,
  name,
  category_slug,
  category_name,
  type,
  condition,
  local_collect,
  pickup_area,
  price,
  original_price,
  stock,
  rating,
  reviews_count,
  badge,
  badge_type,
  image,
  photos,
  video,
  video_duration_sec,
  visible,
  featured,
  description,
  specs,
  owner_name,
  created_at,
  updated_at
) on public.products to anon, authenticated;

drop policy if exists "Public can read visible products" on public.products;
create policy "Public can read visible products"
  on public.products for select
  to anon, authenticated
  using (visible = true);

-- product_reviews: read-only from browser; anonymous INSERT removed
grant select (id, item_id, author, rating, comment, verified, created_at)
  on public.product_reviews to anon, authenticated;

drop policy if exists "Public can insert product reviews" on public.product_reviews;
drop policy if exists "Public can read product reviews" on public.product_reviews;
create policy "Public can read product reviews"
  on public.product_reviews for select
  to anon, authenticated
  using (true);

-- seller_profiles: no browser policies; server-only RPC
drop policy if exists "Public can read seller payout profiles" on public.seller_profiles;

create or replace function public.get_seller_profiles_for_checkout(p_owner_keys text[])
returns table (
  owner_key text,
  shop_name text,
  au_payid text,
  au_bsb_account text,
  th_promptpay text,
  qr_pay_label text,
  payment_qr text,
  whatsapp text,
  line_id text,
  viber text,
  telegram text,
  note text,
  updated_at timestamptz
)
language sql
security invoker
set search_path = ''
as $$
  select
    sp.owner_key,
    sp.shop_name,
    sp.au_payid,
    sp.au_bsb_account,
    sp.th_promptpay,
    sp.qr_pay_label,
    sp.payment_qr,
    sp.whatsapp,
    sp.line_id,
    sp.viber,
    sp.telegram,
    sp.note,
    sp.updated_at
  from public.seller_profiles sp
  where sp.owner_key = any(
    select pg_catalog.lower(pg_catalog.btrim(k))
    from pg_catalog.unnest(coalesce(p_owner_keys, '{}'::text[])) as k
    where pg_catalog.btrim(k) <> ''
    limit 10
  );
$$;

-- Revoke all browser execution; keep server-only (service_role)
revoke all on function public.get_seller_profiles_for_checkout(text[]) from public, anon, authenticated;
grant execute on function public.get_seller_profiles_for_checkout(text[]) to service_role;

-- ============================================================================
-- Activity and issue logs (server-only)
-- ============================================================================
create table if not exists public.activity_logs (
  id bigserial primary key,
  client_id text not null default '',
  actor_email text not null default '',
  actor_name text not null default '',
  actor_phone text not null default '',
  actor_role text not null default '',
  event_type text not null check (char_length(event_type) between 1 and 64),
  severity text not null default 'info' check (severity in ('info', 'success', 'warning', 'error')),
  summary text not null default '' check (char_length(summary) <= 220),
  detail text not null default '' check (char_length(detail) <= 320),
  order_id text not null default '' check (char_length(order_id) <= 48),
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_logs_created on public.activity_logs(created_at desc);
create index if not exists idx_activity_logs_severity on public.activity_logs(severity, created_at desc);
create index if not exists idx_activity_logs_actor on public.activity_logs(actor_email);

alter table public.activity_logs enable row level security;

revoke all on table public.activity_logs from public, anon, authenticated, service_role;
-- Earlier revisions granted column-level INSERT, which is independent of table grants.
revoke insert (
  client_id, actor_email, actor_name, actor_phone, actor_role,
  event_type, severity, summary, detail, order_id
) on public.activity_logs from public, anon, authenticated;
revoke all on sequence public.activity_logs_id_seq from public, anon, authenticated, service_role;

drop policy if exists "App can write activity logs" on public.activity_logs;
drop policy if exists "Primary owner can read activity logs" on public.activity_logs;

grant select, insert on public.activity_logs to service_role;
grant usage on sequence public.activity_logs_id_seq to service_role;

-- ============================================================================
-- Storage Bucket: product-media
-- Public Read; INSERT & DELETE require active seller_memberships + UID prefix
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
  to anon, authenticated
  using (bucket_id = 'product-media');

drop policy if exists "Upload product media" on storage.objects;
drop policy if exists "Authenticated sellers upload product media" on storage.objects;
create policy "Authenticated sellers upload product media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'product-media'
    and (storage.foldername(name))[1] in ('photos', 'videos')
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and exists (
      select 1
      from public.seller_memberships sm
      where sm.user_id = (select auth.uid())
        and sm.active = true
    )
  );

drop policy if exists "Authenticated sellers manage own product media" on storage.objects;
create policy "Authenticated sellers manage own product media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'product-media'
    and (storage.foldername(name))[1] in ('photos', 'videos')
    and (storage.foldername(name))[2] = (select auth.uid())::text
    and owner_id = (select auth.uid())::text
    and exists (
      select 1
      from public.seller_memberships sm
      where sm.user_id = (select auth.uid())
        and sm.active = true
    )
  );
