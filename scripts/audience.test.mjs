import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { record } from '../n8n/audience.mjs';
import { recordAction } from '../n8n/story-actions.mjs';
import { recordStudio, workflow } from '../n8n/studio-actions.mjs';

test('Studio interest is anonymous and separate from sales, probes and visitor counts', () => {
  const data = {};
  const headers = { origin: 'https://trendyshop.app' };
  const day = '2026-12-18';
  const body = { channel: 'store', action: 'yes', name: 'Private' };
  assert.equal(recordStudio(data, { headers: {}, body }, day), false);
  assert.equal(recordStudio(data, { headers, body: { ...body, action: 'sale' } }, day), false);
  assert.equal(recordStudio(data, { headers, body: { ...body, channel: '__proto__' } }, day), false);
  assert.equal(recordStudio(data, { headers, body: { action: 'probe', channel: 'probe' } }, day), true);
  assert.equal(recordStudio(data, { headers, body }, day), true);
  assert.deepEqual(data, { probe: day, days: { [day]: { store: { yes: 1 } } } });
  const result = vm.runInNewContext(`(function(){${workflow.nodes[1].parameters.jsCode}})()`, {
    $getWorkflowStaticData: () => data, $input: { first: () => ({ json: { headers, body } }) },
  });
  assert.equal(result[0].json.ok, true);
});

test('Story clicks and poll answers stay separate and discard unrelated fields', () => {
  const data = {};
  const headers = { origin: 'https://trendyshop.app' };
  const day = '2026-12-18';
  const body = { action: 'pdf', story: 'stars', name: 'Private' };
  assert.equal(recordAction(data, { headers: {}, body }, day), false);
  for (const action of ['pdf', 'follow', 'yes', 'maybe', 'no']) {
    assert.equal(recordAction(data, { headers, body: { ...body, action } }, day), true);
  }
  assert.equal(recordAction(data, { headers, body: { ...body, action: 'sale' } }, day), false);
  assert.equal(recordAction(data, { headers, body: { ...body, story: '__proto__' } }, day), false);
  assert.deepEqual(data, { days: { [day]: { stars: { pdf: 1, follow: 1, yes: 1, maybe: 1, no: 1 } } } });
});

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
