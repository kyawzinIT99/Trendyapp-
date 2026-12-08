/**
 * Lazada-style Voucher & Promotion Engine for Trendy-APP.
 * Supports percentage discounts, flat-amount discounts, and free-shipping vouchers
 * with minimum spend validation.
 */

export const STORE_VOUCHERS = [
  {
    code: 'TRENDY10',
    title: '10% Off Storewide',
    subtitle: 'No minimum spend',
    type: 'percent',
    value: 10,
    minSpendMmk: 0,
  },
  {
    code: 'FREESHIP',
    title: 'Free Courier Delivery',
    subtitle: 'Min. spend 100,000 MMK',
    type: 'freeship',
    value: 0,
    minSpendMmk: 100000,
  },
  {
    code: 'SAVE20K',
    title: '20,000 MMK Off',
    subtitle: 'Min. spend 150,000 MMK',
    type: 'flat',
    value: 20000,
    minSpendMmk: 150000,
  },
];

export function findVoucher(code) {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return null;
  return STORE_VOUCHERS.find((v) => v.code === clean) || null;
}

export function evaluateVoucher(code, subtotalMmk, deliveryFeeMmk) {
  const voucher = findVoucher(code);
  if (!voucher) {
    return { valid: false, discount: 0, reason: 'Invalid voucher code', voucher: null };
  }
  if (subtotalMmk < voucher.minSpendMmk) {
    return {
      valid: false,
      discount: 0,
      reason: `Add ${Math.max(0, voucher.minSpendMmk - subtotalMmk).toLocaleString()} MMK more to use ${voucher.code}`,
      voucher,
    };
  }
  if (voucher.type === 'percent') {
    return { valid: true, discount: Math.round(subtotalMmk * (voucher.value / 100)), reason: '', voucher };
  }
  if (voucher.type === 'flat') {
    return { valid: true, discount: Math.min(subtotalMmk, voucher.value), reason: '', voucher };
  }
  if (voucher.type === 'freeship') {
    return { valid: true, discount: Math.max(0, deliveryFeeMmk || 0), reason: '', voucher };
  }
  return { valid: false, discount: 0, reason: 'Unsupported voucher', voucher: null };
}
