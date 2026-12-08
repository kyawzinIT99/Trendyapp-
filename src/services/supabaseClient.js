import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = String(import.meta.env.VITE_SUPABASE_URL || '').trim();
const SUPABASE_ANON_KEY = String(import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
const MEDIA_BUCKET = 'product-media';

// Explicit safe storefront columns matching the column-level SELECT grant
// (owner_email and owner_phone are intentionally excluded).
const SAFE_PRODUCT_COLUMNS = [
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
  const { data, error } = await client
    .from('products')
    .select(SAFE_PRODUCT_COLUMNS)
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
    ownerName: row.owner_name || '',
  }));
}

/**
 * Writes an individual activity/issue event to Supabase `activity_logs` (write-only for non-admins).
 * Fails silently if Supabase is not configured or the table has not been applied yet.
 */
export async function insertActivityLogToSupabase(entry) {
  const client = getSupabase();
  if (!client || !entry) return false;
  try {
    const { error } = await client
      .from('activity_logs')
      .insert(
        {
          client_id: String(entry.id || '').slice(0, 64),
          actor_email: String(entry.actorEmail || '').slice(0, 120),
          actor_name: String(entry.actorName || '').slice(0, 80),
          actor_phone: String(entry.actorPhone || '').slice(0, 40),
          actor_role: String(entry.actorRole || '').slice(0, 40),
          event_type: String(entry.eventType || 'activity').slice(0, 64),
          severity: ['info', 'success', 'warning', 'error'].includes(entry.severity) ? entry.severity : 'info',
          summary: String(entry.summary || '').slice(0, 220),
          detail: String(entry.detail || '').slice(0, 320),
          order_id: String(entry.orderId || '').slice(0, 48),
        },
        { returning: 'minimal' }
      );
    return !error;
  } catch {
    return false;
  }
}

/**
 * Reads recent activity & issue logs from Supabase `activity_logs`.
 * Enforced by RLS: only an authenticated primary_owner session can read rows.
 */
export async function fetchActivityLogsFromSupabase(limit = 100) {
  const client = getSupabase();
  if (!client) return [];
  try {
    const { data, error } = await client
      .from('activity_logs')
      .select('id, client_id, actor_email, actor_name, actor_phone, actor_role, event_type, severity, summary, detail, order_id, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error || !Array.isArray(data)) return [];
    return data.map((row) => ({
      id: row.client_id || `sb-${row.id}`,
      timestamp: row.created_at,
      actorEmail: row.actor_email || '',
      actorName: row.actor_name || '',
      actorPhone: row.actor_phone || '',
      actorRole: row.actor_role || '',
      eventType: row.event_type || 'activity',
      severity: row.severity || 'info',
      summary: row.summary || '',
      detail: row.detail || '',
      orderId: row.order_id || '',
      source: 'supabase',
    }));
  } catch {
    return [];
  }
}
