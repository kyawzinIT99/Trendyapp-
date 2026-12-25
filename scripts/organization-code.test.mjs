import test from 'node:test';
import assert from 'node:assert/strict';
import { createPaidPacksHandler } from '../supabase/functions/trendy-paid-packs/handler.js';
import { VISITOR_LIMITS } from '../supabase/functions/trendy-paid-packs/visitorLimit.js';
import { buildCustomerReplyMessage } from '../src/coloring/customerMessage.js';

const SECRET = 'admin_secret_123456';
function setup() {
  const subs = [], places = new Map(), mails = [];
  const handler = createPaidPacksHandler({
    adminSecret: SECRET, now: () => new Date('2026-12-25T08:00:00.000Z'), sendGiftEmail: async m => { mails.push(m); },
    store: {
      listSubscriptions: async () => subs,
      createSubscription: async row => { const sub = { id: 'sub-' + subs.length, ...row }; subs.push(sub); return sub; },
      findSubscriptionByCode: async code => subs.find(s => s.member_code === code) || null,
      listActivePacksWithStorage: async () => [],
      markSubscriptionUnlocked: async () => {},
      updateSubscriptionStatus: async (id, status) => Object.assign(subs.find(s => s.id === id), { status }),
      joinOrganizationCode: async (code, device) => {
        const used = places.get(code) || places.set(code, new Set()).get(code);
        if (!used.has(device) && used.size >= subs.find(s => s.member_code === code).max_devices) return -1;
        return used.add(device).size;
      },
      countOrganizationPlaces: async codes => new Map(codes.map(c => [c, places.get(c)?.size || 0])),
      clearSubscriptionDevices: async code => { places.delete(code); },
      listSubscriptionDevices: async () => [], upsertSubscriptionDevice: async () => {},
    },
  });
  const post = async (body, admin = true) => {
    const r = await handler(new Request('https://test.invalid/trendy-paid-packs', { method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://trendyshop.app', ...(admin ? { 'x-trendy-admin-secret': SECRET } : {}) }, body: JSON.stringify(body) }));
    return { status: r.status, ...await r.json() };
  };
  const issue = (extra = {}, admin) => post({ action: 'owner_issue_club', memberName: 'Sunshine School', contact: 'office@example.com', durationDays: 30,
    confirmNotStripe: true, confirmFreeGift: true, ...extra }, admin);
  const join = (code, device, statusOnly) => post({ action: 'redeem', unlockCode: code, deviceId: device, statusOnly }, false);
  return { subs, mails, post, issue, join };
}

for (const size of [10, 20, 100]) {
  test(`one code opens for ${size} people and no more`, async () => {
    const { subs, issue, join, post } = setup();
    const made = await issue({ maxDevices: size });
    assert.equal(made.status, 201);
    assert.equal(made.maxDevices, size);
    assert.equal(subs.length, 1);
    for (let i = 1; i <= size; i++) {
      const r = await join(made.memberCode, 'phone-' + i);
      assert.equal(r.status, 200);
      assert.deepEqual([r.membership.devicesUsed, r.membership.maxDevices], [i, size]);
      assert.equal(r.membership.stripeManaged, true, 'apps must recheck an organization code');
    }
    const late = await join(made.memberCode, 'phone-late');
    assert.equal(late.status, 403);
    assert.match(late.error, new RegExp(`All ${size} places`));
    assert.equal(late.membership, undefined);
    // Everyone already in stays in.
    assert.equal((await join(made.memberCode, 'phone-1', true)).status, 200);
    const [row] = (await post({ action: 'admin_list_subscriptions' })).subscriptions;
    assert.deepEqual([row.devicesUsed, row.maxDevices], [size, size]);
  });
}

test('only the owner makes these codes, in the listed sizes, for a named organization', async () => {
  const { subs, issue } = setup();
  assert.equal((await issue({ maxDevices: 100 }, false)).status, 401);
  for (const maxDevices of [0, 5, 1000, -10, 'x', [10, 20]]) assert.equal((await issue({ maxDevices })).status, 400);
  assert.equal((await issue({ maxDevices: 20, memberName: ' ' })).status, 400);
  assert.equal(subs.length, 0);
});

test('a second code for the same organization is refused', async () => {
  const { issue } = setup();
  assert.equal((await issue({ maxDevices: 20 })).status, 201);
  assert.equal((await issue({ maxDevices: 20 })).status, 409);
});

test('pausing the one code stops everyone, and freed places can be used again', async () => {
  const { subs, issue, join, post } = setup();
  const { memberCode } = await issue({ maxDevices: 10 });
  for (let i = 0; i < 10; i++) await join(memberCode, 'phone-' + i);
  await post({ action: 'admin_set_subscription_status', subscriptionId: subs[0].id, status: 'paused' });
  assert.equal((await join(memberCode, 'phone-1', true)).status, 403);
  await post({ action: 'admin_set_subscription_status', subscriptionId: subs[0].id, status: 'active' });
  assert.equal((await join(memberCode, 'phone-new')).status, 403);
  const reset = await post({ action: 'admin_reset_subscription_devices', memberCode });
  assert.deepEqual([reset.devicesUsed, reset.maxDevices], [0, 10]);
  assert.equal((await join(memberCode, 'phone-new')).membership.devicesUsed, 1);
  // Phones still inside take their place back at their next check.
  assert.equal((await join(memberCode, 'phone-3', true)).membership.devicesUsed, 2);
});

test('a normal code keeps three devices and saves no organization size', async () => {
  const { subs, issue, join, mails, post } = setup();
  const made = await issue();
  assert.equal('max_devices' in subs[0], false);
  const own = (await join(made.memberCode, 'phone-1')).membership;
  assert.deepEqual([own.maxDevices, own.stripeManaged], [3, undefined]);
  const { memberCode } = await issue({ maxDevices: 100, contact: 'other@example.com' });
  await post({ action: 'owner_email_club_code', memberCode, email: 'other@example.com' });
  assert.equal(mails[0].devices, 100);
});

test('100 people can type the code twice on one Wi-Fi', () => assert.ok(VISITOR_LIMITS.redeem >= 200));

test('the message says one shared code only for an organization', () => {
  const vip = { code: 'CLUB-ABCD-1234', isClubMode: true, renewsAt: '2026-12-31T17:00:00Z' };
  assert.match(buildCustomerReplyMessage({ ...vip, people: 20 }), /One code for your whole organization, on up to 20/);
  assert.doesNotMatch(buildCustomerReplyMessage(vip), /organization/);
});
