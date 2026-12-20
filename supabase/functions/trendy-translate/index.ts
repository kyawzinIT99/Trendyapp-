import { createClient } from 'jsr:@supabase/supabase-js@2';
import { createTranslateHandler } from './handler.js';

const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const adminSecret = Deno.env.get('TRENDY_PACKS_ADMIN_SECRET') || Deno.env.get('PACK_ADMIN_SECRET') || Deno.env.get('ADMIN_SECRET') || '';
const geminiApiKey = Deno.env.get('GEMINI_API_VOICE') || '';
const globalDailyLimitSeconds = Number(Deno.env.get('TRANSLATE_GLOBAL_DAILY_LIMIT_SECONDS') || 1800);

const db = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const store = {
  async getSubscription(memberCode) {
    const { data, error } = await db
      .from('studio_subscriptions')
      .select('member_code,status,renews_at')
      .eq('member_code', memberCode)
      .maybeSingle();
    if (error) throw error;
    return data;
  },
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
    const nextUsed = Math.min(cur.total_seconds, cur.used_seconds + deltaSeconds);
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
        used_seconds: cur + deltaSeconds,
        updated_at: new Date().toISOString(),
      });
  },
};

const handler = createTranslateHandler({
  store,
  adminSecret,
  geminiApiKey,
  globalDailyLimitSeconds,
});

Deno.serve(handler);
