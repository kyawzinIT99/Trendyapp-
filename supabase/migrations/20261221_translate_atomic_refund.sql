-- Atomic single-transaction session refund RPC for Trendy Live Translate AI.
-- Prevents concurrent duplicate refunds on the same signed session nonce.
-- Strictly restricted to service_role (called only by the trendy-translate Edge Function).

create or replace function public.claim_translate_session_refund(
  p_code text,
  p_nonce text,
  p_usage_date date,
  p_refund_seconds integer
)
returns table (
  applied boolean,
  code text,
  label text,
  total_seconds integer,
  used_seconds integer,
  status text,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_marker_bucket text := 'sess:' || p_nonce;
  v_inserted integer := 0;
  v_refund integer := greatest(0, coalesce(p_refund_seconds, 0));
  v_credit public.studio_translate_credits%rowtype;
begin
  -- Atomically claim this session nonce; a second concurrent call gets 0 inserted rows.
  insert into public.studio_translate_daily_usage (bucket, usage_date, used_seconds, sessions, updated_at)
  values (v_marker_bucket, p_usage_date, 1, 1, now())
  on conflict (bucket, usage_date) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted = 0 then
    select * into v_credit
    from public.studio_translate_credits c
    where c.code = p_code;

    return query
    select false, v_credit.code, v_credit.label, v_credit.total_seconds,
           v_credit.used_seconds, v_credit.status, v_credit.expires_at;
    return;
  end if;

  if v_refund > 0 then
    update public.studio_translate_credits c
    set used_seconds = greatest(0, c.used_seconds - v_refund),
        updated_at = now()
    where c.code = p_code
    returning * into v_credit;

    update public.studio_translate_daily_usage d
    set used_seconds = greatest(0, d.used_seconds - v_refund),
        updated_at = now()
    where d.bucket in ('__GLOBAL__', p_code)
      and d.usage_date = p_usage_date;
  else
    select * into v_credit
    from public.studio_translate_credits c
    where c.code = p_code;
  end if;

  return query
  select true, v_credit.code, v_credit.label, v_credit.total_seconds,
         v_credit.used_seconds, v_credit.status, v_credit.expires_at;
end;
$$;

revoke all on function public.claim_translate_session_refund(text, text, date, integer) from public, anon, authenticated;
grant execute on function public.claim_translate_session_refund(text, text, date, integer) to service_role;
