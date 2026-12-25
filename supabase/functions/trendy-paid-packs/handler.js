import { createStripePayments, StripeError, a5PathFor } from './stripe.js';
import { createVisitorLimit, limitGroup } from './visitorLimit.js';

const DEFAULT_ALLOWED_ORIGINS = [
  'https://trendyshop.app',
  'https://www.trendyshop.app',
  'https://kyawzinit99.github.io',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost:5173',
  'http://127.0.0.1:5186',
  'http://127.0.0.1:4175',
];

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const MAX_BODY_BYTES = 16 * 1024;
function manualChannel(body) {
  const ref = cleanText(body.paymentRef, 140);
  if (!['manual', 'qr'].includes(body.channel) || !ref || /^(?:cs_|pi_|ch_|sub_|in_)/i.test(ref)) {
    throw new RequestError(403, 'An offline payment reference is required. Online orders are provider-managed.');
  }
  return body.channel;
}
const OWNER_KEY_DAYS = new Set([7, 14, 30, 60, 90, 180, 365]);
const ALLOWED_SUB_STATUSES = new Set(['active', 'paused', 'cancelled']);
const ALLOWED_CLUB_PLANS = new Map([
  ['club-monthly', 30],
  ['club-yearly', 365],
]);
const CLUB_MAX_DEVICES = 3;
const CLUB_GROUP_MAX_DEVICES = 10;
// One code shared by a whole organization.
const ORGANIZATION_SIZES = new Set([10, 20, 100]);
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
    active: Boolean(row.active),
    sort_order: Number(row.sort_order ?? 0),
  };
}

async function readJsonBody(request, rawOnly = false) {
  const limit = rawOnly ? 512 * 1024 : MAX_BODY_BYTES;
  if (!request.body) throw new RequestError(400, 'Missing request body.');
  const declaredLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > limit) {
    throw new RequestError(413, 'Request body is too large.');
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  let total = 0;
  let raw = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw new RequestError(413, 'Request body is too large.');
      }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    if (rawOnly) return raw;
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
  // Codes allowed on CLUB_GROUP_MAX_DEVICES devices. Kept in a server secret, never in source.
  clubGroupCodes = [],
  allowOfflineIssue = false,
  stripeConfig = null,
  sendGiftEmail = null,
  geminiApiKey = '',
  voiceGlobalDailyLimit = VOICE_GLOBAL_DAILY_LIMIT,
  onLaunchMilestone = null,
  fetchFn = fetch,
  now = () => new Date(),
  randomBytesFn = defaultRandomBytes,
}) {
  if (!store) throw new Error('store is required');
  const originSet = new Set(allowedOrigins);
  const groupCodes = new Set(clubGroupCodes);
  const secondsToWait = createVisitorLimit({ count: store.countVisitor, salt: adminSecret, nowMs: () => now().getTime() });
  const maxDevicesFor = (code, sub) => sub?.max_devices || (groupCodes.has(code) ? CLUB_GROUP_MAX_DEVICES : CLUB_MAX_DEVICES);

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

  async function limitVisitor(request, group) {
    const wait = await secondsToWait(request, group);
    if (!wait) return;
    const minutes = Math.ceil(wait / 60);
    throw Object.assign(new RequestError(429, `Too many tries. Please wait ${minutes} minute${minutes === 1 ? '' : 's'}, then try again.`), { retryAfter: wait });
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

  async function handleClubRedeem(code, origin, deviceId = '', deviceLabel = '', statusOnly = false) {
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
      throw new RequestError(403, 'This Club membership has expired.');
    }

    const codeMaxDevices = maxDevicesFor(code, sub);
    let devicesUsed = null;
    if (!deviceId) {
      // Without this, leaving the ID out would skip the device limit.
      throw new RequestError(400, 'Please update or reload Trendy, then enter your code again.');
    }
    if (sub.max_devices) {
      devicesUsed = await store.joinOrganizationCode(code, deviceId, deviceLabel);
      if (devicesUsed < 0) {
        throw new RequestError(403, `All ${codeMaxDevices} places on this code are in use. Please tell your organization, so they can ask Trendy for help.`);
      }
    } else if (typeof store.listSubscriptionDevices === 'function' && typeof store.upsertSubscriptionDevice === 'function') {
      const devices = (await store.listSubscriptionDevices(code)) || [];
      const existing = devices.find((d) => String(d.device_id) === deviceId);
      if (!existing && devices.length >= codeMaxDevices) {
        throw new RequestError(
          403,
          `This CLUB- VIP code has reached its ${codeMaxDevices}-device limit. Contact Trendy on Telegram to reset devices.`,
        );
      }
      await store.upsertSubscriptionDevice(code, deviceId, deviceLabel, now().toISOString());
      devicesUsed = existing ? devices.length : devices.length + 1;
    }

    const membership = {
      planId: sub.plan_id,
      // Apps recheck these codes once a minute, so a pause or freed place reaches phones already inside.
      ...(sub.channel === 'stripe' || sub.max_devices ? { stripeManaged: true } : {}),
      memberName: String(sub.member_name || ''),
      renewsAt: sub.renews_at,
      status: sub.status,
      ...(devicesUsed !== null ? { devicesUsed, maxDevices: codeMaxDevices } : {}),
    };
    if (statusOnly) return json(200, { membership }, origin);

    const activePacks = typeof store.listActivePacksWithStorage === 'function'
      ? await store.listActivePacksWithStorage()
      : [];
    const signedPacks = [];
    for (const pack of activePacks) {
      // Pip's World books are sold one by one and are not part of VIP.
      if (!pack?.active || !pack?.storage_path || pack.id.startsWith('world-')) continue;
      try {
        const downloadUrl = await store.createSignedDownloadUrl(pack.storage_path, SIGNED_URL_TTL_SECONDS);
        const a5Path = a5PathFor(pack);
        const a5Url = a5Path ? await store.createSignedDownloadUrl(a5Path, SIGNED_URL_TTL_SECONDS) : null;
        signedPacks.push({
          pack: sanitizePack(pack),
          downloadUrl,
          ...(a5Url ? { a5Url } : {}),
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
        membership,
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
      return handleClubRedeem(code, origin, deviceId, deviceLabel, body.statusOnly === true);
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
    const a5Path = a5PathFor(pack);
    const a5Url = a5Path ? await store.createSignedDownloadUrl(a5Path, SIGNED_URL_TTL_SECONDS) : null;
    const nextCount = order.download_count + 1;
    await store.markOrderDownloaded(order.id, nextCount, now().toISOString());
    await safeBumpMetric('pack_unlocks');

    return json(
      200,
      {
        pack: sanitizePack(pack),
        downloadUrl,
        ...(a5Url ? { a5Url } : {}),
        expiresIn: SIGNED_URL_TTL_SECONDS,
        remainingDownloads: Math.max(0, order.max_downloads - nextCount),
      },
      origin,
    );
  }

  const stripe = createStripePayments({
    config: stripeConfig, store, now, fetchFn,
    makeCode: club => club ? generateClubCode(randomBytesFn) : generateUnlockCode(randomBytesFn),
  });

  async function handleAdminIssue(request, body, origin) {
    assertAdminSecret(request);
    if (!allowOfflineIssue) throw new RequestError(403, 'Manual issuance disabled.');

    const packId = cleanText(body.packId, 80);
    if (!packId) throw new RequestError(400, 'packId is required.');
    const pack = await store.getPackById(packId);
    if (!pack || !pack.active) {
      throw new RequestError(404, 'Active pack not found.');
    }

    const channel = manualChannel(body);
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
    if (!allowOfflineIssue) throw new RequestError(403, 'Manual issuance disabled.');
    const channel = manualChannel(body);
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

  // The owner gives access by hand. Never a sale: only channel 'stripe' rows are paid through Stripe.
  async function handleOwnerIssueClub(request, body, origin) {
    assertAdminSecret(request);
    const days = Number(body.durationDays);
    if (body.confirmNotStripe !== true) throw new RequestError(400, 'Confirm that this key is not a Stripe payment.');
    if (!OWNER_KEY_DAYS.has(days)) throw new RequestError(400, 'Choose one of the listed durations.');
    const contact = cleanText(body.contact, 80);
    if (!contact) throw new RequestError(400, 'Enter the customer contact.');
    const maxDevices = body.maxDevices == null ? null : Number(body.maxDevices);
    if (maxDevices !== null && !ORGANIZATION_SIZES.has(maxDevices)) throw new RequestError(400, 'Choose 10, 20 or 100 people.');
    if (maxDevices && !cleanText(body.memberName, 80)) throw new RequestError(400, "Enter the organization's name.");
    const startedAt = now();
    const rows = (await store.listSubscriptions(200)) || [];
    if (rows.some((row) => row.status === 'active' && new Date(row.renews_at) > startedAt &&
      [row.contact, row.buyer_email].some((v) => String(v || '').trim().toLowerCase() === contact.toLowerCase()))) {
      throw new RequestError(409, 'This customer already has an active key. Use Find Members below to resend it.');
    }
    // A paid Stripe checkout creates its own key, so reaching here means no payment was found.
    if (body.confirmFreeGift !== true) {
      throw new RequestError(402, 'No Stripe payment found for this customer. No key was created.');
    }
    const sub = await store.createSubscription({
      member_code: generateClubCode(randomBytesFn),
      plan_id: days >= 365 ? 'club-yearly' : 'club-monthly',
      member_name: cleanText(body.memberName, 80),
      buyer_email: '',
      contact,
      channel: 'manual',
      status: 'active',
      started_at: startedAt.toISOString(),
      renews_at: new Date(startedAt.getTime() + days * 86400000).toISOString(),
      last_unlocked_at: null,
      ...(maxDevices ? { max_devices: maxDevices } : {}),
    });
    return json(201, { ok: true, issuedBy: 'owner', stripePaid: false, planId: sub.plan_id,
      memberCode: sub.member_code, renewsAt: sub.renews_at, ...(maxDevices ? { maxDevices } : {}) }, origin);
  }

  // Emails a code the owner gave away. Stripe customers get theirs from the paid flow only.
  async function handleOwnerEmailClubCode(request, body, origin) {
    assertAdminSecret(request);
    if (typeof sendGiftEmail !== 'function') throw new RequestError(503, 'Gift emails are not set up yet.');
    const email = cleanText(body.email, 255).toLowerCase();
    if (email.length > 254 || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) {
      throw new RequestError(400, 'Enter one correct email address.');
    }
    const code = normalizeUnlockCode(body.memberCode);
    const sub = code?.startsWith('CLUB-') ? await store.findSubscriptionByCode(code) : null;
    if (!sub) throw new RequestError(404, 'VIP code not found.');
    if (sub.channel === 'stripe') throw new RequestError(403, 'This customer paid through Stripe. Their code is emailed automatically.');
    if (sub.status !== 'active' || !(new Date(sub.renews_at) > now())) {
      throw new RequestError(403, 'This code is paused or has ended, so it was not emailed.');
    }
    try {
      await sendGiftEmail({
        email, code: sub.member_code, name: sub.member_name || '', until: sub.renews_at,
        devices: maxDevicesFor(sub.member_code, sub), idempotencyKey: `gift_${sub.id}_${now().getTime()}`,
      });
    } catch {
      throw new RequestError(502, 'We could not confirm that the email was sent. Ask the customer to check before you try again.');
    }
    return json(200, { ok: true, email }, origin);
  }

  // The owner's sales page. Read-only. Money comes from Stripe; codes the owner gave away are listed apart and never counted as sales.
  async function handleOwnerSales(request, origin) {
    assertAdminSecret(request);
    const [{ payments, complete }, receipts, orders, subs] = await Promise.all([
      stripe.sales(), store.listStripeReceipts(), store.listStripeOrders(), store.listSubscriptions(200)]);
    const receiptOf = new Map(receipts.map((r) => [r.session_id, r]));
    const orderOf = new Map(orders.map((o) => [o.payment_ref, o]));
    const memberOf = new Map(subs.filter((s) => s.channel === 'stripe').map((s) => [s.contact, s]));
    return json(200, {
      ok: true, complete, testMode: stripeConfig?.live !== true,
      payments: payments.map(({ session, ref, ...p }) => {
        const member = memberOf.get(ref);
        return { ...p, code: receiptOf.get(session)?.state || 'missing',
          downloads: Number(orderOf.get(session)?.download_count || 0), opened: Boolean(member?.last_unlocked_at),
          vip: member ? { ref: String(member.id), active: member.status === 'active' && new Date(member.renews_at) > now(), renewsAt: member.renews_at } : null };
      }),
      given: subs.filter((s) => s.channel !== 'stripe').map((s) => ({
        id: String(s.id), name: s.member_name || '', contact: s.contact || '', channel: s.channel || '', startedAt: s.started_at, endsAt: s.renews_at,
        active: s.status === 'active' && new Date(s.renews_at) > now(), opened: Boolean(s.last_unlocked_at) })),
    }, origin);
  }

  function sanitizeSubscription(row, used) {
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
      ...(row.max_devices ? { maxDevices: row.max_devices } : {}),
      ...(row.max_devices && used ? { devicesUsed: used.get(row.member_code) || 0 } : {}),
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

    const shown = filtered.slice(0, 25);
    const shared = shown.filter((row) => row.max_devices).map((row) => row.member_code);
    const used = shared.length ? await store.countOrganizationPlaces(shared) : new Map();
    return json(
      200,
      {
        ok: true,
        subscriptions: shown.map((row) => sanitizeSubscription(row, used)),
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
    const sub = typeof store.findSubscriptionByCode === 'function' ? await store.findSubscriptionByCode(memberCode) : null;
    await store.clearSubscriptionDevices(memberCode);
    return json(200, { ok: true, memberCode, devicesUsed: 0, maxDevices: maxDevicesFor(memberCode, sub) }, origin);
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
    const platform = rawPlatform;
    const expectedOrigin = { android: 'https://localhost', ios: 'capacitor://localhost' };
    if (!Object.hasOwn(expectedOrigin, platform) || expectedOrigin[platform] !== origin ||
        !rawDeviceId.startsWith(platform + '-')) {
      throw new RequestError(403, 'The free pass is for the installed mobile app.');
    }
    const deviceHash = await hashDeviceId(rawDeviceId);

    const setting = await store.getAppSetting?.('launch_pass_60d');
    if (!setting || !Number.isInteger(setting.days) || setting.days < 1 || setting.days > 365) {
      throw new RequestError(503, 'Free pass settings unavailable.');
    }
    if (setting.enabled !== true) {
      return json(403, { ok: false, disabled: true, error: 'The free 2-month launch pass promo has ended.' }, origin);
    }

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

    const startedAt = currentDate.toISOString();
    const expiresAt = new Date(currentDate.getTime() + setting.days * 86400000).toISOString();
    const created = await store.createLaunchPass({
      device_id: deviceHash,
      platform,
      started_at: startedAt,
      expires_at: expiresAt,
      status: 'active',
    });
    // Concurrent first opens share the winning insert and its original expiry.
    const saved = created || await store.findLaunchPass(deviceHash);
    if (!saved) throw new RequestError(503, 'Free pass could not be confirmed.');
    await maybeNotifyMilestone();
    return json(created ? 201 : 200, toPayload(saved, Boolean(created)), origin);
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
        await limitVisitor(request, 'catalog');
        return await handleCatalog(origin);
      }

      if (request.method !== 'POST') {
        throw new RequestError(405, 'Method not allowed.');
      }

      if (new URL(request.url).pathname.endsWith('/stripe-webhook') || request.headers.has('stripe-signature')) {
        const signature = request.headers.get('stripe-signature');
        if (!signature) throw new RequestError(400, 'Missing Stripe signature.');
        return json(200, await stripe.webhook(await readJsonBody(request, true), signature), origin);
      }
      const body = await readJsonBody(request);
      const action = cleanText(body.action, 40);
      await limitVisitor(request, limitGroup(action, body.statusOnly === true));

      if (action === 'catalog') return await handleCatalog(origin);
      if (action === 'redeem') return await handleRedeem(body, origin);
      if (action === 'checkout') return json(200, await stripe.startCheckout(body, origin), origin);
      if (action === 'verify_stripe') return json(200, await stripe.status(body), origin);
      if (action === 'admin_check_payment') {
        assertAdminSecret(request);
        return json(200, await stripe.paymentStatus(body.sessionId), origin);
      }
      if (action === 'admin_issue') return await handleAdminIssue(request, body, origin);
      if (action === 'admin_issue_subscription') {
        return await handleAdminIssueSubscription(request, body, origin);
      }
      if (action === 'owner_issue_club') return await handleOwnerIssueClub(request, body, origin);
      if (action === 'owner_sales') return await handleOwnerSales(request, origin);
      if (action === 'owner_email_club_code') return await handleOwnerEmailClubCode(request, body, origin);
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
      if (err instanceof RequestError || err instanceof StripeError) {
        const response = json(err.status, { error: err.message }, origin);
        if (err.retryAfter) response.headers.set('Retry-After', String(err.retryAfter));
        return response;
      }
      return json(500, { error: 'Internal server error.' }, origin);
    }
  };
}
