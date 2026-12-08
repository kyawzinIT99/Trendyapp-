-- ============================================================================
-- Trendy Marketplace — Production Supabase Schema (Postgres + Storage + RLS)
-- ============================================================================
-- How to apply:
--   1. Open Supabase Dashboard (itsolutions.mm@gmail.com) -> SQL Editor -> New Query
--   2. Paste this entire file and click "Run"
--   3. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env and GitHub Secrets
-- ============================================================================

-- 1. Products Catalog (multi-seller, global across all buyer devices)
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

-- 2. Per-Seller Deposit-Only Payout & Direct Contact Profiles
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

-- 3. Multi-Region Courier Shipments & Seller Dispatch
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

create index if not exists idx_shipments_seller_emails on public.shipments using gin (seller_emails);
create index if not exists idx_shipments_updated_at on public.shipments (updated_at desc);

-- 4. Product Reviews & Verified Ratings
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

-- 5. Enable Row-Level Security (RLS) on all tables
alter table public.products enable row level security;
alter table public.seller_profiles enable row level security;
alter table public.shipments enable row level security;
alter table public.product_reviews enable row level security;

-- Public read policies for storefront browsing
drop policy if exists "Public can read visible products" on public.products;
create policy "Public can read visible products"
  on public.products for select
  using (visible = true);

drop policy if exists "Public can read seller payout profiles" on public.seller_profiles;
create policy "Public can read seller payout profiles"
  on public.seller_profiles for select
  using (true);

drop policy if exists "Public can read product reviews" on public.product_reviews;
create policy "Public can read product reviews"
  on public.product_reviews for select
  using (true);

drop policy if exists "Public can insert product reviews" on public.product_reviews;
create policy "Public can insert product reviews"
  on public.product_reviews for insert
  with check (char_length(comment) between 2 and 280 and rating between 1 and 5);

-- Note: Write operations on products, seller_profiles, and shipments should run
-- through your authenticated n8n backend (using SUPABASE_SERVICE_ROLE_KEY) or
-- authenticated Supabase Auth JWTs so non-owners cannot tamper with other sellers' rows.

-- 6. Public Storage Bucket for Global Product Photos & Short Preview Videos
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

drop policy if exists "Upload product media" on storage.objects;
create policy "Upload product media"
  on storage.objects for insert
  with check (bucket_id = 'product-media');
