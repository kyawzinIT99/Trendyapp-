/**
 * Cross-device Lazada-style product reviews & ratings store.
 * Persists buyer reviews locally for instant UX and syncs with cloud reviews (n8n + Supabase).
 */

import { fetchReviewsRemote, submitReviewRemote } from './n8nService';
import { fetchReviewsFromSupabase } from './supabaseClient';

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

function mergeReviewsList(...lists) {
  const byId = new Set();
  const byContent = new Set();
  const merged = [];
  for (const list of lists) {
    for (const r of (Array.isArray(list) ? list : [])) {
      if (!r || !String(r.comment || '').trim()) continue;
      const contentKey = `${String(r.author || '').trim().toLowerCase()}::${String(r.comment || '').trim().toLowerCase()}`;
      if ((r.id && byId.has(r.id)) || byContent.has(contentKey)) continue;
      if (r.id) byId.add(r.id);
      byContent.add(contentKey);
      merged.push(r);
    }
  }
  merged.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  return merged.slice(0, 40);
}

/**
 * Hydrates and caches cloud reviews for an item (merging n8n cloud + Supabase + local reviews).
 */
export async function hydrateReviewsForItem(itemId) {
  const key = String(itemId ?? '').trim();
  if (!key) return [];
  const local = getReviewsForItem(key);
  const [n8nRes, sbRows] = await Promise.all([
    fetchReviewsRemote(key).catch(() => ({ ok: false, reviews: [] })),
    fetchReviewsFromSupabase(key).catch(() => []),
  ]);
  const merged = mergeReviewsList(n8nRes.reviews || [], sbRows || [], local);
  if (merged.length > 0) {
    const map = readAll();
    map[key] = merged;
    writeAll(map);
  }
  return merged;
}

/**
 * Saves a buyer review locally for instant display and syncs it to the cloud backend.
 */
export async function submitAndSyncReviewForItem(itemId, { author = 'Verified Shopper', rating = 5, comment = '' } = {}) {
  const key = String(itemId ?? '').trim();
  const immediate = addReviewForItem(key, { author, rating, comment });
  const remote = await submitReviewRemote(key, { author, rating, comment }).catch(() => ({ ok: false, reviews: [] }));
  if (remote.ok && remote.reviews?.length) {
    const merged = mergeReviewsList(remote.reviews, immediate);
    const map = readAll();
    map[key] = merged;
    writeAll(map);
    return { reviews: merged, error: '' };
  }
  return { reviews: immediate, error: remote.error || '' };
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
