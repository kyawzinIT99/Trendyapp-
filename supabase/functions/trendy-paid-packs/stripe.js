// One server runs in one mode: Stripe test mode, or live for VIP plans and LIVE_BOOKS only. Each mode refuses the other's keys,
// sessions and events. Pin object shapes for invoice.charge and subscription periods.
const version = '2024-06-20';
const enc = new TextEncoder();
const LOCAL_ORIGINS = ['http://127.0.0.1:5186','http://localhost:5173'];
const LIVE_ORIGINS = ['https://trendyshop.app','https://www.trendyshop.app'];

// New Year sale on the Pip books: US$1 until 2 January 2027 ends in Bangkok, then US$2 again by itself.
// src/shop/products.js shows the same sale. Each book also needs its US$1 Price in the server's price list.
export const BOOK_SALE = { amount:100, until:Date.parse('2027-01-02T17:00:00Z') };
// A page opened just before the end still gets the price it shows.
const SALE_GRACE = 60 * 60000;

const book = slug => ({ kind:'pack', currency:'usd', amount:200, sale:BOOK_SALE, page:'/',
  file:'world/' + slug + '-A4.pdf' });
// Printable books approved for real sales. Each also needs its live Price in STRIPE_LIVE_PRICES.
const LIVE_BOOKS = ['cozy-cute-bold-easy', 'world-lanterns', 'world-bagan', 'world-fuji', 'world-reef', 'world-moon',
  'world-penguins', 'world-safari', 'world-pyramids', 'world-paris', 'world-rainforest',
  'world-dinosaurs', 'world-dragons', 'world-pandas', 'world-tulips', 'world-peacocks', 'world-unicorns', 'world-mermaids', 'world-koalas', 'world-cats', 'world-alps',
  'world-llamas', 'world-reindeer', 'world-axolotls', 'world-lemurs', 'world-kiwis',
  'world-capybaras', 'world-hedgehogs', 'world-otters', 'world-sloths', 'world-redpandas'];
// The only products a checkout can be started for. Amounts are in minor units.
export const CHECKOUT_PRODUCTS = {
  'world-lanterns': book('lanterns'),
  'world-bagan': book('bagan'),
  'world-fuji': book('fuji'),
  'world-reef': book('reef'),
  'world-moon': book('moon'),
  'world-penguins': book('penguins'),
  'world-safari': book('safari'),
  'world-pyramids': book('pyramids'),
  'world-paris': book('paris'),
  'world-rainforest': book('rainforest'),
  'world-dinosaurs': book('dinosaurs'),
  'world-dragons': book('dragons'),
  'world-pandas': book('pandas'),
  'world-tulips': book('tulips'),
  'world-peacocks': book('peacocks'),
  'world-unicorns': book('unicorns'),
  'world-mermaids': book('mermaids'),
  'world-koalas': book('koalas'),
  'world-cats': book('cats'),
  'world-alps': book('alps'),
  'world-llamas': book('llamas'),
  'world-reindeer': book('reindeer'),
  'world-axolotls': book('axolotls'),
  'world-lemurs': book('lemurs'),
  'world-kiwis': book('kiwis'),
  'world-capybaras': book('capybaras'),
  'world-hedgehogs': book('hedgehogs'),
  'world-otters': book('otters'),
  'world-sloths': book('sloths'),
  'world-redpandas': book('redpandas'),
  'cozy-cute-bold-easy': { kind:'pack', currency:'thb', amount:6900, page:'/coloring/', file:'packs/cozy-cute-bold-easy.pdf' },
  'shop-school-commercial-pack': { kind:'pack', currency:'thb', amount:10000, page:'/coloring/', file:'packs/shop-school-commercial-pack.pdf' },
  'club-monthly': { kind:'club', currency:'usd', amount:1000, interval:'month', page:'/coloring/' },
  'club-yearly': { kind:'club', currency:'usd', amount:3500, interval:'year', page:'/coloring/' },
};

// Books that come as two files: A4 is the pack's own file, A5 sits beside it.
export function a5PathFor(pack) {
  const world = /^world-(lanterns|bagan|fuji|reef|moon|penguins|safari|pyramids|paris|rainforest|dinosaurs|dragons|pandas|tulips|peacocks|unicorns|mermaids|koalas|cats|alps|llamas|reindeer|axolotls|lemurs|kiwis|capybaras|hedgehogs|otters|sloths|redpandas)$/.exec(pack.id);
  if (world && pack.storage_path.replace(/-\d{8}(?=\.pdf$)/, '') === 'world/' + world[1] + '-A4.pdf') return pack.storage_path.replace('-A4', '-A5');
  return pack.id === 'cozy-cute-bold-easy' && /^packs\/cozy-cute-bold-easy(-\d{8})?\.pdf$/.test(pack.storage_path)
    ? pack.storage_path.replace(/\.pdf$/, '-A5.pdf') : null;
}

export class StripeError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function requireValue(ok, status = 422, reason = 'Unrecognized Stripe purchase.') {
  if (!ok) throw new StripeError(status, reason);
}

async function verify(raw, header, secret, now) {
  const parts = header.split(',').map(x => x.trim());
  const stamps = parts.filter(x => /^t=\d+$/.test(x));
  const stamp = stamps[0]?.slice(2);
  const fail = 'Invalid Stripe signature.';
  requireValue(stamps.length === 1 && Math.abs(now / 1000 - Number(stamp)) <= 300, 400, fail);
  const key = await crypto.subtle.importKey('raw', enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const message = enc.encode(stamp + '.' + raw);
  for (const part of parts) {
    if (!/^v1=[a-f0-9]{64}$/.test(part)) continue;
    const bytes = Uint8Array.from(part.slice(3).match(/../g), x => parseInt(x, 16));
    if (await crypto.subtle.verify('HMAC', key, bytes, message)) return;
  }
  throw new StripeError(400, fail);
}

function only(list) {
  requireValue(list?.has_more === false && list.data?.length === 1);
  return list.data[0];
}

function id(value, prefix) {
  requireValue(typeof value === 'string' && value.startsWith(prefix) && /^[a-zA-Z0-9_]+$/.test(value));
  return value;
}

export function createStripePayments({ config, store, fetchFn, now, makeCode }) {
  const { key, secret, prices, deliver, testCheckout, liveCheckout } = config || {};
  const live = config?.live === true;
  const sessionPattern = live ? /^cs_live_[A-Za-z0-9_]{4,160}$/ : /^cs_test_[A-Za-z0-9_]{4,160}$/;
  function ready() {
    requireValue((live ? /^(sk|rk)_live_\w+$/ : /^(sk|rk)_test_\w+$/).test(key) && /^whsec_\w+$/.test(secret) &&
      prices && typeof deliver === 'function' && store.syncStripe, 503, 'Checkout disabled.');
    requireValue(!live || Object.values(prices).every(rule => rule.kind === 'club' || LIVE_BOOKS.includes(rule.id)), 503, 'Checkout disabled.');
  }

  async function get(path) {
    const res = await fetchFn('https://api.stripe.com/v1/' + path, {
      headers: { Authorization: 'Bearer ' + key, 'Stripe-Version': version },
      redirect: 'error', signal: AbortSignal.timeout(8000),
    });
    requireValue(res.ok, res.status === 404 ? 404 : 502, 'Stripe lookup failed.');
    const data = await res.json();
    requireValue(data.object === 'list' || data.livemode === live);
    return data;
  }

  // No prices or redirect URLs from the client.
  async function startCheckout(body, origin) {
    ready();
    // Origin can be faked outside a browser, and a sandbox payment issues a working code.
    // The deployed server never sets this, so nobody can start a free test purchase there.
    requireValue((live ? liveCheckout : testCheckout) === true, 403, 'Checkout disabled.');
    requireValue((live ? LIVE_ORIGINS : LOCAL_ORIGINS).includes(origin), 403, 'Checkout disabled.');
    requireValue(typeof body.product === 'string' && Object.hasOwn(CHECKOUT_PRODUCTS, body.product) &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(body.attempt), 400);
    const product = body.product;
    const { kind, currency, amount: usual, sale, interval, file, page } = CHECKOUT_PRODUCTS[product];
    const saleOn = Boolean(sale) && now().getTime() < sale.until + SALE_GRACE;
    const amount = saleOn ? sale.amount : usual;
    const matches = Object.entries(prices).filter(([,rule]) =>
      rule.kind === kind && rule.id === product && rule.currency === currency && rule.amount === amount);
    requireValue(matches.length === 1, 503, 'Product is unavailable.');
    const priceId = id(matches[0][0], 'price_');
    const club = kind === 'club';
    if (!club) {
      // Never take payment for a file that cannot be delivered.
      const pack = await store.getPackById(product);
      // Stored files may carry an upload date, such as name-20261220.pdf.
      requireValue(pack?.active && pack.id === product && pack.storage_path?.replace(/-\d{8}(?=\.pdf$)/, '') === file, 503);
      await Promise.all([pack.storage_path, a5PathFor(pack)].filter(Boolean).map(path => store.createSignedDownloadUrl(path, 60)));
    }
    const price = await get('prices/' + priceId);
    requireValue(price.id === priceId && price.active && price.unit_amount === amount && price.currency === currency &&
      (club ? price.type === 'recurring' && price.recurring?.interval === interval && price.recurring.interval_count === 1
        : price.type === 'one_time'), 503, 'Price unavailable.');
    const mode = club ? 'subscription' : 'payment';
    const response = await fetchFn('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: { Authorization: 'Bearer ' + key, 'Stripe-Version': version,
        'Idempotency-Key': product + '-' + body.attempt + (saleOn ? '-sale' : '') },
      body: new URLSearchParams({
        mode, 'line_items[0][price]':priceId, 'line_items[0][quantity]':'1',
        [club ? 'metadata[plan_id]' : 'metadata[pack_id]']:product, 'payment_method_types[0]':'card',
        'custom_fields[0][key]':'telegram', 'custom_fields[0][type]':'text', 'custom_fields[0][optional]':'true',
        'custom_fields[0][label][type]':'custom', 'custom_fields[0][label][custom]':'Telegram username', 'custom_fields[0][text][maximum_length]':'40',
        success_url:origin + page + '?session_id={CHECKOUT_SESSION_ID}', cancel_url:origin + page,
      }),
    });
    requireValue(response.ok, 502, 'Checkout unavailable.');
    const session = await response.json();
    requireValue(session.livemode === live && sessionPattern.test(session.id) &&
      session.amount_total === amount && session.currency === currency && session.mode === mode &&
      session.url && new URL(session.url).origin === 'https://checkout.stripe.com' &&
      ['/c/pay/', '/g/pay/'].some(p => new URL(session.url).pathname === p + session.id), 502);
    return { url: session.url };
  }

  async function purchase(sid, hints = {}) {
    requireValue(sessionPattern.test(sid), 400, 'Invalid session.');
    const s = await get('checkout/sessions/' + sid + '?expand[]=line_items');
    requireValue(s.id === sid && s.object === 'checkout.session');
    requireValue(s.status === 'complete' && s.payment_status === 'paid', 402, 'Payment not complete.');
    const line = only(s.line_items);
    const price = line.price;
    const pid = id(price?.id, 'price_');
    const rule = Object.hasOwn(prices, pid) && prices[pid];
    requireValue(rule && /^[a-z]{3}$/.test(rule.currency) && price.livemode === live &&
      Number.isSafeInteger(rule.amount) && rule.amount > 0 && line.quantity === 1 &&
      [s.currency, line.currency, price.currency].every(v => v === rule.currency) &&
      [s.amount_total, line.amount_total, price.unit_amount].every(v => v === rule.amount));
    const club = rule.kind === 'club';
    requireValue(typeof rule.id === 'string' && rule.id.length > 0);
    if (club) {
      const interval = new Map([['club-monthly','month'],['club-yearly','year']]).get(rule.id);
      requireValue(interval && s.mode === 'subscription' && price.type === 'recurring' &&
        price.recurring?.interval === interval && price.recurring.interval_count === 1);
    } else {
      requireValue(rule.kind === 'pack' && s.mode === 'payment' && price.type === 'one_time');
    }
    // Legacy hints are constraints only. They can never select a product.
    for (const [plan, pack] of [[hints.planId, hints.packId], [s.metadata?.plan_id, s.metadata?.pack_id]]) {
      if (plan != null && plan !== '') requireValue(club && plan === rule.id);
      if (pack != null && pack !== '') requireValue(!club && pack === rule.id);
    }
    return { s, pid, rule, club };
  }

  async function status(body) {
    ready();
    const { s, rule } = await purchase(body.sessionId, body);
    const receipt = await store.stripeReceipt(s.id);
    if (receipt) requireValue(receipt.product === rule.id && receipt.state !== 'revoked', 403, 'Access unavailable.');
    return { status: receipt?.state === 'sent' ? 'sent' : 'pending' };
  }

  async function reconcile(checkout, eventId, expectedSub) {
    const { s, pid, rule, club } = checkout;
    const email = s.customer_details?.email;
    requireValue(typeof email === 'string' && /^[^\s@]+@[^\s@]+$/.test(email) && email.length <= 254);
    const ref = club ? id(s.subscription, 'sub_') : s.id;
    if (expectedSub) requireValue(club && expectedSub === ref);
    const input = { op: 'grant', ref, session: s.id, product: rule.id, kind: rule.kind,
      price: pid, email, event: eventId, code: makeCode(club) };
    let charge;
    if (club) {
      const sub = await get('subscriptions/' + ref);
      requireValue(sub.id === ref && sub.customer === s.customer && s.customer);
      if (sub.status === 'canceled' || sub.status === 'incomplete_expired') {
        return store.syncStripe({ op: 'cancel', ref, event: eventId });
      }
      if (sub.status !== 'active' || sub.pause_collection) {
        return store.syncStripe({ op: 'pause', ref, event: eventId });
      }
      const item = only(sub.items);
      requireValue(item.price?.id === pid && item.quantity === 1 && sub.currency === rule.currency);
      const invoice = await get('invoices/' + id(sub.latest_invoice, 'in_'));
      requireValue(invoice.id === sub.latest_invoice && invoice.subscription === ref &&
        invoice.customer === s.customer && invoice.currency === rule.currency);
      if (invoice.status !== 'paid') return;
      const line = only(invoice.lines);
      requireValue(invoice.amount_paid === rule.amount && line.price?.id === pid &&
        line.quantity === 1 && line.period?.end === sub.current_period_end &&
        Number.isSafeInteger(sub.current_period_end) && sub.current_period_end * 1000 > now().getTime());
      input.until = new Date(sub.current_period_end * 1000).toISOString();
      charge = await get('charges/' + id(invoice.charge, 'ch_'));
      requireValue(charge.id === invoice.charge && charge.invoice === invoice.id);
    } else {
      const pack = await store.getPackById(rule.id);
      requireValue(pack?.active && pack.storage_path && pack.id === rule.id);
      const pi = await get('payment_intents/' + id(s.payment_intent, 'pi_') + '?expand[]=latest_charge');
      charge = pi.latest_charge;
      requireValue(pi.id === s.payment_intent && pi.status === 'succeeded' &&
        charge?.payment_intent === pi.id);
    }
    requireValue(charge?.livemode === live && charge.paid === true && charge.captured === true &&
      charge.currency === rule.currency && charge.amount === rule.amount && charge.amount_captured === rule.amount);
    input.charge = id(charge.id, 'ch_');
    if (charge.refunded || charge.amount_refunded >= charge.amount) {
      const fullyRefunded = await refund(input.charge, eventId);
      requireValue(fullyRefunded, 503, 'Refund reconciliation pending.');
      return;
    }
    const job = await store.syncStripe(input);
    if (job?.send) {
      // A durable lease prevents concurrent sends; the receiver also deduplicates after timeouts.
      await deliver({ email: job.email, code: job.code, product: rule.id, idempotencyKey: s.id,
        amount: rule.amount, currency: rule.currency, until: input.until || '', test: !live });
      await store.syncStripe({ op: 'sent', ref, session: s.id });
    }
  }

  async function refund(chargeId, eventId) {
    const charge = await get('charges/' + id(chargeId, 'ch_') + '?expand[]=refunds');
    requireValue(charge.id === chargeId && charge.amount > 0);
    let list = charge.refunds;
    let total = 0;
    for (;;) {
      requireValue(Array.isArray(list?.data));
      for (const r of list.data) {
        requireValue(r.charge === chargeId && r.currency === charge.currency);
        if (r.status === 'succeeded') total += r.amount;
      }
      if (!list.has_more) break;
      list = await get('refunds?charge=' + chargeId + '&limit=100&starting_after=' + id(list.data.at(-1)?.id, 're_'));
    }
    if (total > 0) await store.syncStripe({ op: 'refund', charge: chargeId, amount: total,
      full: total >= charge.amount, event: eventId });
    return total >= charge.amount;
  }

  async function webhook(raw, signature) {
    ready();
    await verify(raw, signature, secret, now().getTime());
    let event;
    try { event = JSON.parse(raw); } catch { throw new StripeError(400, 'Bad event.'); }
    const obj = event?.data?.object;
    // Stripe refund objects carry no livemode of their own; the event's flag covers them.
    requireValue(event?.livemode === live && !event.account && obj &&
      (obj.livemode === live || (obj.object === 'refund' && obj.livemode === undefined)), 400);
    const eid = id(event.id, 'evt_');
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        if (event.type === 'checkout.session.completed' && obj.payment_status === 'unpaid') break;
        await reconcile(await purchase(obj.id), eid);
        break;
      case 'invoice.paid':
      case 'invoice.payment_failed':
      case 'customer.subscription.updated':
      case 'customer.subscription.paused':
      case 'customer.subscription.resumed': {
        const ref = event.type.startsWith('invoice.') ? obj.subscription ?? obj.parent?.subscription_details?.subscription : obj.id;
        if (!ref) break;
        const list = await get('checkout/sessions?subscription=' + id(ref, 'sub_') + '&limit=2');
        // A subscription event may precede checkout completion; its own event will retry fulfillment.
        if (list.data?.length === 0 || list.data?.[0]?.payment_status !== 'paid') break;
        await reconcile(await purchase(only(list).id), eid, ref);
        break;
      }
      case 'customer.subscription.deleted':
        await store.syncStripe({ op: 'cancel', ref: id(obj.id, 'sub_'), event: eid });
        break;
      case 'charge.refunded':
        await refund(obj.id, eid);
        break;
      case 'refund.created':
      case 'refund.updated':
      case 'charge.refund.updated':
        if (obj.status === 'succeeded') await refund(obj.charge, eid);
        break;
      default: break;
    }
    return { received: true };
  }
  async function paymentStatus(sessionId) {
    ready();
    const { s, rule } = await purchase(sessionId);
    const receipt = await store.stripeReceipt(s.id);
    if (!receipt) return { payment: 'awaiting_webhook', delivery: 'not_sent' };
    requireValue(receipt.product === rule.id);
    if (receipt.state === 'revoked') return { payment: 'revoked', delivery: 'stopped' };
    requireValue(['pending', 'sent'].includes(receipt.state));
    // Report the method actually charged, not the methods offered at checkout.
    const charge = await get('charges/' + id(receipt.charge, 'ch_'));
    const refunded = charge.amount_refunded;
    requireValue(charge.id === receipt.charge && charge.paid === true && charge.captured === true &&
      charge.currency === rule.currency && charge.amount === rule.amount && charge.amount_captured === rule.amount &&
      Number.isSafeInteger(refunded) && refunded >= 0 && refunded <= rule.amount);
    if (charge.refunded || refunded === rule.amount) return { payment:'refunded', delivery:'stopped' };
    const details = charge.payment_method_details;
    const method = details?.type === 'card' ? details.card?.wallet?.type || 'card' : details?.type;
    return { payment: refunded ? 'partially_refunded' : 'verified', product: rule.id,
      delivery: receipt.state, currency: rule.currency, netAmount: rule.amount - refunded,
      method: method || 'unknown' };
  }

  async function listAll(path) {
    const rows = [];
    for (let page = 0, after = ''; page < 5; page++) {
      const list = await get(path + 'limit=100' + (after && '&starting_after=' + after));
      requireValue(Array.isArray(list.data) && list.data.every(x => x.livemode === live), 502, 'Stripe lookup failed.');
      rows.push(...list.data);
      if (!list.has_more) return { rows, complete: true };
      after = id(list.data.at(-1)?.id, '');
    }
    return { rows, complete: false };
  }

  // Money taken for Trendy, straight from Stripe. Only checkouts this server started count: the account may hold other payments.
  async function sales() {
    ready();
    const [checkouts, charges] = await Promise.all([listAll('checkout/sessions?status=complete&'), listAll('charges?')]);
    const known = Object.keys(CHECKOUT_PRODUCTS);
    const sessions = checkouts.rows.filter(s => s.payment_status === 'paid' && known.includes(s.metadata?.plan_id || s.metadata?.pack_id));
    const seen = new Set();
    const payments = [];
    for (const c of charges.rows.filter(c => c.paid === true && c.status === 'succeeded').sort((a, b) => a.created - b.created)) {
      const s = sessions.find(s => s.mode === 'subscription' ? c.invoice && c.customer && c.customer === s.customer : c.payment_intent && c.payment_intent === s.payment_intent);
      if (!s) continue;
      payments.push({ session: s.id, ref: s.subscription || s.id, product: s.metadata.plan_id || s.metadata.pack_id,
        email: s.customer_details?.email || '', name: s.customer_details?.name || '',
        telegram: s.custom_fields?.find(f => f.key === 'telegram')?.text?.value || '',
        method: (d => d?.type === 'card' ? d.card?.wallet?.type || 'card' : d?.type || '')(c.payment_method_details), paidAt: new Date(c.created * 1000).toISOString(), currency: c.currency,
        amount: c.amount, refunded: c.amount_refunded || 0, disputed: c.disputed === true, renewal: seen.has(s.id) });
      seen.add(s.id);
    }
    return { payments: payments.reverse(), complete: checkouts.complete && charges.complete };
  }
  return { status, webhook, startCheckout, paymentStatus, sales };
}
