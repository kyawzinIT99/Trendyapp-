import React, { useState } from 'react';
import { ArrowLeft, Truck, Tag, Shield, Check, MapPin } from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';
import { COUNTRY_CURRENCY } from '../services/currency';
import {
  DELIVERY_COUNTRIES, LOCATIONS, couriersFor, feeInMmk, formatCourierPrice,
} from '../services/courierOptions';
import { STORE_VOUCHERS, evaluateVoucher } from '../services/vouchers';
import { getTelegramProfile, isTelegramMiniApp, hapticNotify } from '../services/telegramMiniApp';

const EMPTY_GUEST = {
  name: '',
  email: '',
  phone: '',
  street: '',
  township: '',
  regionState: '',
  country: 'Australia',
};

const COUNTRY_META = {
  Australia: {
    flag: '🇦🇺',
    guestBodyKey: 'checkout.guestBodyAu',
    phoneLabelKey: 'checkout.phoneAu',
    phonePh: '0412 345 678',
    phoneErrKey: 'err.phoneInvalidAu',
    phonePattern: /^(?:\+?61|0)4\d{8}$/,
    localityLabelKey: 'checkout.suburb',
    localityPhKey: 'checkout.suburbPh',
    regionLabelKey: 'checkout.stateAu',
    regionPhKey: 'checkout.stateAuPh',
  },
  Thailand: {
    flag: '🇹🇭',
    guestBodyKey: 'checkout.guestBodyTh',
    phoneLabelKey: 'checkout.phoneTh',
    phonePh: '08 1234 5678',
    phoneErrKey: 'err.phoneInvalidTh',
    phonePattern: /^(?:\+?66|0)[689]\d{8}$/,
    localityLabelKey: 'checkout.district',
    localityPhKey: 'checkout.districtPh',
    regionLabelKey: 'checkout.province',
    regionPhKey: 'checkout.provincePh',
  },
  Myanmar: {
    flag: '🇲🇲',
    guestBodyKey: 'checkout.guestBody',
    phoneLabelKey: 'checkout.phone',
    phonePh: '09 123 456 789',
    phoneErrKey: 'err.phoneInvalid',
    phonePattern: /^(?:\+?95|0)9\d{7,9}$/,
    localityLabelKey: 'checkout.township',
    localityPhKey: 'checkout.townshipPh',
    regionLabelKey: 'checkout.region',
    regionPhKey: 'checkout.regionPh',
  },
};

function metaForCountry(country) {
  return COUNTRY_META[country] || COUNTRY_META.Australia;
}

function guestFieldError(details, t) {
  const meta = metaForCountry(details.country);
  if (!details.name.trim()) return { field: 'name', message: t('err.name') };
  if (!details.email.trim()) return { field: 'email', message: t('err.email') };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email.trim())) {
    return { field: 'email', message: t('err.emailInvalid') };
  }
  if (!details.phone.trim()) return { field: 'phone', message: t('err.phone') };
  const phoneDigits = details.phone.replace(/[^\d+]/g, '');
  if (!meta.phonePattern.test(phoneDigits)) {
    return { field: 'phone', message: t(meta.phoneErrKey) };
  }
  if (!details.street.trim()) return { field: 'street', message: t('err.street') };
  if (!details.township.trim()) return { field: 'township', message: t('err.township') };
  if (!details.regionState) return { field: 'regionState', message: t('err.region') };
  return null;
}

function createOrderIdentity() {
  const randomUUID = globalThis.crypto?.randomUUID?.();
  const randomDigits = globalThis.crypto?.getRandomValues
    ? globalThis.crypto.getRandomValues(new Uint32Array(1))[0] % 900000
    : Math.floor(Math.random() * 900000);
  const fallbackToken = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
  return {
    orderId: `TRN-${String(100000 + randomDigits).padStart(6, '0')}`,
    trackingToken: `trk_${randomUUID ? randomUUID.replaceAll('-', '') : fallbackToken}`,
    placedAt: new Date().toISOString(),
  };
}

export function CheckoutScreen({ cartItems, onBack, onConfirmOrder }) {
  const { t, money, setCurrency } = useI18n();
  const inTelegram = isTelegramMiniApp();
  const [details, setDetails] = useState(() => {
    const tg = getTelegramProfile();
    return tg?.name ? { ...EMPTY_GUEST, name: tg.name } : EMPTY_GUEST;
  });
  const [paymentMethod, setPaymentMethod] = useState(() => (inTelegram ? 'telegram' : 'guest'));
  const [courierId, setCourierId] = useState('');
  const [invalidField, setInvalidField] = useState('');
  const [promo, setPromo] = useState('');
  const [appliedVoucherCode, setAppliedVoucherCode] = useState('');
  const [stepError, setStepError] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const countryMeta = metaForCountry(details.country);
  const locations = LOCATIONS[details.country] || [];
  const couriers = couriersFor(details.country, details.regionState);
  const courier = couriers.find((item) => item.id === courierId) || null;

  const setField = (key, value) => {
    setInvalidField('');
    setStepError(null);
    setDetails((current) => ({ ...current, [key]: value }));
  };

  const setLocation = (regionState) => {
    setField('regionState', regionState);
    setCourierId(couriersFor(details.country, regionState)[0]?.id || '');
  };

  const setCountry = (country) => {
    setInvalidField('');
    setStepError(null);
    setCourierId('');
    if (COUNTRY_CURRENCY[country]) setCurrency(COUNTRY_CURRENCY[country]);
    if (inTelegram) setPaymentMethod(country === 'Myanmar' ? 'guest' : 'telegram');
    setDetails((current) => ({ ...current, country, regionState: '', phone: '' }));
  };

  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = feeInMmk(courier);
  const voucherEval = appliedVoucherCode ? evaluateVoucher(appliedVoucherCode, subtotal, deliveryFee) : { valid: false, discount: 0, voucher: null };
  const discount = voucherEval.valid ? voucherEval.discount : 0;
  const total = Math.max(0, subtotal + deliveryFee - discount);

  const handleApplyPromo = (codeOverride) => {
    const candidate = String(typeof codeOverride === 'string' ? codeOverride : promo).trim().toUpperCase();
    const res = evaluateVoucher(candidate, subtotal, deliveryFee);
    if (res.valid) {
      hapticNotify('success');
      setAppliedVoucherCode(candidate);
      setPromo(candidate);
      setStepError(null);
    } else {
      hapticNotify('error');
      setStepError(res.reason || t('err.promo'));
    }
  };

  const handlePlaceOrder = async () => {
    const problem = guestFieldError(details, t);
    if (problem) {
      hapticNotify('error');
      setInvalidField(problem.field);
      setStepError(problem.message);
      return;
    }
    if (!courier) {
      hapticNotify('error');
      setStepError(t('err.delivery'));
      return;
    }
    setIsProcessing(true);
    await new Promise((resolve) => setTimeout(resolve, 600));
    setIsProcessing(false);
    const { orderId, trackingToken, placedAt } = createOrderIdentity();
    onConfirmOrder({
      orderId,
      trackingToken,
      guest: true,
      items: cartItems,
      delivery: {
        id: courier.id,
        label: t(courier.labelKey),
        eta: t(courier.etaKey),
        price: deliveryFee,
        note: t(courier.noteKey),
        tracking: courier.tracking,
        localPrice: formatCourierPrice(courier),
      },
      payment: inTelegram && paymentMethod === 'telegram'
        ? { id: 'telegram', label: 'Telegram Pay' }
        : { id: 'guest', label: t('checkout.guestPay') },
      address: {
        name: details.name.trim(),
        email: details.email.trim(),
        phone: details.phone.replace(/[^\d+]/g, ''),
        street: details.street.trim(),
        township: details.township.trim(),
        regionState: details.regionState,
        country: details.country,
      },
      subtotal,
      deliveryFee,
      discount,
      voucherCode: appliedVoucherCode || '',
      total,
      placedAt,
      trackingMode: courier.tracking,
      courierId: courier.id,
      courierName: t(courier.labelKey),
      courierStep: courier.tracking === 'api' ? 'booked' : '',
      handoff: '',
      deliveryStatus: 'Order Placed',
      statusIndex: 0,
      paymentStatus: 'Pending',
      statusNote: courier.tracking === 'api'
        ? `${t(courier.labelKey)} booked. The seller will add the tracking number once dispatched.`
        : 'Your order has been received.',
      statusUpdatedAt: placedAt,
    });
  };

  return (
    <div className="checkout-screen">
      <div className="checkout-header">
        <button className="checkout-back-btn" onClick={onBack} type="button">
          <ArrowLeft size={18} />
        </button>
        <span className="checkout-title">{t('checkout.title')}</span>
        <span className="checkout-step-label">{t('checkout.guestTitle')}</span>
      </div>

      {stepError && (
        <div className="checkout-error-banner">
          <span>{stepError}</span>
        </div>
      )}

      <div className="checkout-body">
        <div className="checkout-section">
          <div className="myanmar-delivery-note">
            <span className="myanmar-flag" aria-hidden="true">{countryMeta.flag}</span>
            <div>
              <strong>{t('checkout.regionsTitle')}</strong>
              <span>{t(countryMeta.guestBodyKey)}</span>
            </div>
          </div>

          <div className="region-switch" role="group" aria-label={t('checkout.regionsTitle')}>
            {DELIVERY_COUNTRIES.map((country) => (
              <button
                key={country}
                type="button"
                className={details.country === country ? 'on' : ''}
                onClick={() => setCountry(country)}
              >
                {t(`country.${country}`)}
              </button>
            ))}
          </div>

          <div className="address-card">
            {[
              { key: 'name', label: t('checkout.name'), placeholder: t('checkout.namePh') },
              { key: 'email', label: t('checkout.email'), placeholder: t('checkout.emailPh') },
              { key: 'phone', label: t(countryMeta.phoneLabelKey), placeholder: countryMeta.phonePh },
              { key: 'street', label: t('checkout.street'), placeholder: t('checkout.streetPh') },
              { key: 'township', label: t(countryMeta.localityLabelKey), placeholder: t(countryMeta.localityPhKey) },
            ].map((field) => (
              <div className="address-field-row" key={field.key}>
                <label>{field.label}</label>
                <input
                  value={details[field.key]}
                  placeholder={field.placeholder}
                  onChange={(event) => setField(field.key, event.target.value)}
                  className={invalidField === field.key ? 'field-error' : ''}
                  autoComplete="off"
                />
              </div>
            ))}
            <div className="address-field-row">
              <label>{t(countryMeta.regionLabelKey)}</label>
              <select
                value={details.regionState}
                onChange={(event) => setLocation(event.target.value)}
                className={invalidField === 'regionState' ? 'field-error' : ''}
              >
                <option value="">{t(countryMeta.regionPhKey)}</option>
                {locations.map((region) => (
                  <option key={region} value={region}>{t(`region.${region}`)}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="checkout-section-title">
            <Truck size={15} color="#818cf8" /> {t('checkout.delivTitle')}
          </div>
          <p className="courier-scroll-hint">{details.regionState ? t('checkout.scrollHint') : t('checkout.pickLocation')}</p>
          <div className="courier-scroll" key={`${details.country}-${details.regionState}`}>
            {couriers.map((option) => {
              const selected = option.id === courier?.id;
              const localPrice = formatCourierPrice(option);
              return (
                <button
                  key={option.id}
                  type="button"
                  className={`delivery-option-card ${selected ? 'selected' : ''}`}
                  onClick={() => setCourierId(option.id)}
                >
                  <div className="delivery-option-icon"><Truck size={18} /></div>
                  <div className="delivery-option-info">
                    <div className="delivery-option-name">{t(option.labelKey)}</div>
                    <div className="delivery-option-eta">{t(option.etaKey)}</div>
                    <div className="delivery-option-note">{t(option.noteKey)}</div>
                  </div>
                  <div className="delivery-option-price">{localPrice || `+${money(option.price)}`}</div>
                  <div className={`delivery-radio ${selected ? 'on' : ''}`}>{selected && <Check size={10} />}</div>
                </button>
              );
            })}
          </div>

          {inTelegram && (
            <>
              <div className="checkout-section-title" style={{ marginTop: 18 }}>
                <Shield size={15} color="#818cf8" /> {t('checkout.payTitle')}
              </div>
              <div className="region-switch" role="group" aria-label={t('checkout.payTitle')}>
                <button
                  type="button"
                  className={paymentMethod === 'telegram' ? 'on' : ''}
                  onClick={() => setPaymentMethod('telegram')}
                >
                  Telegram Pay
                </button>
                <button
                  type="button"
                  className={paymentMethod === 'guest' ? 'on' : ''}
                  onClick={() => setPaymentMethod('guest')}
                >
                  {t('checkout.guestPay')}
                </button>
              </div>
            </>
          )}

          <div className="checkout-section-title" style={{ marginTop: 18 }}>
            <Tag size={15} color="#818cf8" /> {t('checkout.promo')}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            {STORE_VOUCHERS.map((v) => {
              const active = appliedVoucherCode === v.code;
              const eligible = subtotal >= v.minSpendMmk;
              return (
                <button
                  key={v.code}
                  type="button"
                  onClick={() => {
                    if (active) {
                      setAppliedVoucherCode('');
                      setPromo('');
                    } else {
                      handleApplyPromo(v.code);
                    }
                  }}
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    padding: '5px 10px',
                    borderRadius: 10,
                    border: active ? '1.5px solid #65a30d' : '1px dashed rgba(28,25,23,0.25)',
                    background: active ? '#e8f4cb' : (eligible ? '#f6f3ee' : '#f1efea'),
                    color: eligible ? '#1c1917' : '#78716c',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div>{v.code} · {v.title}</div>
                  <div style={{ fontSize: '0.62rem', fontWeight: 600, color: '#57534e' }}>
                    {active ? 'Applied · Tap to remove' : v.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="promo-row">
            <input
              className="promo-input"
              placeholder="TRENDY10, FREESHIP, or SAVE20K"
              value={promo}
              onChange={(event) => setPromo(event.target.value.toUpperCase())}
              disabled={Boolean(appliedVoucherCode)}
            />
            <button
              className={`promo-apply-btn ${appliedVoucherCode ? 'applied' : ''}`}
              onClick={() => (appliedVoucherCode ? (setAppliedVoucherCode(''), setPromo('')) : handleApplyPromo())}
              type="button"
            >
              {appliedVoucherCode ? <Check size={13} /> : t('checkout.apply')}
            </button>
          </div>
          {appliedVoucherCode && voucherEval.valid && (
            <div className="promo-success-tag">
              ✓ {appliedVoucherCode} applied — saving {money(discount)}
            </div>
          )}

          <div className="checkout-section-title" style={{ marginTop: 18 }}>{t('checkout.summary')}</div>
          <div className="review-items-list">
            {cartItems.map((item) => (
              <div key={item.id} className="review-item-row">
                <img src={item.image} alt={item.name} className="review-item-img" />
                <div className="review-item-info">
                  <div className="review-item-name">{item.name}</div>
                  <div className="review-item-qty">{t('checkout.qty', { n: item.quantity })}</div>
                </div>
                <div className="review-item-price">{money(item.price * item.quantity)}</div>
              </div>
            ))}
          </div>

          <div className="review-address-card">
            <div className="review-address-label"><MapPin size={12} /> {t('checkout.deliverTo')}</div>
            <div className="review-address-value">
              {[
                details.name.trim(),
                details.email.trim(),
                details.phone.trim(),
                details.street.trim(),
                details.township.trim(),
                details.regionState ? (t(`region.${details.regionState}`) || details.regionState) : '',
                t(`country.${details.country}`),
              ].filter(Boolean).join(' · ') || t('checkout.guestBody')}
            </div>
          </div>

          <div className="checkout-totals">
            <div className="total-row"><span>{t('checkout.subtotal')}</span><span>{money(subtotal)}</span></div>
            <div className="total-row">
              <span>{t('checkout.deliveryRow', { label: courier ? t(courier.labelKey) : t('checkout.delivTitle') })}</span>
              <span>{courier ? (formatCourierPrice(courier) ? `${formatCourierPrice(courier)} · +${money(deliveryFee)}` : `+${money(deliveryFee)}`) : '—'}</span>
            </div>
            {discount > 0 && (
              <div className="total-row discount"><span>{t('checkout.promoRow')}</span><span>−{money(discount)}</span></div>
            )}
            <div className="total-row grand"><span>{t('checkout.total')}</span><span>{money(total)}</span></div>
          </div>
        </div>
      </div>

      <div className="checkout-footer">
        <button className="checkout-prev-btn" onClick={onBack} type="button">
          <ArrowLeft size={14} /> {t('checkout.back')}
        </button>
        <button
          className={`checkout-place-btn ${isProcessing ? 'loading' : ''}`}
          onClick={handlePlaceOrder}
          disabled={isProcessing || cartItems.length === 0}
          type="button"
        >
          {isProcessing
            ? <><span className="checkout-spinner" /> {t('checkout.processing')}</>
            : <><Shield size={14} /> {t('checkout.place', { total: money(total) })}</>
          }
        </button>
      </div>
    </div>
  );
}
