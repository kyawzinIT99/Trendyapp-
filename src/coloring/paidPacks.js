export const TELEGRAM_SHOP_URL = 'https://t.me/TrendyAppShop_bot';
export const WHATSAPP_SHOP_URL = 'https://wa.me/66825674570';
export const STUDIO_CANONICAL_BASE = 'https://trendyshop.app/coloring/';
export const PACK_ORDER_WEBHOOK_URL =
  'https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-studio-pack-order';

export const STUDIO_SERVICES = {
  club_subscription: {
    id: 'club_subscription',
    emoji: '🌟',
    en: 'Trendy Studio Club VIP',
    my: 'Trendy Studio Club အဖွဲ့ဝင်',
  },
  story_books: {
    id: 'story_books',
    emoji: '📚',
    en: 'Story Books',
    my: 'ပုံပြင်စာအုပ်',
  },
  painting: {
    id: 'painting',
    emoji: '🎨',
    en: 'Painting & Coloring',
    my: 'ဆေးခြယ်စာအုပ်',
  },
  birthday_card: {
    id: 'birthday_card',
    emoji: '🎂',
    en: 'Birthday Card',
    my: 'မွေးနေ့ကတ်',
  },
  paid_pack: {
    id: 'paid_pack',
    emoji: '👑',
    en: 'Deluxe Print Pack',
    my: 'အထူးပုံနှိပ်စာအုပ်',
  },
  customer_feedback: {
    id: 'customer_feedback',
    emoji: '⭐',
    en: 'Customer Feedback',
    my: 'အကြံပြုချက်',
  },
};

export const CLUB_PLANS = [
  {
    id: 'club-monthly',
    badgeEn: 'MONTHLY',
    badgeMy: 'လစဉ်',
    titleEn: 'Trendy Club Monthly',
    titleMy: 'လစဉ် VIP အဖွဲ့ဝင်',
    priceEn: 'A$4.99/mo · 149 THB · 15,000 MMK',
    priceMy: 'A$4.99/လ · 149 ฿ · 15,000 ကျပ်',
    noteEn: 'All-access pass · Cancel anytime',
    noteMy: 'အားလုံးသုံးခွင့် · အချိန်မရွေး ပယ်ဖျက်နိုင်',
    stripePaymentLink: 'https://buy.stripe.com/dRmfZg98nbnrdXab9x7N602',
  },
  {
    id: 'club-yearly',
    badgeEn: 'SAVE 33% · BEST VALUE',
    badgeMy: '၃၃% သက်သာ · အတန်ဆုံး',
    titleEn: 'Trendy Club Yearly',
    titleMy: 'နှစ်စဉ် VIP အဖွဲ့ဝင်',
    priceEn: 'A$39.90/yr · 1,190 THB · 120,000 MMK',
    priceMy: 'A$39.90/နှစ် · 1,190 ฿ · 120,000 ကျပ်',
    noteEn: '12 months all-access + 2 custom requests',
    noteMy: '၁၂ လလုံး သုံးခွင့် + စိတ်ကြိုက် ၂ ကြိမ်',
    stripePaymentLink: 'https://buy.stripe.com/eVqaEW98n77b7yMcdB7N603',
  },
];

export const PAYMENT_METHODS = [
  { id: 'KBZPay / WavePay', currency: 'MMK', en: 'KBZPay / WavePay (MMK)', my: 'KBZPay / WavePay (ကျပ်)' },
  { id: 'PromptPay (THB)', currency: 'THB', en: 'PromptPay QR (THB)', my: 'PromptPay QR (ဘတ်)' },
  { id: 'PayID / Bank (AUD)', currency: 'AUD', en: 'PayID / Bank (AUD)', my: 'PayID / ဘဏ်လွှဲ (AUD)' },
  { id: 'Card / Stripe', en: 'Card / Stripe Link', my: 'ကတ် / Stripe' },
];

export const FALLBACK_PAID_PACKS = [
  {
    id: 'cozy-cute-bold-easy',
    title_en: 'Cozy & Cute Bold & Easy Pack (A4 & A5)',
    title_my: 'ချစ်စရာ Cozy & Cute ဆေးခြယ်စာအုပ် (A4 & A5)',
    summary_en:
      'Bestseller Format (36 pages): Zero-trim A4/A5, thick clean outlines, cozy cafes & cute pets, Marker-Safe Single-Sided ready — no editing needed.',
    summary_my:
      'ကမ္ဘာကျော် Bold & Easy စတိုင် ၃၆ မျက်နှာ — ဖြတ်တောက်စရာမလို A4/A5၊ ကော်ဖီဆိုင်နှင့် ချစ်စရာ တိရစ္ဆာန်ပုံများ၊ Marker အတွက် အဆင်သင့်။',
    price_aud_cents: 199,
    price_thb: 69,
    price_mmk: 6500,
    page_count: 36,
    cover_path: '/cover-boba.jpg',
    stripe_payment_link: 'https://buy.stripe.com/5kQbJ098n63706k3H57N600',
    active: true,
    sort_order: 1,
  },
  {
    id: 'shop-school-commercial-pack',
    title_en: 'Shop & School Commercial Print License',
    title_my: 'ဆိုင်နှင့် ကျောင်းသုံး ပြန်ရောင်းချခွင့် လိုင်စင်အစုံ',
    summary_en:
      'B2B Reseller Bundle (109 pages): All 30 colorful covers + 79 zero-trim A4/A5 B&W plates licensed for stationery shops, copy shops & teachers to print & sell legally.',
    summary_my:
      'စာအုပ်ဆိုင်၊ မိတ္တူဆိုင်နှင့် ကျောင်းများ တရားဝင် print ထုတ်ရောင်းနိုင်သော ရောင်စုံမျက်နှာဖုံး ၃၀ + အတွင်းပုံ ၇၉ ပုံ အစုံလိုက်။',
    price_aud_cents: 299,
    price_thb: 100,
    price_mmk: 9900,
    page_count: 109,
    cover_path: '/cover-shiba.jpg',
    stripe_payment_link: 'https://buy.stripe.com/8x23cugAP8bf8CQ4L97N601',
    active: true,
    sort_order: 2,
  },
];

function getSupabaseEnv() {
  const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  const url = String(env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const anonKey = String(env.VITE_SUPABASE_ANON_KEY || '').trim();
  return { url, anonKey };
}

export function getPaidPacksEndpoint() {
  const { url } = getSupabaseEnv();
  return url ? `${url}/functions/v1/trendy-paid-packs` : '';
}

export function packPaymentPrice(pack, method, lang) {
  const currency = PAYMENT_METHODS.find(m => m.id === method)?.currency;
  if (currency === 'MMK') return Number(pack.price_mmk).toLocaleString('en-US') + (lang === 'my' ? ' ကျပ်' : ' MMK');
  if (currency === 'THB') return Number(pack.price_thb).toLocaleString('en-US') + (lang === 'my' ? ' ฿' : ' THB');
  if (currency === 'AUD') return 'A$' + (pack.price_aud_cents / 100).toFixed(2);
  return formatPackPrice(pack, lang);
}

export function formatPackPrice(pack, lang = 'en') {
  const aud = (Number(pack?.price_aud_cents || 0) / 100).toFixed(2);
  const thb = Number(pack?.price_thb || 0).toLocaleString('en-US');
  const mmk = Number(pack?.price_mmk || 0).toLocaleString('en-US');
  return lang === 'my'
    ? `A$${aud} · ${thb} ฿ · ${mmk} ကျပ်`
    : `A$${aud} · ${thb} THB · ${mmk} MMK`;
}

export function generatePackOrderRef(prefix = 'TRN') {
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${stamp}${rand}`;
}

export function formatServiceTelegramMessage({
  serviceType = 'paid_pack',
  itemTitle = '',
  itemId = '',
  itemDetail = '',
  priceLabel = '',
  buyerName = '',
  buyerContact = '',
  paymentMethod = '',
  customerDemand = '',
  orderRef = '',
  lang = 'en',
} = {}) {
  const svc = STUDIO_SERVICES[serviceType] || STUDIO_SERVICES.paid_pack;
  const isMy = lang === 'my';
  const serviceName = isMy ? `${svc.my} (${svc.en})` : svc.en;
  const ref = String(orderRef || generatePackOrderRef('TRN')).trim();
  const title = String(itemTitle || svc.en).trim();
  const idPart = itemId ? ` (${String(itemId).trim()})` : '';
  const defaultDemand = isMy
    ? `${svc.my} ဝန်ဆောင်မှု စုံစမ်း/မှာယူလိုပါသည်`
    : `Interested in ${svc.en}`;

  const lines = [
    `[Trendy Studio · ${svc.emoji} ${svc.en} · ${ref}]`,
    `Service: ${serviceName}`,
    `Item / Theme: ${title}${idPart}`,
  ];
  if (itemDetail) lines.push(`Details: ${String(itemDetail).trim()}`);
  if (priceLabel) lines.push(`Price: ${String(priceLabel).trim()}`);
  if (buyerName || buyerContact) {
    lines.push(`Customer: ${String(buyerName || '-').trim()} | Contact: ${String(buyerContact || '-').trim()}`);
  }
  if (paymentMethod) lines.push(`Payment Method: ${String(paymentMethod).trim()}`);
  lines.push(`Customer Demand: ${String(customerDemand || defaultDemand).trim()}`);
  return lines.join('\n');
}

export function buildOwnerAdminUrl({
  mode = 'club',
  planId = 'club-monthly',
  packId = FALLBACK_PAID_PACKS[0].id,
  buyerName = '',
  buyerContact = '',
  orderRef = '',
  baseUrl = STUDIO_CANONICAL_BASE,
} = {}) {
  const fallbackBase = typeof window !== 'undefined' && window.location?.href
    ? window.location.href
    : STUDIO_CANONICAL_BASE;
  const url = new URL(baseUrl || STUDIO_CANONICAL_BASE, fallbackBase);
  url.search = '';
  url.hash = '';
  const resolvedMode = mode === 'pack' ? 'pack' : 'club';
  url.searchParams.set('admin', '1');
  url.searchParams.set('mode', resolvedMode);
  if (resolvedMode === 'pack') {
    url.searchParams.set('pack', String(packId || FALLBACK_PAID_PACKS[0].id).trim());
  } else {
    url.searchParams.set('plan', planId === 'club-yearly' ? 'club-yearly' : 'club-monthly');
  }
  const cleanName = String(buyerName || '').trim().slice(0, 80);
  if (cleanName) url.searchParams.set('name', cleanName);
  const cleanContact = String(buyerContact || '').trim().slice(0, 80);
  if (cleanContact) url.searchParams.set('contact', cleanContact);
  const cleanRef = String(orderRef || '').trim().slice(0, 48);
  if (cleanRef) url.searchParams.set('ref', cleanRef);
  return url.toString();
}

export function buildTelegramPrefillUrl(orderSummary) {
  return `${TELEGRAM_SHOP_URL}?text=${encodeURIComponent(String(orderSummary || '').trim())}`;
}

export function buildServiceTelegramUrl(opts = {}) {
  return buildTelegramPrefillUrl(formatServiceTelegramMessage(opts));
}

export function buildServiceWhatsAppUrl(opts = {}) {
  return `${WHATSAPP_SHOP_URL}?text=${encodeURIComponent(formatServiceTelegramMessage(opts).trim())}`;
}

export function formatPackOrderSummary(pack, details = {}, lang = 'en') {
  const isMy = lang === 'my';
  const title = isMy ? (pack?.title_my || pack?.title_en) : (pack?.title_en || pack?.title_my);
  return formatServiceTelegramMessage({
    serviceType: details.serviceType || 'paid_pack',
    itemTitle: title,
    itemId: pack?.id || 'pack',
    itemDetail: `${pack?.page_count || 16} A4 pages`,
    priceLabel: formatPackPrice(pack, lang),
    buyerName: details.buyerName || (isMy ? 'မိဘ / ဝယ်သူ' : 'Parent / Buyer'),
    buyerContact: details.buyerContact || '-',
    paymentMethod: details.paymentMethod || 'KBZPay / WavePay',
    customerDemand: details.customerDemand || (
      isMy ? 'Collector Edition PDF မှာယူလိုပါသည်' : 'Standard Collector Edition PDF'
    ),
    orderRef: details.orderRef || generatePackOrderRef('PACK'),
    lang,
  });
}

export function buildTelegramOrderUrl(packId) {
  const pack = FALLBACK_PAID_PACKS.find(p => p.id === packId) || FALLBACK_PAID_PACKS[0];
  return buildTelegramPrefillUrl(formatPackOrderSummary(pack, {}, 'en'));
}

export async function submitPackOrderAlert(payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(PACK_ORDER_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok && data?.ok === true && data.notified === true
      && Boolean(payload.orderRef) && data.orderRef === payload.orderRef, data };
  } catch {
    return { ok: false, data: null };
  } finally {
    clearTimeout(timer);
  }
}

export function submitServiceTelegramAlert({
  serviceType = 'paid_pack',
  itemTitle = '',
  itemId = '',
  itemDetail = '',
  priceLabel = '',
  buyerName = '',
  buyerContact = '',
  paymentMethod = '',
  customerDemand = '',
  orderRef = '',
  lang = 'en',
} = {}) {
  const svc = STUDIO_SERVICES[serviceType] || STUDIO_SERVICES.paid_pack;
  return submitPackOrderAlert({
    orderRef: orderRef || generatePackOrderRef('TRN'),
    serviceType: svc.id,
    serviceLabel: svc.en,
    itemId: itemId || svc.id,
    itemTitle: itemTitle || svc.en,
    itemDetail,
    priceLabel,
    buyerName,
    buyerContact,
    paymentMethod,
    customerDemand,
    lang,
  });
}

async function callPaidPacksFunction(payload, extraHeaders = {}) {
  const endpoint = getPaidPacksEndpoint();
  const { anonKey } = getSupabaseEnv();
  const { isSupabaseConfigured } = await import('../services/supabaseClient.js');
  if (!endpoint || !anonKey || !isSupabaseConfigured()) {
    throw new Error('Unlock service is being connected. Submit an order request to receive your PDF code.');
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Could not process pack request.');
  }
  return data;
}

export async function fetchPaidPacks() {
  const { getSupabase, isSupabaseConfigured } = await import('../services/supabaseClient.js');
  if (!isSupabaseConfigured()) return import.meta.env.DEV ? FALLBACK_PAID_PACKS : [];
  try {
    const data = await callPaidPacksFunction({ action: 'catalog' });
    if (Array.isArray(data?.packs)) return data.packs;
  } catch {
    try {
      const supabase = getSupabase();
      const { data } = await supabase
        .from('paid_packs')
        .select('id,title_en,title_my,summary_en,summary_my,price_aud_cents,price_thb,price_mmk,page_count,cover_path,stripe_payment_link,active,sort_order')
        .eq('active', true)
        .order('sort_order', { ascending: true });
      if (Array.isArray(data)) return data;
    } catch {
      // Only offer books confirmed available by the live catalogue.
    }
  }
  return [];
}

export const DEVICE_ID_STORAGE_KEY = 'trendy_device_id_v1';

export function getOrCreateClientDeviceId() {
  if (typeof window === 'undefined' || !window.localStorage) return '';
  try {
    const existing = String(window.localStorage.getItem(DEVICE_ID_STORAGE_KEY) || '').trim();
    if (existing && existing.length >= 10) return existing;
    const rand = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    const next = `dev_${rand}`;
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, next);
    return next;
  } catch {
    return '';
  }
}

export function getClientDeviceLabel() {
  if (typeof navigator === 'undefined') return '';
  const ua = String(navigator.userAgent || '');
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac';
  if (/Windows/i.test(ua)) return 'Windows';
  return 'Browser';
}

export function redeemPackCode(unlockCode) {
  const code = String(unlockCode || '').trim();
  const payload = {
    action: 'redeem',
    unlockCode: code,
  };
  if (code.toUpperCase().startsWith('CLUB-')) {
    const deviceId = getOrCreateClientDeviceId();
    if (deviceId) {
      payload.deviceId = deviceId;
      payload.deviceLabel = getClientDeviceLabel();
    }
  }
  return callPaidPacksFunction(payload);
}

export function verifyStripePackSession(sessionId, packId = '', planId = '') {
  return callPaidPacksFunction({
    action: 'verify_stripe',
    sessionId: String(sessionId || '').trim(),
    packId: String(packId || '').trim(),
    planId: String(planId || '').trim(),
  });
}

export async function submitStudioFeedback({
  serviceType = 'club_subscription',
  rating = 5,
  displayName = '',
  comment = '',
  lang = 'en',
} = {}) {
  const result = await callPaidPacksFunction({
    action: 'submit_feedback',
    serviceType,
    rating: Number(rating),
    displayName: String(displayName || '').trim(),
    comment: String(comment || '').trim(),
    lang: lang === 'my' ? 'my' : 'en',
  });

  const svc = STUDIO_SERVICES[serviceType] || STUDIO_SERVICES.club_subscription;
  submitServiceTelegramAlert({
    serviceType: 'customer_feedback',
    itemId: svc.id,
    itemTitle: `${Number(rating)}/5 ★ — ${svc.en}`,
    buyerName: String(displayName || '').trim() || 'Family Member',
    customerDemand: String(comment || '').trim(),
    lang,
  }).catch(() => {});

  return result;
}

export function normalizeAdminSecret(raw = '') {
  let cleaned = String(raw || '').trim();
  cleaned = cleaned.replace(/^TRENDY_PACKS_ADMIN_SECRET\s*=\s*/i, '').trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"'))
    || (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned.replace(/\s+/g, '');
}

export function buildVipMagicLink(memberCode = '', baseUrl = STUDIO_CANONICAL_BASE) {
  const fallbackBase = typeof window !== 'undefined' && window.location?.href
    ? window.location.href
    : STUDIO_CANONICAL_BASE;
  const url = new URL(baseUrl || STUDIO_CANONICAL_BASE, fallbackBase);
  url.search = '';
  url.searchParams.set('vip', String(memberCode || '').trim().toUpperCase());
  url.hash = 'packs';
  return url.toString();
}

export function adminIssueClubSubscription({
  adminSecret = '',
  planId = 'club-monthly',
  memberName = '',
  contact = '',
  channel = 'telegram',
  durationDays,
} = {}) {
  const secret = normalizeAdminSecret(adminSecret);
  if (!secret) throw new Error('Admin secret is required.');
  const payload = {
    action: 'admin_issue_subscription',
    planId,
    memberName: String(memberName || '').trim(),
    contact: String(contact || '').trim(),
    channel,
  };
  if (durationDays !== undefined && durationDays !== null && durationDays !== '') {
    payload.durationDays = Number(durationDays);
  }
  return callPaidPacksFunction(payload, { 'x-trendy-admin-secret': secret });
}

export function adminIssuePackOrder({
  adminSecret = '',
  packId = FALLBACK_PAID_PACKS[0].id,
  buyerEmail = '',
  paymentRef = '',
  channel = 'telegram',
  maxDownloads = 15,
} = {}) {
  const secret = normalizeAdminSecret(adminSecret);
  if (!secret) throw new Error('Admin secret is required.');
  return callPaidPacksFunction(
    {
      action: 'admin_issue',
      packId,
      buyerEmail: String(buyerEmail || '').trim(),
      paymentRef: String(paymentRef || '').trim(),
      channel,
      maxDownloads: Number(maxDownloads || 15),
    },
    { 'x-trendy-admin-secret': secret },
  );
}

export function adminListSubscriptions({ adminSecret = '', query = '' } = {}) {
  const secret = normalizeAdminSecret(adminSecret);
  if (!secret) throw new Error('Admin secret is required.');
  return callPaidPacksFunction(
    { action: 'admin_list_subscriptions', query: String(query || '').trim() },
    { 'x-trendy-admin-secret': secret },
  );
}

export function adminSetSubscriptionStatus({
  adminSecret = '',
  subscriptionId = '',
  status = 'active',
} = {}) {
  const secret = normalizeAdminSecret(adminSecret);
  if (!secret) throw new Error('Admin secret is required.');
  return callPaidPacksFunction(
    { action: 'admin_set_subscription_status', subscriptionId, status },
    { 'x-trendy-admin-secret': secret },
  );
}

export function claimLaunchPass({ deviceId = '', platform = 'android' } = {}) {
  const cleanId = String(deviceId || '').trim();
  if (cleanId.length < 8) {
    throw new Error('Device ID unavailable.');
  }
  return callPaidPacksFunction({
    action: 'claim_launch_pass',
    deviceId: cleanId,
    platform: String(platform || 'android').toLowerCase(),
  });
}

export function requestLiveVoiceToken({ memberCode = '', feature = 'birthday_helper' } = {}) {
  const code = String(memberCode || '').trim().toUpperCase();
  if (!code.startsWith('CLUB-')) {
    throw new Error('An active CLUB- VIP membership code is required for Live Voice.');
  }
  return callPaidPacksFunction({
    action: 'live_voice_token',
    memberCode: code,
    feature,
  });
}

const VIP_ISSUE_EMAIL_WEBHOOK = 'https://n8n-al8a.srv1707349.hstgr.cloud/webhook/trendy-vip-issue-email';

export async function adminIssueAndEmailViaN8n({
  adminSecret = '',
  planId = 'club-monthly',
  memberName = '',
  buyerEmail = '',
  paymentRef = '',
  durationDays,
} = {}) {
  const secret = normalizeAdminSecret(adminSecret);
  if (!secret) throw new Error('Admin secret is required.');
  const cleanEmail = String(buyerEmail || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Enter a valid customer email in Customer Contact first.');
  }
  const cleanPlan = planId === 'club-yearly' ? 'club-yearly' : 'club-monthly';
  const days = Number.isFinite(Number(durationDays)) && Number(durationDays) > 0
    ? Math.round(Number(durationDays))
    : (cleanPlan === 'club-yearly' ? 365 : 30);

  const response = await fetch(VIP_ISSUE_EMAIL_WEBHOOK, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-trendy-admin-secret': secret,
    },
    body: JSON.stringify({
      buyerEmail: cleanEmail,
      memberName: String(memberName || 'Trendy Family').trim().slice(0, 80),
      planId: cleanPlan,
      paymentRef: String(paymentRef || '').trim().slice(0, 80),
      durationDays: days,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.ok || !data?.memberCode) {
    throw new Error(data?.message || data?.error || `n8n auto-email failed (${response.status})`);
  }
  return data;
}
