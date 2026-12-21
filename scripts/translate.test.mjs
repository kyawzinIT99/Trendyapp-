import assert from 'node:assert/strict';
import test from 'node:test';
import { LANGUAGES, REFILL_PACKS, searchLanguages } from '../src/translate/languages.js';
import { createTranslateHandler, generateTranslateCode } from '../supabase/functions/trendy-translate/handler.js';

function makeMemoryStore(subs = new Map()) {
  const credits = new Map();
  const daily = new Map();
  return {
    getSubscription: async (code) => subs.get(code) || null,
    getCredit: async (code) => credits.get(code) || null,
    createCredit: async (row) => { credits.set(row.code, { ...row }); return credits.get(row.code); },
    refillCredit: async (code, addSec) => {
      const c = credits.get(code);
      if (!c) return null;
      c.total_seconds += addSec;
      return { ...c };
    },
    addUsedSeconds: async (code, delta) => {
      const c = credits.get(code);
      c.used_seconds = Math.min(c.total_seconds, c.used_seconds + delta);
      return { ...c };
    },
    getDailyUsage: async (bucket, date) => daily.get(`${bucket}:${date}`) || 0,
    bumpDailyUsage: async (bucket, date, delta) => {
      const k = `${bucket}:${date}`;
      daily.set(k, (daily.get(k) || 0) + delta);
    },
  };
}

function post(handler, body, headers = {}) {
  return handler(new Request('https://example.supabase.co/functions/v1/trendy-translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', origin: 'https://trendyshop.app', ...headers },
    body: JSON.stringify(body),
  }));
}

test('global language registry supports 70+ unique languages with search & RTL', () => {
  assert.ok(LANGUAGES.length >= 70, `Expected 70+ languages, got ${LANGUAGES.length}`);
  const codes = new Set(LANGUAGES.map((l) => l.code));
  assert.equal(codes.size, LANGUAGES.length, 'Duplicate language codes found');
  assert.ok(codes.has('en') && codes.has('my') && codes.has('es') && codes.has('ja') && codes.has('ar'));
  assert.equal(LANGUAGES.find((l) => l.code === 'ar')?.rtl, true);
  assert.ok(searchLanguages('myanmar').some((l) => l.code === 'my'));
  assert.ok(searchLanguages('Español').some((l) => l.code === 'es'));
  assert.equal(REFILL_PACKS.length, 3);
});

test('rejects CLUB- VIP codes, supports TRANS- wallet issue, token, usage, refill & daily cap', async () => {
  const subs = new Map([
    ['CLUB-LIVE-2026', { member_code: 'CLUB-LIVE-2026', status: 'active', renews_at: '2099-01-01T00:00:00Z' }],
  ]);
  const store = makeMemoryStore(subs);
  const handler = createTranslateHandler({
    store,
    adminSecret: 'test-secret',
    globalDailyLimitSeconds: 200,
    mintEphemeralToken: async () => 'auth_tokens/mock-123',
  });

  // Strictly reject CLUB- VIP codes (even active ones)
  const clubRes = await post(handler, { action: 'translate_token', code: 'CLUB-LIVE-2026' });
  assert.equal(clubRes.status, 403);
  const clubUsageRes = await post(handler, { action: 'translate_usage', code: 'CLUB-LIVE-2026' });
  assert.equal(clubUsageRes.status, 403);

  // Admin secret required
  const unauth = await post(handler, { action: 'admin_issue_translate_credit', minutes: 15 });
  assert.equal(unauth.status, 401);

  // Issue 2-minute TRANS- credit
  const issuedCode = generateTranslateCode();
  const issueRes = await post(handler, {
    action: 'admin_issue_translate_credit',
    code: issuedCode,
    minutes: 2,
  }, { 'x-admin-secret': 'test-secret' });
  assert.equal(issueRes.status, 201);
  const issued = await issueRes.json();
  assert.equal(issued.remainingSeconds, 120);

  // Mint token
  const tokRes = await post(handler, {
    action: 'translate_token',
    code: issuedCode,
    sourceLanguageCode: 'en',
    targetLanguageCode: 'ja',
  });
  assert.equal(tokRes.status, 200);
  const tokData = await tokRes.json();
  assert.equal(tokData.token, 'auth_tokens/mock-123');
  assert.equal(tokData.maxSessionSeconds, 120);

  // Token charges the whole session up front (client cannot skip reporting)
  assert.ok(tokData.sessionId, 'sessionId issued');
  assert.equal(tokData.remainingSeconds, 0);

  // Blocked when empty (402 Payment Required) while the session is still reserved
  const emptyRes = await post(handler, { action: 'translate_token', code: issuedCode });
  assert.equal(emptyRes.status, 402);

  // Commit with 30s real use -> unused part refunded (wall time ~0, so only the client number counts)
  const usedRes = await post(handler, { action: 'translate_commit_usage', code: issuedCode, sessionId: tokData.sessionId, elapsedSeconds: 30 });
  const usedData = await usedRes.json();
  assert.equal(usedData.remainingSeconds, 90);

  // Replaying the same session cannot refund twice
  const replay = await post(handler, { action: 'translate_commit_usage', code: issuedCode, sessionId: tokData.sessionId, elapsedSeconds: 0 });
  assert.equal((await replay.json()).remainingSeconds, 90);

  // Forged / foreign session ids are ignored (no refund)
  const forged = await post(handler, { action: 'translate_commit_usage', code: issuedCode, sessionId: '120.1.abc.deadbeef', elapsedSeconds: 0 });
  assert.equal((await forged.json()).remainingSeconds, 90);

  // Refill +5 min
  const refillRes = await post(handler, {
    action: 'admin_refill_translate_credit',
    code: issuedCode,
    minutes: 5,
  }, { 'x-admin-secret': 'test-secret' });
  const refillData = await refillRes.json();
  assert.equal(refillData.remainingSeconds, 390);

  // Global daily cap (200s) counts reserved seconds: 120 reserved - 90 refunded = 30; mint 180 more -> capped
  const second = await post(handler, { action: 'translate_token', code: issuedCode });
  assert.equal(second.status, 200);
  const third = await post(handler, { action: 'translate_token', code: issuedCode });
  assert.equal(third.status, 429);
});

test('limits wrong-code guessing per IP and never leaks CLUB codes', async () => {
  const handler = createTranslateHandler({
    store: makeMemoryStore(),
    adminSecret: 'test-secret',
    mintEphemeralToken: async () => 'auth_tokens/mock',
  });
  const ipHeader = { 'x-forwarded-for': '203.0.113.9' };
  let last = 0;
  for (let i = 0; i < 101; i += 1) {
    const res = await post(handler, { action: 'translate_usage', code: `TRANS-AAAA-${(1000 + i).toString(32).toUpperCase().padStart(4, 'B').replace(/[01IO]/g, 'B')}` }, ipHeader);
    last = res.status;
  }
  assert.equal(last, 429);
  const otherIp = await post(handler, { action: 'translate_usage', code: 'TRANS-AAAA-BBBB' }, { 'x-forwarded-for': '198.51.100.7' });
  assert.equal(otherIp.status, 404);
});

test('admin issue/refill reject zero or invalid minutes and non-object JSON', async () => {
  const handler = createTranslateHandler({
    store: makeMemoryStore(),
    adminSecret: 'test-secret',
    mintEphemeralToken: async () => 'auth_tokens/mock',
  });
  const badIssue = await post(handler, { action: 'admin_issue_translate_credit', minutes: 0 }, { 'x-admin-secret': 'test-secret' });
  assert.equal(badIssue.status, 400);
  const badRefill = await post(handler, { action: 'admin_refill_translate_credit', code: 'TRANS-AAAA-BBBB', minutes: 0 }, { 'x-admin-secret': 'test-secret' });
  assert.equal(badRefill.status, 400);
  const arrBody = await handler(new Request('https://example.supabase.co/functions/v1/trendy-translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', origin: 'https://trendyshop.app' },
    body: '[]',
  }));
  assert.equal(arrBody.status, 400);
});

test('Option B alerts stay silent on normal sessions and fire once on empty balance or 80% global cap', async () => {
  const reports = [];
  const store = makeMemoryStore();
  const handler = createTranslateHandler({
    store,
    adminSecret: 'test-secret',
    globalDailyLimitSeconds: 200,
    mintEphemeralToken: async () => 'auth_tokens/mock',
    onSessionReport: (p) => reports.push(p),
  });
  const issue = await (await post(handler, { action: 'admin_issue_translate_credit', minutes: 10, label: 'Test' }, { 'x-admin-secret': 'test-secret' })).json();
  const tok1 = await (await post(handler, { action: 'translate_token', code: issue.code })).json();
  await post(handler, { action: 'translate_commit_usage', code: issue.code, sessionId: tok1.sessionId, elapsedSeconds: 25 });
  await post(handler, { action: 'translate_commit_usage', code: issue.code, sessionId: tok1.sessionId, elapsedSeconds: 0 });
  assert.equal(reports.length, 0, 'normal sessions must stay silent');

  // Drain a small 1-minute code to trigger credit_empty exactly once
  const small = await (await post(handler, { action: 'admin_issue_translate_credit', minutes: 1, label: 'Low' }, { 'x-admin-secret': 'test-secret' })).json();
  const tok2 = await (await post(handler, { action: 'translate_token', code: small.code })).json();
  await post(handler, { action: 'translate_commit_usage', code: small.code, sessionId: tok2.sessionId, elapsedSeconds: 60 });
  assert.equal(reports.length, 1);
  assert.equal(reports[0].alertReason, 'credit_empty');
  assert.equal(reports[0].code, small.code);
  assert.equal(reports[0].remainingSeconds, 0);

  // Trigger global_80 alert exactly once
  const tok3 = await (await post(handler, { action: 'translate_token', code: issue.code })).json();
  await post(handler, { action: 'translate_commit_usage', code: issue.code, sessionId: tok3.sessionId, elapsedSeconds: 90 });
  const tok4 = await (await post(handler, { action: 'translate_token', code: issue.code })).json();
  await post(handler, { action: 'translate_commit_usage', code: issue.code, sessionId: tok4.sessionId, elapsedSeconds: 10 });
  const globalAlerts = reports.filter((r) => r.alertReason === 'global_80');
  assert.equal(globalAlerts.length, 1);
});

test('atomic claimRefund blocks concurrent duplicate refunds', async () => {
  const reports = [];
  const base = makeMemoryStore();
  const claimed = new Set();
  const store = {
    ...base,
    async claimRefund(code, nonce, usageDate, refundSeconds) {
      const key = `${nonce}|${usageDate}`;
      if (claimed.has(key)) {
        return { applied: false, credit: await base.getCredit(code) };
      }
      claimed.add(key);
      const updated = refundSeconds > 0
        ? await base.addUsedSeconds(code, -refundSeconds)
        : await base.getCredit(code);
      if (refundSeconds > 0) {
        await base.bumpDailyUsage('__GLOBAL__', usageDate, -refundSeconds);
        await base.bumpDailyUsage(code, usageDate, -refundSeconds);
      }
      return { applied: true, credit: updated };
    },
  };
  const handler = createTranslateHandler({
    store,
    adminSecret: 'test-secret',
    mintEphemeralToken: async () => 'auth_tokens/mock',
    onSessionReport: (p) => reports.push(p),
  });
  const issue = await (await post(handler, { action: 'admin_issue_translate_credit', minutes: 10 }, { 'x-admin-secret': 'test-secret' })).json();
  const tok = await (await post(handler, { action: 'translate_token', code: issue.code })).json();
  const [r1, r2] = await Promise.all([
    post(handler, { action: 'translate_commit_usage', code: issue.code, sessionId: tok.sessionId, elapsedSeconds: 30 }),
    post(handler, { action: 'translate_commit_usage', code: issue.code, sessionId: tok.sessionId, elapsedSeconds: 30 }),
  ]);
  const j1 = await r1.json();
  const j2 = await r2.json();
  assert.equal(j1.remainingSeconds, 570);
  assert.equal(j2.remainingSeconds, 570);
  assert.equal(reports.length, 0);
});
