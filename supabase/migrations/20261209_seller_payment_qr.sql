-- ============================================================================
-- Trendy Marketplace — Incremental Migration: Seller Payment QR Code Support
-- Adds qr_pay_label & payment_qr to public.seller_profiles and server RPC.
-- ============================================================================

alter table if exists public.seller_profiles
  add column if not exists qr_pay_label text default '',
  add column if not exists payment_qr text default '';

drop function if exists public.get_seller_profiles_for_checkout(text[]);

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

revoke all on function public.get_seller_profiles_for_checkout(text[]) from public, anon, authenticated;
grant execute on function public.get_seller_profiles_for_checkout(text[]) to service_role;
