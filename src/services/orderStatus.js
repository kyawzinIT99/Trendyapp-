import { normalizeSheetStatus } from './n8nService';
import { translateSheetStatus } from './i18n.jsx';

const COURIER_STEP_IDS = ['placed', 'booked', 'pickup', 'transit', 'delivered', 'cancelled'];

const SHEET_LABEL_TO_STEP_ID = {
  'Order Placed': 'placed',
  'Confirmed': 'confirmed',
  'Order Pickup': 'pickup',
  'Order Processing': 'processing',
  'Delivered to your home': 'delivered',
  'Cancelled': 'cancelled',
};

/**
 * Detects whether an order uses Cash on Delivery (COD) settlement.
 */
export function isCodOrder(order) {
  const id = String(order?.payment?.id || '').trim().toLowerCase();
  if (id === 'cod') return true;
  const label = String(order?.payment?.label || '');
  return /\b(cod|cash\s+on\s+delivery)\b/i.test(label);
}

/**
 * Resolves the explicit Delivery state for an order.
 * - Explicit sheet-backed orders (`trackingMode === 'sheet'`) always use normalized Sheets status.
 * - API courier orders (`trackingMode === 'api'`), or legacy orders missing `trackingMode`
 *   whose `courierStep` is a known courier step, use live `order.courierStep`.
 */
export function resolveDeliveryState(order, t) {
  const courierLabel = order?.courierName || order?.delivery?.label || '';
  const trackingMode = String(order?.trackingMode || '').trim().toLowerCase();
  const rawStep = String(order?.courierStep || '').trim().toLowerCase();
  const hasKnownCourierStep = COURIER_STEP_IDS.includes(rawStep);
  const isCourier =
    trackingMode === 'api' ||
    (!trackingMode && hasKnownCourierStep);

  if (isCourier) {
    const stepId = hasKnownCourierStep ? rawStep : 'booked';
    return {
      mode: 'api',
      stepId,
      label: t(`trail.${stepId}`, { courier: courierLabel }),
    };
  }

  const normalized = normalizeSheetStatus(order?.deliveryStatus) || 'Order Placed';
  const stepId = SHEET_LABEL_TO_STEP_ID[normalized] || 'placed';
  return {
    mode: 'sheet',
    stepId,
    label: translateSheetStatus(t, normalized),
  };
}

/**
 * Resolves the explicit Payment state for an order.
 * NEVER infers payment from delivery status.
 * Respects Paid, Verifying, and Failed; distinguishes unpaid COD from unconfirmed bank transfer.
 */
export function resolvePaymentState(order, t) {
  const raw = String(order?.paymentStatus || '').trim();
  if (raw === 'Paid') {
    return { className: 'paid', label: t('payStatus.Paid') };
  }
  if (raw === 'Verifying') {
    return { className: 'verifying', label: t('payStatus.Verifying') };
  }
  if (raw === 'Failed') {
    return { className: 'failed', label: t('payStatus.Failed') };
  }
  if (raw === 'Cancelled') {
    return { className: 'failed', label: t('payStatus.Cancelled') };
  }
  if (isCodOrder(order)) {
    return { className: 'cod', label: t('payStatus.CodCollection') };
  }
  return { className: 'pending', label: t('payStatus.Pending') };
}
