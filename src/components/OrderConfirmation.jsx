import React, { useEffect, useState } from 'react';
import {
  CheckCircle2, Package, ArrowRight, Copy, Star, ShoppingBag, Truck, CreditCard
} from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';
import { groupItemsBySeller, sellerContactLinks } from '../services/sellerProfiles';
import { openExternalUrl } from '../services/telegramMiniApp';
import { resolveDeliveryState, resolvePaymentState } from '../services/orderStatus';

export function OrderConfirmation({ order, onTrackOrder, onContinueShopping }) {
  const { t, money } = useI18n();
  const [copied, setCopied] = useState(false);
  const [showContent, setShowContent] = useState(false);
  const deliveryState = resolveDeliveryState(order, t);
  const paymentState = resolvePaymentState(order, t);
  const deliveryPrefix = t('status.deliveryPrefix');
  const paymentPrefix = t('status.paymentPrefix');

  useEffect(() => {
    const t = setTimeout(() => setShowContent(true), 300);
    return () => clearTimeout(t);
  }, []);

  const handleCopy = () => {
    navigator.clipboard?.writeText(order.orderId).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="order-confirm-screen">
      {/* Animated success orb */}
      <div className="confirm-orb-wrapper">
        <div className="confirm-orb">
          <CheckCircle2 size={44} color="#10b981" strokeWidth={1.5} />
        </div>
        <div className="confirm-orb-ring ring-1" />
        <div className="confirm-orb-ring ring-2" />
        <div className="confirm-orb-ring ring-3" />
      </div>

      <div className={`confirm-content ${showContent ? 'visible' : ''}`}>
        <h2 className="confirm-title">{t('confirm.title')}</h2>
        <p className="confirm-subtitle">
          {t('confirm.sub')}
        </p>

        <div className="confirm-status-pair" role="group" aria-label={`${deliveryPrefix}: ${deliveryState.label}, ${paymentPrefix}: ${paymentState.label}`}>
          <span className={`order-status-badge ${deliveryState.stepId}`}>
            <Truck size={12} aria-hidden="true" />
            <span>{deliveryPrefix}: {deliveryState.label}</span>
          </span>
          <span className={`payment-status-pill ${paymentState.className}`}>
            <CreditCard size={11} aria-hidden="true" style={{ marginRight: 4 }} />
            <span>{paymentPrefix}: {paymentState.label}</span>
          </span>
        </div>

        <div className="confirm-order-id-row">
          <span className="confirm-order-label">{t('confirm.orderId')}</span>
          <div className="confirm-order-id">
            <span>{order.orderId}</span>
            <button className="copy-id-btn" onClick={handleCopy} title="Copy order ID">
              {copied ? <CheckCircle2 size={12} color="#10b981" /> : <Copy size={12} />}
            </button>
          </div>
        </div>

        {/* Order summary chips */}
        <div className="confirm-chips-row">
          <div className="confirm-chip">
            <ShoppingBag size={12} />
            <span>{t('confirm.items', { n: order.items.reduce((s, i) => s + i.quantity, 0) })}</span>
          </div>
          <div className="confirm-chip">
            <Package size={12} />
            <span>{order.delivery?.label || t('deliv.standard.label')}</span>
          </div>
          <div className="confirm-chip highlight">
            <Star size={12} fill="currentColor" />
            <span>{t('confirm.total', { total: money(order.total) })}</span>
          </div>
        </div>

        {/* Per-Seller Direct Payout & Contact Cards */}
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 8, margin: '10px 0 12px', textAlign: 'left' }}>
          {groupItemsBySeller(order.items).map((group) => {
            const p = group.profile || {};
            const contacts = sellerContactLinks(p);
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
                  <strong style={{ color: '#1c1917' }}>Seller: {group.shopName}</strong>
                  <strong style={{ color: '#1c1917' }}>{money(group.subtotal)}</strong>
                </div>
                {order.payment?.id === 'cod' ? (
                  <div style={{ padding: '6px 8px', borderRadius: 8, background: '#fff', marginBottom: 6, fontSize: '0.72rem' }}>
                    <strong>Cash on Delivery (COD):</strong> Pay on arrival · Order Ref: <strong>{order.orderId}</strong>
                  </div>
                ) : hasBank && (
                  <div style={{ padding: '6px 8px', borderRadius: 8, background: '#fff', marginBottom: 6 }}>
                    {p.auPayId && <div><strong>🇦🇺 PayID:</strong> {p.auPayId}</div>}
                    {p.auBsbAccount && <div><strong>🇦🇺 Bank:</strong> {p.auBsbAccount}</div>}
                    {p.thPromptPay && <div><strong>🇹🇭 PromptPay:</strong> {p.thPromptPay}</div>}
                    {p.note && <div style={{ fontSize: '0.68rem', color: '#57534e', marginTop: 2 }}>{p.note}</div>}
                    <div style={{ fontSize: '0.68rem', color: '#1c1917', marginTop: 2 }}>
                      Transfer Reference: <strong>{order.orderId}</strong>
                    </div>
                  </div>
                )}
                {contacts.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {contacts.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          if (c.display) navigator.clipboard?.writeText(c.display).catch(() => {});
                          openExternalUrl(c.url);
                        }}
                        title={c.display ? `${c.label}: ${c.display} (opens app & copies)` : c.label}
                        style={{
                          fontSize: '0.69rem',
                          fontWeight: 700,
                          padding: '4px 10px',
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
                )}
              </div>
            );
          })}
        </div>

        {/* ETA banner */}
        <div className="confirm-eta-banner">
          <div className="eta-icon">🚚</div>
          <div>
            <div className="eta-title">{t('confirm.eta')}</div>
            <div className="eta-value">{order.delivery?.eta || '3–5 business days'}</div>
          </div>
        </div>

        {/* CTA buttons */}
        <button className="confirm-track-btn" onClick={onTrackOrder}>
          <Package size={15} />
          <span>{t('confirm.track')}</span>
          <ArrowRight size={14} />
        </button>

        <button className="confirm-continue-btn" onClick={onContinueShopping}>
          {t('confirm.continue')}
        </button>
      </div>
    </div>
  );
}
