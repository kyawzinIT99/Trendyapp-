import React, { useState, useEffect } from 'react';
import { ArrowLeft, Truck, Tag, Shield, Check, MapPin } from 'lucide-react';
import { useI18n } from '../services/i18n.jsx';
import { COUNTRY_CURRENCY, formatItemPrice, formatNativeMoney, summarizeNativeTotals } from '../services/currency';
import {
  DELIVERY_COUNTRIES, LOCATIONS, couriersFor, feeInMmk, formatCourierPrice,
  LOCAL_COLLECT_OPTION, DIGITAL_DELIVERY_OPTION, REMOTE_SERVICE_OPTION,
} from '../services/courierOptions';
import { STORE_VOUCHERS, evaluateVoucher } from '../services/vouchers';
import { groupItemsBySeller, sellerContactLinks, hydrateSellerProfilesForItems } from '../services/sellerProfiles';
import { PaymentQrBox } from './SellerPaymentCard';
import { getTelegramProfile, hapticNotify, openExternalUrl } from '../services/telegramMiniApp';

const EMPTY_GUEST = {
  name: '',
  email: '',
  phone: '',
  contact: '',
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

function guestFieldError(details, t, { skipAddress = false } = {}) {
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
  if (!skipAddress) {
    if (!details.street.trim()) return { field: 'street', message: t('err.street') };
    if (!details.township.trim()) return { field: 'township', message: t('err.township') };
    if (!details.regionState) return { field: 'regionState', message: t('err.region') };
  }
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

const SAVED_CHECKOUT_PREFIX = 'trendy_saved_checkout_v1:';

function checkoutStorageKey(user) {
  const email = String(user?.email || '').trim().toLowerCase();
  if (email) return `${SAVED_CHECKOUT_PREFIX}${email}`;
  const phone = String(user?.phone || '').replace(/\D/g, '');
  if (phone) return `${SAVED_CHECKOUT_PREFIX}${phone}`;
  return `${SAVED_CHECKOUT_PREFIX}guest`;
}

function loadSavedCheckout(user) {
  try {
    const raw = localStorage.getItem(checkoutStorageKey(user));
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function saveCheckoutProfile(user, payload) {
  try {
    localStorage.setItem(checkoutStorageKey(user), JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export function CheckoutScreen({ cartItems, user, onBack, onConfirmOrder }) {
  const { t, lang } = useI18n();
  const initialSaved = loadSavedCheckout(user);
  const [autoFilled, setAutoFilled] = useState(() => Boolean(initialSaved || user?.name || user?.email || user?.phone));
  const [details, setDetails] = useState(() => {
    const tg = getTelegramProfile();
    const saved = initialSaved?.details || {};
    return {
      ...EMPTY_GUEST,
      name: saved.name || user?.name || tg?.name || '',
      email: saved.email || user?.email || '',
      phone: saved.phone || user?.phone || '',
      contact: saved.contact || (tg?.username ? `@${tg.username}` : ''),
      street: saved.street || '',
      township: saved.township || '',
      regionState: saved.regionState || '',
      country: saved.country || 'Australia',
    };
  });
  const [paymentMethod, setPaymentMethod] = useState(() => initialSaved?.paymentMethod || 'bank_transfer');
  const [courierId, setCourierId] = useState(() => {
    const savedCountry = initialSaved?.details?.country || 'Australia';
    const savedRegion = initialSaved?.details?.regionState || '';
    const available = couriersFor(savedCountry, savedRegion);
    if (initialSaved?.courierId && available.some((c) => c.id === initialSaved.courierId)) {
      return initialSaved.courierId;
    }
    return available[0]?.id || '';
  });
  const [invalidField, setInvalidField] = useState('');
  const [promo, setPromo] = useState('');
  const [appliedVoucherCode, setAppliedVoucherCode] = useState('');
  const [stepError, setStepError] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [, setSellerSyncTick] = useState(0);

  useEffect(() => {
    let active = true;
    hydrateSellerProfilesForItems(cartItems).then((profiles) => {
      if (active && Object.keys(profiles || {}).length > 0) {
        setSellerSyncTick((n) => n + 1);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [cartItems]);

  const checkoutCurrency = COUNTRY_CURRENCY[details.country] || 'AUD';
  const paymentLabel = t(paymentMethod === 'cod' ? 'checkout.payCod' : 'checkout.payTransfer');
  const countryMeta = metaForCountry(details.country);
  const locations = LOCATIONS[details.country] || [];
  const isServiceOnly = cartItems.length > 0 && cartItems.every((it) => it.type === 'service' || it.category_slug === 'services');
  const isDigitalOnly = cartItems.length > 0 && cartItems.every((it) => it.type === 'digital' || it.category_slug === 'digital');
  const isNoShipOnly = cartItems.length > 0 && cartItems.every((it) => (
    it.type === 'digital' || it.category_slug === 'digital' || it.type === 'service' || it.category_slug === 'services'
  ));
  const pickupAreas = Array.from(new Set(cartItems.map((it) => String(it.pickupArea || '').trim()).filter(Boolean)));
  const anyLocalCollect = cartItems.some((it) => Boolean(it.localCollect));
  const couriers = isServiceOnly
    ? (anyLocalCollect ? [REMOTE_SERVICE_OPTION, LOCAL_COLLECT_OPTION] : [REMOTE_SERVICE_OPTION])
    : isDigitalOnly
      ? [DIGITAL_DELIVERY_OPTION]
      : isNoShipOnly
        ? [REMOTE_SERVICE_OPTION, DIGITAL_DELIVERY_OPTION]
        : [...couriersFor(details.country, details.regionState), LOCAL_COLLECT_OPTION];
  const courier = couriers.find((item) => item.id === courierId)
    || (isServiceOnly ? REMOTE_SERVICE_OPTION : isDigitalOnly ? DIGITAL_DELIVERY_OPTION : isNoShipOnly ? REMOTE_SERVICE_OPTION : null);
  const skipAddress = Boolean(isNoShipOnly || courier?.id === 'local-collect' || courier?.id === 'remote-service');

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
    setDetails((current) => ({ ...current, country, regionState: '', phone: '' }));
  };

  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = feeInMmk(courier);
  const voucherEval = appliedVoucherCode ? evaluateVoucher(appliedVoucherCode, subtotal, deliveryFee) : { valid: false, discount: 0, voucher: null };
  const discount = voucherEval.valid ? voucherEval.discount : 0;
  const total = Math.max(0, subtotal + deliveryFee - discount);

  const subtotalSummary = summarizeNativeTotals(cartItems, [], lang);
  const courierFeeNative = (courier && Number(courier.price) > 0)
    ? { currency: courier.currency || checkoutCurrency, amount: Number(courier.price) }
    : null;
  const effectiveCourierFee = (voucherEval.valid && voucherEval.voucher?.type === 'freeship')
    ? null
    : courierFeeNative;
  const discountOpts = voucherEval.valid
    ? (voucherEval.voucher?.type === 'percent'
      ? { percentDiscount: voucherEval.voucher.value }
      : (voucherEval.voucher?.type === 'flat' ? { flatMmkDiscount: voucherEval.voucher.value } : {}))
    : {};
  const totalSummary = summarizeNativeTotals(
    cartItems,
    effectiveCourierFee ? [effectiveCourierFee] : [],
    lang,
    discountOpts
  );
  const discountDisplay = voucherEval.valid
    ? (voucherEval.voucher?.type === 'freeship' && courierFeeNative
      ? formatNativeMoney(courierFeeNative.amount, courierFeeNative.currency, lang)
      : totalSummary.discountFormatted)
    : '';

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
    const problem = guestFieldError(details, t, { skipAddress });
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
    saveCheckoutProfile(user, {
      details: {
        name: details.name.trim(),
        email: details.email.trim(),
        phone: details.phone.trim(),
        contact: String(details.contact || '').trim(),
        street: details.street.trim(),
        township: details.township.trim(),
        regionState: details.regionState,
        country: details.country,
      },
      courierId: courier.id,
      paymentMethod,
    });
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
      payment: paymentMethod === 'cod'
        ? { id: 'cod', label: 'Cash on Delivery (COD)' }
        : { id: 'bank_transfer', label: 'Direct Bank / PayID / PromptPay' },
      address: {
        name: details.name.trim(),
        email: details.email.trim(),
        phone: details.phone.replace(/[^\d+]/g, ''),
        contact: String(details.contact || '').trim(),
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
      nativeTotalDisplay: totalSummary.formatted,
      nativeSubtotalDisplay: subtotalSummary.formatted,
      deliveryNative: effectiveCourierFee,
      currencyTotals: totalSummary.byCurrency,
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
        <div className="checkout-error-banner" id="checkout-error-message" role="alert">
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
                aria-pressed={details.country === country}
                onClick={() => setCountry(country)}
              >
                {t(`country.${country}`)}
              </button>
            ))}
          </div>

          {autoFilled && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '7px 10px',
                borderRadius: 10,
                background: '#e8f4cb',
                color: '#365314',
                fontSize: '0.72rem',
                fontWeight: 700,
                marginBottom: 8,
              }}
            >
              <span>{t('checkout.autofilled')}</span>
              <button
                type="button"
                onClick={() => {
                  setAutoFilled(false);
                  setDetails({ ...EMPTY_GUEST, country: details.country });
                  setCourierId('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#365314',
                  textDecoration: 'underline',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                {t('checkout.differentAddress')}
              </button>
            </div>
          )}

          <div className="address-card">
            {[
              { key: 'name', autoComplete: 'name', label: t('checkout.name'), placeholder: t('checkout.namePh') },
              { key: 'email', type: 'email', autoComplete: 'email', label: t('checkout.email'), placeholder: t('checkout.emailPh') },
              { key: 'phone', type: 'tel', autoComplete: 'tel', label: t(countryMeta.phoneLabelKey), placeholder: countryMeta.phonePh },
              { key: 'contact', label: t('checkout.contact'), placeholder: t('checkout.contactPh') },
              { key: 'street', autoComplete: 'address-line1', label: t('checkout.street'), placeholder: t('checkout.streetPh') },
              { key: 'township', autoComplete: 'address-level2', label: t(countryMeta.localityLabelKey), placeholder: t(countryMeta.localityPhKey) },
            ].map((field) => (
              <div className="address-field-row" key={field.key}>
                <label htmlFor={"checkout-" + field.key}>{field.label}</label>
                <input
                  id={"checkout-" + field.key}
                  type={field.type || "text"}
                  aria-invalid={invalidField === field.key}
                  aria-describedby={stepError && invalidField === field.key ? "checkout-error-message" : undefined}
                  value={details[field.key]}
                  placeholder={field.placeholder}
                  onChange={(event) => setField(field.key, event.target.value)}
                  className={invalidField === field.key ? 'field-error' : ''}
                  autoComplete={field.autoComplete || "off"}
                />
              </div>
            ))}
            <div className="address-field-row">
              <label htmlFor="checkout-region">{t(countryMeta.regionLabelKey)}</label>
              <select
                id="checkout-region"
                autoComplete="address-level1"
                aria-invalid={invalidField === "regionState"}
                aria-describedby={stepError && invalidField === "regionState" ? "checkout-error-message" : undefined}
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
                  aria-pressed={selected}
                  onClick={() => setCourierId(option.id)}
                >
                  <div className="delivery-option-icon"><Truck size={18} /></div>
                  <div className="delivery-option-info">
                    <div className="delivery-option-name">{t(option.labelKey)}</div>
                    <div className="delivery-option-eta">
                      {option.isLocalCollect && pickupAreas.length > 0
                        ? `Pickup area: ${pickupAreas.join(', ')}`
                        : t(option.etaKey)}
                    </div>
                    <div className="delivery-option-note">{t(option.noteKey)}</div>
                  </div>
                  <div className="delivery-option-price">
                    {Number(option.price) === 0
                      ? t('checkout.free')
                      : (localPrice || `+${formatNativeMoney(option.price, option.currency || checkoutCurrency, lang)}`)}
                  </div>
                  <div className={`delivery-radio ${selected ? 'on' : ''}`}>{selected && <Check size={10} />}</div>
                </button>
              );
            })}
          </div>

          <div className="checkout-section-title" style={{ marginTop: 18 }}>
            <Shield size={15} color="#818cf8" /> {t('checkout.payTitle')}
          </div>
          <div className="region-switch" role="group" aria-label={t('checkout.payTitle')} style={{ marginBottom: 10 }}>
            <button
              type="button"
              className={paymentMethod === 'bank_transfer' ? 'on' : ''}
              aria-pressed={paymentMethod === 'bank_transfer'}
              onClick={() => setPaymentMethod('bank_transfer')}
            >
              {t('checkout.payTransfer')}
            </button>
            <button
              type="button"
              className={paymentMethod === 'cod' ? 'on' : ''}
              aria-pressed={paymentMethod === 'cod'}
              onClick={() => setPaymentMethod('cod')}
            >
              {t('checkout.payCod')}
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {groupItemsBySeller(cartItems).map((group) => {
              const p = group.profile || {};
              const contacts = sellerContactLinks(p);
              const hasBank = Boolean(p.auPayId || p.auBsbAccount || p.thPromptPay || p.qrPayLabel || p.paymentQr);
              return (
                <div
                  key={group.ownerKey}
                  style={{
                    padding: '12px 13px',
                    borderRadius: 14,
                    background: '#f6f3ee',
                    border: '1px solid rgba(28,25,23,0.1)',
                    fontSize: '0.76rem',
                    color: '#44403c',
                    lineHeight: 1.5,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <strong style={{ color: '#1c1917', fontSize: '0.82rem' }}>
                      {group.shopName}
                      {group.isOfficial && (
                        <span style={{ marginLeft: 6, fontSize: '0.62rem', padding: '1px 6px', borderRadius: 999, background: '#a9dd35', color: '#171914' }}>{t('checkout.flagship')}</span>
                      )}
                    </strong>
                    <strong style={{ color: '#1c1917' }}>{t('checkout.sellerSubtotal', { total: summarizeNativeTotals(group.items, [], lang).formatted })}</strong>
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#57534e', marginBottom: 6 }}>
                    {t('checkout.sellerItems')} {group.items.map((it) => `${it.name}${it.quantity > 1 ? ` ×${it.quantity}` : ''}`).join(', ')}
                  </div>
                  {paymentMethod === 'cod' ? (
                    <div style={{ padding: '7px 9px', borderRadius: 10, background: '#fff', border: '1px solid rgba(28,25,23,0.08)', marginBottom: 6, fontSize: '0.72rem' }}>
                      {t('checkout.codInstructions')}
                    </div>
                  ) : hasBank ? (
                    <div style={{ padding: '7px 9px', borderRadius: 10, background: '#fff', border: '1px solid rgba(28,25,23,0.08)', marginBottom: 6 }}>
                      {p.auPayId && <div><strong>{t('checkout.auPayId')}</strong> {p.auPayId}</div>}
                      {p.auBsbAccount && <div><strong>{t('checkout.auBank')}</strong> {p.auBsbAccount}</div>}
                      {p.thPromptPay && <div><strong>{t('checkout.thPromptPay')}</strong> {p.thPromptPay}</div>}
                      <PaymentQrBox paymentQr={p.paymentQr} qrPayLabel={p.qrPayLabel} shopName={group.shopName} size={144} />
                      <div style={{ fontSize: '0.69rem', color: '#57534e', marginTop: 4 }}>
                        {t('checkout.transferReference')}
                      </div>
                    </div>
                  ) : (
                    <div style={{ fontSize: '0.72rem', color: '#57534e', marginBottom: 6 }}>
                      {t('checkout.transferContact')}
                    </div>
                  )}
                  {contacts.length > 0 && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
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
                            fontSize: '0.7rem',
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
                    {active ? t('checkout.voucherRemove') : v.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="promo-row">
            <input
              className="promo-input"
              aria-label={t('checkout.promo')}
              placeholder={t('checkout.promoPh')}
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
          {appliedVoucherCode && voucherEval.valid && discountDisplay && (
            <div className="promo-success-tag">
              {t('checkout.voucherSaved', { code: appliedVoucherCode, total: discountDisplay })}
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
                <div className="review-item-price">{formatItemPrice(item, lang, item.quantity)}</div>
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
            <div className="total-row"><span>{t('checkout.subtotal')}</span><span>{subtotalSummary.formatted}</span></div>
            <div className="total-row">
              <span>{t('checkout.deliveryRow', { label: courier ? t(courier.labelKey) : t('checkout.delivTitle') })}</span>
              <span>
                {courier
                  ? (effectiveCourierFee ? `+${formatNativeMoney(effectiveCourierFee.amount, effectiveCourierFee.currency, lang)}` : t('checkout.free'))
                  : '—'}
              </span>
            </div>
            {discountDisplay && (
              <div className="total-row discount"><span>{t('checkout.discountRow')}</span><span>−{discountDisplay}</span></div>
            )}
            <div className="total-row"><span>{t('checkout.payTitle')}</span><span>{paymentLabel}</span></div>
            <div className="total-row grand">
              <span>{t('checkout.total')}</span>
              <span>{courier ? totalSummary.formatted : '—'}</span>
            </div>
            <div style={{ fontSize: '0.67rem', color: '#57534e', marginTop: 6 }}>
              {t('checkout.noFxNote')}
            </div>
          </div>

          <div
            style={{
              marginTop: 12,
              padding: '10px 12px',
              borderRadius: 12,
              background: '#fffbeb',
              border: '1px solid #fcd34d',
              fontSize: '0.72rem',
              color: '#78350f',
              lineHeight: 1.45,
            }}
          >
            <strong>{t('disclaimer.title')}:</strong> {t('disclaimer.body')}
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
            : <><Shield size={14} /> {courier ? t('checkout.place', { total: totalSummary.formatted }) : t('checkout.placeWithoutTotal')}</>
          }
        </button>
      </div>
    </div>
  );
}
