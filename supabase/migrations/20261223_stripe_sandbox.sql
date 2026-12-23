-- Local/test project only. Receipt and entitlement changes commit in one transaction.
begin;
revoke select (stripe_payment_link) on public.paid_packs from public, anon, authenticated;

create table public.trendy_stripe_receipts (
  ref text primary key,
  session_id text unique not null,
  kind text not null check (kind in ('pack','club')),
  product text not null,
  price text not null,
  charge text unique not null,
  paid_until timestamptz,
  state text not null default 'pending' check (state in ('pending','sent','revoked')),
  lease_until timestamptz,
  sent_at timestamptz
);
create table public.trendy_stripe_events (
  event_id text primary key,
  op text not null,
  ref text,
  charge text,
  refunded bigint,
  full_refund boolean,
  created_at timestamptz not null default now()
);
create index trendy_stripe_refunds on public.trendy_stripe_events(charge) where full_refund;
create index trendy_stripe_cancellations on public.trendy_stripe_events(ref) where op = 'cancel';
alter table public.trendy_stripe_receipts enable row level security;
alter table public.trendy_stripe_events enable row level security;
revoke all on public.trendy_stripe_receipts, public.trendy_stripe_events from public,anon,authenticated;
grant select,insert,update on public.trendy_stripe_receipts, public.trendy_stripe_events to service_role;
create unique index trendy_stripe_club_ref on public.studio_subscriptions(contact)
  where channel = 'stripe' and contact like 'sub\_%';

create function public.trendy_sync_stripe(p jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  op_name text := p->>'op';
  k text := p->>'ref';
  ch text := p->>'charge';
  expiry timestamptz := (p->>'until')::timestamptz;
  r public.trendy_stripe_receipts%rowtype;
  code text;
  recipient text;
  is_new boolean;
begin
  if op_name = 'sent' then
    update public.trendy_stripe_receipts set state='sent', sent_at=now(), lease_until=null
      where ref=k and session_id=p->>'session' and state='pending';
    return '{}'::jsonb;
  end if;
  if op_name not in ('grant','pause','cancel','refund') then raise exception 'invalid Stripe operation'; end if;
  -- Serialize even when a cancellation or refund arrives before the first receipt.
  if ch is not null then perform pg_advisory_xact_lock(hashtextextended(ch, 0)); end if;
  if op_name='refund' then
    select ref into k from public.trendy_stripe_receipts where charge=ch;
  end if;
  if k is not null then perform pg_advisory_xact_lock(hashtextextended(k, 0)); end if;
  insert into public.trendy_stripe_events(event_id,op,ref,charge,refunded,full_refund)
    values(p->>'event',op_name,k,ch,(p->>'amount')::bigint,(p->>'full')::boolean)
    on conflict do nothing;
  is_new := found;
  select * into r from public.trendy_stripe_receipts where ref=k for update;

  if op_name <> 'grant' then
    if not is_new or r.ref is null then return '{}'::jsonb; end if;
    if op_name='refund' and (r.charge<>ch or (p->>'full')::boolean is not true) then return '{}'::jsonb; end if;
    if op_name='pause' then
      update public.studio_subscriptions set status='paused'
        where contact=k and channel='stripe' and status='active';
    else
      update public.trendy_stripe_receipts set state='revoked', lease_until=null where ref=k;
      if r.kind='club' then
        update public.studio_subscriptions set status='cancelled' where contact=k and channel='stripe';
      else
        update public.pack_orders set status='revoked' where payment_ref=k and channel='stripe';
      end if;
    end if;
    return '{}'::jsonb;
  end if;

  if exists(select from public.trendy_stripe_events where ref=k and op='cancel')
    or exists(select from public.trendy_stripe_events where charge=ch and full_refund)
    then return '{}'::jsonb; end if;
  if r.ref is null then
    insert into public.trendy_stripe_receipts(ref,session_id,kind,product,price,charge,paid_until)
      values(k,p->>'session',p->>'kind',p->>'product',p->>'price',ch,expiry) returning * into r;
    if r.kind='club' then
      insert into public.studio_subscriptions(member_code,plan_id,buyer_email,contact,channel,renews_at)
        values(p->>'code',r.product,p->>'email',k,'stripe',expiry);
    else
      insert into public.pack_orders(pack_id,unlock_code,buyer_email,channel,payment_ref)
        values(r.product,p->>'code',p->>'email','stripe',k);
    end if;
  elsif r.session_id<>p->>'session' or r.product<>p->>'product' or r.kind<>p->>'kind' or r.price<>p->>'price' then
    raise exception 'Stripe receipt mismatch';
  elsif r.kind='club' and is_new and expiry>=r.paid_until then
    if expiry=r.paid_until and (ch<>r.charge or r.state='revoked') then return '{}'::jsonb; end if;
    update public.trendy_stripe_receipts set paid_until=expiry, charge=ch,
      state=case when sent_at is null then 'pending' else 'sent' end where ref=k returning * into r;
    update public.studio_subscriptions set renews_at=expiry,status='active'
      where channel='stripe' and contact=k;
  end if;

  if r.state<>'pending' or r.charge<>ch then return '{}'::jsonb; end if;
  if r.lease_until>now() then raise exception 'Stripe delivery already in progress'; end if;
  if r.kind='club' then
    select member_code,buyer_email into code,recipient from public.studio_subscriptions
      where contact=k and channel='stripe' and status='active' and renews_at>now();
  else
    select unlock_code,buyer_email into code,recipient from public.pack_orders
      where payment_ref=k and channel='stripe' and status='paid';
  end if;
  if code is null then return '{}'::jsonb; end if;
  update public.trendy_stripe_receipts set lease_until=now()+interval '30 seconds' where ref=k;
  return jsonb_build_object('send',true,'code',code,'email',recipient);
end $$;
revoke all on function public.trendy_sync_stripe(jsonb) from public,anon,authenticated;
grant execute on function public.trendy_sync_stripe(jsonb) to service_role;
commit;
