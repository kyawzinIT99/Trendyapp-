import React, { useState } from 'react';
import { Printer, Share2, Download, Copy, Check, X } from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';
import {
  normalizeSlipData,
  buildPortableSlipText,
  buildSlipContactLinks,
  printOrderSlip,
  downloadSlipPng,
  shareSlipViaApps,
} from '../services/orderSlip';
import { openExternalUrl } from '../services/telegramMiniApp';

const PAPER_SIZES = [
  { id: '58mm', key: 'slip.paper58', previewWidth: 248 },
  { id: '80mm', key: 'slip.paper80', previewWidth: 310 },
  { id: 'a4', key: 'slip.paperA4', previewWidth: 360 },
];

export function OrderSlipModal({ source, sellerProfile = null, onClose, onToast }) {
  const { t, lang } = useI18n();
  const [paperSize, setPaperSize] = useState('80mm');
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!source) return null;

  const slip = normalizeSlipData(source, sellerProfile, lang);
  const contactLinks = buildSlipContactLinks(slip);
  const activePaper = PAPER_SIZES.find((p) => p.id === paperSize) || PAPER_SIZES[1];

  const notify = (msg) => {
    if (typeof onToast === 'function') onToast(msg);
  };

  const handlePrint = async () => {
    const opened = printOrderSlip(slip, paperSize);
    if (!opened) {
      await downloadSlipPng(slip);
      notify('Popup blocked — saved PNG slip instead so you can print from any printer app.');
    }
  };

  const handleShareApp = async () => {
    setBusy(true);
    try {
      const res = await shareSlipViaApps(slip);
      if (res.mode === 'fallback') {
        notify('Saved PNG slip & copied text — paste or attach directly in your contact/printer app!');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSavePng = async () => {
    setBusy(true);
    try {
      await downloadSlipPng(slip);
      notify(`Saved Trendy-Slip-${slip.orderId}.png`);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyText = () => {
    navigator.clipboard?.writeText(buildPortableSlipText(slip)).catch(() => {});
    setCopied(true);
    notify('Copied portable slip text!');
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('slip.title')}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 12000,
        background: 'rgba(15, 23, 42, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 440,
          maxHeight: '90vh',
          overflowY: 'auto',
          background: '#f6f3ee',
          color: '#1c1917',
          borderRadius: 18,
          border: '1px solid rgba(28,25,23,0.14)',
          boxShadow: '0 24px 48px rgba(0,0,0,0.38)',
          padding: 16,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: '0.94rem' }}>
            <Printer size={18} color="#4d563c" />
            <span>{t('slip.title')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close slip"
            style={{
              width: 30,
              height: 30,
              borderRadius: 999,
              border: '1px solid rgba(28,25,23,0.14)',
              background: '#ffffff',
              color: '#1c1917',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Paper Size Selector */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          {PAPER_SIZES.map((p) => {
            const active = paperSize === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPaperSize(p.id)}
                style={{
                  flex: '1 1 90px',
                  padding: '6px 8px',
                  borderRadius: 999,
                  border: active ? '1px solid #1c1917' : '1px solid rgba(28,25,23,0.14)',
                  background: active ? '#1c1917' : '#ffffff',
                  color: active ? '#f6f3ee' : '#1c1917',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {t(p.key)}
              </button>
            );
          })}
        </div>

        {/* Thermal / Portable Paper Preview */}
        <div
          style={{
            margin: '0 auto 14px',
            width: '100%',
            maxWidth: activePaper.previewWidth,
            background: '#ffffff',
            color: '#111111',
            borderRadius: 10,
            border: '1px dashed rgba(28,25,23,0.28)',
            padding: paperSize === '58mm' ? '12px 10px' : '14px 14px',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
            fontSize: paperSize === '58mm' ? '0.68rem' : '0.74rem',
            lineHeight: 1.48,
            boxShadow: '0 4px 12px rgba(28,25,23,0.08)',
          }}
        >
          <div style={{ textAlign: 'center', borderBottom: '1px dashed #78716c', paddingBottom: 7, marginBottom: 7 }}>
            <div style={{ fontWeight: 900, fontSize: '0.92rem', letterSpacing: '0.06em' }}>TRENDY SHOP</div>
            <div style={{ fontWeight: 700 }}>{slip.shopName}</div>
          </div>

          <div style={{ borderBottom: '1px dashed #a8a29e', paddingBottom: 6, marginBottom: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
              <span>Order ID</span>
              <strong>{slip.orderId}</strong>
            </div>
            {slip.dateText && (
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                <span>Date</span>
                <span>{slip.dateText}</span>
              </div>
            )}
            {slip.statusLabel && (
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                <span>Status</span>
                <span>{slip.statusLabel}</span>
              </div>
            )}
          </div>

          {(slip.buyerName || slip.buyerPhone || slip.buyerAddress || slip.destination) && (
            <div style={{ borderBottom: '1px dashed #a8a29e', paddingBottom: 6, marginBottom: 6 }}>
              {slip.buyerName && <div><strong>To:</strong> {slip.buyerName}</div>}
              {slip.buyerPhone && <div><strong>Phone:</strong> {slip.buyerPhone}</div>}
              {slip.buyerContact && <div><strong>Contact:</strong> {slip.buyerContact}</div>}
              {slip.buyerAddress && <div><strong>Address:</strong> {slip.buyerAddress}</div>}
              {slip.destination && !slip.buyerAddress?.includes(slip.destination) && (
                <div><strong>Region:</strong> {slip.destination}</div>
              )}
            </div>
          )}

          <div style={{ borderBottom: '1px dashed #a8a29e', paddingBottom: 6, marginBottom: 6 }}>
            {slip.items.length > 0 ? (
              slip.items.map((it, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <span>{it.name} ×{it.quantity}</span>
                  <strong>{it.priceText}</strong>
                </div>
              ))
            ) : (
              <div><strong>Items:</strong> {slip.itemSummary || 'Order item'}</div>
            )}
          </div>

          {(slip.subtotalText || slip.deliveryText || slip.totalText) && (
            <div style={{ borderBottom: '1px dashed #a8a29e', paddingBottom: 6, marginBottom: 6 }}>
              {slip.subtotalText && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal</span>
                  <span>{slip.subtotalText}</span>
                </div>
              )}
              {slip.deliveryText && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Delivery</span>
                  <span>{slip.deliveryText}</span>
                </div>
              )}
              {slip.totalText && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 900, fontSize: '0.84rem', marginTop: 2 }}>
                  <span>TOTAL</span>
                  <span>{slip.totalText}</span>
                </div>
              )}
            </div>
          )}

          <div>
            <div><strong>Courier:</strong> {slip.courierName}{slip.trackingNumber ? ` (#${slip.trackingNumber})` : ''}</div>
            <div><strong>Payment:</strong> {slip.paymentLabel} ({slip.paymentStatus})</div>
          </div>
          <div style={{ textAlign: 'center', marginTop: 8, fontSize: '0.65rem', color: '#57534e' }}>
            Thank you · trendyshop.app
          </div>
        </div>

        {/* Print / Portable PNG / Copy Actions */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginBottom: 12 }}>
          <button
            type="button"
            onClick={handlePrint}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '9px 10px',
              borderRadius: 10,
              border: 'none',
              background: '#1c1917',
              color: '#f6f3ee',
              fontSize: '0.75rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            <Printer size={14} />
            <span>{t('slip.print')}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleShareApp}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '9px 10px',
              borderRadius: 10,
              border: '1px solid rgba(28,25,23,0.16)',
              background: '#4d563c',
              color: '#ffffff',
              fontSize: '0.75rem',
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            <Share2 size={14} />
            <span>{t('slip.shareApp')}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleSavePng}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '8px 10px',
              borderRadius: 10,
              border: '1px solid rgba(28,25,23,0.16)',
              background: '#ffffff',
              color: '#1c1917',
              fontSize: '0.73rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            <Download size={14} />
            <span>{t('slip.savePng')}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyText}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              padding: '8px 10px',
              borderRadius: 10,
              border: '1px solid rgba(28,25,23,0.16)',
              background: '#ffffff',
              color: '#1c1917',
              fontSize: '0.73rem',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {copied ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
            <span>{t('slip.copyText')}</span>
          </button>
        </div>

        {/* Contact App Sharing (WhatsApp / Telegram / Viber / LINE) */}
        <div style={{ padding: '10px 12px', borderRadius: 12, background: '#ffffff', border: '1px solid rgba(28,25,23,0.1)' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#44403c', marginBottom: 8 }}>
            📲 {t('slip.sendViaApp')}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {contactLinks.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => openExternalUrl(c.url)}
                style={{
                  padding: '6px 11px',
                  borderRadius: 999,
                  border: 'none',
                  background: c.color,
                  color: '#ffffff',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {c.label} ↗
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
