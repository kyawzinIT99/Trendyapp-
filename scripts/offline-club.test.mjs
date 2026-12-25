import test from 'node:test';
import assert from 'node:assert/strict';
import { OFFLINE_CLUB_MS, isSessionValid, shouldEndClubSession } from '../src/services/clubAccess.js';

const now = Date.parse('2026-12-25T00:00:00Z');
const pass = { memberCode: 'CLUB-TEST-0000', status: 'active', stripeManaged: true, checkedAt: now, renewsAt: '2027-12-25T00:00:00Z' };

test('a paid VIP stays unlocked with no connection for a week', () => {
  for (const wait of [60_000, 300_000, 86_400_000, OFFLINE_CLUB_MS - 1]) assert.equal(shouldEndClubSession(pass, undefined, now + wait), false);
  assert.equal(shouldEndClubSession(pass, 503, now + 86_400_000), false);
  assert.equal(shouldEndClubSession(pass, undefined, now + OFFLINE_CLUB_MS), true);
  assert.equal(shouldEndClubSession({ ...pass, checkedAt: undefined }, undefined, now), true);
});

test('a refunded or cancelled pass still ends at once, and never outlives its date', () => {
  for (const status of [403, 404]) assert.equal(shouldEndClubSession(pass, status, now + 1), true);
  assert.equal(isSessionValid({ ...pass, renewsAt: '2026-12-26T00:00:00Z' }, now + 2 * 86_400_000), false);
});
