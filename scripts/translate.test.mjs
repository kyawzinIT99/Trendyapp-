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

test('CLUB- gets one-time 2-min free trial, rejects unknown/expired CLUB-, and TRANS- wallet supports refill + daily cap', async () => {
  const subs = new Map([
    ['CLUB-LIVE-2026', { member_code: 'CLUB-LIVE-2026', status: 'active', renews_at: '2099-01-01T00:00:00Z' }],
    ['CLUB-DEAD-2026', { member_code: 'CLUB-DEAD-2026', status: 'active', renews_at: '2020-01-01T00:00:00Z' }],
  ]);
  const store = makeMemoryStore(subs);
  const handler = createTranslateHandler({
    store,
    adminSecret: 'test-secret',
    globalDailyLimitSeconds: 320,
    mintEphemeralToken: async () => 'auth_tokens/mock-123',
  });

  // Reject unknown or expired CLUB- code
  const unknownClubRes = await post(handler, { action: 'translate_token', code: 'CLUB-ABCD-EFGH' });
  assert.equal(unknownClubRes.status, 403);
  const expiredClubRes = await post(handler, { action: 'translate_token', code: 'CLUB-DEAD-2026' });
  assert.equal(expiredClubRes.status, 403);

  // Active CLUB- code auto-provisions 2 free minutes (120s)
  const trialTokRes = await post(handler, { action: 'translate_token', code: 'CLUB-LIVE-2026' });
  assert.equal(trialTokRes.status, 200);
  const trialTok = await trialTokRes.json();
  assert.equal(trialTok.maxSessionSeconds, 120);

  // Exhaust 2 free minutes -> 402 alert message
  await post(handler, { action: 'translate_commit_usage', code: 'CLUB-LIVE-2026', elapsedSeconds: 120 });
  const trialDoneRes = await post(handler, { action: 'translate_token', code: 'CLUB-LIVE-2026' });
  assert.equal(trialDoneRes.status, 402);
  const trialDone = await trialDoneRes.json();
  assert.match(trialDone.error, /2 free trial minutes/i);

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

  // Commit 120s usage -> 0 left
  const usedRes = await post(handler, { action: 'translate_commit_usage', code: issuedCode, elapsedSeconds: 120 });
  const usedData = await usedRes.json();
  assert.equal(usedData.remainingSeconds, 0);

  // Blocked when empty (402 Payment Required)
  const emptyRes = await post(handler, { action: 'translate_token', code: issuedCode });
  assert.equal(emptyRes.status, 402);

  // Refill +5 min
  const refillRes = await post(handler, {
    action: 'admin_refill_translate_credit',
    code: issuedCode,
    minutes: 5,
  }, { 'x-admin-secret': 'test-secret' });
  const refillData = await refillRes.json();
  assert.equal(refillData.remainingSeconds, 300);

  // Global daily cap blocks once >= 200s used
  await post(handler, { action: 'translate_commit_usage', code: issuedCode, elapsedSeconds: 90 });
  const cappedRes = await post(handler, { action: 'translate_token', code: issuedCode });
  assert.equal(cappedRes.status, 429);
});
