import assert from 'node:assert/strict';
import test from 'node:test';
import { ownerLink, ownerTab } from '../src/coloring/ownerLink.js';

test('a Telegram alert opens the right tab with the customer filled in', () => {
  const give = ownerLink({ search: '?admin=1&mode=club', hash: '#name=Khin%20May&contact=a%2Bb%40example.com' });
  assert.deepEqual([ownerTab(give), give.get('name'), give.get('contact')], ['give', 'Khin May', 'a+b@example.com']);
  const find = ownerLink({ search: '?admin=1&mode=find', hash: '#contact=a%40example.com' });
  assert.deepEqual([ownerTab(find), find.get('contact')], ['members', 'a@example.com']);
});
test('older alerts and the plain owner page still work', () => {
  assert.equal(ownerLink({ search: '?admin=1&mode=club&name=Mia' }).get('name'), 'Mia');
  assert.equal(ownerTab(ownerLink({ search: '?admin=1' })), 'sales');
});
