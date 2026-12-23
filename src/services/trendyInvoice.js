// Branded Trendy Studio Invoice & Receipt generator (Web, Android, iOS).
// Matches Trendy Studio's forest-green (#0B3D2E), teal (#0F766E), and warm gold (#FDE68A) identity.
// 100% client-side, zero server cost, XSS-safe HTML export, high-res 1080px PNG export.

export const INVOICE_CURRENCIES = [
  { code: 'MMK', symbol: '', suffix: ' MMK', decimals: 0, label: 'MMK (Ks)' },
  { code: 'THB', symbol: '฿', suffix: '', decimals: 0, label: 'THB (฿)' },
  { code: 'AUD', symbol: 'A$', suffix: '', decimals: 2, label: 'AUD (A$)' },
  { code: 'USD', symbol: '$', suffix: '', decimals: 2, label: 'USD ($)' },
];

export const INVOICE_STATUSES = [
  { id: 'paid', en: 'PAID', my: 'ပေးချေပြီး', bg: '#dcfce7', fg: '#166534', border: '#86efac' },
  { id: 'pending', en: 'PENDING', my: 'စောင့်ဆိုင်းဆဲ', bg: '#fef3c7', fg: '#92400e', border: '#fcd34d' },
  { id: 'trial', en: 'FREE TRIAL', my: 'အခမဲ့စမ်းသုံး', bg: '#ccfbf1', fg: '#115e59', border: '#5eead4' },
];

export const INVOICE_PRESETS = [
  {
    id: 'club-monthly',
    label: 'Club Monthly',
    description: 'Trendy Studio Club VIP (Monthly Pass)',
    qty: 1,
    prices: { MMK: 15000, THB: 149, AUD: 4.99, USD: 3.49 },
  },
  {
    id: 'club-yearly',
    label: 'Club Yearly',
    description: 'Trendy Studio Club VIP (12-Month Pass)',
    qty: 1,
    prices: { MMK: 120000, THB: 1190, AUD: 39.9, USD: 26.9 },
  },
  {
    id: 'cozy-cute',
    label: 'Cozy Pack',
    description: 'Cozy & Cute Bold & Easy Coloring Pack (36p A4/A5)',
    qty: 1,
    prices: { MMK: 6500, THB: 69, AUD: 1.99, USD: 1.49 },
  },
  {
    id: 'shop-license',
    label: 'Shop License',
    description: 'Shop & School Commercial Print License (109p A4)',
    qty: 1,
    prices: { MMK: 25000, THB: 299, AUD: 9.9, USD: 6.9 },
  },
  {
    id: 'translate-60',
    label: 'Translate 60m',
    description: 'Trendy Live Translate AI Wallet (60 Minutes)',
    qty: 1,
    prices: { MMK: 10000, THB: 99, AUD: 3.9, USD: 2.5 },
  },
];

export function generateInvoiceNumber(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0');
  return `INV-${y}${m}${d}-${rand}`;
}

export function todayIsoDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatInvoiceMoney(amount, currency = 'MMK') {
  const cfg = INVOICE_CURRENCIES.find((c) => c.code === currency) || INVOICE_CURRENCIES[0];
  const n = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  const formatted = n.toLocaleString('en-US', {
    minimumFractionDigits: cfg.decimals,
    maximumFractionDigits: cfg.decimals,
  });
  return `${cfg.symbol}${formatted}${cfg.suffix}`;
}

export function calculateInvoiceTotals(items = [], { discount = 0, taxPercent = 0 } = {}) {
  const subtotal = (Array.isArray(items) ? items : []).reduce((sum, item) => {
    const qty = Math.max(0, Number(item?.qty) || 0);
    const unitPrice = Math.max(0, Number(item?.unitPrice) || 0);
    return sum + qty * unitPrice;
  }, 0);
  const safeDiscount = Math.min(subtotal, Math.max(0, Number(discount) || 0));
  const taxable = Math.max(0, subtotal - safeDiscount);
  const safeTaxPct = Math.min(100, Math.max(0, Number(taxPercent) || 0));
  const tax = taxable * (safeTaxPct / 100);
  const total = Math.max(0, taxable + tax);
  return {
    subtotal: Number(subtotal.toFixed(2)),
    discount: Number(safeDiscount.toFixed(2)),
    taxPercent: safeTaxPct,
    tax: Number(tax.toFixed(2)),
    total: Number(total.toFixed(2)),
  };
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function createDefaultInvoice(overrides = {}) {
  const currency = overrides.currency || 'MMK';
  const preset = INVOICE_PRESETS[0];
  return {
    invoiceNumber: overrides.invoiceNumber || generateInvoiceNumber(),
    issueDate: overrides.issueDate || todayIsoDate(),
    status: overrides.status || 'paid',
    currency,
    lang: overrides.lang === 'my' ? 'my' : 'en',
    customerName: overrides.customerName || '',
    customerContact: overrides.customerContact || '',
    paymentMethod: overrides.paymentMethod || 'Card / Stripe',
    referenceCode: overrides.referenceCode || '',
    discount: Number(overrides.discount) || 0,
    taxPercent: Number(overrides.taxPercent) || 0,
    note: overrides.note ?? 'Thank you for creating with Trendy Studio! All digital unlocks are verified at trendyshop.app.',
    items: Array.isArray(overrides.items) && overrides.items.length > 0
      ? overrides.items.map((it, i) => ({
        id: it.id || `item-${i + 1}`,
        description: String(it.description || ''),
        qty: Math.max(1, Number(it.qty) || 1),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      }))
      : [{
        id: 'item-1',
        description: preset.description,
        qty: 1,
        unitPrice: preset.prices[currency] ?? preset.prices.MMK,
      }],
  };
}

export function buildInvoiceText(invoice) {
  const totals = calculateInvoiceTotals(invoice.items, invoice);
  const st = INVOICE_STATUSES.find((s) => s.id === invoice.status) || INVOICE_STATUSES[0];
  const lines = [
    'TRENDY STUDIO · INVOICE / RECEIPT',
    'trendyshop.app',
    '--------------------------------',
    `Invoice No: ${invoice.invoiceNumber}`,
    `Date:       ${invoice.issueDate}`,
    `Status:     ${st.en}`,
    `Payment:    ${invoice.paymentMethod || 'Card / Stripe'}`,
  ];
  if (invoice.customerName || invoice.customerContact) {
    lines.push(`Bill To:    ${[invoice.customerName, invoice.customerContact].filter(Boolean).join(' · ')}`);
  }
  if (invoice.referenceCode) {
    lines.push(`Access/Ref: ${invoice.referenceCode}`);
  }
  lines.push('--------------------------------');
  for (const item of invoice.items || []) {
    const lineTotal = (Number(item.qty) || 0) * (Number(item.unitPrice) || 0);
    lines.push(`• ${item.description || 'Item'} (×${item.qty}) — ${formatInvoiceMoney(lineTotal, invoice.currency)}`);
  }
  lines.push('--------------------------------');
  lines.push(`Subtotal:   ${formatInvoiceMoney(totals.subtotal, invoice.currency)}`);
  if (totals.discount > 0) lines.push(`Discount:   -${formatInvoiceMoney(totals.discount, invoice.currency)}`);
  if (totals.tax > 0) lines.push(`Tax (${totals.taxPercent}%): ${formatInvoiceMoney(totals.tax, invoice.currency)}`);
  lines.push(`TOTAL:      ${formatInvoiceMoney(totals.total, invoice.currency)}`);
  if (invoice.note) {
    lines.push('');
    lines.push(invoice.note);
  }
  return lines.join('\n');
}

export function buildInvoicePrintHtml(invoice, logoUrl = '/trendy-logo.png') {
  const totals = calculateInvoiceTotals(invoice.items, invoice);
  const st = INVOICE_STATUSES.find((s) => s.id === invoice.status) || INVOICE_STATUSES[0];
  const my = invoice.lang === 'my';
  const rowsHtml = (invoice.items || []).map((item) => {
    const qty = Math.max(0, Number(item.qty) || 0);
    const price = Math.max(0, Number(item.unitPrice) || 0);
    return `
      <tr>
        <td class="desc">${escapeHtml(item.description || 'Item')}</td>
        <td class="num">${qty}</td>
        <td class="num">${escapeHtml(formatInvoiceMoney(price, invoice.currency))}</td>
        <td class="num total-col">${escapeHtml(formatInvoiceMoney(qty * price, invoice.currency))}</td>
      </tr>`;
  }).join('');

  return `<!doctype html>
<html lang="${my ? 'my' : 'en'}">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(invoice.invoiceNumber)} · Trendy Studio Invoice</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Plus Jakarta Sans", "Noto Sans Myanmar", -apple-system, BlinkMacSystemFont, sans-serif;
      background: #f0f5f3;
      color: #0b241d;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 780px;
      margin: 20px auto;
      background: #fff;
      border-radius: 20px;
      overflow: hidden;
      border: 1px solid #d7e6e1;
      box-shadow: 0 18px 40px rgba(11, 61, 46, 0.12);
    }
    .hero {
      background: linear-gradient(135deg, #0b3d2e, #0f766e);
      color: #fff;
      padding: 28px 32px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 20px;
    }
    .brand { display: flex; align-items: center; gap: 16px; }
    .brand img { width: 64px; height: 64px; border-radius: 16px; box-shadow: 0 8px 18px rgba(0,0,0,0.28); }
    .brand h1 { margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.02em; }
    .brand small { display: block; color: #a7f3d0; font-size: 13px; margin-top: 2px; }
    .meta-right { text-align: right; }
    .inv-label { font-size: 11px; letter-spacing: 0.14em; font-weight: 800; color: #fde68a; }
    .inv-num { font-size: 18px; font-weight: 800; margin: 4px 0 8px; }
    .badge {
      display: inline-block; padding: 5px 14px; border-radius: 999px;
      font-size: 11.5px; font-weight: 800; letter-spacing: 0.06em;
      background: ${st.bg}; color: ${st.fg}; border: 1px solid ${st.border};
    }
    .body { padding: 28px 32px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-bottom: 24px; }
    .box { background: #f4faf8; border: 1px solid #d7e6e1; border-radius: 14px; padding: 14px 16px; }
    .box small { display: block; font-size: 10.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #0f766e; margin-bottom: 6px; }
    .box strong { display: block; font-size: 15px; color: #0b241d; }
    .box span { display: block; font-size: 13px; color: #3d5a52; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0 22px; }
    th {
      text-align: left; font-size: 11px; font-weight: 800; text-transform: uppercase;
      letter-spacing: 0.06em; color: #0f766e; padding: 10px 12px;
      background: #eef7f4; border-bottom: 2px solid #0b3d2e;
    }
    th.num, td.num { text-align: right; white-space: nowrap; }
    td { padding: 13px 12px; border-bottom: 1px solid #e2ece8; font-size: 14px; }
    td.total-col { font-weight: 800; color: #0b3d2e; }
    .totals-wrap { display: flex; justify-content: flex-end; }
    .totals { width: 300px; }
    .t-row { display: flex; justify-content: space-between; padding: 7px 0; font-size: 14px; color: #3d5a52; }
    .t-grand {
      margin-top: 8px; padding: 12px 14px; border-radius: 12px;
      background: #0b3d2e; color: #fde68a; display: flex;
      justify-content: space-between; align-items: center; font-size: 17px; font-weight: 800;
    }
    .code-box {
      margin-top: 20px; padding: 14px 16px; border-radius: 12px;
      background: #fffbeb; border: 1.5px dashed #f59e0b; color: #78350f;
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
    }
    .code-box code { font-size: 15px; font-weight: 800; letter-spacing: 0.05em; }
    .note { margin-top: 22px; font-size: 12.5px; line-height: 1.55; color: #47635b; border-top: 1px solid #e2ece8; padding-top: 14px; }
    .foot { background: #f4faf8; padding: 14px 32px; display: flex; justify-content: space-between; font-size: 11.5px; color: #47635b; border-top: 1px solid #d7e6e1; }
    @media print {
      body { background: #fff; }
      .sheet { margin: 0; border: 0; border-radius: 0; box-shadow: none; max-width: none; }
    }
  </style>
</head>
<body>
  <article class="sheet">
    <header class="hero">
      <div class="brand">
        <img src="${escapeHtml(logoUrl)}" alt="Trendy Studio" />
        <div>
          <h1>Trendy Studio</h1>
          <small>trendyshop.app · ${my ? 'တရားဝင် ဘောက်ချာ' : 'Official Digital Invoice'}</small>
        </div>
      </div>
      <div class="meta-right">
        <div class="inv-label">${my ? 'INVOICE / ဘောက်ချာ' : 'INVOICE'}</div>
        <div class="inv-num">${escapeHtml(invoice.invoiceNumber)}</div>
        <span class="badge">${escapeHtml(my ? st.my : st.en)}</span>
      </div>
    </header>
    <div class="body">
      <div class="grid">
        <div class="box">
          <small>${my ? 'ဝယ်ယူသူ (Bill To)' : 'Bill To'}</small>
          <strong>${escapeHtml(invoice.customerName || (my ? 'Trendy Customer' : 'Valued Customer'))}</strong>
          ${invoice.customerContact ? `<span>${escapeHtml(invoice.customerContact)}</span>` : ''}
        </div>
        <div class="box">
          <small>${my ? 'ငွေပေးချေမှု အချက်အလက်' : 'Payment Details'}</small>
          <strong>${escapeHtml(invoice.paymentMethod || 'Card / Stripe')}</strong>
          <span>${my ? 'ရက်စွဲ' : 'Issued'}: ${escapeHtml(invoice.issueDate)} · ${escapeHtml(invoice.currency)}</span>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>${my ? 'အကြောင်းအရာ' : 'Description'}</th>
            <th class="num">${my ? 'အရေအတွက်' : 'Qty'}</th>
            <th class="num">${my ? 'နှုန်း' : 'Unit Price'}</th>
            <th class="num">${my ? 'သင့်ငွေ' : 'Amount'}</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="totals-wrap">
        <div class="totals">
          <div class="t-row"><span>${my ? 'စုစုပေါင်း' : 'Subtotal'}</span><strong>${escapeHtml(formatInvoiceMoney(totals.subtotal, invoice.currency))}</strong></div>
          ${totals.discount > 0 ? `<div class="t-row"><span>${my ? 'လျှော့ဈေး' : 'Discount'}</span><strong>-${escapeHtml(formatInvoiceMoney(totals.discount, invoice.currency))}</strong></div>` : ''}
          ${totals.tax > 0 ? `<div class="t-row"><span>${my ? 'အခွန်' : 'Tax'} (${totals.taxPercent}%)</span><strong>${escapeHtml(formatInvoiceMoney(totals.tax, invoice.currency))}</strong></div>` : ''}
          <div class="t-grand"><span>${my ? 'ပေးချေရမည့်ငွေ' : 'TOTAL'}</span><span>${escapeHtml(formatInvoiceMoney(totals.total, invoice.currency))}</span></div>
        </div>
      </div>
      ${invoice.referenceCode ? `
      <div class="code-box">
        <span>${my ? 'အသုံးပြုခွင့် ကုဒ် / Reference' : 'Access Code / Reference'}</span>
        <code>${escapeHtml(invoice.referenceCode)}</code>
      </div>` : ''}
      ${invoice.note ? `<p class="note">${escapeHtml(invoice.note)}</p>` : ''}
    </div>
    <footer class="foot">
      <span>✓ Verified Trendy Studio Document</span>
      <span>trendyshop.app</span>
    </footer>
  </article>
  <script>window.addEventListener('load', function () { setTimeout(function () { window.print(); }, 250); });</script>
</body>
</html>`;
}

export function openPrintableInvoice(invoice) {
  if (typeof window === 'undefined') return false;
  const win = window.open('', '_blank', 'width=860,height=980');
  if (!win) return false;
  const logoAbs = new URL('/trendy-logo.png', window.location.origin).href;
  win.document.open();
  win.document.write(buildInvoicePrintHtml(invoice, logoAbs));
  win.document.close();
  return true;
}

function loadLogoImage() {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = '/trendy-logo.png';
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

export async function renderInvoicePngBlob(invoice) {
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  const totals = calculateInvoiceTotals(items, invoice);
  const st = INVOICE_STATUSES.find((s) => s.id === invoice.status) || INVOICE_STATUSES[0];
  const my = invoice.lang === 'my';
  const font = '"Plus Jakarta Sans", "Noto Sans Myanmar", -apple-system, BlinkMacSystemFont, sans-serif';

  const W = 1080;
  const rowHeight = 86;
  const extraRows = Math.max(0, items.length - 1);
  const extraCode = invoice.referenceCode ? 102 : 0;
  const extraDiscount = totals.discount > 0 ? 48 : 0;
  const extraTax = totals.tax > 0 ? 48 : 0;
  const H = 1120 + extraRows * rowHeight + extraCode + extraDiscount + extraTax;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Outer soft mint canvas
  ctx.fillStyle = '#eff6f3';
  ctx.fillRect(0, 0, W, H);

  // Main white invoice card
  const pad = 46;
  const cardW = W - pad * 2;
  const cardH = H - pad * 2;
  ctx.save();
  ctx.shadowColor = 'rgba(11, 61, 46, 0.14)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#ffffff';
  roundRect(ctx, pad, pad, cardW, cardH, 32);
  ctx.fill();
  ctx.restore();

  // Clip card for gradient header
  ctx.save();
  roundRect(ctx, pad, pad, cardW, cardH, 32);
  ctx.clip();

  // Header gradient (#0B3D2E -> #0F766E)
  const heroH = 216;
  const grad = ctx.createLinearGradient(pad, pad, pad + cardW, pad + heroH);
  grad.addColorStop(0, '#0b3d2e');
  grad.addColorStop(1, '#0f766e');
  ctx.fillStyle = grad;
  ctx.fillRect(pad, pad, cardW, heroH);

  // Brand logo
  const logo = await loadLogoImage();
  const lx = pad + 48;
  const ly = pad + 56;
  if (logo) {
    ctx.save();
    roundRect(ctx, lx, ly, 104, 104, 24);
    ctx.clip();
    ctx.drawImage(logo, lx, ly, 104, 104);
    ctx.restore();
  } else {
    ctx.fillStyle = '#fde68a';
    roundRect(ctx, lx, ly, 104, 104, 24);
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 44px ${font}`;
  ctx.textBaseline = 'top';
  ctx.fillText('Trendy Studio', lx + 128, ly + 12);
  ctx.fillStyle = '#a7f3d0';
  ctx.font = `600 22px ${font}`;
  ctx.fillText(my ? 'trendyshop.app · တရားဝင် ဘောက်ချာ' : 'trendyshop.app · Official Invoice', lx + 130, ly + 66);

  // Right invoice number + status pill
  const rx = pad + cardW - 48;
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fde68a';
  ctx.font = `800 18px ${font}`;
  ctx.fillText(my ? 'INVOICE / ဘောက်ချာ' : 'INVOICE', rx, pad + 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 28px ${font}`;
  ctx.fillText(invoice.invoiceNumber, rx, pad + 78);

  const badgeText = my ? st.my : st.en;
  ctx.font = `800 18px ${font}`;
  const bw = Math.max(118, ctx.measureText(badgeText).width + 40);
  ctx.fillStyle = st.bg;
  roundRect(ctx, rx - bw, pad + 126, bw, 40, 20);
  ctx.fill();
  ctx.strokeStyle = st.border;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = st.fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, rx - bw / 2, pad + 146);

  // Info cards row
  let y = pad + heroH + 40;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  const boxGap = 24;
  const boxW = (cardW - 96 - boxGap) / 2;
  const boxH = 118;

  for (let i = 0; i < 2; i += 1) {
    const bx = pad + 48 + i * (boxW + boxGap);
    ctx.fillStyle = '#f3faf8';
    roundRect(ctx, bx, y, boxW, boxH, 18);
    ctx.fill();
    ctx.strokeStyle = '#d4e6e0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#0f766e';
    ctx.font = `800 15px ${font}`;
    ctx.fillText(i === 0 ? (my ? 'BILL TO · ဝယ်ယူသူ' : 'BILL TO') : (my ? 'PAYMENT · ငွေပေးချေမှု' : 'PAYMENT DETAILS'), bx + 22, y + 18);

    ctx.fillStyle = '#0b241d';
    ctx.font = `800 24px ${font}`;
    const line1 = i === 0 ? (invoice.customerName || 'Valued Customer') : (invoice.paymentMethod || 'Card / Stripe');
    ctx.fillText(line1.slice(0, 28), bx + 22, y + 46);

    ctx.fillStyle = '#47635b';
    ctx.font = `500 19px ${font}`;
    const line2 = i === 0 ? (invoice.customerContact || '—') : `${my ? 'ရက်စွဲ' : 'Issued'}: ${invoice.issueDate} · ${invoice.currency}`;
    ctx.fillText(line2.slice(0, 34), bx + 22, y + 80);
  }

  // Table header
  y += boxH + 40;
  const tableX = pad + 48;
  const tableW = cardW - 96;
  ctx.fillStyle = '#edf6f3';
  ctx.fillRect(tableX, y, tableW, 54);
  ctx.fillStyle = '#0b3d2e';
  ctx.fillRect(tableX, y + 52, tableW, 3);

  ctx.fillStyle = '#0f766e';
  ctx.font = `800 17px ${font}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(my ? 'DESCRIPTION · အကြောင်းအရာ' : 'DESCRIPTION', tableX + 18, y + 27);
  ctx.textAlign = 'right';
  ctx.fillText(my ? 'QTY' : 'QTY', tableX + tableW - 250, y + 27);
  ctx.fillText(my ? 'AMOUNT' : 'AMOUNT', tableX + tableW - 18, y + 27);
  y += 55;

  // Table rows
  for (const item of items) {
    const qty = Math.max(0, Number(item.qty) || 0);
    const price = Math.max(0, Number(item.unitPrice) || 0);
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0b241d';
    ctx.font = `700 22px ${font}`;
    const lines = wrapText(ctx, item.description || 'Item', tableW - 320).slice(0, 2);
    lines.forEach((ln, li) => ctx.fillText(ln, tableX + 18, y + 20 + li * 28));

    ctx.textAlign = 'right';
    ctx.fillStyle = '#47635b';
    ctx.font = `600 22px ${font}`;
    ctx.fillText(`×${qty}`, tableX + tableW - 250, y + 26);

    ctx.fillStyle = '#0b3d2e';
    ctx.font = `800 24px ${font}`;
    ctx.fillText(formatInvoiceMoney(qty * price, invoice.currency), tableX + tableW - 18, y + 24);

    y += rowHeight;
    ctx.fillStyle = '#e5efec';
    ctx.fillRect(tableX, y, tableW, 2);
  }

  // Totals block
  y += 30;
  const totX = tableX + tableW - 430;
  const totW = 430;
  const drawTotRow = (label, value, color = '#47635b') => {
    ctx.textAlign = 'left';
    ctx.fillStyle = color;
    ctx.font = `600 21px ${font}`;
    ctx.fillText(label, totX, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#0b241d';
    ctx.font = `800 22px ${font}`;
    ctx.fillText(value, totX + totW, y);
    y += 46;
  };
  drawTotRow(my ? 'စုစုပေါင်း (Subtotal)' : 'Subtotal', formatInvoiceMoney(totals.subtotal, invoice.currency));
  if (totals.discount > 0) {
    drawTotRow(my ? 'လျှော့ဈေး (Discount)' : 'Discount', `-${formatInvoiceMoney(totals.discount, invoice.currency)}`, '#0f766e');
  }
  if (totals.tax > 0) {
    drawTotRow(`${my ? 'အခွန်' : 'Tax'} (${totals.taxPercent}%)`, formatInvoiceMoney(totals.tax, invoice.currency));
  }

  ctx.fillStyle = '#0b3d2e';
  roundRect(ctx, totX - 20, y + 4, totW + 40, 74, 18);
  ctx.fill();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a7f3d0';
  ctx.font = `800 22px ${font}`;
  ctx.fillText(my ? 'ပေးချေရမည့်ငွေ' : 'TOTAL', totX + 4, y + 41);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fde68a';
  ctx.font = `800 32px ${font}`;
  ctx.fillText(formatInvoiceMoney(totals.total, invoice.currency), totX + totW - 4, y + 41);
  y += 108;

  // Optional Access Code / Ref box
  if (invoice.referenceCode) {
    ctx.fillStyle = '#fffbeb';
    roundRect(ctx, tableX, y, tableW, 76, 16);
    ctx.fill();
    ctx.strokeStyle = '#f59e0b';
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#92400e';
    ctx.font = `700 19px ${font}`;
    ctx.fillText(my ? 'အသုံးပြုခွင့် ကုဒ် / Reference' : 'Access Code / Reference', tableX + 24, y + 38);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#78350f';
    ctx.font = `800 24px monospace`;
    ctx.fillText(String(invoice.referenceCode).slice(0, 32), tableX + tableW - 24, y + 38);
    y += 102;
  }

  // Note
  if (invoice.note) {
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#526c64';
    ctx.font = `500 19px ${font}`;
    const noteLines = wrapText(ctx, invoice.note, tableW).slice(0, 3);
    noteLines.forEach((ln, idx) => ctx.fillText(ln, tableX, y + idx * 28));
  }

  // Footer band
  const footH = 68;
  const footY = pad + cardH - footH;
  ctx.fillStyle = '#f3faf8';
  ctx.fillRect(pad, footY, cardW, footH);
  ctx.fillStyle = '#d4e6e0';
  ctx.fillRect(pad, footY, cardW, 2);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0f766e';
  ctx.font = `700 18px ${font}`;
  ctx.textAlign = 'left';
  ctx.fillText('✓ Verified Trendy Studio Invoice', pad + 48, footY + footH / 2);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#47635b';
  ctx.fillText('trendyshop.app', pad + cardW - 48, footY + footH / 2);

  ctx.restore();

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not generate invoice image.'));
    }, 'image/png');
  });
}
