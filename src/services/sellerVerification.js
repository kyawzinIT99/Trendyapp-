import { getSupabase } from './supabaseClient';

const enabled = import.meta.env.VITE_TRENDY_VERIFIED_SELLER_ACTIONS === 'true';
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const protectedEvents = new Set([
  'order.courier_list',
  'order.courier_admin_update',
  'seller.profile_save',
  'seller.catalog_sync',
]);

export function requiresSellerVerification(eventType) {
  return enabled && (eventType == null || protectedEvents.has(eventType));
}

async function sellerSession(email) {
  const client = getSupabase();
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  const session = data?.session;
  if (error || !session || session.user.email?.toLowerCase() !== String(email || '').trim().toLowerCase()) return null;
  return session;
}

export async function isSellerVerified(email) {
  const session = await sellerSession(email);
  if (!session) return false;
  const { data, error } = await getSupabase().from('seller_memberships')
    .select('active,role').eq('user_id', session.user.id).maybeSingle();
  return !error && data?.active === true && data.role === 'Business Owner';
}

export async function requestSellerVerificationCode(email) {
  const client = getSupabase();
  if (!client) return { error: 'service' };
  const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  return { error: error ? 'send' : '' };
}

export async function confirmSellerVerificationCode(email, token) {
  const client = getSupabase();
  if (!client) return { error: 'service' };
  const { error } = await client.auth.verifyOtp({ email, token, type: 'email' });
  if (error) return { error: 'code' };
  if (await isSellerVerified(email)) return { error: '' };
  await clearSellerVerification();
  return { error: 'approval' };
}

export async function clearSellerVerification() {
  if (enabled) await getSupabase()?.auth.signOut({ scope: 'local' });
}

export async function postVerifiedSellerEvent(eventType, data, signal) {
  const session = await sellerSession(data.actorEmail);
  if (!session?.access_token) return { ok: false, error: 'Verify your seller account in Seller Center first.' };
  try {
    const gatewayUrl = new URL('/functions/v1/trendy-seller-actions', supabaseUrl);
    const response = await fetch(gatewayUrl, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType, data }),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(16000)]) : AbortSignal.timeout(16000),
    });
    const payload = await response.json();
    if (!response.ok) {
      if (response.status === 401) await clearSellerVerification();
      return { ok: false, error: payload?.message || 'Seller action failed.' };
    }
    return { ok: true, payload };
  } catch {
    return { ok: false, error: 'Seller actions are temporarily unavailable.' };
  }
}
