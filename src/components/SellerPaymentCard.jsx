import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, MessageCircle, ShieldCheck, Clock, AlertTriangle } from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';
import { COUNTRY_CURRENCY, formatMoney } from '../services/currency';
import {
  groupItemsBySeller,
  hydrateSellerProfilesForItems,
  sellerContactLinks,
} from '../services/sellerProfiles';
import { isCodOrder } from '../services/orderStatus';
import { openExternalUrl } from '../services/telegramMiniApp';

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
        const singleSellerTotal = groups.length === 1 && order.total != null;
        const amount = money(singleSellerTotal ? order.total : group.subtotal);
        const receiptMsg = `Hi ${group.shopName}, I placed Order ${order.orderId} (${amount}). Sending my payment receipt to confirm delivery.`;
        const contacts = sellerContactLinks(p, receiptMsg);
        const hasBank = Boolean(p.auPayId || p.auBsbAccount || p.thPromptPay);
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
                    {p.note && <div style={{ fontSize: '0.68rem', color: '#57534e', marginTop: 2 }}>{p.note}</div>}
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
