import test from 'node:test';
import assert from 'node:assert/strict';
import { createPaidPacksHandler, generateUnlockCode } from '../supabase/functions/trendy-paid-packs/handler.js';
import {
  followStripeCheckout,
  STUDIO_SERVICES,
  FALLBACK_PAID_PACKS,
  submitPackOrderAlert,
  adminIssueClubSubscription,
  adminIssuePackOrder,
  buildOwnerAdminUrl,
  buildServiceTelegramUrl,
  buildTelegramBookUrl,
  buildVipMagicLink,
  formatServiceTelegramMessage,
  normalizeAdminSecret,
} from '../src/coloring/paidPacks.js';
import {
  CLUB_LAST_CODE_KEY,
  CLUB_STORAGE_KEY,
  readClubSession,
  FREE_BIRTHDAY_SCENES,
  FREE_BIRTHDAY_TRACKS,
  FREE_PAINT_IDS,
  FREE_STORY_IDS,
  extractVipCodeFromSearch,
  isBirthdaySceneFree,
  isBirthdayTrackFree,
  isPictureFree,
  isSessionValid,
  isStoryFree,
} from '../src/services/clubAccess.js';

function makeStore(seed = {}) {
  const packs = [
    {
      id: 'future-worlds-deluxe',
      title_en: 'Future Worlds Deluxe Print Pack',
      title_my: 'အနာဂတ်ကမ္ဘာ အထူးပုံနှိပ်စာအုပ်',
      summary_en: '16 high-res pages',
      summary_my: 'A4 ပုံကြီး ၁၆ ပုံ',
      price_aud_cents: 99,
      price_thb: 35,
      price_mmk: 3500,
      page_count: 16,
      cover_path: '/cover-cyber.jpg',
      storage_path: 'packs/future-worlds-deluxe.pdf',
      stripe_payment_link: '',
      active: true,
      sort_order: 1,
    },
    ...(seed.extraPacks || []),
  ];
  const orders = [...(seed.orders || [])];
  const metrics = {};

  return {
    packs,
    orders,
    metrics,
    async listActivePacks() {
      return packs.filter(p => p.active);
    },
    async getPackById(id) {
      return packs.find(p => p.id === id) || null;
    },
    async findOrderByCode(code) {
      return orders.find(o => o.unlock_code === code) || null;
    },
    async findOrderByPaymentRef(ref) {
      return orders.find(o => o.payment_ref === ref) || null;
    },
    async createOrder(order) {
      const saved = { id: `ord-${orders.length + 1}`, ...order };
      orders.push(saved);
      return saved;
    },
    async markOrderDownloaded(orderId, nextCount, downloadedAt) {
      const order = orders.find(o => o.id === orderId);
      if (order) {
        order.download_count = nextCount;
        order.last_downloaded_at = downloadedAt;
      }
    },
    async createSignedDownloadUrl(storagePath, expiresIn) {
      return `https://example.supabase.co/storage/v1/object/sign/paid-packs/${storagePath}?token=signed&ttl=${expiresIn}`;
    },
    async bumpMetric(field, date) {
      metrics[date] = metrics[date] || { catalog_views: 0, pack_unlocks: 0 };
      metrics[date][field] += 1;
    },
  };
}

function makeReq({ method = 'POST', origin = 'https://trendyshop.app', headers = {}, body, url = 'https://edge.local/trendy-paid-packs' }) {
  return new Request(url, {
    method,
    headers: {
      ...(origin ? { origin } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined,
  });
}

test('rejects disallowed origins and answers preflight for allowed origin', async () => {
  const store = makeStore();
  const handler = createPaidPacksHandler({ store });

  const badRes = await handler(makeReq({ origin: 'https://evil.example', body: { action: 'catalog' } }));
  assert.equal(badRes.status, 403);

  const preflightRes = await handler(makeReq({ method: 'OPTIONS', origin: 'https://trendyshop.app' }));
  assert.equal(preflightRes.status, 204);
  assert.equal(preflightRes.headers.get('access-control-allow-origin'), 'https://trendyshop.app');
});

test('catalog strips storage_path and increments daily view metric', async () => {
  const store = makeStore();
  const handler = createPaidPacksHandler({ store, now: () => new Date('2026-12-18T10:00:00Z') });

  const res = await handler(makeReq({ method: 'GET', url: 'https://edge.local/trendy-paid-packs?action=catalog' }));
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.packs.length, 1);
  assert.equal(data.packs[0].id, 'future-worlds-deluxe');
  assert.equal('storage_path' in data.packs[0], false);
  assert.equal('stripe_payment_link' in data.packs[0], false);
  assert.equal(store.metrics['2026-12-18'].catalog_views, 1);
});

test('redeem enforces code validity, expiry, download cap, and signs URL on success', async () => {
  const store = makeStore({
    orders: [
      {
        id: 'ord-valid',
        pack_id: 'future-worlds-deluxe',
        unlock_code: 'TRN-ABCD-2345',
        status: 'paid',
        download_count: 1,
        max_downloads: 3,
        expires_at: '2026-12-30T00:00:00Z',
      },
      {
        id: 'ord-expired',
        pack_id: 'future-worlds-deluxe',
        unlock_code: 'TRN-EXP0-0001',
        status: 'paid',
        download_count: 0,
        max_downloads: 5,
        expires_at: '2026-12-10T00:00:00Z',
      },
      {
        id: 'ord-capped',
        pack_id: 'future-worlds-deluxe',
        unlock_code: 'TRN-CAP0-0002',
        status: 'paid',
        download_count: 5,
        max_downloads: 5,
        expires_at: null,
      },
    ],
  });
  const handler = createPaidPacksHandler({ store, now: () => new Date('2026-12-18T10:00:00Z') });

  const okRes = await handler(makeReq({ body: { action: 'redeem', unlockCode: ' trn-abcd-2345 ' } }));
  assert.equal(okRes.status, 200);
  const okJson = await okRes.json();
  assert.match(okJson.downloadUrl, /packs\/future-worlds-deluxe\.pdf\?token=signed&ttl=300/);
  assert.equal(okJson.remainingDownloads, 1);
  assert.equal(store.orders[0].download_count, 2);

  const badCodeRes = await handler(makeReq({ body: { action: 'redeem', unlockCode: 'TRN-NOPE-9999' } }));
  assert.equal(badCodeRes.status, 404);

  const expRes = await handler(makeReq({ body: { action: 'redeem', unlockCode: 'TRN-EXP0-0001' } }));
  assert.equal(expRes.status, 403);

  const capRes = await handler(makeReq({ body: { action: 'redeem', unlockCode: 'TRN-CAP0-0002' } }));
  assert.equal(capRes.status, 403);
});

test('admin_issue requires constant-time secret and issues unlock codes', async () => {
  const store = makeStore();
  const handler = createPaidPacksHandler({
    store,
    adminSecret: 'super-secret-key',
    allowOfflineIssue: true,
    randomBytesFn: () => Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7]),
  });

  const denied = await handler(makeReq({
    headers: { 'x-trendy-admin-secret': 'wrong-secret' },
    body: { action: 'admin_issue', packId: 'future-worlds-deluxe' },
  }));
  assert.equal(denied.status, 401);

  for (const channel of ['telegram', 'stripe', undefined]) {
    for (const action of ['admin_issue', 'admin_issue_subscription']) {
      const inquiry = await handler(makeReq({
        headers: { 'x-trendy-admin-secret': 'super-secret-key' },
        body: { action, channel, packId:'future-worlds-deluxe', paymentRef: 'inquiry', paid: true },
      }));
      assert.equal(inquiry.status, 403);
    }
  }
  assert.equal(store.orders.length, 0);
  const granted = await handler(makeReq({
    headers: { 'x-trendy-admin-secret': 'super-secret-key' },
    body: { action: 'admin_issue', packId: 'future-worlds-deluxe', channel: 'manual', paymentRef: 'offline-123', maxDownloads: 10 },
  }));
  assert.equal(granted.status, 201);
  const issued = await granted.json();
  assert.match(issued.unlockCode, /^TRN-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);
  assert.equal(issued.unlockCode, generateUnlockCode(() => Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7])));
  assert.equal(store.orders.length, 1);
  assert.equal(store.orders[0].channel, 'manual');
});

test('each printable book code returns only the ordered edition', async () => {
  const store = makeStore({ extraPacks: FALLBACK_PAID_PACKS.map(pack => ({
    ...pack, storage_path: 'packs/' + pack.id + '-20261220.pdf',
  })) });
  const adminSecret = 'test-only';
  const handler = createPaidPacksHandler({ store, adminSecret, allowOfflineIssue:true });
  for (const { id } of FALLBACK_PAID_PACKS) {
    const issued = await handler(makeReq({
      headers: { 'x-trendy-admin-secret': adminSecret },
      body: { action: 'admin_issue', packId: id, channel: 'manual', paymentRef: 'offline-' + id },
    }));
    assert.equal(issued.status, 201);
    const { unlockCode } = await issued.json();
    const response = await handler(makeReq({ body: { action: 'redeem', unlockCode } }));
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.pack.id, id);
    assert.equal(result.packs, undefined);
    assert.ok(new URL(result.downloadUrl).pathname.endsWith('/packs/' + id + '-20261220.pdf'));
    if (id === 'cozy-cute-bold-easy') assert.ok(new URL(result.a5Url).pathname.endsWith('/packs/cozy-cute-bold-easy-20261220-A5.pdf'));
    else assert.equal(result.a5Url, undefined);
  }
});

test('order confirmation requires a matching Telegram receipt', async (t) => {
  const payload = { orderRef: 'PACK-TEST' };
  const receipt = { ok: true, notified: true, ...payload };
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json(receipt));
  assert.equal((await submitPackOrderAlert(payload)).ok, true);
  for (const data of [{}, { ...receipt, orderRef: 'other' }, { ...receipt, notified: false }]) {
    mock.mock.mockImplementation(async () => Response.json(data));
    assert.equal((await submitPackOrderAlert(payload)).ok, false);
  }
});

test('legacy Stripe secrets and browser hints cannot issue pack codes', async () => {
  const store = makeStore();
  const handler = createPaidPacksHandler({store, stripeSecretKey:'sk_test_mock'});
  const response = await handler(makeReq({body:{action:'verify_stripe',sessionId:'cs_test_sample',packId:'future-worlds-deluxe'}}));
  assert.equal(response.status,503);
  assert.equal(store.orders.length,0);
});

test('service-tagged Telegram messages and prefilled URLs identify all four Studio services', () => {
  const samples = [
    {
      serviceType: 'story_books',
      itemTitle: 'The Lantern Valley',
      itemId: 'story-valley',
      itemDetail: 'Bilingual Story Book (EN)',
    },
    {
      serviceType: 'painting',
      itemTitle: 'Cyber Pop Idol Stage',
      itemId: 'char-kpop-idol',
      itemDetail: 'Paint Live Scene',
    },
    {
      serviceType: 'birthday_card',
      itemTitle: 'Space Birthday Card',
      itemId: 'space',
      itemDetail: 'Soundtrack: Music Box',
    },
    {
      serviceType: 'paid_pack',
      itemTitle: 'Future Worlds Deluxe Print Pack',
      itemId: 'future-worlds-deluxe',
      itemDetail: '16 A4 pages',
    },
  ];

  for (const sample of samples) {
    const svc = STUDIO_SERVICES[sample.serviceType];
    const msg = formatServiceTelegramMessage({ ...sample, orderRef: 'TRN-TEST1' });
    assert.match(msg, new RegExp(`Trendy Studio · .* ${svc.en}`));
    assert.match(msg, new RegExp(`Service: ${svc.en}`));
    assert.ok(msg.includes(sample.itemTitle));
    assert.ok(msg.includes(sample.itemId));

    const url = buildServiceTelegramUrl({ ...sample, orderRef: 'TRN-TEST1' });
    assert.ok(url.startsWith('https://t.me/TrendyAppShop_bot?text='));
    const decoded = decodeURIComponent(url.split('?text=')[1]);
    assert.equal(decoded, msg);
  }
});

test('club subscription issuing, multi-pack CLUB redeem, expiry check, and feedback validation work', async () => {
  const subs = [];
  const feedbacks = [];
  const packs = [
    {
      id: 'future-worlds-deluxe',
      title_en: 'Future Worlds Deluxe',
      title_my: 'Future Worlds MY',
      summary_en: '16p',
      summary_my: '16p',
      price_aud_cents: 99,
      price_thb: 35,
      price_mmk: 3500,
      page_count: 16,
      cover_path: '/cover-cyber.jpg',
      storage_path: 'packs/future-worlds-deluxe.pdf',
      stripe_payment_link: '',
      active: true,
      sort_order: 1,
    },
    {
      id: 'mega-bilingual-bundle',
      title_en: 'Mega Bilingual Bundle',
      title_my: 'Mega MY',
      summary_en: '48p',
      summary_my: '48p',
      price_aud_cents: 299,
      price_thb: 99,
      price_mmk: 9500,
      page_count: 48,
      cover_path: '/cover-galaxy.jpg',
      storage_path: 'packs/mega-bilingual-bundle.pdf',
      stripe_payment_link: '',
      active: true,
      sort_order: 2,
    },
  ];
  const store = {
    async listActivePacks() { return packs; },
    async listActivePacksWithStorage() { return packs; },
    async getPackById(id) { return packs.find(p => p.id === id) || null; },
    async findOrderByCode() { return null; },
    async findOrderByPaymentRef() { return null; },
    async createOrder(o) { return o; },
    async markOrderDownloaded() {},
    async createSignedDownloadUrl(p) { return `https://signed.local/${p}`; },
    async findSubscriptionByCode(c) { return subs.find(s => s.member_code === c) || null; },
    async listSubscriptions() { return [...subs].reverse(); },
    async createSubscription(s) { const row = { id: `sub-${subs.length + 1}`, ...s }; subs.push(row); return row; },
    async markSubscriptionUnlocked(id, ts) { const s = subs.find(x => x.id === id); if (s) s.last_unlocked_at = ts; },
    async updateSubscriptionStatus(id, status) {
      const s = subs.find(x => x.id === id);
      if (!s) return null;
      s.status = status;
      return s;
    },
    async createFeedback(fb) { feedbacks.push(fb); return fb; },
  };
  let fakeNow = new Date('2026-12-18T10:00:00Z');
  const handler = createPaidPacksHandler({
    store,
    adminSecret: 'club-admin-secret',
    allowOfflineIssue: true,
    now: () => fakeNow,
    randomBytesFn: () => Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]),
  });

  const issueRes = await handler(makeReq({
    headers: { 'x-trendy-admin-secret': 'club-admin-secret' },
    body: { action: 'admin_issue_subscription', planId: 'club-monthly', memberName: 'May', durationDays: 30, channel:'qr', paymentRef:'bank-123' },
  }));
  assert.equal(issueRes.status, 201);
  const issued = await issueRes.json();
  assert.match(issued.memberCode, /^CLUB-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/);

  const redeemClub = await handler(makeReq({ body: { action: 'redeem', unlockCode: issued.memberCode, deviceId: 'dev_club-test' } }));
  assert.equal(redeemClub.status, 200);
  const clubData = await redeemClub.json();
  assert.equal(clubData.membership.planId, 'club-monthly');
  assert.equal(clubData.packs.length, 2);
  const status = await handler(makeReq({ body: { action: 'redeem', unlockCode: issued.memberCode, statusOnly: true, deviceId: 'dev_club-test' } }));
  assert.deepEqual(await status.json(), { membership: clubData.membership });

  const listAll = await handler(makeReq({
    headers: { 'x-trendy-admin-secret': 'club-admin-secret' },
    body: { action: 'admin_list_subscriptions', query: 'may' },
  }));
  assert.equal(listAll.status, 200);
  const listed = await listAll.json();
  assert.equal(listed.subscriptions.length, 1);
  assert.equal(listed.subscriptions[0].memberCode, issued.memberCode);

  const pauseRes = await handler(makeReq({
    headers: { 'x-trendy-admin-secret': 'club-admin-secret' },
    body: { action: 'admin_set_subscription_status', subscriptionId: listed.subscriptions[0].id, status: 'paused' },
  }));
  assert.equal(pauseRes.status, 200);
  const blockedRedeem = await handler(makeReq({ body: { action: 'redeem', unlockCode: issued.memberCode, deviceId: 'dev_club-test' } }));
  assert.equal(blockedRedeem.status, 403);

  const reactivateRes = await handler(makeReq({
    headers: { 'x-trendy-admin-secret': 'club-admin-secret' },
    body: { action: 'admin_set_subscription_status', subscriptionId: listed.subscriptions[0].id, status: 'active' },
  }));
  assert.equal(reactivateRes.status, 200);
  const restoredRedeem = await handler(makeReq({ body: { action: 'redeem', unlockCode: issued.memberCode, deviceId: 'dev_club-test' } }));
  assert.equal(restoredRedeem.status, 200);

  fakeNow = new Date('2027-02-01T00:00:00Z');
  const expiredClub = await handler(makeReq({ body: { action: 'redeem', unlockCode: issued.memberCode, deviceId: 'dev_club-test' } }));
  assert.equal(expiredClub.status, 403);

  const badFb = await handler(makeReq({ body: { action: 'submit_feedback', serviceType: 'birthday_card', rating: 6, comment: 'Great' } }));
  assert.equal(badFb.status, 400);

  const goodFb = await handler(makeReq({ body: { action: 'submit_feedback', serviceType: 'birthday_card', rating: 5, displayName: 'Nilar', comment: 'Loved the song!' } }));
  assert.equal(goodFb.status, 201);
  assert.equal(feedbacks.length, 1);
  assert.equal(feedbacks[0].approved, false);
});

test('Hybrid Freemium allowances and Club session expiry behave accurately', () => {
  assert.equal(FREE_PAINT_IDS.size, 27);
  assert.equal(isPictureFree('park-home'), true);
  assert.equal(isPictureFree('ocean-turtle'), true);
  assert.equal(isPictureFree('cozy-cloud-cafe'), true);
  assert.equal(isPictureFree('bldg-future-city'), false);
  assert.equal(isPictureFree('char-bubble-axolotl'), false);
  assert.equal(FREE_STORY_IDS.size, 12);
  assert.equal(isStoryFree('valley'), true);
  assert.equal(isStoryFree('festival'), true);
  assert.equal(isStoryFree('cyber'), false);
  assert.equal(isStoryFree('skycafe'), false);
  assert.equal(FREE_BIRTHDAY_SCENES.size, 7);
  assert.equal(isBirthdaySceneFree('space'), true);
  assert.equal(isBirthdaySceneFree('pastel-clouds'), true);
  assert.equal(isBirthdaySceneFree('disco-sparkle'), true);
  assert.equal(isBirthdaySceneFree('tropical-sunset'), true);
  assert.equal(isBirthdaySceneFree('retro-arcade'), true);
  assert.equal(isBirthdaySceneFree('stadium-lights'), true);
  assert.equal(isBirthdaySceneFree('lanterns'), false);
  assert.equal(isBirthdaySceneFree('golden-aurora'), false);
  assert.equal(isBirthdaySceneFree('confetti-luxe'), false);
  assert.equal(isBirthdaySceneFree('emerald-crown'), false);
  assert.equal(FREE_BIRTHDAY_TRACKS.size, 3);
  assert.equal(isBirthdayTrackFree('chimes'), true);
  assert.equal(isBirthdayTrackFree('lullaby-harp'), true);
  assert.equal(isBirthdayTrackFree('golden-lanterns'), false);
  assert.equal(isBirthdayTrackFree('kpop-sparkle'), false);

  const nowMs = Date.parse('2026-12-18T12:00:00Z');
  assert.equal(isSessionValid({ status: 'paused', memberCode: 'CLUB-ABCD-2345', renewsAt: '2027-01-18T12:00:00Z' }, nowMs), false);
  assert.equal(isSessionValid({ memberCode: 'CLUB-ABCD-2345', renewsAt: '2027-01-18T12:00:00Z' }, nowMs), true);
  assert.equal(isSessionValid({ memberCode: 'CLUB-ABCD-2345', renewsAt: '2026-12-10T12:00:00Z' }, nowMs), false);
  assert.equal(CLUB_LAST_CODE_KEY, 'trendy_club_last_code_v1');
});

test('buildOwnerAdminUrl pre-fills club and pack approval URLs and issuer helpers guard missing secrets', () => {
  const clubUrl = new URL(buildOwnerAdminUrl({
    mode: 'club',
    planId: 'club-yearly',
    buyerName: 'Khin May',
    buyerContact: '@khinmay',
    orderRef: 'CLUB-TEST',
  }));
  assert.equal(clubUrl.origin + clubUrl.pathname, 'https://trendyshop.app/coloring/');
  assert.equal(clubUrl.searchParams.get('admin'), '1');
  assert.equal(clubUrl.searchParams.get('mode'), 'club');
  assert.equal(clubUrl.searchParams.get('plan'), 'club-yearly');
  assert.equal(clubUrl.searchParams.get('name'), 'Khin May');
  assert.equal(clubUrl.searchParams.get('contact'), '@khinmay');
  assert.equal(clubUrl.searchParams.get('ref'), 'CLUB-TEST');

  const packUrl = new URL(buildOwnerAdminUrl({
    mode: 'pack',
    packId: 'future-worlds-deluxe',
    orderRef: 'PACK-123',
  }));
  assert.equal(packUrl.searchParams.get('mode'), 'pack');
  assert.equal(packUrl.searchParams.get('pack'), 'future-worlds-deluxe');
  assert.equal(packUrl.searchParams.get('ref'), 'PACK-123');

  assert.throws(() => adminIssueClubSubscription({ adminSecret: '' }), /Admin secret is required/);
  assert.throws(() => adminIssuePackOrder({ adminSecret: '   ' }), /Admin secret is required/);

  const hex64 = '0123456789abcdef'.repeat(4);
  assert.equal(normalizeAdminSecret(`  TRENDY_PACKS_ADMIN_SECRET="${hex64}" \n`), hex64);
  assert.equal(normalizeAdminSecret(`'${hex64}'`), hex64);

  const magic = buildVipMagicLink('club-abcd-2345');
  assert.equal(magic, 'https://trendyshop.app/coloring/?vip=CLUB-ABCD-2345#packs');
  assert.equal(extractVipCodeFromSearch('?vip= club-abcd-2345 '), 'CLUB-ABCD-2345');
  assert.equal(extractVipCodeFromSearch('?code=TRN-ABCD-2345'), '');
});

test('live_voice_token enforces VIP membership, per-member cap, and global daily budget cap', async () => {
  const voiceUsage = new Map();
  const subs = new Map([
    [
      'CLUB-ACTIVE-1111',
      {
        id: 'sub-1',
        member_code: 'CLUB-ACTIVE-1111',
        status: 'active',
        renews_at: '2027-01-15T00:00:00.000Z',
      },
    ],
    [
      'CLUB-PAUSED-2222',
      {
        id: 'sub-2',
        member_code: 'CLUB-PAUSED-2222',
        status: 'paused',
        renews_at: '2027-01-15T00:00:00.000Z',
      },
    ],
  ]);

  const fakeSecret = 'TEST_ONLY_NEVER_RETURN_THIS_KEY';
  let tokenCalls = 0;

  const store = {
    async findSubscriptionByCode(code) {
      return subs.get(code) || null;
    },
    async getVoiceUsage(code, date) {
      return voiceUsage.get(`${code}:${date}`) || null;
    },
    async bumpVoiceUsage(code, date, sessionsUsed, secondsBudgeted) {
      voiceUsage.set(`${code}:${date}`, {
        sessions_used: sessionsUsed,
        seconds_budgeted: secondsBudgeted,
      });
    },
  };

  const handler = createPaidPacksHandler({
    store,
    geminiApiKey: fakeSecret,
    voiceGlobalDailyLimit: 2,
    now: () => new Date('2026-12-19T06:00:00.000Z'),
    fetchFn: async (url, init) => {
      assert.equal(url, 'https://generativelanguage.googleapis.com/v1beta/auth_tokens');
      assert.equal(init.headers['x-goog-api-key'], fakeSecret);
      const parsed = JSON.parse(init.body);
      assert.equal(parsed.uses, 1);
      tokenCalls += 1;
      return new Response(JSON.stringify({ name: `auth_tokens/eph_${tokenCalls}` }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    },
  });

  const post = (body) => handler(new Request('https://example.supabase.co/functions/v1/trendy-paid-packs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://trendyshop.app' },
    body: JSON.stringify(body),
  }));

  // Non-VIP / missing code rejected
  const rNoVip = await post({ action: 'live_voice_token', memberCode: 'TRN-1234-5678' });
  assert.equal(rNoVip.status, 403);

  // Paused subscription rejected
  const rPaused = await post({ action: 'live_voice_token', memberCode: 'CLUB-PAUSED-2222' });
  assert.equal(rPaused.status, 403);

  // Active VIP gets ephemeral token (never exposes real API key)
  const r1 = await post({ action: 'live_voice_token', memberCode: 'CLUB-ACTIVE-1111', feature: 'birthday_helper' });
  assert.equal(r1.status, 200);
  const d1 = await r1.json();
  assert.equal(d1.ok, true);
  assert.equal(d1.token, 'auth_tokens/eph_1');
  assert.equal(d1.maxSessionSeconds, 180);
  assert.equal(d1.silenceTimeoutSeconds, 25);
  assert.equal(d1.sessionsUsedToday, 1);
  assert.equal(JSON.stringify(d1).includes(fakeSecret), false);

  // Second call succeeds (hits global cap of 2)
  const r2 = await post({ action: 'live_voice_token', memberCode: 'CLUB-ACTIVE-1111', feature: 'birthday_helper' });
  assert.equal(r2.status, 200);

  // Third call blocked by GLOBAL daily budget guard
  const r3 = await post({ action: 'live_voice_token', memberCode: 'CLUB-ACTIVE-1111', feature: 'birthday_helper' });
  assert.equal(r3.status, 429);
  assert.equal(tokenCalls, 2);
});

test('claim_launch_pass grants 60-day pass once per device, never resets, respects kill-switch, and blocks AI Voice', async () => {
  const passes = new Map();
  let setting = { key: 'launch_pass_60d', enabled: true, days: 60 };
  const handler = createPaidPacksHandler({
    adminSecret: 'admin-s',
    geminiApiKey: 'fake-key',
    store: {
      listActivePacks: async () => [],
      getAppSetting: async () => setting,
      findLaunchPass: async (hash) => passes.get(hash) || null,
      createLaunchPass: async (row) => { passes.set(row.device_id, row); return row; },
      findSubscriptionByCode: async () => null,
    },
  });
  const post = (body) => handler(new Request('https://example.supabase.co/functions/v1/trendy-paid-packs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://localhost' },
    body: JSON.stringify(body),
  }));

  // 1) New Android device gets 60-day pass
  const r1 = await post({ action: 'claim_launch_pass', deviceId: 'android-abc123456789', platform: 'android' });
  assert.equal(r1.status, 201);
  const d1 = await r1.json();
  assert.equal(d1.isNew, true);
  assert.equal(d1.membership.planId, 'launch-60d');
  assert.equal(d1.membership.status, 'active');
  assert.equal(d1.membership.daysRemaining, 60);
  assert.equal(d1.membership.aiVoiceIncluded, false);

  // 2) Reinstall on same device returns original expiresAt (never resets)
  const r2 = await post({ action: 'claim_launch_pass', deviceId: 'android-abc123456789', platform: 'android' });
  assert.equal(r2.status, 200);
  const d2 = await r2.json();
  assert.equal(d2.isNew, false);
  assert.equal(d2.membership.renewsAt, d1.membership.renewsAt);

  // 3) Launch pass cannot touch metered Gemini Live Voice
  const rv = await post({ action: 'live_voice_token', memberCode: d1.memberCode, feature: 'story_buddy' });
  assert.equal(rv.status, 403);

  // 4) A disabled promotion never returns an active pass, even to a previous device.
  setting = { key: 'launch_pass_60d', enabled: false, days: 60 };
  const rNew = await post({ action: 'claim_launch_pass', deviceId: 'android-newdevice9999', platform: 'android' });
  assert.equal(rNew.status, 403);
  const rExisting = await post({ action: 'claim_launch_pass', deviceId: 'android-abc123456789', platform: 'android' });
  assert.equal(rExisting.status, 403);
  assert.equal((await rExisting.json()).membership, undefined);
  assert.equal(passes.size, 1);
});

test('retiring a cached launch pass preserves paid VIP, free content and unrelated storage', () => {
  const saved = globalThis.window;
  const values = new Map([[CLUB_LAST_CODE_KEY, 'CLUB-ABCD-2345'], ['art', 'saved']]);
  globalThis.window = { localStorage: {
    getItem: key => values.get(key), removeItem: key => values.delete(key),
  } };
  try {
    const base = { status: 'active', renewsAt: new Date(Date.now() + 86400000).toISOString() };
    for (const promo of [{ memberCode:'LAUNCH-PASS' }, { memberCode:'old', planId:'launch-60d' }]) {
      values.set(CLUB_STORAGE_KEY, JSON.stringify({ ...base, ...promo }));
      assert.equal(readClubSession(), null);
      assert.equal(values.has(CLUB_STORAGE_KEY), false);
    }
    const paid = { ...base, memberCode:'CLUB-ABCD-2345', planId:'club-monthly' };
    values.set(CLUB_STORAGE_KEY, JSON.stringify(paid));
    assert.deepEqual(readClubSession(), paid);
    assert.equal(values.get(CLUB_LAST_CODE_KEY), paid.memberCode);
    assert.equal(values.get('art'), 'saved');
    assert.equal(isStoryFree('valley'), true);
    assert.equal(isBirthdaySceneFree('space'), true);
  } finally {
    if (saved === undefined) delete globalThis.window;
    else globalThis.window = saved;
  }
});

test('iOS pass: native only, original expiry, no reset after expiry or revocation', async () => {
  let row;
  let time = Date.UTC(2026, 0, 1);
  let config = null;
  const handler = createPaidPacksHandler({
    now: () => new Date(time),
    store: {
      getAppSetting: async () => config,
      findLaunchPass: async () => row,
      createLaunchPass: async pass => (row = pass),
    },
  });
  const claim = (origin = 'capacitor://localhost', deviceId = 'ios-0123456789abcdef') =>
    handler(makeReq({ origin, body: { action: 'claim_launch_pass', deviceId, platform: 'ios', days: 365 } }));
  assert.equal((await claim()).status, 503);
  config = { enabled: true, days: 60 };
  assert.equal((await claim('https://trendyshop.app')).status, 403);
  assert.equal((await claim('https://localhost')).status, 403);
  assert.equal((await claim(undefined, 'android-12345678')).status, 403);
  assert.equal(row, undefined);
  const first = await (await claim()).json();
  assert.equal(first.membership.daysRemaining, 60);
  assert.equal(row.platform, 'ios');
  assert.match(row.device_id, /^[a-f0-9]{64}$/);
  time += 86400000;
  assert.equal((await (await claim()).json()).membership.daysRemaining, 59);
  row.status = 'revoked';
  assert.equal((await (await claim()).json()).membership.status, 'revoked');
  row.status = 'active';
  time += 59 * 86400000;
  const expired = await (await claim()).json();
  assert.equal(expired.isNew, false);
  assert.equal(expired.membership.status, 'expired');
  assert.equal(expired.membership.renewsAt, first.membership.renewsAt);
});

test('payment metadata alone cannot activate Club', async () => {
  const handler = createPaidPacksHandler({
    store: { syncStripe: () => assert.fail('must not fulfill') },
    stripeConfig: { key:'sk_test_mock', secret:'whsec_test', prices:{}, deliver:()=>{} },
    fetchFn: async () => Response.json({ id:'cs_test_sample', object:'checkout.session', status:'complete',
      livemode:false, payment_status:'paid', metadata:{plan_id:'club-monthly'} }),
  });
  const response = await handler(makeReq({body:{action:'verify_stripe',sessionId:'cs_test_sample',planId:'club-monthly'}}));
  assert.equal(response.status,422);
});

test('CLUB VIP enforces 3-device family limit and supports admin device reset', async () => {
  const devices = new Map();
  const sub = {
    id: 'sub-dev-1',
    member_code: 'CLUB-FAM1-2345',
    plan_id: 'club-monthly',
    member_name: 'Family Test',
    status: 'active',
    renews_at: '2027-02-01T00:00:00.000Z',
  };

  const store = {
    async findSubscriptionByCode(code) {
      return code === sub.member_code ? sub : null;
    },
    async listActivePacksWithStorage() {
      return [{ id: 'pack-1', title_en: 'Pack 1', active: true, storage_path: 'pack-1.pdf' }];
    },
    async createSignedDownloadUrl() {
      return 'https://example.supabase.co/signed.pdf';
    },
    async markSubscriptionUnlocked() {},
    async listSubscriptionDevices(code) {
      return Array.from((devices.get(code) || new Map()).values());
    },
    async upsertSubscriptionDevice(code, deviceId, deviceLabel, lastSeenAt) {
      if (!devices.has(code)) devices.set(code, new Map());
      devices.get(code).set(deviceId, { device_id: deviceId, device_label: deviceLabel, last_seen_at: lastSeenAt });
    },
    async clearSubscriptionDevices(code) {
      devices.delete(code);
    },
  };

  const handler = createPaidPacksHandler({
    store,
    adminSecret: 'admin_secret_123456',
    now: () => new Date('2026-12-19T08:00:00.000Z'),
  });

  const post = (body, headers = {}) => handler(new Request('https://example.supabase.co/functions/v1/trendy-paid-packs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://trendyshop.app', ...headers },
    body: JSON.stringify(body),
  }));

  // Leaving out the device ID must not skip the limit
  for (const statusOnly of [false, true]) {
    const r = await post({ action: 'redeem', unlockCode: 'CLUB-FAM1-2345', statusOnly });
    assert.equal(r.status, 400);
    assert.equal((await r.json()).membership, undefined);
  }
  assert.equal(devices.size, 0);

  // A group code comes from server settings, not source
  const groupHandler = createPaidPacksHandler({ store, clubGroupCodes: ['CLUB-FAM1-2345'], now: () => new Date('2026-12-19T08:00:00.000Z') });
  const group = await groupHandler(new Request('https://example.supabase.co/functions/v1/trendy-paid-packs', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://trendyshop.app' },
    body: JSON.stringify({ action: 'redeem', unlockCode: 'CLUB-FAM1-2345', deviceId: 'dev_1' }),
  }));
  assert.equal((await group.json()).membership.maxDevices, 10);
  devices.clear();

  // Devices 1, 2, 3 succeed
  for (const [idx, id] of [[1, 'dev_1'], [2, 'dev_2'], [3, 'dev_3']]) {
    const r = await post({ action: 'redeem', unlockCode: 'CLUB-FAM1-2345', deviceId: id, deviceLabel: 'Phone' });
    assert.equal(r.status, 200);
    const d = await r.json();
    assert.equal(d.membership.devicesUsed, idx);
    assert.equal(d.membership.maxDevices, 3);
  }

  // Re-unlocking on Device 1 reuses slot 1 (still 3/3)
  const rRepeat = await post({ action: 'redeem', unlockCode: 'CLUB-FAM1-2345', deviceId: 'dev_1', deviceLabel: 'Phone' });
  assert.equal(rRepeat.status, 200);
  assert.equal((await rRepeat.json()).membership.devicesUsed, 3);

  // Device 4 is blocked politely
  const r4 = await post({ action: 'redeem', unlockCode: 'CLUB-FAM1-2345', deviceId: 'dev_4', deviceLabel: 'Tablet' });
  assert.equal(r4.status, 403);
  const d4 = await r4.json();
  assert.match(d4.error, /3-device limit/);

  // Admin resets devices -> Device 4 now succeeds (1/3)
  const rReset = await post(
    { action: 'admin_reset_subscription_devices', memberCode: 'CLUB-FAM1-2345' },
    { 'x-trendy-admin-secret': 'admin_secret_123456' },
  );
  assert.equal(rReset.status, 200);
  const r4After = await post({ action: 'redeem', unlockCode: 'CLUB-FAM1-2345', deviceId: 'dev_4', deviceLabel: 'Tablet' });
  assert.equal(r4After.status, 200);
  assert.equal((await r4After.json()).membership.devicesUsed, 1);
});

test('claim_launch_pass tracks open_count and sends one-time milestone alert when should_alert is true', async () => {
  const passes = new Map();
  let alertFired = 0;
  const alerts = [];

  const store = {
    async findLaunchPass(hash) {
      return passes.get(hash) || null;
    },
    async getAppSetting() {
      return { key: 'launch_pass_60d', enabled: true, days: 60 };
    },
    async createLaunchPass(row) {
      const saved = { ...row, open_count: 1, last_seen_at: row.started_at };
      passes.set(row.device_id, saved);
      return saved;
    },
    async touchLaunchPass(hash, lastSeenAt, openCount) {
      const existing = passes.get(hash);
      if (existing) {
        existing.last_seen_at = lastSeenAt;
        existing.open_count = openCount;
      }
    },
    async checkLaunchMilestone() {
      alertFired += 1;
      if (alertFired === 1) {
        return {
          should_alert: true,
          milestone: 'under_100',
          total_devices: 1,
          android_devices: 1,
          ios_devices: 0,
          active_passes: 1,
          reinstall_events: 0,
        };
      }
      return {
        should_alert: false,
        milestone: 'under_100',
        total_devices: 1,
        android_devices: 1,
        ios_devices: 0,
        active_passes: 1,
        reinstall_events: 1,
      };
    },
  };

  const handler = createPaidPacksHandler({
    store,
    now: () => new Date('2026-12-22T12:00:00.000Z'),
    onLaunchMilestone: async (payload) => { alerts.push(payload); },
  });

  const post = (body) => handler(new Request('https://example.supabase.co/functions/v1/trendy-paid-packs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://localhost' },
    body: JSON.stringify(body),
  }));

  const first = await post({ action: 'claim_launch_pass', deviceId: 'android-dev-12345', platform: 'android' });
  assert.equal(first.status, 201);
  const firstJson = await first.json();
  assert.equal(firstJson.isNew, true);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].milestone, 'under_100');
  assert.equal(alerts[0].totalDevices, 1);

  const second = await post({ action: 'claim_launch_pass', deviceId: 'android-dev-12345', platform: 'android' });
  assert.equal(second.status, 200);
  const secondJson = await second.json();
  assert.equal(secondJson.isNew, false);
  const stored = Array.from(passes.values())[0];
  assert.equal(stored.open_count, 2);
  assert.equal(alerts.length, 1);
});

test('owner key needs the secret and confirmation, is never a sale, and is not duplicated', async () => {
  const rows = [];
  const store = { listSubscriptions: async () => rows,
    createSubscription: async row => { rows.push({ id: String(rows.length), ...row }); return rows.at(-1); } };
  const handler = createPaidPacksHandler({ store, adminSecret: 'owner' });
  const issue = (extra = {}, secret = 'owner') => handler(makeReq({
    headers: { 'x-trendy-admin-secret': secret },
    body: { action: 'owner_issue_club', contact: 'Mum@example.com', durationDays: 60, confirmNotStripe: true, confirmFreeGift: true, ...extra },
  }));
  assert.equal((await issue({}, 'wrong')).status, 401);
  assert.equal((await issue({}, '')).status, 401);
  assert.equal((await issue({ confirmNotStripe: 'true' })).status, 400);
  assert.equal((await issue({ durationDays: 1095 })).status, 400);
  assert.equal((await issue({ contact: ' ' })).status, 400);
  for (const confirmFreeGift of [undefined, false, 'true']) assert.equal((await issue({ confirmFreeGift })).status, 402);
  assert.equal(rows.length, 0);
  const res = await issue({ channel: 'stripe' });
  assert.equal(res.status, 201);
  const key = await res.json();
  assert.match(key.memberCode, /^CLUB-/);
  assert.equal(key.stripePaid, false);
  assert.equal(rows[0].channel, 'manual');
  assert.equal(Math.round((new Date(rows[0].renews_at) - new Date(rows[0].started_at)) / 86400000), 60);
  assert.equal((await issue({ contact: 'mum@example.com' })).status, 409);
  rows[0].status = 'cancelled';
  assert.equal((await issue()).status, 201);
});

test('the owner can email a gift code, but not a paid, paused, ended or unknown one', async () => {
  const future = '2099-01-01T00:00:00.000Z';
  const row = { id: 'row-1', member_code: 'CLUB-ABCD-1234', member_name: 'Sunshine Home', channel: 'manual', status: 'active', renews_at: future };
  let current = row, sent = [], fail = false;
  const make = sendGiftEmail => createPaidPacksHandler({ adminSecret: 'owner', sendGiftEmail,
    store: { findSubscriptionByCode: async code => current?.member_code === code ? current : null } });
  const handler = make(async p => { if (fail) throw new Error('down'); sent.push(p); });
  const call = (extra = {}, secret = 'owner', h = handler) => h(makeReq({ headers: { 'x-trendy-admin-secret': secret },
    body: { action: 'owner_email_club_code', memberCode: 'club-abcd-1234', email: 'Home@Example.com', ...extra } }));
  assert.equal((await call({}, 'wrong')).status, 401);
  assert.equal((await call({}, 'owner', make(null))).status, 503);
  for (const email of ['', 'x', 'a@b.com,c@d.com', 'A <a@b.com>', 'a'.repeat(250) + '@example.com']) assert.equal((await call({ email })).status, 400, email);
  assert.equal((await call({ memberCode: 'CLUB-ZZZZ-9999' })).status, 404);
  for (const change of [{ channel: 'stripe' }, { status: 'paused' }, { status: 'cancelled' }, { renews_at: '2020-01-01T00:00:00.000Z' }]) {
    current = { ...row, ...change };
    assert.equal((await call()).status, 403, JSON.stringify(change));
  }
  current = row;
  fail = true;
  assert.equal((await call()).status, 502);
  assert.equal(sent.length, 0);
  fail = false;
  const res = await call({ until: '2199-01-01', code: 'CLUB-FAKE-0000' });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true, email: 'home@example.com' });
  const { idempotencyKey, ...mail } = sent[0];
  assert.match(idempotencyKey, /^gift_row-1_\d+$/);
  assert.deepEqual(mail, { email: 'home@example.com', code: 'CLUB-ABCD-1234', name: 'Sunshine Home', until: future, devices: 3 });
});

test('the return page keeps checking until the code is sent and stops on refusal', async () => {
  const run = async (answers) => {
    const seen = [];
    const end = await followStripeCheckout('cs_test_x', s => seen.push(s), { wait: async () => {}, tries: 4,
      verify: async () => { const a = answers.shift(); if (a instanceof Error) throw a; return { status: a }; } });
    return [end, seen];
  };
  const err = status => Object.assign(new Error('x'), { status });
  assert.deepEqual(await run(['pending', 'pending', 'sent']), ['sent', ['pending', 'sent']]);
  assert.deepEqual(await run([err(502), 'sent']), ['sent', ['sent']]);
  assert.deepEqual(await run([err(403), 'sent']), ['error', ['error']]);
  assert.deepEqual(await run([err(502), err(502), err(502), err(502)]), ['error', ['error']]);
  assert.deepEqual(await run(['pending', 'pending', 'pending', 'pending']), ['pending', ['pending']]);
});

test('a book question opens the bot with the book chosen, even for a first-time customer', async () => {
  const books = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../src/shop/worldBooks.json', import.meta.url)));
  for (const { slug } of books) for (const lang of ['en', 'my']) {
    const url = new URL(buildTelegramBookUrl(slug, lang));
    assert.equal(url.origin + url.pathname, 'https://t.me/TrendyAppShop_bot');
    assert.equal(url.searchParams.get('start'), `book_${slug}${lang === 'my' ? '_my' : ''}`);
    assert.match(url.searchParams.get('start'), /^[\w-]{1,64}$/); // Telegram's limit
  }
});
