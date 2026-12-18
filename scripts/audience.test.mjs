import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { record } from '../n8n/audience.mjs';

test('Only one event per browser per day without any private values', () => {
  const source = readFileSync('public/trendy-count.js', 'utf8');
  const store = new Map();
  const sent = [];
  function interact(pathname, navigator = {}) {
    const listeners = {};
    vm.runInNewContext(source, {
      location: { hostname: 'trendyshop.app', pathname, search: '?name=Private&via=facebook' },
      navigator, document: { visibilityState: 'visible' }, URLSearchParams,
      localStorage: { getItem: k => store.get(k), setItem: (k, v) => store.set(k, v) },
      window: { addEventListener: (k, v) => { listeners[k] = v; } },
      fetch: async (_, opts) => { sent.push(opts.body.toString()); return { ok: true }; },
    });
    listeners.pointerdown?.({ isTrusted: true });
    listeners.keydown?.({ isTrusted: true });
  }
  interact('/', { globalPrivacyControl: true });
  interact('/stories/my/stars/');
  interact('/gift/');
  assert.deepEqual(sent, ['area=stories&channel=facebook']);
  store.set('trendy:counted', '2020-01-01');
  interact('/coloring/');
  assert.equal(sent.length, 2);
});

test('Only whitelisted input reaches the daily totals', () => {
  const data = {};
  const headers = { origin: 'https://trendyshop.app' };
  const body = { area: 'shop', channel: 'telegram', name: 'Private' };
  const day = '2026-12-18';
  record(data, { headers: {}, body }, day);
  record(data, { headers, body: { ...body, channel: 'Private' } }, day);
  record(data, { headers, body: { area: 'probe', channel: 'probe' } }, day);
  record(data, { headers, body }, day);
  assert.deepEqual(data.days[day], { total: 1, areas: { shop: 1 }, channels: { telegram: 1 } });
});
