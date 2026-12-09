-- ============================================================================
-- Trendy Marketplace — Incremental Migration: Marketplace Listing & Contact Columns
-- Safe & idempotent: adds new columns without touching existing rows or policies.
-- ============================================================================

alter table if exists public.users
  add column if not exists social_contact text default '';

alter table if exists public.products
  add column if not exists condition text not null default 'new',
  add column if not exists local_collect boolean not null default false,
  add column if not exists pickup_area text default '';

alter table if exists public.orders
  add column if not exists buyer_contact text default '',
  add column if not exists delivery_status text not null default 'Order Placed',
  add column if not exists payment_status text not null default 'Pending',
  add column if not exists status_note text default '';

alter table if exists public.shipments
  add column if not exists buyer_contact text default '';

-- Expose only safe storefront listing columns to browser read-only role
-- (owner_email and owner_phone remain strictly excluded).
grant select (condition, local_collect, pickup_area)
  on public.products to anon, authenticated;
