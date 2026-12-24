import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
const MEDIA_BUCKET = 'product-media';

// Explicit safe storefront columns matching the column-level SELECT grant
// (owner_email and owner_phone are intentionally excluded).
const BASE_SAFE_PRODUCT_COLUMNS = [
  'id',
  'name',
  'category_slug',
  'category_name',
  'type',
  'price',
  'original_price',
  'stock',
  'rating',
  'reviews_count',
  'badge',
  'badge_type',
  'image',
  'photos',
  'video',
  'video_duration_sec',
  'visible',
  'featured',
  'description',
  'specs',
  'owner_name',
  'created_at',
  'updated_at',
].join(', ');

const SAFE_PRODUCT_COLUMNS = [
  BASE_SAFE_PRODUCT_COLUMNS,
  'condition',
  'local_collect',
  'pickup_area',
].join(', ');

let cachedClient = null;

export function isSupabaseConfigured() {
  return Boolean(
    SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    (/^https:\/\/[a-z0-9-]+\.supabase\.co/i.test(SUPABASE_URL) ||
      // Local test payments only; never set in normal builds.
      (import.meta.env.VITE_TRENDY_BOOK_SANDBOX === '1' && /^http:\/\/127\.0\.0\.1:\d+$/.test(SUPABASE_URL)))
  );
}

export function getSupabase() {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

function uniqueObjectSuffix() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID().replaceAll('-', '').slice(0, 12);
  }
  return Math.random().toString(36).slice(2, 14);
}

/**
 * Uploads a product photo or short preview video to Supabase Storage (`product-media`).
 * Requires an active authenticated Supabase session and writes to a unique path under
 * `photos/<auth.uid()>/...` or `videos/<auth.uid()>/...` with `upsert: false`.
 * Returns null if Supabase is not configured or no authenticated Supabase session exists
 * (caller falls back to existing local storage path).
 */
export async function uploadProductMediaToSupabase(fileOrBlob, { folder = 'photos', itemId = 'item' } = {}) {
  const client = getSupabase();
  if (!client || !fileOrBlob) return null;

  const { data: sessionData, error: sessionError } = await client.auth.getSession();
  const uid = sessionData?.session?.user?.id || '';
  if (sessionError || !uid) {
    return null;
  }

  const safeFolder = folder === 'videos' ? 'videos' : 'photos';
  const mime = fileOrBlob.type || (safeFolder === 'videos' ? 'video/mp4' : 'image/jpeg');
  const ext = mime.includes('png')
    ? 'png'
    : mime.includes('webp')
      ? 'webp'
      : mime.includes('webm')
        ? 'webm'
        : mime.includes('quicktime')
          ? 'mov'
          : safeFolder === 'videos'
            ? 'mp4'
            : 'jpg';
  const safeId = String(itemId || 'item').replace(/[^a-zA-Z0-9_-]/g, '') || 'item';
  const objectPath = `${safeFolder}/${uid}/${safeId}-${Date.now()}-${uniqueObjectSuffix()}.${ext}`;

  const { error } = await client.storage.from(MEDIA_BUCKET).upload(objectPath, fileOrBlob, {
    contentType: mime,
    cacheControl: '31536000',
    upsert: false,
  });
  if (error) {
    console.warn('Supabase media upload skipped:', error.message);
    return null;
  }
  const { data } = client.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath);
  return data?.publicUrl || null;
}

/**
 * Fetches visible products from Supabase Postgres selecting only safe storefront columns
 * (excludes owner_email and owner_phone).
 */
export async function fetchCatalogFromSupabase() {
  const client = getSupabase();
  if (!client) return null;

  const queryProducts = (columns) => client
    .from('products')
    .select(columns)
    .eq('visible', true)
    .order('featured', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(200);

  let { data, error } = await queryProducts(SAFE_PRODUCT_COLUMNS);
  if (error && (error.code === '42703' || /column .* does not exist/i.test(error.message || ''))) {
    ({ data, error } = await queryProducts(BASE_SAFE_PRODUCT_COLUMNS));
  }
  if (error || !Array.isArray(data) || data.length === 0) return null;
  return data.map((row) => {
    const rawSpecs = (row.specs && typeof row.specs === 'object' && !Array.isArray(row.specs))
      ? row.specs
      : {};
    const pricing = rawSpecs._pricing && typeof rawSpecs._pricing === 'object' ? rawSpecs._pricing : null;
    const locationMeta = rawSpecs._location && typeof rawSpecs._location === 'object' ? rawSpecs._location : null;
    const cleanSpecs = Object.fromEntries(
      Object.entries(rawSpecs).filter(([key]) => !String(key).startsWith('_'))
    );
    const hasValidPricing = pricing
      && ['AUD', 'THB', 'USD', 'MMK'].includes(String(pricing.currency || '').trim().toUpperCase())
      && pricing.price != null
      && Number.isFinite(Number(pricing.price));
    const locCountry = ['Australia', 'Myanmar', 'Thailand', 'Remote'].includes(String(locationMeta?.country || '').trim())
      ? String(locationMeta.country).trim()
      : '';
    const locCity = String(locationMeta?.city || '').trim().slice(0, 60);
    return {
      id: row.id,
      name: row.name,
      category_slug: row.category_slug,
      category_name: row.category_name,
      type: row.type || 'physical',
      condition: row.condition || 'new',
      localCollect: Boolean(row.local_collect),
      pickupArea: row.pickup_area || '',
      ...(locCountry ? { locationCountry: locCountry } : {}),
      ...(locCity ? { locationCity: locCity } : {}),
      ...(rawSpecs._demoOnly ? { demoOnly: true } : {}),
      price: Number(row.price) || 0,
      original_price: row.original_price != null ? Number(row.original_price) : null,
      ...(hasValidPricing ? {
        sourceCurrency: String(pricing.currency).trim().toUpperCase(),
        sourcePrice: Math.max(0, Number(pricing.price)),
        sourceOriginalPrice: (pricing.originalPrice != null && Number.isFinite(Number(pricing.originalPrice)) && Number(pricing.originalPrice) > 0)
          ? Number(pricing.originalPrice)
          : null,
      } : {}),
      stock: Number(row.stock) || 0,
      rating: Number(row.rating) || 4.8,
      reviews_count: Number(row.reviews_count) || 0,
      badge: row.badge || '',
      badge_type: row.badge_type || 'success',
      image: row.image,
      photos: Array.isArray(row.photos) && row.photos.length ? row.photos : [row.image],
      video: row.video || '',
      videoDurationSec: Number(row.video_duration_sec) || 10,
      visible: row.visible !== false,
      featured: Boolean(row.featured),
      description: row.description || '',
      specs: cleanSpecs,
      ownerName: row.owner_name || '',
    };
  });
}

/**
 * Reads public product reviews from Supabase `product_reviews` for an item ID.
 * Returns an empty array cleanly when unconfigured or if no rows exist.
 */
export async function fetchReviewsFromSupabase(itemId) {
  const client = getSupabase();
  const id = String(itemId ?? '').trim();
  if (!client || !id) return [];
  try {
    const { data, error } = await client
      .from('product_reviews')
      .select('id, item_id, author, rating, comment, verified, created_at')
      .eq('item_id', id)
      .order('created_at', { ascending: false })
      .limit(30);
    if (error || !Array.isArray(data)) return [];
    return data.map((row) => ({
      id: `sb_${row.id}`,
      author: row.author || 'Verified Shopper',
      rating: Math.max(1, Math.min(5, Number(row.rating) || 5)),
      comment: row.comment || '',
      createdAt: row.created_at || new Date().toISOString(),
      verified: row.verified !== false,
    }));
  } catch {
    return [];
  }
}
