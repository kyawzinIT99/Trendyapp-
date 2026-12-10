import React, { useState } from 'react';
import {
  CheckCircle2, MapPin, ChevronDown, ChevronUp, Home,
  ShoppingBag, RefreshCw, Wifi, WifiOff, CreditCard, AlertCircle, StickyNote, Package, Cog, Printer
} from 'lucide-react';
import { getSheetStatuses } from '../services/n8nService';
import { useI18n, translateSheetStatus } from '../services/i18n.jsx';
import { summarizeNativeTotals } from '../services/currency';
import { catalogPhotoFor } from '../services/catalogImages';
import { courierTrailUrl } from '../services/courierOptions';
import { openExternalUrl } from '../services/telegramMiniApp';
import { resolveDeliveryState, resolvePaymentState } from '../services/orderStatus';
import { SellerPaymentCard } from './SellerPaymentCard';
import { OrderSlipModal } from './OrderSlipModal';

const SHEET_STATUS_STEPS = [
  { id: 'placed',     label: 'Order Placed',            icon: ShoppingBag,  descKey: 'track.placedDesc' },
  { id: 'confirmed',  label: 'Confirmed',               icon: CheckCircle2, descKey: 'track.confirmedDesc' },
  { id: 'pickup',     label: 'Order Pickup',            icon: Package,      descKey: 'track.pickupDesc' },
  { id: 'processing', label: 'Order Processing',        icon: Cog,          descKey: 'track.processingDesc' },
  { id: 'delivered',  label: 'Delivered to your home',  icon: Home,         descKey: 'track.deliveredDesc' },
];

const COURIER_STATUS_STEPS = [
  { id: 'placed',    icon: ShoppingBag, descKey: 'trail.placedDesc',    labelKey: 'trail.placed' },
  { id: 'booked',    icon: Package,     descKey: 'trail.bookedDesc',    labelKey: 'trail.booked' },
  { id: 'pickup',    icon: Package,     descKey: 'trail.pickupDesc',    labelKey: 'trail.pickup' },
  { id: 'transit',   icon: Cog,         descKey: 'trail.transitDesc',   labelKey: 'trail.transit' },
  { id: 'delivered', icon: Home,        descKey: 'trail.deliveredDesc', labelKey: 'trail.delivered' },
];

function orderUsesApi(list) {
  return list.length > 0 && list.every((order) => order.trackingMode === 'api');
}

function formatStatusTime(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString([], {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

function OrderCard({ order, isExpanded, onToggle, catalog, onSaveTrackingNumber, onChooseHandoff, onMarkHandoff, onMarkPaymentSent, onCancelOrder, canManageShipping = false }) {
  const { t, lang, money } = useI18n();
  const [trackingDraft, setTrackingDraft] = useState(order.trackingNumber || '');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [showSlip, setShowSlip] = useState(false);
  const deliveryState = resolveDeliveryState(order, t);
  const paymentState = resolvePaymentState(order, t);
  const hired = deliveryState.mode === 'api';
  const steps = hired ? COURIER_STATUS_STEPS : SHEET_STATUS_STEPS;
  const resolvedIndex = steps.findIndex((step) => step.id === deliveryState.stepId);
  const statusIndex = resolvedIndex >= 0 ? resolvedIndex : 0;
  const currentStatus = steps[statusIndex];
  const StatusIcon = currentStatus.icon;
  const statusTime = formatStatusTime(order.statusUpdatedAt);
  const isLegacy = !order.trackingToken;
  const courierLabel = order.courierName || order.delivery?.label || '';
  const stepId = deliveryState.stepId;
  const waitingForHandoff = hired && !order.trackingNumber && stepId === 'booked';
  const waitingForNumber = hired && !order.trackingNumber && stepId === 'pickup';
  const handoffHint = order.handoff === 'dropoff'
    ? t('handoff.dropoffHint', { courier: courierLabel })
    : order.handoff === 'pickup'
      ? t('handoff.pickupHint', { courier: courierLabel })
      : t('handoff.choose');
  const trailUrl = courierTrailUrl(order.courierId || order.delivery?.id, order.trackingNumber);
  const deliveryPrefix = t('status.deliveryPrefix');
  const paymentPrefix = t('status.paymentPrefix');

  return (
    <div className={`order-card ${isExpanded ? 'expanded' : ''} status-${deliveryState.stepId}`}>
      <button className="order-card-header" onClick={onToggle}>
        <div className="order-card-left">
          <div className="order-header-pills" role="group" aria-label={`${deliveryPrefix}: ${deliveryState.label}, ${paymentPrefix}: ${paymentState.label}`}>
            <span className={`order-status-badge ${deliveryState.stepId}`}>
              <StatusIcon size={12} aria-hidden="true" />
              <span>{deliveryPrefix}: {deliveryState.label}</span>
            </span>
            <span className={`payment-status-pill ${paymentState.className}`}>
              {paymentPrefix}: {paymentState.label}
            </span>
          </div>
          <div className="order-card-id">{order.orderId}</div>
          <div className="order-card-meta">
            {order.items.length > 1 ? t('orders.itemsMany', { n: order.items.length }) : t('orders.items', { n: order.items.length })} · {order.nativeTotalDisplay || (Array.isArray(order.items) && order.items.length > 0 ? summarizeNativeTotals(order.items, order.deliveryNative?.amount > 0 ? [order.deliveryNative] : [], lang).formatted : money(order.total))}
          </div>
        </div>
        <div className="order-card-right">
          {isExpanded ? <ChevronUp size={16} color="#64748b" /> : <ChevronDown size={16} color="#64748b" />}
        </div>
      </button>

      {isExpanded && (
        <div className="order-tracker-body">
          {isLegacy && (
            <div className="tracking-legacy-note">
              <AlertCircle size={13} />
              <span>{t('orders.legacy')}</span>
            </div>
          )}

          <div className="order-items-thumbs">
            {order.items.map((item) => (
              <img key={item.id} src={catalogPhotoFor(item, catalog)} alt={item.name} className="order-thumb" title={item.name} />
            ))}
          </div>

          <div className="sheet-field-label">{t('orders.status')}</div>
          <div className={`tracker-stepper sheet-status-steps ${hired ? 'region-th' : 'region-mm'}`}>
            {steps.map((step, idx) => {
              const Icon = step.icon;
              const isDone = idx < statusIndex;
              const isCurrent = idx === statusIndex;
              const isPending = idx > statusIndex;
              const stepLabel = hired
                ? t(step.labelKey, { courier: courierLabel })
                : translateSheetStatus(t, step.label);
              const stepLine = hired
                ? t(step.descKey, { courier: courierLabel })
                : t(step.descKey);
              return (
                <div key={step.id} className={`tracker-step ${isDone ? 'done' : ''} ${isCurrent ? 'current' : ''} ${isPending ? 'pending' : ''}`}>
                  <div className="tracker-rail">
                    <div className={`tracker-dot ${isDone ? 'done' : ''} ${isCurrent ? 'current' : ''} ${isPending ? 'pending' : ''}`}>
                      {isDone ? <CheckCircle2 size={14} /> : <Icon size={13} />}
                    </div>
                    {idx < steps.length - 1 && (
                      <div className={`tracker-line ${idx < statusIndex ? 'done' : ''}`} />
                    )}
                  </div>
                  <div className="tracker-step-info">
                    <span className={`tracker-step-label ${isCurrent ? 'active' : ''} ${isPending ? 'muted' : ''}`}>
                      {stepLabel}
                    </span>
                    <span className="tracker-step-desc">{stepLine}</span>
                    {isCurrent && hired && order.trackingNumber && (
                      <span className="tracker-step-time">{t('trail.number', { number: order.trackingNumber })}</span>
                    )}
                    {isCurrent && statusTime && (
                      <span className="tracker-step-time">{t('orders.updated', { time: statusTime })}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="sheet-note-card">
            <div className="sheet-field-label">
              <StickyNote size={11} /> {t('orders.note')}
            </div>
            <p>
              {canManageShipping
                ? (waitingForHandoff ? handoffHint : waitingForNumber ? t('handoff.withCourier', { courier: courierLabel }) : (order.statusNote || t(currentStatus.descKey, { courier: courierLabel })))
                : (order.trackingNumber
                  ? `${courierLabel} · ${t('trail.number', { number: order.trackingNumber })}`
                  : (order.statusNote || t(currentStatus.descKey, { courier: courierLabel })))}
            </p>
          </div>

          {/* Seller-only dispatch & tracking number controls */}
          {canManageShipping && waitingForHandoff && !order.handoff && (
            <div className="courier-handoff">
              <button type="button" onClick={() => onChooseHandoff?.(order, 'dropoff')}>{t('handoff.dropoff')}</button>
              <button type="button" onClick={() => onChooseHandoff?.(order, 'pickup')}>{t('handoff.pickup')}</button>
            </div>
          )}

          {canManageShipping && waitingForHandoff && order.handoff && (
            <button
              type="button"
              className="courier-handoff-done"
              onClick={() => onMarkHandoff?.(order)}
            >
              {order.handoff === 'dropoff' ? t('handoff.dropped') : t('handoff.arrived')}
            </button>
          )}

          {canManageShipping && hired && (order.handoff || waitingForNumber || order.trackingNumber) && (
            <form
              className="courier-number-form"
              onSubmit={(event) => {
                event.preventDefault();
                const number = trackingDraft.trim();
                if (!number || !onSaveTrackingNumber) return;
                onSaveTrackingNumber(order, number);
              }}
            >
              <label htmlFor={`track-${order.orderId}`}>{t('trail.numberLabel')}</label>
              <div className="courier-number-row">
                <input
                  id={`track-${order.orderId}`}
                  value={trackingDraft}
                  placeholder={t('trail.numberPh')}
                  onChange={(event) => setTrackingDraft(event.target.value)}
                />
                <button type="submit">{t('trail.saveNumber')}</button>
              </div>
              {trailUrl && (
                <a
                  href={trailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(event) => {
                    event.preventDefault();
                    openExternalUrl(trailUrl);
                  }}
                >
                  {t('trail.open')}
                </a>
              )}
            </form>
          )}

          {/* Buyer read-only carrier tracking link once Seller adds tracking number */}
          {!canManageShipping && hired && trailUrl && (
            <div className="courier-number-form">
              <a
                href={trailUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(event) => {
                  event.preventDefault();
                  openExternalUrl(trailUrl);
                }}
              >
                {t('trail.open')} ({order.trackingNumber})
              </a>
            </div>
          )}

          <div className="order-payment-row">
            <CreditCard size={12} />
            <div className="order-payment-copy">
              <div>
                <div className="sheet-field-label" style={{ margin: 0 }}>{t('orders.payStatus')}</div>
                <span className="order-payment-label">{order.payment?.label || t('checkout.payment')}</span>
              </div>
              <span className={`payment-status-pill ${paymentState.className}`}>{paymentState.label}</span>
            </div>
          </div>

          <SellerPaymentCard order={order} onMarkPaymentSent={onMarkPaymentSent} />

          <div className="order-address-row">
            <MapPin size={12} color="#818cf8" />
            <span>
              {!order.address?.street
                ? t('checkout.guestDeliver')
                : [
                  order.address?.name,
                  order.address?.phone,
                  order.address?.email,
                  order.address?.street,
                  order.address?.township || order.address?.city,
                  order.address?.regionState || order.address?.zip,
                  order.address?.country || 'Myanmar',
                ].filter(Boolean).join(', ')}
            </span>
          </div>

          <div style={{ marginTop: 8 }}>
            <button
              type="button"
              onClick={() => setShowSlip(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                borderRadius: 999,
                border: '1px solid rgba(28,25,23,0.16)',
                background: '#f6f3ee',
                color: '#1c1917',
                fontSize: '0.73rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <Printer size={13} />
              <span>{t('slip.openBtn')}</span>
            </button>
          </div>
          <OrderSlipModal source={showSlip ? order : null} onClose={() => setShowSlip(false)} />

          {/* Buyer Cancel Order (only before payment is confirmed and before transit/delivery) */}
          {typeof onCancelOrder === 'function' &&
            stepId !== 'cancelled' &&
            stepId !== 'transit' &&
            stepId !== 'delivered' &&
            order.paymentStatus !== 'Paid' &&
            order.paymentStatus !== 'Cancelled' && (
              <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px dashed rgba(28,25,23,0.12)' }}>
                {confirmCancel ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#991b1b' }}>
                      Cancel this unpaid order?
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmCancel(false);
                          onCancelOrder(order);
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 999,
                          border: 'none',
                          background: '#dc2626',
                          color: '#fff',
                          fontSize: '0.71rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Confirm Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancel(false)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 999,
                          border: '1px solid rgba(28,25,23,0.18)',
                          background: '#fff',
                          color: '#44403c',
                          fontSize: '0.71rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Keep Order
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    style={{
                      padding: '5px 11px',
                      borderRadius: 999,
                      border: '1px solid rgba(220,38,38,0.35)',
                      background: 'rgba(239,68,68,0.06)',
                      color: '#b91c1c',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel Order
                  </button>
                )}
              </div>
            )}
        </div>
      )}
    </div>
  );
}

export function OrdersTab({ orders, trackingSync, onRefreshTracking, onSaveTrackingNumber, onChooseHandoff, onMarkHandoff, onMarkPaymentSent, onCancelOrder, catalog, sheetOwner = false, canManageShipping = false }) {
  const { t } = useI18n();
  const [expandedId, setExpandedId] = useState(orders[0]?.orderId || null);
  const syncState = trackingSync || { status: 'idle', lastChecked: null, error: '' };
  const hiredCount = orders.filter((order) => order.trackingMode === 'api').length;
  const sheetCount = orders.length - hiredCount;
  const statusLine = hiredCount && sheetCount
    ? t('orders.bothRegions')
    : hiredCount
      ? ['trail.placed', 'trail.booked', 'trail.pickup', 'trail.transit', 'trail.delivered'].map((key) => t(key)).join(' · ')
      : getSheetStatuses().map((status) => translateSheetStatus(t, status)).join(' · ');

  if (orders.length === 0) {
    return (
      <div className="orders-empty">
        <ShoppingBag size={44} color="#1e293b" />
        <div className="orders-empty-title">{t('orders.empty')}</div>
        <div className="orders-empty-sub">{t('orders.emptySub')}</div>
      </div>
    );
  }

  return (
    <div className="orders-tab">
      <div className="orders-tab-header">
        <div>
          <span className="orders-tab-title">{t('orders.title')}</span>
          <span className="orders-domestic-label">{sheetOwner ? t('orders.sheetLabel') : t('orders.viewerLabel')} · {statusLine}</span>
        </div>
        <span className="orders-count-tag">{orders.length === 1 ? t('orders.count', { n: orders.length }) : t('orders.counts', { n: orders.length })}</span>
      </div>

      <div className={`tracking-sync-bar ${syncState.status}`} aria-live="polite">
        <div className="tracking-sync-copy">
          {syncState.status === 'error' ? <WifiOff size={13} /> : <Wifi size={13} />}
          <div>
            <strong>
              {syncState.status === 'refreshing' ? t(sheetOwner ? 'orders.refreshing' : 'orders.viewerRefreshing')
                : syncState.status === 'online' ? t(sheetOwner ? 'orders.online' : 'orders.viewerOnline')
                : syncState.status === 'error' ? t('orders.error')
                : t(sheetOwner ? 'orders.waiting' : 'orders.viewerWaiting')}
            </strong>
            <span>
              {syncState.error || (syncState.lastChecked
                ? t('orders.auto', { time: syncState.lastChecked.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) })
                : t(orderUsesApi(orders) ? 'orders.apiHint' : (sheetOwner ? 'orders.staff' : 'orders.viewerHint')))}
            </span>
          </div>
        </div>
        <button
          className="tracking-refresh-btn"
          onClick={onRefreshTracking}
          disabled={syncState.status === 'refreshing'}
          aria-label="Refresh tracking status"
        >
          <RefreshCw size={14} className={syncState.status === 'refreshing' ? 'spinning' : ''} />
        </button>
      </div>

      <div className="orders-list">
        {orders.map((order) => (
          <OrderCard
            key={order.orderId}
            order={order}
            catalog={catalog}
            isExpanded={expandedId === order.orderId}
            onSaveTrackingNumber={onSaveTrackingNumber}
            onChooseHandoff={onChooseHandoff}
            onMarkHandoff={onMarkHandoff}
            onMarkPaymentSent={onMarkPaymentSent}
            onCancelOrder={onCancelOrder}
            canManageShipping={canManageShipping}
            onToggle={() => setExpandedId(expandedId === order.orderId ? null : order.orderId)}
          />
        ))}
      </div>
    </div>
  );
}
