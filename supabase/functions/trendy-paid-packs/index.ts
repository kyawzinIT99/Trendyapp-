import { createPaidPacksHandler } from './handler.js';

const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').replace(/\/+$/, '');
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
// TRENDY_STRIPE_MODE picks one mode, and neither mode falls back to the other's key.
// Anything missing or malformed leaves only Stripe off.
function stripePaymentsConfig() {
  const mode = Deno.env.get('TRENDY_STRIPE_MODE');
  if (mode !== 'sandbox' && mode !== 'live') return null;
  const live = mode === 'live';
  try {
    const prices = JSON.parse(Deno.env.get(live ? 'STRIPE_LIVE_PRICES' : 'STRIPE_TEST_PRICES') || '{}');
    // Both modes use the same n8n workflow; each message says whether it is a test.
    const url = new URL(Deno.env.get('TRENDY_TEST_DELIVERY_URL') || '');
    const token = Deno.env.get('TRENDY_TEST_DELIVERY_TOKEN');
    if (!token || url.protocol !== 'https:' || !Object.keys(prices).length) return null;
    return {
      live,
      liveCheckout: live && Deno.env.get('TRENDY_LIVE_CHECKOUT') === 'on',
      key: Deno.env.get(live ? 'STRIPE_SECRET_KEY' : 'STRIPE_TEST_SECRET_KEY'),
      secret: Deno.env.get(live ? 'STRIPE_LIVE_WEBHOOK_SECRET' : 'STRIPE_TEST_WEBHOOK_SECRET'),
      prices,
      async deliver(payload: { idempotencyKey: string }) {
        const res = await fetch(url, {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(6000),
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json',
            'Idempotency-Key': payload.idempotencyKey },
          body: JSON.stringify(payload),
        });
        const ack = res.ok && await res.json();
        if (!ack?.accepted || ack.idempotencyKey !== payload.idempotencyKey) throw new Error('Delivery pending');
      },
    };
  } catch { return null; }
}
// Gift codes use their own n8n workflow, next to the paid one and behind the same token.
async function sendGiftEmail(payload: { idempotencyKey: string }) {
  const url = new URL('trendy-gift-code', Deno.env.get('TRENDY_TEST_DELIVERY_URL') || '');
  const token = Deno.env.get('TRENDY_TEST_DELIVERY_TOKEN');
  if (!token || url.protocol !== 'https:') throw new Error('Gift email is not configured');
  const res = await fetch(url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const ack = res.ok && await res.json();
  if (!ack?.accepted || ack.idempotencyKey !== payload.idempotencyKey) throw new Error('Gift email not confirmed');
}
const adminSecret = Deno.env.get('TRENDY_PACKS_ADMIN_SECRET') || '';
const clubGroupCodes = (Deno.env.get('TRENDY_CLUB_GROUP_CODES') || '')
  .split(',').map((code) => code.trim().toUpperCase()).filter(Boolean);
const geminiApiKey = Deno.env.get('GEMINI_API_VOICE') || '';
const rawVoiceGlobalLimit = Deno.env.get('VOICE_GLOBAL_DAILY_LIMIT');
const voiceGlobalDailyLimit = rawVoiceGlobalLimit !== undefined && rawVoiceGlobalLimit !== ''
  ? Math.max(0, Number(rawVoiceGlobalLimit) || 0)
  : 20;
const launchMilestoneWebhookUrl = Deno.env.get('LAUNCH_MILESTONE_WEBHOOK_URL') || 'https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-launch-milestone';

function restHeaders(extra = {}) {
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
    ...extra,
  };
}

async function restFetch(path, init = {}) {
  const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers: restHeaders(init.headers),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Supabase REST error ${res.status}: ${detail.slice(0, 180)}`);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const store = {
  async countVisitor(bucket, windowStart) {
    return restFetch('rpc/trendy_count_visitor', {
      method: 'POST', body: JSON.stringify({ p_bucket: bucket, p_window: windowStart }),
    });
  },
  async syncStripe(payload) {
    return restFetch('rpc/trendy_sync_stripe', {
      method: 'POST', body: JSON.stringify({ p: payload }),
    });
  },
  async stripeReceipt(sessionId) {
    const rows = await restFetch('trendy_stripe_receipts?select=state,product,charge&session_id=eq.' + encodeURIComponent(sessionId));
    return rows?.[0];
  },
  async listStripeReceipts() {
    return restFetch('trendy_stripe_receipts?select=session_id,state&session_id=like.cs_live_*&limit=1000');
  },
  async listStripeOrders() {
    return restFetch('pack_orders?select=payment_ref,download_count&channel=eq.stripe&order=created_at.desc&limit=1000');
  },
  async listActivePacks() {
    return restFetch('paid_packs?select=id,title_en,title_my,summary_en,summary_my,price_aud_cents,price_thb,price_mmk,page_count,cover_path,active,sort_order&active=eq.true&order=sort_order.asc');
  },

  async listActivePacksWithStorage() {
    return restFetch('paid_packs?select=id,title_en,title_my,summary_en,summary_my,price_aud_cents,price_thb,price_mmk,page_count,cover_path,storage_path,active,sort_order&active=eq.true&order=sort_order.asc');
  },

  async getPackById(packId) {
    const rows = await restFetch(
      `paid_packs?select=id,title_en,title_my,summary_en,summary_my,price_aud_cents,price_thb,price_mmk,page_count,cover_path,storage_path,active,sort_order&id=eq.${encodeURIComponent(packId)}&limit=1`,
    );
    return rows?.[0] || null;
  },

  async findOrderByCode(unlockCode) {
    const rows = await restFetch(
      `pack_orders?select=*&unlock_code=eq.${encodeURIComponent(unlockCode)}&limit=1`,
    );
    return rows?.[0] || null;
  },

  async findOrderByPaymentRef(paymentRef) {
    const rows = await restFetch(
      `pack_orders?select=*&payment_ref=eq.${encodeURIComponent(paymentRef)}&limit=1`,
    );
    return rows?.[0] || null;
  },

  async createOrder(order) {
    const rows = await restFetch('pack_orders', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(order),
    });
    return rows?.[0] || order;
  },

  async markOrderDownloaded(orderId, nextCount, downloadedAt) {
    await restFetch(`pack_orders?id=eq.${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        download_count: nextCount,
        last_downloaded_at: downloadedAt,
      }),
    });
  },

  async findSubscriptionByCode(memberCode) {
    const rows = await restFetch(
      `studio_subscriptions?select=*&member_code=eq.${encodeURIComponent(memberCode)}&limit=1`,
    );
    return rows?.[0] || null;
  },

  async findSubscriptionByContact(contact) {
    const rows = await restFetch(
      `studio_subscriptions?select=*&contact=eq.${encodeURIComponent(contact)}&limit=1`,
    );
    return rows?.[0] || null;
  },

  async createSubscription(subscription) {
    const rows = await restFetch('studio_subscriptions', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(subscription),
    });
    return rows?.[0] || subscription;
  },

  async markSubscriptionUnlocked(subscriptionId, unlockedAt) {
    await restFetch(`studio_subscriptions?id=eq.${encodeURIComponent(subscriptionId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        last_unlocked_at: unlockedAt,
      }),
    });
  },

  async listSubscriptions(limit = 100) {
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));
    return restFetch(`studio_subscriptions?select=*&order=created_at.desc&limit=${safeLimit}`);
  },

  async updateSubscriptionStatus(subscriptionId, status) {
    const rows = await restFetch(
      `studio_subscriptions?channel=neq.stripe&id=eq.${encodeURIComponent(subscriptionId)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ status }),
      },
    );
    return rows?.[0] || null;
  },

  async listSubscriptionDevices(memberCode) {
    return restFetch(
      `studio_subscription_devices?select=device_id,device_label,last_seen_at&member_code=eq.${encodeURIComponent(memberCode)}&order=created_at.asc`,
    );
  },

  async upsertSubscriptionDevice(memberCode, deviceId, deviceLabel, lastSeenAt) {
    await restFetch('studio_subscription_devices?on_conflict=member_code,device_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        member_code: memberCode,
        device_id: deviceId,
        device_label: deviceLabel || '',
        last_seen_at: lastSeenAt,
      }),
    });
  },

  // Returns the places in use, or -1 when the organization's code is full.
  async joinOrganizationCode(memberCode, deviceId, deviceLabel) {
    const used = await restFetch('rpc/trendy_join_club', {
      method: 'POST', body: JSON.stringify({ p_code: memberCode, p_device: deviceId, p_label: deviceLabel || '' }),
    });
    if (!Number.isInteger(used)) throw new Error('Organization code check failed');
    return used;
  },

  async countOrganizationPlaces(memberCodes) {
    const rows = await restFetch('rpc/trendy_club_places', { method: 'POST', body: JSON.stringify({ p_codes: memberCodes }) });
    return new Map((rows || []).map((row) => [row.member_code, Number(row.used)]));
  },

  async clearSubscriptionDevices(memberCode) {
    await restFetch(
      `studio_subscription_devices?member_code=eq.${encodeURIComponent(memberCode)}`,
      {
        method: 'DELETE',
        headers: { Prefer: 'return=minimal' },
      },
    );
  },

  async getVoiceUsage(memberCode, usageDate) {
    const rows = await restFetch(
      `studio_voice_usage?select=sessions_used,seconds_budgeted&member_code=eq.${encodeURIComponent(memberCode)}&usage_date=eq.${encodeURIComponent(usageDate)}&limit=1`,
    );
    return rows?.[0] || null;
  },

  async bumpVoiceUsage(memberCode, usageDate, sessionsUsed, secondsBudgeted) {
    await restFetch('studio_voice_usage', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        member_code: memberCode,
        usage_date: usageDate,
        sessions_used: Number(sessionsUsed || 1),
        seconds_budgeted: Number(secondsBudgeted || 180),
        updated_at: new Date().toISOString(),
      }),
    });
  },

  async getAppSetting(key) {
    const rows = await restFetch(
      `studio_app_settings?select=key,enabled,days&key=eq.${encodeURIComponent(key)}&limit=1`,
    );
    return rows?.[0] || null;
  },

  async findLaunchPass(deviceHash) {
    const rows = await restFetch(
      `studio_launch_passes?select=device_id,platform,started_at,expires_at,status,open_count,last_seen_at&device_id=eq.${encodeURIComponent(deviceHash)}&limit=1`,
    );
    return rows?.[0] || null;
  },

  async touchLaunchPass(deviceHash, lastSeenAt, openCount) {
    await restFetch(`studio_launch_passes?device_id=eq.${encodeURIComponent(deviceHash)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        last_seen_at: lastSeenAt,
        open_count: Math.max(1, Number(openCount || 1)),
      }),
    });
  },

  async checkLaunchMilestone() {
    const rows = await restFetch('rpc/check_launch_pass_milestone', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    return Array.isArray(rows) ? (rows[0] || null) : rows;
  },

  async createLaunchPass(row) {
    const rows = await restFetch('studio_launch_passes', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
      body: JSON.stringify(row),
    });
    return rows?.[0] || null;
  },

  async createFeedback(feedback) {
    const rows = await restFetch('studio_feedback', {
      method: 'POST',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(feedback),
    });
    return rows?.[0] || feedback;
  },

  async createSignedDownloadUrl(storagePath, expiresIn) {
    const cleanPath = String(storagePath || '').replace(/^\/+/, '');
    const encoded = cleanPath.split('/').map(encodeURIComponent).join('/');
    const res = await fetch(`${supabaseUrl}/storage/v1/object/sign/paid-packs/${encoded}`, {
      method: 'POST',
      headers: restHeaders(),
      body: JSON.stringify({ expiresIn }),
    });
    if (!res.ok) {
      throw new Error(`Storage sign failed (${res.status}).`);
    }
    const data = await res.json();
    const raw = data?.signedURL || data?.signedUrl || '';
    if (!raw) throw new Error('Storage did not return a signed URL.');
    if (/^https?:\/\//i.test(raw)) return raw;
    if (raw.startsWith('/storage/v1/')) return `${supabaseUrl}${raw}`;
    return `${supabaseUrl}/storage/v1${raw.startsWith('/') ? raw : `/${raw}`}`;
  },

  async bumpMetric(field, metricDate) {
    if (field !== 'catalog_views' && field !== 'pack_unlocks') return;
    const rows = await restFetch(
      `studio_daily_metrics?select=*&metric_date=eq.${encodeURIComponent(metricDate)}&limit=1`,
    );
    const existing = rows?.[0];
    if (!existing) {
      await restFetch('studio_daily_metrics', {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({
          metric_date: metricDate,
          catalog_views: field === 'catalog_views' ? 1 : 0,
          pack_unlocks: field === 'pack_unlocks' ? 1 : 0,
          updated_at: new Date().toISOString(),
        }),
      });
      return;
    }
    await restFetch(`studio_daily_metrics?metric_date=eq.${encodeURIComponent(metricDate)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        [field]: Number(existing[field] || 0) + 1,
        updated_at: new Date().toISOString(),
      }),
    });
  },
};

Deno.serve(createPaidPacksHandler({
  store,
  adminSecret,
  clubGroupCodes,
  stripeConfig: stripePaymentsConfig(),
  sendGiftEmail,
  geminiApiKey,
  voiceGlobalDailyLimit,
  onLaunchMilestone: (payload) => {
    if (!launchMilestoneWebhookUrl) return;
    const req = fetch(launchMilestoneWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => {});
    if (typeof EdgeRuntime !== 'undefined' && typeof EdgeRuntime.waitUntil === 'function') {
      EdgeRuntime.waitUntil(req);
    }
  },
}));
