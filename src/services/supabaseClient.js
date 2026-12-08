import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
const MEDIA_BUCKET = 'product-media';

let cachedClient = null;

export function isSupabaseConfigured() {
  return Boolean(
    SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    /^https:\/\/[a-z0-9-]+\.supabase\.co/i.test(SUPABASE_URL)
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

/**
 * Uploads a product photo or short preview video to Supabase Storage (`product-media`)
 * and returns a global HTTPS CDN URL that loads on every buyer's phone.
 * Returns null if Supabase is not configured yet (caller falls back to local IndexedDB).
 */
export async function uploadProductMediaToSupabase(fileOrBlob, { folder = 'photos', itemId = 'item' } = {}) {
  const client = getSupabase();
  if (!client || !fileOrBlob) return null;

  const mime = fileOrBlob.type || (folder === 'videos' ? 'video/mp4' : 'image/jpeg');
  const ext = mime.includes('png')
    ? 'png'
    : mime.includes('webp')
      ? 'webp'
      : mime.includes('webm')
        ? 'webm'
        : mime.includes('quicktime')
          ? 'mov'
          : folder === 'videos'
            ? 'mp4'
            : 'jpg';
  const safeId = String(itemId || 'item').replace(/[^a-zA-Z0-9_-]/g, '');
  const objectPath = `${folder}/${safeId}-${Date.now()}.${ext}`;

  const { error } = await client.storage.from(MEDIA_BUCKET).upload(objectPath, fileOrBlob, {
    contentType: mime,
    cacheControl: '31536000',
    upsert: true,
  });
  if (error) {
    console.warn('Supabase media upload skipped:', error.message);
    return null;
  }
  const { data } = client.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath);
  return data?.publicUrl || null;
}

/**
 * Fetches visible products from Supabase Postgres when configured.
 */
export async function fetchCatalogFromSupabase() {
  const client = getSupabase();
  if (!client) return null;
  const { data, error } = await client
    .from('products')
    .select('*')
    .eq('visible', true)
    .order('featured', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(200);
  if (error || !Array.isArray(data) || data.length === 0) return null;
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    category_slug: row.category_slug,
    category_name: row.category_name,
    type: row.type || 'physical',
    price: Number(row.price) || 0,
    original_price: row.original_price != null ? Number(row.original_price) : null,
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
    specs: row.specs || {},
    ownerEmail: row.owner_email || '',
    ownerPhone: row.owner_phone || '',
    ownerName: row.owner_name || '',
  }));
}

/**
 * Fetches deposit-only seller payout & contact profiles via the hardened scoped RPC
 * (`get_seller_profiles_for_checkout`, capped at 10 keys — no full table reads).
 */
export async function fetchSellerProfilesFromSupabase(ownerKeys) {
  const client = getSupabase();
  const keys = Array.isArray(ownerKeys) ? ownerKeys.filter(Boolean).slice(0, 10) : [];
  if (!client || keys.length === 0) return null;
  const { data, error } = await client.rpc('get_seller_profiles_for_checkout', {
    p_owner_keys: keys,
  });
  if (error || !Array.isArray(data)) return null;
  const map = {};
  data.forEach((row) => {
    map[row.owner_key] = {
      shopName: row.shop_name || '',
      auPayId: row.au_payid || '',
      auBsbAccount: row.au_bsb_account || '',
      thPromptPay: row.th_promptpay || '',
      whatsapp: row.whatsapp || '',
      lineId: row.line_id || '',
      viber: row.viber || '',
      telegram: row.telegram || '',
      note: row.note || '',
      updatedAt: row.updated_at || '',
    };
  });
  return map;
}
