import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildInvoicePrintHtml,
  buildInvoiceText,
  calculateInvoiceTotals,
  createDefaultInvoice,
  escapeHtml,
  formatInvoiceMoney,
  generateInvoiceNumber,
} from '../src/services/trendyInvoice.js';

test('a new invoice is not a payment confirmation', () => {
  const draft = createDefaultInvoice();
  assert.equal(draft.status, 'pending');
  assert.equal(draft.paymentMethod, '');
  assert.equal(draft.referenceCode, '');
  assert.doesNotMatch(buildInvoicePrintHtml(draft), /Verified Trendy|Card \/ Stripe/);
  assert.match(buildInvoiceText(draft), /Not selected/);
  assert.equal(createDefaultInvoice({status:'paid'}).status, 'pending');
});

test('generateInvoiceNumber returns INV-YYYYMMDD-XXXX format', () => {
  const num = generateInvoiceNumber(new Date(2026, 11, 23));
  assert.match(num, /^INV-20261223-[A-Z0-9]{4}$/);
});

test('formatInvoiceMoney formats MMK, THB, AUD, and USD cleanly', () => {
  assert.equal(formatInvoiceMoney(15000, 'MMK'), '15,000 MMK');
  assert.equal(formatInvoiceMoney(149, 'THB'), '฿149');
  assert.equal(formatInvoiceMoney(4.99, 'AUD'), 'A$4.99');
  assert.equal(formatInvoiceMoney(26.9, 'USD'), '$26.90');
});

test('calculateInvoiceTotals handles multiple items, discount, and tax', () => {
  const totals = calculateInvoiceTotals(
    [
      { qty: 2, unitPrice: 100 },
      { qty: 1, unitPrice: 50 },
    ],
    { discount: 30, taxPercent: 10 },
  );
  assert.deepEqual(totals, { subtotal: 250, discount: 30, taxPercent: 10, tax: 22, total: 242 });
});

test('calculateInvoiceTotals clamps discount so total never goes negative', () => {
  const totals = calculateInvoiceTotals([{ qty: 1, unitPrice: 10 }], { discount: 999, taxPercent: 0 });
  assert.equal(totals.discount, 10);
  assert.equal(totals.total, 0);
});

test('buildInvoicePrintHtml escapes untrusted customer text against XSS', () => {
  const inv = createDefaultInvoice({
    customerName: '<script>alert(1)</script>',
    note: 'Safe "quoted" & <tag>',
  });
  const html = buildInvoicePrintHtml(inv, 'https://trendyshop.app/trendy-logo.png');
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(html.includes(escapeHtml('<script>alert(1)</script>')));
  assert.ok(html.includes('trendy-logo.png'));
});

test('buildInvoiceText includes invoice number, code, and total', () => {
  const inv = createDefaultInvoice({
    invoiceNumber: 'INV-20261223-TEST',
    referenceCode: 'CLUB-ABCD-1234',
    currency: 'THB',
    items: [{ description: 'Trendy Club Monthly', qty: 1, unitPrice: 149 }],
  });
  const text = buildInvoiceText(inv);
  assert.ok(text.includes('INV-20261223-TEST'));
  assert.ok(text.includes('CLUB-ABCD-1234'));
  assert.ok(text.includes('฿149'));
});

test('VIP presets are priced in US dollars and never show a dollar figure in another currency', () => {
  assert.deepEqual([createDefaultInvoice().currency, createDefaultInvoice().items[0].unitPrice], ['USD', 10]);
  assert.equal(createDefaultInvoice({ currency: 'THB' }).items[0].unitPrice, 0);
});
