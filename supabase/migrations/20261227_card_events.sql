-- Celebrations the owner adds or changes for trendyshop.app/card.
-- Only the trendy-card-events server reads and writes this table.
create table if not exists public.trendy_card_events (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  code text not null unique check (code ~ '^[a-z]$'),
  data jsonb not null,
  removed boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.trendy_card_events enable row level security;
revoke all on table public.trendy_card_events from public, anon, authenticated;
grant select, insert, update on table public.trendy_card_events to service_role;
