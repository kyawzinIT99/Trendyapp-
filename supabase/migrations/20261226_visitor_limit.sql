-- Counts recent requests per visitor so the payment server can slow down floods.
-- Holds only scrambled addresses, and old rows are cleared after an hour.
create table if not exists public.trendy_visitor_hits (
  bucket text not null check (length(bucket) <= 80),
  window_start bigint not null,
  hits integer not null default 1,
  primary key (bucket, window_start)
);
create index if not exists trendy_visitor_hits_window on public.trendy_visitor_hits (window_start);

alter table public.trendy_visitor_hits enable row level security;
revoke all on table public.trendy_visitor_hits from public, anon, authenticated;

create or replace function public.trendy_count_visitor(p_bucket text, p_window bigint)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hits integer;
begin
  if random() < 0.01 then
    delete from public.trendy_visitor_hits where window_start < p_window - 3600;
  end if;
  insert into public.trendy_visitor_hits as h (bucket, window_start)
  values (p_bucket, p_window)
  on conflict (bucket, window_start) do update set hits = h.hits + 1
  returning h.hits into v_hits;
  return v_hits;
end;
$$;

revoke all on function public.trendy_count_visitor(text, bigint) from public, anon, authenticated;
grant execute on function public.trendy_count_visitor(text, bigint) to service_role;
