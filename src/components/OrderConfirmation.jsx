import React, { useEffect, useState } from 'react';
import {
  CheckCircle2, Package, ArrowRight, Copy, Star, ShoppingBag, Truck, CreditCard, Printer
} from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';
import { COUNTRY_CURRENCY, formatMoney, summarizeNativeTotals } from '../services/currency';
import { resolveDeliveryState, resolvePaymentState } from '../services/orderStatus';
import { SellerPaymentCard } from './SellerPaymentCard';
import { OrderSlipModal } from './OrderSlipModal';

export function OrderConfirmation({ order, onTrackOrder, onContinueShopping, onMarkPaymentSent }) {
  const { t, currency, lang } = useI18n();
  const extraFees = order.deliveryNative?.amount > 0 ? [order.deliveryNative] : [];
  const total = order.nativeTotalDisplay
    || (Array.isArray(order.items) && order.items.length > 0
      ? summarizeNativeTotals(order.items, extraFees, lang).formatted
      : formatMoney(order.total, COUNTRY_CURRENCY[order.address?.country] || currency, lang));
  const [copied, setCopied] = useState(false);
  const [showContent, setShowContent] = useState(false);
  const [showSlip, setShowSlip] = useState(false);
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
            <button className="copy-id-btn" onClick={handleCopy} type="button" aria-label={t('confirm.copyId')}>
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
            <span>{t('confirm.total', { total })}</span>
          </div>
        </div>

        {/* Per-Seller Direct Payout, Contact & Payment Confirmation */}
        <SellerPaymentCard order={order} onMarkPaymentSent={onMarkPaymentSent} />

        {/* ETA banner */}
        <div className="confirm-eta-banner">
          <div className="eta-icon">🚚</div>
          <div>
            <div className="eta-title">{t('confirm.eta')}</div>
            <div className="eta-value">{order.delivery?.eta || '3–5 business days'}</div>
          </div>
        </div>

        {/* CTA buttons */}
        <button
          type="button"
          onClick={() => setShowSlip(true)}
          style={{
            width: '100%',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            padding: '11px 16px',
            borderRadius: 12,
            border: '1px solid rgba(28,25,23,0.16)',
            background: '#f6f3ee',
            color: '#1c1917',
            fontSize: '0.84rem',
            fontWeight: 800,
            cursor: 'pointer',
            marginBottom: 8,
          }}
        >
          <Printer size={15} />
          <span>{t('slip.openBtn')}</span>
        </button>

        <button className="confirm-track-btn" onClick={onTrackOrder}>
          <Package size={15} />
          <span>{t('confirm.track')}</span>
          <ArrowRight size={14} />
        </button>

        <button className="confirm-continue-btn" onClick={onContinueShopping}>
          {t('confirm.continue')}
        </button>
      </div>
      <OrderSlipModal source={showSlip ? order : null} onClose={() => setShowSlip(false)} />
    </div>
  );
}
