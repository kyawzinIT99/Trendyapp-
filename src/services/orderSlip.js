/**
 * Printable & Portable Order Slip Generator (58mm / 80mm Thermal, A4 Print, PNG Export & Contact App Sharing).
 * Owners can print directly, send the slip PNG to any mobile thermal printer / share sheet app,
 * or share the portable slip through WhatsApp, Telegram, Viber, or LINE.
 */

import { formatItemPrice, formatNativeMoney, summarizeNativeTotals } from './currency.js';

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatSlipDate(raw) {
  const dt = raw ? new Date(raw) : new Date();
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function normalizeSlipData(source, sellerProfile = null, lang = 'en') {
  const s = source || {};
  const isOrderObject = Array.isArray(s.items) || Boolean(s.address);

  const items = isOrderObject && Array.isArray(s.items)
    ? s.items.map((it) => {
        const qty = Math.max(1, Number(it?.quantity) || 1);
        return {
          name: String(it?.name || 'Item').trim(),
          quantity: qty,
          priceText: formatItemPrice(it, lang, qty),
        };
      })
    : [];

  const itemSummary = String(
    s.itemSummary
    || items.map((it) => `${it.name}${it.quantity > 1 ? ` ×${it.quantity}` : ''}`).join(', ')
  ).trim();

  const buyerName = String(s.buyerName || s.address?.name || '').trim();
  const buyerPhone = String(s.buyerPhone || s.address?.phone || '').trim();
  const buyerEmail = String(s.buyerEmail || s.address?.email || '').trim();
  const buyerContact = String(s.buyerContact || s.address?.contact || '').trim();

  const addressParts = isOrderObject
    ? [
        s.address?.street,
        s.address?.township || s.address?.city,
        s.address?.regionState || s.address?.zip,
        s.address?.country,
      ].filter(Boolean)
    : [];
  const buyerAddress = String(s.buyerAddress || addressParts.join(', ')).trim();

  const destination = [
    s.regionState || s.address?.regionState,
    s.country || s.address?.country,
  ]
    .filter(Boolean)
    .join(', ');

  const courierName = String(s.courierName || s.delivery?.label || 'Direct Delivery').trim();
  const trackingNumber = String(s.trackingNumber || '').trim();
  const statusLabel = String(s.deliveryStatus || s.current || 'Order Placed').trim();
  const paymentLabel = String(s.paymentLabel || s.payment?.label || 'Direct Seller Settlement').trim();
  const paymentStatus = String(s.paymentStatus || 'Pending').trim();

  const deliveryNative = s.deliveryNative?.amount > 0
    ? s.deliveryNative
    : (Number(s.delivery?.price) > 0 ? { currency: 'MMK', amount: Number(s.delivery.price) } : null);

  const subtotalText = String(
    s.nativeSubtotalDisplay
    || (Array.isArray(s.items) && s.items.length > 0
      ? summarizeNativeTotals(s.items, [], lang).formatted
      : '')
  ).trim();

  const deliveryText = deliveryNative
    ? formatNativeMoney(deliveryNative.amount, deliveryNative.currency, lang)
    : (s.delivery?.localPrice || '');

  const totalText = String(
    s.nativeTotalDisplay
    || (Array.isArray(s.items) && s.items.length > 0
      ? summarizeNativeTotals(s.items, deliveryNative ? [deliveryNative] : [], lang).formatted
      : (Number(s.totalMmk) > 0
        ? formatNativeMoney(s.totalMmk, 'MMK', lang)
        : (Number(s.total) > 0 ? formatNativeMoney(s.total, 'MMK', lang) : '')))
  ).trim();

  const shopName = String(sellerProfile?.shopName || s.shopName || 'Trendy Shop').trim();
  const sellerPhone = String(sellerProfile?.whatsapp || sellerProfile?.viber || '').trim();

  return {
    orderId: String(s.orderId || 'TRN-SLIP').trim(),
    dateText: formatSlipDate(s.placedAt || s.updatedAt),
    shopName,
    sellerPhone,
    buyerName,
    buyerPhone,
    buyerEmail,
    buyerContact,
    buyerAddress,
    destination,
    courierName,
    trackingNumber,
    statusLabel,
    paymentLabel,
    paymentStatus,
    items,
    itemSummary,
    subtotalText,
    deliveryText,
    totalText,
  };
}

export function buildPortableSlipText(slip) {
  const lines = [
    `🧾 TRENDY SHOP ORDER SLIP`,
    `Shop: ${slip.shopName}`,
    `Order ID: ${slip.orderId}`,
    slip.dateText ? `Date: ${slip.dateText}` : '',
    slip.statusLabel ? `Status: ${slip.statusLabel}` : '',
    `------------------------------`,
    slip.buyerName ? `To: ${slip.buyerName}` : '',
    slip.buyerPhone ? `Phone: ${slip.buyerPhone}` : '',
    slip.buyerContact ? `Contact: ${slip.buyerContact}` : '',
    slip.buyerAddress ? `Address: ${slip.buyerAddress}` : '',
    slip.destination && !slip.buyerAddress?.includes(slip.destination) ? `Region: ${slip.destination}` : '',
    `------------------------------`,
    slip.items.length > 0
      ? slip.items.map((it) => `• ${it.name} ×${it.quantity} — ${it.priceText}`).join('\n')
      : (slip.itemSummary ? `Items: ${slip.itemSummary}` : ''),
    slip.subtotalText ? `Subtotal: ${slip.subtotalText}` : '',
    slip.deliveryText ? `Delivery: ${slip.deliveryText}` : '',
    slip.totalText ? `TOTAL: ${slip.totalText}` : '',
    `------------------------------`,
    `Courier: ${slip.courierName}${slip.trackingNumber ? ` (#${slip.trackingNumber})` : ''}`,
    `Payment: ${slip.paymentLabel} (${slip.paymentStatus})`,
    `https://trendyshop.app/`,
  ];
  return lines.filter(Boolean).join('\n');
}

export function buildSlipContactLinks(slip) {
  const text = buildPortableSlipText(slip);
  return [
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      color: '#16a34a',
      url: `https://wa.me/?text=${encodeURIComponent(text)}`,
    },
    {
      id: 'telegram',
      label: 'Telegram',
      color: '#0284c7',
      url: `https://t.me/share/url?url=${encodeURIComponent('https://trendyshop.app/')}&text=${encodeURIComponent(text)}`,
    },
    {
      id: 'viber',
      label: 'Viber',
      color: '#7c3aed',
      url: `viber://forward?text=${encodeURIComponent(text)}`,
    },
    {
      id: 'line',
      label: 'LINE',
      color: '#059669',
      url: `https://line.me/R/msg/text/?${encodeURIComponent(text)}`,
    },
  ];
}

const SLIP_FONT_FAMILY = '"Noto Sans Myanmar", "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif';

function splitGraphemes(text) {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter('und', { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

function wrapCanvasText(ctx, text, maxWidth) {
  const raw = String(text || '').trim();
  if (!raw) return [];
  const words = raw.split(/\s+/);
  const lines = [];
  let current = '';
  words.forEach((word) => {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width <= maxWidth) {
        current = word;
      } else {
        let slice = '';
        for (const ch of splitGraphemes(word)) {
          if (ctx.measureText(slice + ch).width <= maxWidth) slice += ch;
          else {
            if (slice) lines.push(slice);
            slice = ch;
          }
        }
        current = slice;
      }
    }
  });
  if (current) lines.push(current);
  return lines;
}

export async function renderSlipPngDataUrl(slip, { width = 576 } = {}) {
  const pad = 28;
  const contentW = width - pad * 2;
  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = width;
  measureCanvas.height = 100;
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) throw new Error('Canvas is unavailable in this browser.');

  const rows = [];
  const addText = (text, opts = {}) => {
    const font = opts.font || `500 21px ${SLIP_FONT_FAMILY}`;
    const lineHeight = opts.lineHeight || 29;
    mctx.font = font;
    const wrapped = wrapCanvasText(mctx, text, contentW);
    wrapped.forEach((line) => rows.push({ kind: 'text', text: line, font, lineHeight, align: opts.align || 'left', bold: opts.bold }));
  };
  const addPair = (left, right, bold = false) => {
    rows.push({ kind: 'pair', left, right, bold, lineHeight: bold ? 34 : 28 });
  };
  const addDivider = () => rows.push({ kind: 'divider', lineHeight: 20 });
  const addGap = (h = 10) => rows.push({ kind: 'gap', lineHeight: h });

  addText('TRENDY SHOP', { font: `800 30px ${SLIP_FONT_FAMILY}`, lineHeight: 36, align: 'center' });
  addText(slip.shopName, { font: `700 22px ${SLIP_FONT_FAMILY}`, lineHeight: 28, align: 'center' });
  addGap(8);
  addDivider();
  addPair('Order ID', slip.orderId, true);
  if (slip.dateText) addPair('Date', slip.dateText);
  if (slip.statusLabel) addPair('Status', slip.statusLabel);
  addDivider();

  if (slip.buyerName) addText(`Ship To: ${slip.buyerName}`, { font: `700 22px ${SLIP_FONT_FAMILY}` });
  if (slip.buyerPhone) addText(`Phone: ${slip.buyerPhone}`);
  if (slip.buyerContact) addText(`Contact: ${slip.buyerContact}`);
  if (slip.buyerAddress) addText(`Address: ${slip.buyerAddress}`);
  if (slip.destination && !slip.buyerAddress?.includes(slip.destination)) {
    addText(`Region: ${slip.destination}`);
  }
  addDivider();

  if (slip.items.length > 0) {
    slip.items.forEach((it) => {
      addText(`${it.name} ×${it.quantity}`, { font: `600 21px ${SLIP_FONT_FAMILY}` });
      if (it.priceText) addPair('', it.priceText);
    });
  } else if (slip.itemSummary) {
    addText(`Items: ${slip.itemSummary}`, { font: `600 21px ${SLIP_FONT_FAMILY}` });
  }

  addDivider();
  if (slip.subtotalText) addPair('Subtotal', slip.subtotalText);
  if (slip.deliveryText) addPair('Delivery', slip.deliveryText);
  if (slip.totalText) addPair('TOTAL', slip.totalText, true);
  addDivider();
  addText(`Courier: ${slip.courierName}${slip.trackingNumber ? ` (#${slip.trackingNumber})` : ''}`);
  addText(`Payment: ${slip.paymentLabel} · ${slip.paymentStatus}`);
  addGap(10);
  addText('Thank you · trendyshop.app', { font: `600 19px ${SLIP_FONT_FAMILY}`, lineHeight: 26, align: 'center' });

  const totalH = pad * 2 + rows.reduce((sum, r) => sum + r.lineHeight, 0);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = totalH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable in this browser.');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, totalH);
  ctx.fillStyle = '#111111';
  ctx.strokeStyle = '#999999';
  ctx.textBaseline = 'top';

  let y = pad;
  rows.forEach((r) => {
    if (r.kind === 'gap') {
      y += r.lineHeight;
      return;
    }
    if (r.kind === 'divider') {
      const midY = y + Math.round(r.lineHeight / 2);
      ctx.save();
      ctx.setLineDash([7, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pad, midY);
      ctx.lineTo(width - pad, midY);
      ctx.stroke();
      ctx.restore();
      y += r.lineHeight;
      return;
    }
    if (r.kind === 'pair') {
      ctx.font = r.bold
        ? `800 24px ${SLIP_FONT_FAMILY}`
        : `500 20px ${SLIP_FONT_FAMILY}`;
      ctx.textAlign = 'left';
      if (r.left) ctx.fillText(r.left, pad, y);
      ctx.textAlign = 'right';
      if (r.right) ctx.fillText(r.right, width - pad, y);
      ctx.textAlign = 'left';
      y += r.lineHeight;
      return;
    }
    ctx.font = r.font;
    ctx.textAlign = r.align === 'center' ? 'center' : 'left';
    const x = r.align === 'center' ? width / 2 : pad;
    ctx.fillText(r.text, x, y);
    ctx.textAlign = 'left';
    y += r.lineHeight;
  });

  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  return { dataUrl, blob };
}

export async function downloadSlipPng(slip) {
  const { dataUrl } = await renderSlipPngDataUrl(slip);
  const safeId = String(slip.orderId || 'order').replace(/[^a-zA-Z0-9_-]/g, '');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `Trendy-Slip-${safeId}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return dataUrl;
}

export async function shareSlipViaApps(slip) {
  const text = buildPortableSlipText(slip);
  const safeId = String(slip.orderId || 'order').replace(/[^a-zA-Z0-9_-]/g, '');
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const { blob } = await renderSlipPngDataUrl(slip);
      if (blob && typeof File !== 'undefined') {
        const file = new File([blob], `Trendy-Slip-${safeId}.png`, { type: 'image/png' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: `Order Slip ${slip.orderId}`,
            text,
            files: [file],
          });
          return { ok: true, mode: 'file' };
        }
      }
      await navigator.share({ title: `Order Slip ${slip.orderId}`, text });
      return { ok: true, mode: 'text' };
    } catch (err) {
      if (err?.name === 'AbortError') return { ok: false, cancelled: true };
    }
  }
  await downloadSlipPng(slip);
  try { await navigator.clipboard?.writeText(text); } catch { /* ignore */ }
  return { ok: true, mode: 'fallback' };
}

export function printOrderSlip(slip, paperSize = '80mm') {
  const widthCss = paperSize === '58mm' ? '58mm' : paperSize === 'a4' ? '148mm' : '80mm';
  const pageRule = paperSize === 'a4' ? 'A4 portrait' : `${widthCss} auto`;
  const win = window.open('', '_blank', 'width=440,height=720');
  if (!win) return false;

  const itemsHtml = slip.items.length > 0
    ? slip.items.map((it) => `
        <div class="row">
          <span>${escapeHtml(it.name)} ×${escapeHtml(it.quantity)}</span>
          <strong>${escapeHtml(it.priceText)}</strong>
        </div>`).join('')
    : (slip.itemSummary ? `<div class="block"><strong>Items:</strong> ${escapeHtml(slip.itemSummary)}</div>` : '');

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Slip ${escapeHtml(slip.orderId)}</title>
  <style>
    @page { size: ${pageRule}; margin: 4mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #000;
      background: #fff;
      margin: 0 auto;
      padding: 8px;
      width: ${widthCss};
      max-width: 100%;
      font-size: ${paperSize === '58mm' ? '11px' : '12px'};
      line-height: 1.42;
    }
    .hdr { text-align: center; border-bottom: 1.5px dashed #222; padding-bottom: 8px; margin-bottom: 8px; }
    .hdr h1 { margin: 0; font-size: 16px; letter-spacing: 0.04em; }
    .hdr .shop { font-weight: 700; margin-top: 2px; }
    .row { display: flex; justify-content: space-between; gap: 8px; margin: 3px 0; }
    .sec { border-bottom: 1px dashed #666; padding: 6px 0; }
    .total { font-size: 14px; font-weight: 800; padding-top: 4px; }
    .ftr { text-align: center; margin-top: 10px; font-size: 10px; color: #333; }
    @media print { body { width: 100%; padding: 0; } }
  </style>
</head>
<body>
  <div class="hdr">
    <h1>TRENDY SHOP</h1>
    <div class="shop">${escapeHtml(slip.shopName)}</div>
  </div>
  <div class="sec">
    <div class="row"><span>Order ID</span><strong>${escapeHtml(slip.orderId)}</strong></div>
    ${slip.dateText ? `<div class="row"><span>Date</span><span>${escapeHtml(slip.dateText)}</span></div>` : ''}
    ${slip.statusLabel ? `<div class="row"><span>Status</span><span>${escapeHtml(slip.statusLabel)}</span></div>` : ''}
  </div>
  <div class="sec">
    ${slip.buyerName ? `<div><strong>To:</strong> ${escapeHtml(slip.buyerName)}</div>` : ''}
    ${slip.buyerPhone ? `<div><strong>Phone:</strong> ${escapeHtml(slip.buyerPhone)}</div>` : ''}
    ${slip.buyerContact ? `<div><strong>Contact:</strong> ${escapeHtml(slip.buyerContact)}</div>` : ''}
    ${slip.buyerAddress ? `<div><strong>Address:</strong> ${escapeHtml(slip.buyerAddress)}</div>` : ''}
    ${slip.destination && !slip.buyerAddress?.includes(slip.destination) ? `<div><strong>Region:</strong> ${escapeHtml(slip.destination)}</div>` : ''}
  </div>
  <div class="sec">${itemsHtml}</div>
  <div class="sec">
    ${slip.subtotalText ? `<div class="row"><span>Subtotal</span><span>${escapeHtml(slip.subtotalText)}</span></div>` : ''}
    ${slip.deliveryText ? `<div class="row"><span>Delivery</span><span>${escapeHtml(slip.deliveryText)}</span></div>` : ''}
    ${slip.totalText ? `<div class="row total"><span>TOTAL</span><span>${escapeHtml(slip.totalText)}</span></div>` : ''}
  </div>
  <div class="sec">
    <div><strong>Courier:</strong> ${escapeHtml(slip.courierName)}${slip.trackingNumber ? ` (#${escapeHtml(slip.trackingNumber)})` : ''}</div>
    <div><strong>Payment:</strong> ${escapeHtml(slip.paymentLabel)} (${escapeHtml(slip.paymentStatus)})</div>
  </div>
  <div class="ftr">Thank you · https://trendyshop.app/</div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch { /* ignore */ }
  }, 180);
  return true;
}
