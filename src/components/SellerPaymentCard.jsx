import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, MessageCircle, ShieldCheck, Clock, AlertTriangle, QrCode, Download, X } from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';
import { COUNTRY_CURRENCY, formatMoney, summarizeNativeTotals } from '../services/currency';
import {
  groupItemsBySeller,
  hydrateSellerProfilesForItems,
  sellerContactLinks,
  sanitizePaymentQr,
} from '../services/sellerProfiles';
import { isCodOrder } from '../services/orderStatus';
import { openExternalUrl } from '../services/telegramMiniApp';

export function PaymentQrBox({ paymentQr, qrPayLabel, shopName = 'Seller', size = 148 }) {
  const { t } = useI18n();
  const [zoomOpen, setZoomOpen] = useState(false);
  const safeQr = sanitizePaymentQr(paymentQr);
  if (!safeQr && !qrPayLabel) return null;

  return (
    <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed rgba(28,25,23,0.12)' }}>
      {qrPayLabel && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.72rem', color: '#1c1917', marginBottom: safeQr ? 6 : 0 }}>
          <QrCode size={13} color="#4d563c" />
          <strong>{t('checkout.qrPay')}</strong>
          <span>{qrPayLabel}</span>
        </div>
      )}
      {safeQr && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, textAlign: 'center' }}>
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            aria-label={t('checkout.zoomQr')}
            style={{
              padding: 8,
              borderRadius: 12,
              background: '#ffffff',
              border: '1px solid rgba(28,25,23,0.16)',
              boxShadow: '0 2px 8px rgba(23,25,20,0.06)',
              cursor: 'zoom-in',
            }}
          >
            <img
              src={safeQr}
              alt={`${shopName} Payment QR`}
              style={{ width: size, height: size, objectFit: 'contain', display: 'block', borderRadius: 6 }}
            />
          </button>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              style={{
                padding: '3px 9px',
                borderRadius: 999,
                border: '1px solid rgba(28,25,23,0.16)',
                background: '#f6f3ee',
                color: '#1c1917',
                fontSize: '0.67rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              🔍 {t('checkout.zoomQr')}
            </button>
            <a
              href={safeQr}
              download={`TrendyShop-QR-${String(shopName || 'seller').replace(/[^a-zA-Z0-9_-]/g, '')}.jpg`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '3px 9px',
                borderRadius: 999,
                border: '1px solid rgba(28,25,23,0.16)',
                background: '#171914',
                color: '#f6f3ee',
                fontSize: '0.67rem',
                fontWeight: 700,
                textDecoration: 'none',
              }}
            >
              <Download size={11} />
              <span>{t('checkout.saveQr')}</span>
            </a>
          </div>
          <div style={{ fontSize: '0.66rem', color: '#57534e', lineHeight: 1.35 }}>
            {t('checkout.scanOrSaveQr')}
          </div>
        </div>
      )}
      {zoomOpen && safeQr && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setZoomOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1400,
            background: 'rgba(17,19,16,0.88)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            gap: 12,
          }}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close QR zoom"
            style={{
              position: 'fixed',
              top: 16,
              right: 16,
              width: 38,
              height: 38,
              borderRadius: '50%',
              border: 'none',
              background: '#ffffff',
              color: '#171914',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={18} />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: '#ffffff',
              padding: 16,
              borderRadius: 18,
              maxWidth: 'min(360px, 90vw)',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#171914', marginBottom: 8 }}>
              {shopName}{qrPayLabel ? ` · ${qrPayLabel}` : ''}
            </div>
            <img
              src={safeQr}
              alt={`${shopName} Payment QR full view`}
              style={{ width: 'min(290px, 76vw)', height: 'auto', objectFit: 'contain', display: 'block', margin: '0 auto' }}
            />
            <div style={{ fontSize: '0.72rem', color: '#57534e', marginTop: 8 }}>
              {t('checkout.scanOrSaveQr')}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function SellerPaymentCard({ order, onMarkPaymentSent }) {
  const { t, lang, currency } = useI18n();
  const [, setHydratedTick] = useState(0);
  const [copiedId, setCopiedId] = useState('');

  useEffect(() => {
    let active = true;
    if (!order?.items?.length) return undefined;
    hydrateSellerProfilesForItems(order.items).then((res) => {
      if (active && res && Object.keys(res).length > 0) {
        setHydratedTick((n) => n + 1);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [order?.orderId, order?.items]);

  if (!order) return null;

  const isCod = isCodOrder(order);
  const payStatus = String(order.paymentStatus || '').trim();
  const isCancelled =
    String(order.courierStep || '').toLowerCase() === 'cancelled' ||
    String(order.deliveryStatus || '').toLowerCase() === 'cancelled' ||
    payStatus === 'Cancelled';
  const isPaid = payStatus === 'Paid';
  const isVerifying = payStatus === 'Verifying';
  const needsTransfer = !isCancelled && !isCod && !isPaid && !isVerifying;
  const groups = groupItemsBySeller(order.items || []);
  const orderCurrency = COUNTRY_CURRENCY[order.address?.country] || currency;
  const money = (amount) => formatMoney(amount, orderCurrency, lang);

  if (isCancelled) {
    return (
      <div style={{ width: '100%', margin: '10px 0 12px', padding: '10px 12px', borderRadius: 12, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.28)', fontSize: '0.73rem', color: '#991b1b', lineHeight: 1.45, textAlign: 'left' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800 }}>
          <AlertTriangle size={14} />
          <span>{t('sellerPay.cancelled')}</span>
        </div>
        <div style={{ marginTop: 3 }}>
          {order.statusNote || t('sellerPay.cancelledBody')}
        </div>
      </div>
    );
  }

  const copyValue = (key, text) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(key);
    setTimeout(() => setCopiedId(''), 1800);
  };

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8, margin: '10px 0 12px', textAlign: 'left' }}>
      {/* Clear status banner so buyers are never puzzled about payment & delivery */}
      {isCod ? (
        <div style={{ padding: '8px 10px', borderRadius: 10, background: '#ecfdf5', border: '1px solid #6ee7b7', fontSize: '0.7rem', color: '#065f46', lineHeight: 1.42 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
            <ShieldCheck size={13} />
            <span>{t('checkout.payCod')}</span>
          </div>
          <div style={{ marginTop: 2 }}>
            {t('checkout.codInstructions')}
          </div>
        </div>
      ) : isPaid ? (
        <div style={{ padding: '8px 10px', borderRadius: 10, background: '#ecfdf5', border: '1px solid #6ee7b7', fontSize: '0.7rem', color: '#065f46', lineHeight: 1.42 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
            <CheckCircle2 size={13} />
            <span>{t('sellerPay.confirmed')}</span>
          </div>
          <div style={{ marginTop: 2 }}>
            {t('sellerPay.confirmedBody')}
          </div>
        </div>
      ) : isVerifying ? (
        <div style={{ padding: '8px 10px', borderRadius: 10, background: '#eff6ff', border: '1px solid #93c5fd', fontSize: '0.7rem', color: '#1e3a8a', lineHeight: 1.42 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
            <Clock size={13} />
            <span>{t('sellerPay.verifying')}</span>
          </div>
          <div style={{ marginTop: 2 }}>
            {t('sellerPay.verifyingBody')}
          </div>
        </div>
      ) : (
        <div style={{ padding: '8px 10px', borderRadius: 10, background: '#fffbeb', border: '1px solid #fcd34d', fontSize: '0.7rem', color: '#92400e', lineHeight: 1.42 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700 }}>
            <AlertTriangle size={13} />
            <span>{t('sellerPay.action')}</span>
          </div>
          <div style={{ marginTop: 2 }}>
            {t('sellerPay.actionBody')}
          </div>
        </div>
      )}

      {groups.map((group) => {
        const p = group.profile || {};
        const singleSellerTotal = groups.length === 1;
        const deliveryFeeList = singleSellerTotal && order.deliveryNative?.amount > 0 ? [order.deliveryNative] : [];
        const nativeAmount = (singleSellerTotal && order.nativeTotalDisplay)
          ? order.nativeTotalDisplay
          : (group.items.length > 0
            ? summarizeNativeTotals(group.items, deliveryFeeList, lang).formatted
            : money(singleSellerTotal && order.total != null ? order.total : group.subtotal));
        const amount = nativeAmount;
        const receiptMsg = `Hi ${group.shopName}, I placed Order ${order.orderId} (${amount}). Sending my payment receipt to confirm delivery.`;
        const contacts = sellerContactLinks(p, receiptMsg);
        const hasBank = Boolean(p.auPayId || p.auBsbAccount || p.thPromptPay || p.qrPayLabel || p.paymentQr);
        return (
          <div
            key={group.ownerKey}
            style={{
              padding: '10px 12px',
              borderRadius: 12,
              background: '#f6f3ee',
              border: '1px solid rgba(28,25,23,0.1)',
              fontSize: '0.74rem',
              color: '#44403c',
              lineHeight: 1.48,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
              <strong style={{ color: '#1c1917' }}>{group.shopName}</strong>
              <strong style={{ color: '#1c1917', textAlign: 'right' }}>
                {t(singleSellerTotal ? 'sellerPay.amount' : 'checkout.sellerSubtotal', { total: amount })}
              </strong>
            </div>

            {!isCod && (
              <div style={{ padding: '7px 9px', borderRadius: 8, background: '#fff', marginBottom: 8, border: '1px solid rgba(28,25,23,0.07)' }}>
                {hasBank ? (
                  <>
                    {p.auPayId && <div><strong>{t('checkout.auPayId')}</strong> {p.auPayId}</div>}
                    {p.auBsbAccount && <div><strong>{t('checkout.auBank')}</strong> {p.auBsbAccount}</div>}
                    {p.thPromptPay && <div><strong>{t('checkout.thPromptPay')}</strong> {p.thPromptPay}</div>}
                    <PaymentQrBox paymentQr={p.paymentQr} qrPayLabel={p.qrPayLabel} shopName={group.shopName} size={156} />
                    {p.note && <div style={{ fontSize: '0.68rem', color: '#57534e', marginTop: 4 }}>{p.note}</div>}
                  </>
                ) : (
                  <div style={{ fontSize: '0.7rem', color: '#57534e' }}>
                    {t('checkout.transferContact')}
                  </div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 5, paddingTop: 5, borderTop: '1px dashed rgba(28,25,23,0.12)', fontSize: '0.7rem', color: '#1c1917' }}>
                  <span>{t('sellerPay.reference')} <strong>{order.orderId}</strong></span>
                  <button
                    type="button"
                    onClick={() => copyValue(`ref-${group.ownerKey}`, order.orderId)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '2px 8px',
                      borderRadius: 999,
                      border: '1px solid rgba(28,25,23,0.16)',
                      background: '#f6f3ee',
                      color: '#1c1917',
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {copiedId === `ref-${group.ownerKey}` ? <CheckCircle2 size={11} color="#10b981" /> : <Copy size={11} />}
                    <span>{copiedId === `ref-${group.ownerKey}` ? t('sellerPay.copied') : t('sellerPay.copyRef')}</span>
                  </button>
                </div>
              </div>
            )}

            {contacts.length > 0 && (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.68rem', fontWeight: 700, color: '#57534e', marginBottom: 5 }}>
                  <MessageCircle size={12} />
                  <span>{isCod || isPaid ? t('sellerPay.contact') : t('sellerPay.receipt')}</span>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {contacts.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(receiptMsg).catch(() => {});
                        openExternalUrl(c.url);
                      }}
                      title={c.display ? `${c.label}: ${c.display} (copies order message & opens app)` : c.label}
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '5px 10px',
                        borderRadius: 999,
                        border: 'none',
                        background: c.color,
                        color: '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      {c.label}{c.display ? ` · ${c.display}` : ''} ↗
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Buyer "I've Paid — Notify Seller" button for unpaid transfer orders */}
      {needsTransfer && typeof onMarkPaymentSent === 'function' && (
        <button
          type="button"
          onClick={() => onMarkPaymentSent(order.orderId)}
          style={{
            width: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '8px 12px',
            borderRadius: 10,
            border: 'none',
            background: '#059669',
            color: '#ffffff',
            fontSize: '0.74rem',
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 4px 12px rgba(5, 150, 105, 0.22)',
          }}
        >
          <CheckCircle2 size={15} />
          <span>{t('sellerPay.markPaid')}</span>
        </button>
      )}
    </div>
  );
}
