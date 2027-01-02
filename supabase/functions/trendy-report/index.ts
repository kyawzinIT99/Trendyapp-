import { createReportHandler } from './handler.js';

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

async function rest(path: string, init: RequestInit = {}) {
  const res = await fetch(`${url}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`Database ${res.status}`);
  return res;
}

const store = {
  add: async (action: string) => { await rest('rpc/trendy_count_action', { method: 'POST', body: JSON.stringify({ p_action: action }) }); },
  since: async (day: string) => (await rest(`trendy_action_counts?select=day,action,n&day=gte.${day}&order=day.asc&limit=1000`)).json(),
  first: async () => (await (await rest('trendy_action_counts?select=day&order=day.asc&limit=1')).json())[0]?.day || null,
};

Deno.serve(createReportHandler({ store, adminSecret: Deno.env.get('TRENDY_PACKS_ADMIN_SECRET') || '' }));
