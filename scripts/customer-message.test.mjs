import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCustomerReplyMessage } from '../src/coloring/customerMessage.js';
import { PICTURES } from '../src/coloring/catalog.js';
import { gifts } from '../src/gift/offers.js';

const vip = { code: 'CLUB-ABCD-1234', isClubMode: true, renewsAt: '2026-12-31T17:00:00Z' };
test('the message for a customer is English unless the owner adds Burmese', () => {
  const pack = { code: 'TRN-ABCD-1234', packLabel: 'Cozy & Cute' };
  for (const m of [vip, pack]) {
    assert.doesNotMatch(buildCustomerReplyMessage(m), /[\u1000-\u109f]/);
    assert.match(buildCustomerReplyMessage({ ...m, my: true }), /[\u1000-\u109f]/);
    assert.ok(buildCustomerReplyMessage(m).includes(m.code));
  }
});

test('the VIP message gives the end date and the real number of pictures and storybooks', () => {
  const text = buildCustomerReplyMessage(vip);
  assert.match(text, /works until 31 December 2026\./);
  assert.match(buildCustomerReplyMessage({ ...vip, renews: true }), /renews on 31 December 2026\./);
  assert.ok(text.includes(`All ${PICTURES.length} pictures`) && text.includes(`All ${gifts.length} storybooks`));
  assert.ok(text.includes('?vip=CLUB-ABCD-1234'));
});
