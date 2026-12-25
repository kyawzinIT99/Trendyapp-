// Slows down one visitor who repeats requests. Signed Stripe webhooks never come through here.
// Phone companies and schools put many real customers behind one address, so limits stay generous.
export const WINDOW_SECONDS = 300;
export const VISITOR_LIMITS = {
  catalog: 300,
  checkout: 20,
  // An organization of 100 may type its shared code together on one Wi-Fi.
  redeem: 250,
  // Every open VIP page rechecks once a minute, and a long refusal would lock a paid membership.
  redeem_status: 1000,
  // One buyer asks 20 times in the minute after paying.
  verify_stripe: 300,
  submit_feedback: 15,
  admin: 200,
  other: 60,
};
const STORE_TIMEOUT_MS = 1500;
const MAX_REMEMBERED = 5000;

export function limitGroup(action, statusOnly = false) {
  if (action === 'redeem' && statusOnly) return 'redeem_status';
  if (/^(admin|owner)_/.test(action)) return 'admin';
  return Object.hasOwn(VISITOR_LIMITS, action) && action !== 'admin' ? action : 'other';
}

// Cloudflare sets cf-connecting-ip and refuses requests that try to send their own.
// x-forwarded-for can be typed by the visitor, so it is never used.
export function visitorAddress(request) {
  const ip = (request.headers.get('cf-connecting-ip') || '').trim().toLowerCase();
  if (!ip.includes(':')) return ip;
  // One home gets a whole IPv6 /64, so count its first four groups as one visitor.
  const [head, tail] = ip.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const zeros = ip.includes('::') ? Math.max(0, 8 - left.length - right.length) : 0;
  return [...left, ...Array(zeros).fill('0'), ...right].slice(0, 4).map(part => part.replace(/^0+(?=.)/, '')).join(':');
}

// Returns the seconds to wait, or 0 when the request may go on.
export function createVisitorLimit({ count, salt = '', nowMs = () => Date.now(), timeoutMs = STORE_TIMEOUT_MS }) {
  const blocked = new Map();
  return async function secondsToWait(request, group) {
    const ip = visitorAddress(request);
    if (!ip || typeof count !== 'function') return 0;
    const now = nowMs();
    const start = Math.floor(now / 1000 / WINDOW_SECONDS) * WINDOW_SECONDS;
    const wait = Math.max(1, start + WINDOW_SECONDS - Math.floor(now / 1000));
    // Only a scrambled form of the address is kept.
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}|${ip}`));
    const who = Array.from(new Uint8Array(digest).slice(0, 12), b => b.toString(16).padStart(2, '0')).join('');
    const bucket = `${group}:${who}`;
    // A visitor already over the limit costs no more database work in this window.
    if (blocked.get(bucket) === start) return wait;
    let timer;
    try {
      const hits = await Promise.race([
        count(bucket, start),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Limit check timed out')), timeoutMs); }),
      ]);
      if (!(Number(hits) > VISITOR_LIMITS[group])) return 0;
    } catch {
      return 0; // A broken counter must never stop a sale.
    } finally {
      clearTimeout(timer);
    }
    if (blocked.size >= MAX_REMEMBERED) blocked.clear();
    blocked.set(bucket, start);
    return wait;
  };
}
