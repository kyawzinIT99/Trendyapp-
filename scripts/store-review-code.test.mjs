import test from 'node:test';
import assert from 'node:assert/strict';
import { createPaidPacksHandler } from '../supabase/functions/trendy-paid-packs/handler.js';

const code = (memberCode, extra = {}) => ({ id: memberCode, member_code: memberCode, status: 'active', plan_id: 'club-yearly', renews_at: '2027-12-29T00:00:00.000Z', max_devices: 10, ...extra });
const REVIEW = 'CLUB-RVW1-2345', OTHER = 'CLUB-ABC1-2345', PAUSED = 'CLUB-RVW2-2345';

async function open(memberCode, storeReviewCodes = [REVIEW, PAUSED]) {
  const rows = [code(REVIEW), code(OTHER), code(PAUSED, { status: 'paused' })];
  const handler = createPaidPacksHandler({
    storeReviewCodes, now: () => new Date('2026-12-29T08:00:00.000Z'),
    store: {
      findSubscriptionByCode: async (c) => rows.find((r) => r.member_code === c) || null,
      joinOrganizationCode: async () => 1,
      listActivePacksWithStorage: async () => ['cozy-cute', 'world-japan', 'world-off'].map((id) => ({ id, active: id !== 'world-off', storage_path: id + '.pdf' })),
      createSignedDownloadUrl: async (path) => 'https://files.invalid/' + path,
      markSubscriptionUnlocked: async () => {},
    },
  });
  const r = await handler(new Request('https://test.invalid/', { method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://trendyshop.app' },
    body: JSON.stringify({ action: 'redeem', unlockCode: memberCode, deviceId: 'phone-1' }) }));
  const body = await r.json();
  return { status: r.status, packs: body.packs?.map((p) => p.pack.id) };
}

test('the store reviewer code also opens Pip books, but not books that are off', async () => {
  assert.deepEqual(await open(REVIEW), { status: 200, packs: ['cozy-cute', 'world-japan'] });
});
test('every other VIP code still leaves Pip books out', async () => {
  assert.deepEqual(await open(OTHER), { status: 200, packs: ['cozy-cute'] });
  assert.deepEqual(await open(REVIEW, []), { status: 200, packs: ['cozy-cute'] });
});
test('pausing the reviewer code closes everything', async () => {
  assert.equal((await open(PAUSED)).status, 403);
});
