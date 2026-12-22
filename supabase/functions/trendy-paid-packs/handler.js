const DEFAULT_ALLOWED_ORIGINS = [
  'https://trendyshop.app',
  'https://www.trendyshop.app',
  'https://kyawzinit99.github.io',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost:5173',
  'http://127.0.0.1:4175',
];

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const MAX_BODY_BYTES = 16 * 1024;
const ALLOWED_CHANNELS = new Set(['manual', 'stripe', 'telegram', 'qr']);
const ALLOWED_SUB_STATUSES = new Set(['active', 'paused', 'cancelled']);
const ALLOWED_CLUB_PLANS = new Map([
  ['club-monthly', 30],
  ['club-yearly', 365],
]);
const CLUB_MAX_DEVICES = 3;
const ALLOWED_VOICE_FEATURES = new Set(['birthday_helper', 'story_buddy']);
const VOICE_MAX_SESSION_SECONDS = 180;
const VOICE_SILENCE_TIMEOUT_SECONDS = 25;
const VOICE_DAILY_SESSION_LIMIT = 2;
const VOICE_GLOBAL_DAILY_LIMIT = 20;
const VOICE_GLOBAL_BUCKET = '__GLOBAL__';
const VOICE_MODEL = 'models/gemini-2.5-flash-native-audio-latest';
const ALLOWED_FEEDBACK_SERVICES = new Set([
  'club_subscription',
  'birthday_card',
  'story_books',
  'painting',
  'paid_pack',
]);
const SIGNED_URL_TTL_SECONDS = 300;

export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const encoder = new TextEncoder();
  const ab = encoder.encode(a);
  const bb = encoder.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i += 1) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

function generatePrefixedCode(prefix, randomBytesFn = defaultRandomBytes) {
  const bytes = randomBytesFn(8);
  let part1 = '';
  let part2 = '';
  for (let i = 0; i < 4; i += 1) {
    part1 += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    part2 += CODE_ALPHABET[bytes[i + 4] % CODE_ALPHABET.length];
  }
  return `${prefix}-${part1}-${part2}`;
}

export function generateUnlockCode(randomBytesFn = defaultRandomBytes) {
  return generatePrefixedCode('TRN', randomBytesFn);
}

export function generateClubCode(randomBytesFn = defaultRandomBytes) {
  return generatePrefixedCode('CLUB', randomBytesFn);
}

function defaultRandomBytes(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}

function cleanText(value, maxLen) {
  return typeof value === 'string' ? value.trim().slice(0, maxLen) : '';
}

function normalizeUnlockCode(value) {
  return cleanText(value, 40).toUpperCase().replace(/\s+/g, '');
}

export function sanitizePack(row) {
  if (!row || typeof row !== 'object') return null;
  return {
    id: String(row.id || ''),
    title_en: String(row.title_en || ''),
    title_my: String(row.title_my || ''),
    summary_en: String(row.summary_en || ''),
    summary_my: String(row.summary_my || ''),
    price_aud_cents: Number(row.price_aud_cents ?? 0),
    price_thb: Number(row.price_thb ?? 0),
    price_mmk: Number(row.price_mmk ?? 0),
    page_count: Number(row.page_count ?? 0),
    cover_path: String(row.cover_path || ''),
    stripe_payment_link: String(row.stripe_payment_link || ''),
    active: Boolean(row.active),
    sort_order: Number(row.sort_order ?? 0),
  };
}

async function readJsonBody(request) {
  if (!request.body) throw new RequestError(400, 'Missing request body.');
  const declaredLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    throw new RequestError(413, 'Request body is too large.');
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let raw = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new RequestError(413, 'Request body is too large.');
      }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new RequestError(400, 'Request body must be a JSON object.');
    }
    return parsed;
  } catch (err) {
    if (err instanceof RequestError) throw err;
    throw new RequestError(400, 'Invalid JSON body.');
  } finally {
    reader.releaseLock();
  }
}

async function hashDeviceId(rawId) {
  const bytes = new TextEncoder().encode(`trendy-launch:${String(rawId || '').trim()}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function createPaidPacksHandler({
  store,
  allowedOrigins = DEFAULT_ALLOWED_ORIGINS,
  adminSecret = '',
  stripeSecretKey = '',
  geminiApiKey = '',
  voiceGlobalDailyLimit = VOICE_GLOBAL_DAILY_LIMIT,
  onLaunchMilestone = null,
  fetchFn = fetch,
  now = () => new Date(),
  randomBytesFn = defaultRandomBytes,
}) {
  if (!store) throw new Error('store is required');
  const originSet = new Set(allowedOrigins);

  function buildHeaders(origin) {
    const allowedOrigin = origin && originSet.has(origin) ? origin : allowedOrigins[0];
    return {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': allowedOrigin,
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, x-trendy-admin-secret',
      'Cache-Control': 'no-store',
      Vary: 'Origin',
    };
  }

  function json(status, payload, origin) {
    return new Response(JSON.stringify(payload), {
      status,
      headers: buildHeaders(origin),
    });
  }

  function assertAdminSecret(request) {
    if (!adminSecret) {
      throw new RequestError(503, 'Admin issuing secret is not configured.');
    }
    const provided = request.headers.get('x-trendy-admin-secret') || '';
    if (!timingSafeEqualStr(provided, adminSecret)) {
      throw new RequestError(401, 'Unauthorized admin request.');
    }
  }

  async function safeBumpMetric(field) {
    if (typeof store.bumpMetric !== 'function') return;
    try {
      await store.bumpMetric(field, now().toISOString().slice(0, 10));
    } catch {
      // Non-blocking keep-alive counter
    }
  }

  async function handleCatalog(origin) {
    const packs = await store.listActivePacks();
    await safeBumpMetric('catalog_views');
    return json(200, { packs: packs.map(sanitizePack) }, origin);
  }

  async function handleClubRedeem(code, origin, deviceId = '', deviceLabel = '') {
    if (typeof store.findSubscriptionByCode !== 'function') {
      throw new RequestError(501, 'Club subscriptions are not configured on this server.');
    }
    const sub = await store.findSubscriptionByCode(code);
    if (!sub) {
      throw new RequestError(404, 'Invalid Club membership code.');
    }
    if (sub.status !== 'active') {
      throw new RequestError(403, 'This Club membership is paused or cancelled.');
    }
    if (!sub.renews_at || new Date(sub.renews_at).getTime() <= now().getTime()) {
      throw new RequestError(403, 'This Club membership has expired. Renew on Telegram to continue.');
    }

    const codeMaxDevices = code === 'CLUB-GIRL-2027' ? 10 : CLUB_MAX_DEVICES;
    let devicesUsed = null;
    if (deviceId && typeof store.listSubscriptionDevices === 'function' && typeof store.upsertSubscriptionDevice === 'function') {
      const devices = (await store.listSubscriptionDevices(code)) || [];
      const existing = devices.find((d) => String(d.device_id) === deviceId);
      if (!existing && devices.length >= codeMaxDevices) {
        throw new RequestError(
          403,
          `This CLUB- VIP code has reached its ${codeMaxDevices}-device limit. Contact Trendy on Telegram or WhatsApp to reset devices.`,
        );
      }
      await store.upsertSubscriptionDevice(code, deviceId, deviceLabel, now().toISOString());
      devicesUsed = existing ? devices.length : devices.length + 1;
    }

    const activePacks = typeof store.listActivePacksWithStorage === 'function'
      ? await store.listActivePacksWithStorage()
      : [];
    const signedPacks = [];
    for (const pack of activePacks) {
      if (!pack?.active || !pack?.storage_path) continue;
      try {
        const downloadUrl = await store.createSignedDownloadUrl(pack.storage_path, SIGNED_URL_TTL_SECONDS);
        signedPacks.push({
          pack: sanitizePack(pack),
          downloadUrl,
        });
      } catch {
        // Keep CLUB- VIP unlock working for all apps even if an optional PDF isn't uploaded yet.
      }
    }

    if (typeof store.markSubscriptionUnlocked === 'function') {
      await store.markSubscriptionUnlocked(sub.id, now().toISOString());
    }
    await safeBumpMetric('pack_unlocks');

    return json(
      200,
      {
        membership: {
          planId: sub.plan_id,
          memberName: String(sub.member_name || ''),
          renewsAt: sub.renews_at,
          status: sub.status,
          ...(devicesUsed !== null ? { devicesUsed, maxDevices: codeMaxDevices } : {}),
        },
        expiresIn: SIGNED_URL_TTL_SECONDS,
        packs: signedPacks,
      },
      origin,
    );
  }

  async function handleRedeem(body, origin) {
    const code = normalizeUnlockCode(body.unlockCode);
    if (!code || code.length < 6) {
      throw new RequestError(400, 'Enter a valid TRN or CLUB code.');
    }

    if (code.startsWith('CLUB-')) {
      const deviceId = cleanText(body.deviceId, 80);
      const deviceLabel = cleanText(body.deviceLabel, 40);
      return handleClubRedeem(code, origin, deviceId, deviceLabel);
    }

    const order = await store.findOrderByCode(code);
    if (!order) {
      throw new RequestError(404, 'Invalid unlock code.');
    }
    if (order.status !== 'paid') {
      throw new RequestError(403, 'This unlock code is no longer active.');
    }
    if (order.expires_at && new Date(order.expires_at).getTime() <= now().getTime()) {
      throw new RequestError(403, 'This unlock code has expired.');
    }
    if (order.download_count >= order.max_downloads) {
      throw new RequestError(403, 'Download limit reached for this unlock code.');
    }

    const pack = await store.getPackById(order.pack_id);
    if (!pack || !pack.active || !pack.storage_path) {
      throw new RequestError(404, 'This pack is currently unavailable.');
    }

    const downloadUrl = await store.createSignedDownloadUrl(pack.storage_path, SIGNED_URL_TTL_SECONDS);
    const nextCount = order.download_count + 1;
    await store.markOrderDownloaded(order.id, nextCount, now().toISOString());
    await safeBumpMetric('pack_unlocks');

    return json(
      200,
      {
        pack: sanitizePack(pack),
        downloadUrl,
        expiresIn: SIGNED_URL_TTL_SECONDS,
        remainingDownloads: Math.max(0, order.max_downloads - nextCount),
      },
      origin,
    );
  }

  async function handleVerifyStripe(body, origin) {
    const sessionId = cleanText(body.sessionId, 160);
    if (!/^cs_[a-zA-Z0-9_]{8,140}$/.test(sessionId)) {
      throw new RequestError(400, 'Invalid Stripe Checkout session ID.');
    }
    if (!stripeSecretKey) {
      throw new RequestError(503, 'Stripe verification is not configured on this server.');
    }

    const stripeRes = await fetchFn(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${stripeSecretKey}`,
        },
      },
    );
    if (!stripeRes.ok) {
      throw new RequestError(400, 'Could not verify Stripe checkout session.');
    }

    const session = await stripeRes.json();
    if (session.payment_status !== 'paid') {
      throw new RequestError(402, 'Stripe payment is not completed yet.');
    }

    const planId = cleanText(session?.metadata?.plan_id, 32) || cleanText(body.planId, 32);
    if (ALLOWED_CLUB_PLANS.has(planId)) {
      const paymentRef = cleanText(session.id, 140);
      if (typeof store.findSubscriptionByContact === 'function') {
        const existingSub = await store.findSubscriptionByContact(paymentRef);
        if (existingSub) {
          return json(
            200,
            {
              ok: true,
              membership: {
                memberCode: existingSub.member_code,
                planId: existingSub.plan_id,
                memberName: existingSub.member_name,
                renewsAt: existingSub.renews_at,
                status: existingSub.status,
              },
              memberCode: existingSub.member_code,
            },
            origin,
          );
        }
      }
      if (typeof store.createSubscription !== 'function') {
        throw new RequestError(501, 'Subscription store is not configured.');
      }
      const durationDays = ALLOWED_CLUB_PLANS.get(planId);
      const startedAt = now();
      const renewsAt = new Date(startedAt.getTime() + durationDays * 86400000).toISOString();
      const sub = await store.createSubscription({
        member_code: generateClubCode(randomBytesFn),
        plan_id: planId,
        member_name: cleanText(session?.customer_details?.name, 80),
        buyer_email: cleanText(session?.customer_details?.email, 254).toLowerCase(),
        contact: paymentRef,
        channel: 'stripe',
        status: 'active',
        started_at: startedAt.toISOString(),
        renews_at: renewsAt,
        last_unlocked_at: startedAt.toISOString(),
      });
      await safeBumpMetric('pack_unlocks');
      return json(
        200,
        {
          ok: true,
          membership: {
            memberCode: sub.member_code,
            planId: sub.plan_id,
            memberName: sub.member_name,
            renewsAt: sub.renews_at,
            status: sub.status,
          },
          memberCode: sub.member_code,
        },
        origin,
      );
    }

    const requestedPackId = cleanText(body.packId, 80);
    const resolvedPackId = cleanText(session?.metadata?.pack_id, 80) || requestedPackId;
    if (!resolvedPackId) {
      throw new RequestError(400, 'Unable to match checkout session to a paid pack.');
    }

    const pack = await store.getPackById(resolvedPackId);
    if (!pack || !pack.active || !pack.storage_path) {
      throw new RequestError(404, 'Purchased pack could not be found.');
    }

    let order = await store.findOrderByPaymentRef(session.id);
    let nextCount;
    if (!order) {
      order = await store.createOrder({
        pack_id: pack.id,
        unlock_code: generateUnlockCode(randomBytesFn),
        buyer_email: cleanText(session?.customer_details?.email, 254).toLowerCase(),
        channel: 'stripe',
        payment_ref: session.id,
        status: 'paid',
        download_count: 1,
        max_downloads: 15,
        expires_at: null,
        last_downloaded_at: now().toISOString(),
      });
      nextCount = order.download_count;
      await safeBumpMetric('pack_unlocks');
    } else {
      if (order.status !== 'paid') {
        throw new RequestError(403, 'This order has been revoked.');
      }
      if (order.download_count >= order.max_downloads) {
        throw new RequestError(403, 'Download limit reached for this order.');
      }
      nextCount = order.download_count + 1;
      await store.markOrderDownloaded(order.id, nextCount, now().toISOString());
    }

    const downloadUrl = await store.createSignedDownloadUrl(pack.storage_path, SIGNED_URL_TTL_SECONDS);
    return json(
      200,
      {
        pack: sanitizePack(pack),
        unlockCode: order.unlock_code,
        downloadUrl,
        expiresIn: SIGNED_URL_TTL_SECONDS,
        remainingDownloads: Math.max(0, order.max_downloads - nextCount),
      },
      origin,
    );
  }

  async function handleAdminIssue(request, body, origin) {
    assertAdminSecret(request);

    const packId = cleanText(body.packId, 80);
    if (!packId) throw new RequestError(400, 'packId is required.');
    const pack = await store.getPackById(packId);
    if (!pack || !pack.active) {
      throw new RequestError(404, 'Active pack not found.');
    }

    const rawChannel = cleanText(body.channel, 20) || 'manual';
    const channel = ALLOWED_CHANNELS.has(rawChannel) ? rawChannel : 'manual';
    const maxDownloadsRaw = Number(body.maxDownloads ?? 15);
    const maxDownloads = Number.isInteger(maxDownloadsRaw) && maxDownloadsRaw > 0 && maxDownloadsRaw <= 100
      ? maxDownloadsRaw
      : 15;
    const expiresDaysRaw = body.expiresDays == null ? null : Number(body.expiresDays);
    const expiresAt = Number.isFinite(expiresDaysRaw) && expiresDaysRaw > 0
      ? new Date(now().getTime() + expiresDaysRaw * 86400000).toISOString()
      : null;

    const order = await store.createOrder({
      pack_id: pack.id,
      unlock_code: generateUnlockCode(randomBytesFn),
      buyer_email: cleanText(body.buyerEmail, 254).toLowerCase(),
      channel,
      payment_ref: cleanText(body.paymentRef, 140) || null,
      status: 'paid',
      download_count: 0,
      max_downloads: maxDownloads,
      expires_at: expiresAt,
      last_downloaded_at: null,
    });

    return json(
      201,
      {
        ok: true,
        packId: pack.id,
        unlockCode: order.unlock_code,
        maxDownloads: order.max_downloads,
        expiresAt: order.expires_at,
      },
      origin,
    );
  }

  async function handleAdminIssueSubscription(request, body, origin) {
    assertAdminSecret(request);
    if (typeof store.createSubscription !== 'function') {
      throw new RequestError(501, 'Subscriptions store is not configured.');
    }

    const planId = cleanText(body.planId, 32) || 'club-monthly';
    if (!ALLOWED_CLUB_PLANS.has(planId)) {
      throw new RequestError(400, 'planId must be club-monthly or club-yearly.');
    }
    const defaultDays = ALLOWED_CLUB_PLANS.get(planId);
    const durationRaw = body.durationDays == null ? defaultDays : Number(body.durationDays);
    const durationDays = Number.isFinite(durationRaw) && durationRaw > 0 && durationRaw <= 1095
      ? durationRaw
      : defaultDays;

    const rawChannel = cleanText(body.channel, 20) || 'telegram';
    const channel = ALLOWED_CHANNELS.has(rawChannel) ? rawChannel : 'telegram';
    const startedAt = now();
    const renewsAt = new Date(startedAt.getTime() + durationDays * 86400000).toISOString();

    const sub = await store.createSubscription({
      member_code: generateClubCode(randomBytesFn),
      plan_id: planId,
      member_name: cleanText(body.memberName, 80),
      buyer_email: cleanText(body.buyerEmail, 254).toLowerCase(),
      contact: cleanText(body.contact, 80),
      channel,
      status: 'active',
      started_at: startedAt.toISOString(),
      renews_at: renewsAt,
      last_unlocked_at: null,
    });

    return json(
      201,
      {
        ok: true,
        planId: sub.plan_id,
        memberCode: sub.member_code,
        renewsAt: sub.renews_at,
      },
      origin,
    );
  }

  function sanitizeSubscription(row) {
    return {
      id: String(row.id || ''),
      memberCode: String(row.member_code || ''),
      planId: String(row.plan_id || ''),
      memberName: String(row.member_name || ''),
      contact: String(row.contact || ''),
      buyerEmail: String(row.buyer_email || ''),
      channel: String(row.channel || ''),
      status: String(row.status || ''),
      startedAt: row.started_at || null,
      renewsAt: row.renews_at || null,
      lastUnlockedAt: row.last_unlocked_at || null,
    };
  }

  async function handleAdminListSubscriptions(request, body, origin) {
    assertAdminSecret(request);
    if (typeof store.listSubscriptions !== 'function') {
      throw new RequestError(501, 'Subscription listing is not configured.');
    }

    const rows = await store.listSubscriptions(100);
    const query = cleanText(body.query, 80).toLowerCase();
    const filtered = query
      ? (rows || []).filter((row) => [
          row.member_code,
          row.member_name,
          row.contact,
          row.buyer_email,
        ].some((field) => String(field || '').toLowerCase().includes(query)))
      : (rows || []);

    return json(
      200,
      {
        ok: true,
        subscriptions: filtered.slice(0, 25).map(sanitizeSubscription),
      },
      origin,
    );
  }

  async function handleAdminSetSubscriptionStatus(request, body, origin) {
    assertAdminSecret(request);
    const subscriptionId = cleanText(body.subscriptionId, 80);
    if (!subscriptionId) {
      throw new RequestError(400, 'subscriptionId is required.');
    }
    const status = cleanText(body.status, 20).toLowerCase();
    if (!ALLOWED_SUB_STATUSES.has(status)) {
      throw new RequestError(400, 'status must be active, paused, or cancelled.');
    }
    if (typeof store.updateSubscriptionStatus !== 'function') {
      throw new RequestError(501, 'Subscription updates are not configured.');
    }

    const updated = await store.updateSubscriptionStatus(subscriptionId, status);
    if (!updated) {
      throw new RequestError(404, 'Subscription not found.');
    }

    return json(
      200,
      {
        ok: true,
        subscription: sanitizeSubscription(updated),
      },
      origin,
    );
  }

  async function handleAdminResetSubscriptionDevices(request, body, origin) {
    assertAdminSecret(request);
    const memberCode = normalizeUnlockCode(body.memberCode);
    if (!memberCode || !memberCode.startsWith('CLUB-')) {
      throw new RequestError(400, 'A valid CLUB- memberCode is required.');
    }
    if (typeof store.clearSubscriptionDevices !== 'function') {
      throw new RequestError(501, 'Device reset is not configured.');
    }
    await store.clearSubscriptionDevices(memberCode);
    return json(200, { ok: true, memberCode, devicesUsed: 0, maxDevices: CLUB_MAX_DEVICES }, origin);
  }

  async function handleLiveVoiceToken(body, origin) {
    if (!geminiApiKey) {
      throw new RequestError(503, 'Live voice service is not configured yet.');
    }

    const memberCode = normalizeUnlockCode(body.memberCode);
    if (!memberCode || !memberCode.startsWith('CLUB-')) {
      throw new RequestError(403, 'An active CLUB- VIP membership code is required for Live Voice.');
    }

    const rawFeature = cleanText(body.feature, 32) || 'birthday_helper';
    const feature = ALLOWED_VOICE_FEATURES.has(rawFeature) ? rawFeature : 'birthday_helper';

    if (typeof store.findSubscriptionByCode !== 'function') {
      throw new RequestError(501, 'Subscription lookup is not configured.');
    }
    const sub = await store.findSubscriptionByCode(memberCode);
    if (!sub || sub.status !== 'active') {
      throw new RequestError(403, 'Active Club VIP membership required for Live Voice.');
    }
    const currentDate = now();
    const renewsMs = new Date(sub.renews_at).getTime();
    if (!Number.isFinite(renewsMs) || renewsMs <= currentDate.getTime()) {
      throw new RequestError(403, 'Your Club VIP membership has expired. Renew to use Live Voice.');
    }

    const today = currentDate.toISOString().slice(0, 10);
    const globalLimit = Math.max(0, Number(voiceGlobalDailyLimit));
    let currentSessions = 0;
    let globalSessions = 0;
    if (typeof store.getVoiceUsage === 'function') {
      const globalUsage = await store.getVoiceUsage(VOICE_GLOBAL_BUCKET, today);
      globalSessions = Number(globalUsage?.sessions_used || 0);
      if (globalSessions >= globalLimit) {
        throw new RequestError(
          429,
          'Live voice is temporarily paused for today to protect service quality. Please try again tomorrow.',
        );
      }

      const usage = await store.getVoiceUsage(memberCode, today);
      currentSessions = Number(usage?.sessions_used || 0);
      if (currentSessions >= VOICE_DAILY_SESSION_LIMIT) {
        throw new RequestError(
          429,
          `Daily VIP voice limit reached (${VOICE_DAILY_SESSION_LIMIT} sessions / ${VOICE_DAILY_SESSION_LIMIT * Math.round(VOICE_MAX_SESSION_SECONDS / 60)} min). Please try again tomorrow.`,
        );
      }
    }

    const expireTime = new Date(currentDate.getTime() + (VOICE_MAX_SESSION_SECONDS + 60) * 1000).toISOString();
    const newSessionExpireTime = new Date(currentDate.getTime() + 60 * 1000).toISOString();
    const tokenRes = await fetchFn('https://generativelanguage.googleapis.com/v1beta/auth_tokens', {
      method: 'POST',
      headers: {
        'x-goog-api-key': geminiApiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        uses: 1,
        expireTime,
        newSessionExpireTime,
      }),
    });

    if (!tokenRes.ok) {
      throw new RequestError(502, 'Could not start a live voice session right now. Please try again.');
    }
    const tokenData = await tokenRes.json().catch(() => null);
    const token = cleanText(tokenData?.name, 2048);
    if (!token) {
      throw new RequestError(502, 'Live voice service did not return a session token.');
    }

    const nextSessions = currentSessions + 1;
    const nextGlobalSessions = globalSessions + 1;
    if (typeof store.bumpVoiceUsage === 'function') {
      await Promise.all([
        store.bumpVoiceUsage(memberCode, today, nextSessions, nextSessions * VOICE_MAX_SESSION_SECONDS),
        store.bumpVoiceUsage(VOICE_GLOBAL_BUCKET, today, nextGlobalSessions, nextGlobalSessions * VOICE_MAX_SESSION_SECONDS),
      ]).catch(() => {});
    }

    return json(
      200,
      {
        ok: true,
        token,
        model: VOICE_MODEL,
        feature,
        maxSessionSeconds: VOICE_MAX_SESSION_SECONDS,
        silenceTimeoutSeconds: VOICE_SILENCE_TIMEOUT_SECONDS,
        sessionsUsedToday: nextSessions,
        dailySessionLimit: VOICE_DAILY_SESSION_LIMIT,
      },
      origin,
    );
  }

  async function handleSubmitFeedback(body, origin) {
    if (typeof store.createFeedback !== 'function') {
      throw new RequestError(501, 'Feedback store is not configured.');
    }

    const serviceType = cleanText(body.serviceType, 32) || 'club_subscription';
    if (!ALLOWED_FEEDBACK_SERVICES.has(serviceType)) {
      throw new RequestError(400, 'Choose a valid service type.');
    }
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new RequestError(400, 'Rating must be between 1 and 5.');
    }
    const comment = cleanText(body.comment, 400);
    if (!comment) {
      throw new RequestError(400, 'Please share a short feedback comment.');
    }

    const langRaw = cleanText(body.lang, 8).toLowerCase();
    const lang = langRaw === 'my' ? 'my' : 'en';

    await store.createFeedback({
      service_type: serviceType,
      rating,
      display_name: cleanText(body.displayName, 60) || 'Parent',
      comment,
      lang,
      approved: false,
    });

    return json(201, { ok: true }, origin);
  }

  async function handleClaimLaunchPass(body, origin) {
    if (typeof store.findLaunchPass !== 'function' || typeof store.createLaunchPass !== 'function') {
      throw new RequestError(501, 'Launch pass store is not configured.');
    }
    const rawDeviceId = cleanText(body.deviceId, 128);
    if (!/^[A-Za-z0-9._:-]{8,128}$/.test(rawDeviceId)) {
      throw new RequestError(400, 'Invalid device identifier.');
    }
    const rawPlatform = cleanText(body.platform, 16).toLowerCase();
    const platform = ['android', 'ios', 'web'].includes(rawPlatform) ? rawPlatform : 'android';
    const deviceHash = await hashDeviceId(rawDeviceId);

    const existing = await store.findLaunchPass(deviceHash);
    const currentDate = now();
    const toPayload = (row, isNew) => {
      const expMs = new Date(row.expires_at).getTime();
      const daysRemaining = Number.isFinite(expMs)
        ? Math.max(0, Math.ceil((expMs - currentDate.getTime()) / 86400000))
        : 0;
      const active = row.status === 'active' && expMs > currentDate.getTime();
      return {
        ok: true,
        isNew,
        memberCode: 'LAUNCH-PASS',
        membership: {
          memberCode: 'LAUNCH-PASS',
          planId: 'launch-60d',
          memberName: 'Launch Pass',
          startedAt: row.started_at,
          renewsAt: row.expires_at,
          status: active ? 'active' : (row.status === 'revoked' ? 'revoked' : 'expired'),
          daysRemaining,
          aiVoiceIncluded: false,
        },
      };
    };

    const maybeNotifyMilestone = async () => {
      if (typeof store.checkLaunchMilestone !== 'function' || typeof onLaunchMilestone !== 'function') return;
      try {
        const ms = await store.checkLaunchMilestone();
        if (ms?.should_alert && ms.milestone) {
          await onLaunchMilestone({
            milestone: ms.milestone,
            totalDevices: Number(ms.total_devices || 0),
            androidDevices: Number(ms.android_devices || 0),
            iosDevices: Number(ms.ios_devices || 0),
            activePasses: Number(ms.active_passes || 0),
            reinstallEvents: Number(ms.reinstall_events || 0),
          });
        }
      } catch {
        // Non-blocking milestone notification
      }
    };

    if (existing) {
      if (typeof store.touchLaunchPass === 'function') {
        await store.touchLaunchPass(
          deviceHash,
          currentDate.toISOString(),
          Number(existing.open_count || 1) + 1,
        ).catch(() => {});
      }
      await maybeNotifyMilestone();
      return json(200, toPayload(existing, false), origin);
    }

    let setting = { enabled: true, days: 60 };
    if (typeof store.getAppSetting === 'function') {
      const fetched = await store.getAppSetting('launch_pass_60d');
      if (fetched) {
        setting = {
          enabled: fetched.enabled !== false,
          days: Math.max(1, Math.min(365, Math.round(Number(fetched.days) || 60))),
        };
      }
    }
    if (!setting.enabled) {
      return json(403, { ok: false, disabled: true, error: 'The free 2-month launch pass promo has ended.' }, origin);
    }

    const startedAt = currentDate.toISOString();
    const expiresAt = new Date(currentDate.getTime() + setting.days * 86400000).toISOString();
    const created = await store.createLaunchPass({
      device_id: deviceHash,
      platform,
      started_at: startedAt,
      expires_at: expiresAt,
      status: 'active',
    });
    await maybeNotifyMilestone();
    return json(201, toPayload(created || {
      device_id: deviceHash,
      platform,
      started_at: startedAt,
      expires_at: expiresAt,
      status: 'active',
    }, true), origin);
  }

  return async function handleRequest(request) {
    const origin = request.headers.get('origin') || '';
    if (origin && !originSet.has(origin)) {
      return json(403, { error: 'Origin not allowed.' }, origin);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: buildHeaders(origin) });
    }

    try {
      if (request.method === 'GET') {
        const url = new URL(request.url);
        const action = url.searchParams.get('action') || 'catalog';
        if (action !== 'catalog') {
          throw new RequestError(405, 'Use POST for unlock and verification actions.');
        }
        return await handleCatalog(origin);
      }

      if (request.method !== 'POST') {
        throw new RequestError(405, 'Method not allowed.');
      }

      const body = await readJsonBody(request);
      const action = cleanText(body.action, 40);

      if (action === 'catalog') return await handleCatalog(origin);
      if (action === 'redeem') return await handleRedeem(body, origin);
      if (action === 'verify_stripe') return await handleVerifyStripe(body, origin);
      if (action === 'admin_issue') return await handleAdminIssue(request, body, origin);
      if (action === 'admin_issue_subscription') {
        return await handleAdminIssueSubscription(request, body, origin);
      }
      if (action === 'admin_list_subscriptions') {
        return await handleAdminListSubscriptions(request, body, origin);
      }
      if (action === 'admin_set_subscription_status') {
        return await handleAdminSetSubscriptionStatus(request, body, origin);
      }
      if (action === 'admin_reset_subscription_devices') {
        return await handleAdminResetSubscriptionDevices(request, body, origin);
      }
      if (action === 'live_voice_token') return await handleLiveVoiceToken(body, origin);
      if (action === 'claim_launch_pass') return await handleClaimLaunchPass(body, origin);
      if (action === 'submit_feedback') return await handleSubmitFeedback(body, origin);

      throw new RequestError(400, 'Unknown action.');
    } catch (err) {
      if (err instanceof RequestError) {
        return json(err.status, { error: err.message }, origin);
      }
      return json(500, { error: 'Internal server error.' }, origin);
    }
  };
}
