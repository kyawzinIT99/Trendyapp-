/**
 * Lightweight Lazada-style product reviews & ratings store.
 * Persists buyer reviews per item ID in localStorage and computes live aggregate ratings.
 */

const REVIEWS_KEY = 'trendy_product_reviews_v1';

function readAll() {
  try {
    const raw = localStorage.getItem(REVIEWS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAll(map) {
  try {
    localStorage.setItem(REVIEWS_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
  }
}

export function getReviewsForItem(itemId) {
  const key = String(itemId || '');
  if (!key) return [];
  const list = readAll()[key];
  return Array.isArray(list) ? list : [];
}

export function addReviewForItem(itemId, { author = 'Verified Shopper', rating = 5, comment = '' } = {}) {
  const key = String(itemId || '');
  const cleanComment = String(comment || '').trim().slice(0, 280);
  const cleanRating = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
  if (!key || !cleanComment) return getReviewsForItem(key);

  const map = readAll();
  const prev = Array.isArray(map[key]) ? map[key] : [];
  const next = [
    {
      id: `rev_${Date.now().toString(36)}`,
      author: String(author || 'Verified Shopper').trim().slice(0, 40),
      rating: cleanRating,
      comment: cleanComment,
      createdAt: new Date().toISOString(),
      verified: true,
    },
    ...prev,
  ].slice(0, 30);
  map[key] = next;
  writeAll(map);
  return next;
}

export function summarizeItemRating(item, reviews) {
  const baseRating = Number(item?.rating) || 4.8;
  const baseCount = Number(item?.reviews_count) || 0;
  const list = Array.isArray(reviews) ? reviews : [];
  if (list.length === 0) {
    return { rating: baseRating.toFixed(1), count: baseCount };
  }
  const extraSum = list.reduce((sum, r) => sum + (Number(r.rating) || 5), 0);
  const totalCount = baseCount + list.length;
  const weighted = totalCount > 0
    ? ((baseRating * baseCount) + extraSum) / totalCount
    : baseRating;
  return { rating: weighted.toFixed(1), count: totalCount };
}

/** Category-aware SKU variants (replaces hardcoded sci-fi variant names). */
export function skuVariantsForItem(item) {
  if (Array.isArray(item?.variants) && item.variants.length > 0) {
    return item.variants;
  }
  const slug = String(item?.category_slug || '').toLowerCase();
  if (['fashion', 'shoes', 'sports'].includes(slug)) {
    return [
      { name: 'Black · M', color: '#1c1917' },
      { name: 'Sand · L', color: '#d6c7b2' },
      { name: 'Navy · XL', color: '#1e3a5f' },
    ];
  }
  if (['beauty', 'health', 'groceries', 'baby'].includes(slug)) {
    return [
      { name: 'Standard Pack', color: '#a3b18a' },
      { name: 'Value Duo', color: '#588157' },
      { name: 'Gift Edition', color: '#bc6c25' },
    ];
  }
  if (['home', 'kitchen', 'pet', 'automotive'].includes(slug)) {
    return [
      { name: 'Warm Ivory', color: '#e7e5e4' },
      { name: 'Charcoal', color: '#292524' },
      { name: 'Sage Olive', color: '#6b705c' },
    ];
  }
  return [
    { name: 'Matte Black', color: '#1e293b' },
    { name: 'Pearl Silver', color: '#cbd5e1' },
    { name: 'Midnight Blue', color: '#1d4ed8' },
  ];
}
