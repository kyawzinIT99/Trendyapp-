import { createClient } from 'jsr:@supabase/supabase-js@2';
import { createTranslateHandler } from './handler.js';

const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
// Supabase's new secret key comes first; the old variable name is only a fallback.
function readSecretKey() {
  try {
    const key = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default;
    if (key) return key;
  } catch { /* use the fallback */ }
  console.warn('SUPABASE_SECRET_KEYS has no default key; using the old variable name.');
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
}
const serviceRoleKey = readSecretKey();
const adminSecret = Deno.env.get('TRENDY_PACKS_ADMIN_SECRET') || Deno.env.get('PACK_ADMIN_SECRET') || Deno.env.get('ADMIN_SECRET') || '';
const geminiApiKey = Deno.env.get('GEMINI_API_VOICE') || '';
const reportWebhookUrl = Deno.env.get('TRANSLATE_REPORT_WEBHOOK_URL') || 'https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-translate-report';
const globalDailyLimitSeconds = Number(Deno.env.get('TRANSLATE_GLOBAL_DAILY_LIMIT_SECONDS') || 1800);

const db = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const store = {
  async getCredit(code) {
    const { data, error } = await db
      .from('studio_translate_credits')
      .select('*')
      .eq('code', code)
      .maybeSingle();
    if (error) throw error;
    return data;
  },
  async createCredit(row) {
    const { data, error } = await db
      .from('studio_translate_credits')
      .insert(row)
      .select()
      .single();
    if (error) throw error;
    return data;
  },
  async refillCredit(code, addSeconds) {
    const cur = await store.getCredit(code);
    if (!cur) return null;
    const { data, error } = await db
      .from('studio_translate_credits')
      .update({
        total_seconds: cur.total_seconds + addSeconds,
        status: 'active',
        updated_at: new Date().toISOString(),
      })
      .eq('code', code)
      .select()
      .single();
    if (error) throw error;
    return data;
  },
  async addUsedSeconds(code, deltaSeconds) {
    const cur = await store.getCredit(code);
    const nextUsed = Math.max(0, Math.min(cur.total_seconds, cur.used_seconds + deltaSeconds));
    const { data, error } = await db
      .from('studio_translate_credits')
      .update({ used_seconds: nextUsed, updated_at: new Date().toISOString() })
      .eq('code', code)
      .select()
      .single();
    if (error) throw error;
    return data;
  },
  async getDailyUsage(bucket, usageDate) {
    const { data } = await db
      .from('studio_translate_daily_usage')
      .select('used_seconds')
      .eq('bucket', bucket)
      .eq('usage_date', usageDate)
      .maybeSingle();
    return Number(data?.used_seconds || 0);
  },
  async bumpDailyUsage(bucket, usageDate, deltaSeconds) {
    const cur = await store.getDailyUsage(bucket, usageDate);
    await db
      .from('studio_translate_daily_usage')
      .upsert({
        bucket,
        usage_date: usageDate,
        used_seconds: Math.max(0, cur + deltaSeconds),
        updated_at: new Date().toISOString(),
      });
  },
  async claimRefund(code, nonce, usageDate, refundSeconds) {
    const { data, error } = await db.rpc('claim_translate_session_refund', {
      p_code: code,
      p_nonce: nonce,
      p_usage_date: usageDate,
      p_refund_seconds: refundSeconds,
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) return { applied: false, credit: await store.getCredit(code) };
    return {
      applied: Boolean(row.applied),
      credit: {
        code: row.code,
        label: row.label,
        total_seconds: row.total_seconds,
        used_seconds: row.used_seconds,
        status: row.status,
        expires_at: row.expires_at,
      },
    };
  },
};

const handler = createTranslateHandler({
  store,
  adminSecret,
  geminiApiKey,
  globalDailyLimitSeconds,
  onSessionReport: (payload) => {
    if (!reportWebhookUrl) return;
    const req = fetch(reportWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
    if (typeof EdgeRuntime !== 'undefined' && typeof EdgeRuntime.waitUntil === 'function') {
      EdgeRuntime.waitUntil(req);
    }
  },
});

Deno.serve(handler);
