const ownerRole = 'Business Owner';
const courierSteps = new Set(['placed', 'booked', 'pickup', 'transit', 'delivered', 'cancelled']);
const maxBodyBytes = 6 * 1024 * 1024;
const payoutFields = {
  shopName: 60,
  auPayId: 80,
  auBsbAccount: 80,
  thPromptPay: 60,
  qrPayLabel: 60,
  whatsapp: 40,
  lineId: 50,
  viber: 40,
  telegram: 50,
  note: 180,
};

function safeQrValue(value) {
  const s = typeof value === 'string' ? value.trim() : '';
  if (!s) return '';
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(s) && s.length <= 95000) return s;
  if (/^https:\/\/[^\s<>"']+$/i.test(s) && s.length <= 500) return s;
  return '';
}

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function text(value, limit) {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

function emailAddress(value) {
  return text(value, 254).toLowerCase();
}

function objectLike(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

async function readRequest(request) {
  if (!request.body) throw new RequestError(400, 'Missing request body.');
  if (Number(request.headers.get('content-length')) > maxBodyBytes) {
    throw new RequestError(413, 'This upload is too large.');
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let body = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBodyBytes) {
        await reader.cancel();
        throw new RequestError(413, 'This upload is too large.');
      }
      body += decoder.decode(value, { stream: true });
    }
    body += decoder.decode();
    return JSON.parse(body);
  } catch (error) {
    if (error instanceof RequestError) throw error;
    throw new RequestError(400, 'Invalid JSON request.');
  } finally {
    reader.releaseLock();
  }
}

function buildCourierData(eventType, input, email) {
  const identity = { actorEmail: email, actorPhone: '', actorRole: ownerRole };
  if (eventType === 'order.courier_list') return identity;

  if (eventType === 'order.courier_admin_update') {
    const orderId = text(input.orderId, 48);
    const current = text(input.current, 16);
    const trackingNumber = text(input.trackingNumber, 80);
    if (!orderId || (current && !courierSteps.has(current)) || (!current && !trackingNumber)) {
      throw new RequestError(400, 'Provide an order ID and a valid shipment update.');
    }
    return { ...identity, orderId, current, trackingNumber };
  }

  const requestedOwner = emailAddress(input.ownerKey);
  if (requestedOwner && requestedOwner !== email) {
    throw new RequestError(403, 'You can only update your own shop.');
  }
  if (eventType === 'seller.profile_save') {
    const fields = Object.fromEntries(Object.entries(payoutFields).map(([key, limit]) => [key, text(input[key], limit)]));
    const paymentQr = safeQrValue(input.paymentQr);
    return { ...fields, paymentQr, ...identity, ownerKey: email };
  }

  if (!Array.isArray(input.items) || !input.items.every(objectLike)) {
    throw new RequestError(400, 'Provide a valid product list.');
  }
  const items = input.items.map((item) => ({ ...item, ownerEmail: email, ownerPhone: '' }));
  return { ...identity, ownerKey: email, items };
}

const events = new Set(['order.courier_list', 'order.courier_admin_update', 'seller.profile_save', 'seller.catalog_sync']);

function parseCourierUrl(raw) {
  try {
    const url = new URL(raw);
    if (
      url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash &&
      url.pathname === '/webhook/trendy-courier-track'
    ) return url.href;
  } catch {
    // A malformed deployment setting must leave the gateway closed.
  }
  return '';
}

export function createSellerActions({
  supabaseUrl,
  supabasePublishableKey,
  courierWebhookUrl,
  courierSecret,
  allowedOrigins,
  fetcher = fetch,
}) {
  const upstream = parseCourierUrl(courierWebhookUrl);
  const origins = new Set(allowedOrigins);
  const unavailable = !supabaseUrl || !supabasePublishableKey || !upstream || !courierSecret;

  async function getVerifiedSeller(request) {
    const authorization = request.headers.get('authorization') || '';
    if (!/^Bearer [^\s]+$/i.test(authorization)) {
      throw new RequestError(401, 'Verify your seller account to continue.');
    }

    const headers = { authorization, apikey: supabasePublishableKey };
    const authResponse = await fetcher(new URL('/auth/v1/user', supabaseUrl), {
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (authResponse.status === 401 || authResponse.status === 403) {
      throw new RequestError(401, 'Your seller verification has expired.');
    }
    if (!authResponse.ok) throw new RequestError(503, 'Seller verification is unavailable.');
    const user = await authResponse.json();
    const email = emailAddress(user?.email);
    if (!user?.id || !email || !user.email_confirmed_at || user.is_anonymous) {
      throw new RequestError(403, 'A verified seller email is required.');
    }

    const url = new URL('/rest/v1/seller_memberships', supabaseUrl);
    url.searchParams.set('select', 'role,active');
    url.searchParams.set('user_id', 'eq.' + user.id);
    const membershipResponse = await fetcher(url, {
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
    if (!membershipResponse.ok) throw new RequestError(503, 'Seller permissions could not be checked.');
    const rows = await membershipResponse.json();
    if (!Array.isArray(rows) || rows.length !== 1 || rows[0].active !== true || rows[0].role !== ownerRole) {
      throw new RequestError(403, 'This account is not approved to manage a shop.');
    }
    return email;
  }

  return async function handle(request) {
    const origin = request.headers.get('origin');
    if (origin && !origins.has(origin)) return Response.json({ message: 'Origin not allowed.' }, { status: 403 });
    const headers = { 'Cache-Control': 'no-store', Vary: 'Origin' };
    if (origin) headers['Access-Control-Allow-Origin'] = origin;
    const json = (status, payload) => Response.json(payload, { status, headers });
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: {
        ...headers,
        'Access-Control-Allow-Headers': 'authorization, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Max-Age': '600',
      } });
    }
    if (request.method !== 'POST') return json(405, { success: false, message: 'Use POST for a seller action.' });
    if (unavailable) return json(503, { success: false, message: 'Seller actions are not configured.' });

    try {
      const email = await getVerifiedSeller(request);
      const payload = await readRequest(request);
      if (!objectLike(payload) || !events.has(payload.eventType) || !objectLike(payload.data)) {
        throw new RequestError(400, 'Unknown seller action.');
      }
      const data = buildCourierData(payload.eventType, payload.data, email);
      const response = await fetcher(upstream, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Trendy-Backend-Secret': courierSecret },
        body: JSON.stringify({
          eventId: crypto.randomUUID(),
          eventType: payload.eventType,
          timestamp: new Date().toISOString(),
          app: 'Trendy Seller Center',
          environment: 'production',
          data,
        }),
        redirect: 'error',
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) throw new RequestError(502, 'The courier workflow could not complete this action.');
      return json(200, await response.json());
    } catch (error) {
      if (error instanceof RequestError) return json(error.status, { success: false, message: error.message });
      return json(502, { success: false, message: 'The seller service is temporarily unavailable.' });
    }
  };
}
