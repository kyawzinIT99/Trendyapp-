import { createCardEventsHandler } from './handler.js';

const url = (Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, '');
// Supabase's new secret key comes first; the old variable name is only a fallback.
function readSecretKey() {
  try {
    const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default;
    if (key) return key;
  } catch { /* use the fallback */ }
  console.warn('SUPABASE_SECRET_KEYS has no default key; using the old variable name.');
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}
const key = readSecretKey();

async function table(query: string, init: RequestInit = {}) {
  const res = await fetch(`${url}/rest/v1/trendy_card_events${query}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (!res.ok) throw new Error(`Database ${res.status}`);
  return res;
}

const store = {
  list: async () => (await table('?select=id,code,data,removed&order=updated_at.asc&limit=30')).json(),
  put: async (row: Record<string, unknown>) => {
    await table('?on_conflict=id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ ...row, updated_at: new Date().toISOString() }),
    });
  },
};

Deno.serve(createCardEventsHandler({ store, adminSecret: Deno.env.get('TRENDY_PACKS_ADMIN_SECRET') || '' }));
