// n8n Code node "Prepare messages". The server only calls this after Stripe has confirmed the payment.
const raw = $input.first().json;
const b = raw.body && typeof raw.body === 'object' ? raw.body : raw;
const products = {
  'club-monthly': ['Trendy Club VIP, monthly', 'club'],
  'club-yearly': ['Trendy Club VIP, yearly', 'club'],
  'cozy-cute-bold-easy': ['Cozy & Cute Bold & Easy Pack', 'pack'],
  'shop-school-commercial-pack': ['Shop & School Commercial Print License', 'pack'],
  'world-lanterns': ['Lanterns on the Ping', 'book'],
  'world-bagan': ['Balloons over Bagan', 'book'],
  'world-fuji': ['Next Stop, Fuji', 'book'],
  'world-reef': ['Reef in Bloom', 'book'],
  'world-moon': ['Goodnight, Moon Pip', 'book'],
  'world-penguins': ['Penguins on Ice', 'book'],
  'world-safari': ['Giraffes at Sunrise', 'book'],
  'world-pyramids': ['Camels and Pyramids', 'book'],
  'world-paris': ['Cupcakes in Paris', 'book'],
  'world-rainforest': ['Toucan Treetops', 'book'],
  'world-dinosaurs': ['Dinosaur Valley', 'book'],
  'world-dragons': ['The Dragon Castle', 'book'],
  'world-pandas': ['Pandas in the Bamboo', 'book'],
  'world-tulips': ['Tulips and Windmills', 'book'],
  'world-peacocks': ['Peacocks in Jaipur', 'book'],
  'world-unicorns': ['Unicorn Island', 'book'],
  'world-mermaids': ['Mermaids of Palawan', 'book'],
  'world-koalas': ['Koalas Down Under', 'book'],
  'world-cats': ['Cats of Istanbul', 'book'],
  'world-alps': ['The Mountain Train', 'book'],
  'world-llamas': ['Llamas of Peru', 'book'],
  'world-reindeer': ['Reindeer Lights', 'book'],
  'world-axolotls': ['Axolotl Fiesta', 'book'],
  'world-lemurs': ['Lemur Island', 'book'],
  'world-kiwis': ['Kiwis on Tour', 'book'],
  'world-capybaras': ['Capybara Spa Day', 'book'],
  'world-hedgehogs': ['Hedgehog Wood', 'book'],
  'world-otters': ['Otter Bay', 'book'],
  'world-sloths': ['The Slow Sloth Club', 'book'],
  'world-redpandas': ['Red Panda Peak', 'book'],
};
const text = v => typeof v === 'string' ? v.trim() : '';
const esc = v => String(v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const email = text(b.email), code = text(b.code), key = text(b.idempotencyKey), currency = text(b.currency).toLowerCase();
const [name, kind] = Object.hasOwn(products, b.product) ? products[b.product] : [];
const until = text(b.until).slice(0, 10);
const valid = Boolean(name) && email.length <= 254 && /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) &&
  (kind === 'club' ? /^CLUB-[A-Z0-9]{4}-[A-Z0-9]{4}$/ : /^TRN-[A-Z0-9]{4}-[A-Z0-9]{4}$/).test(code) &&
  /^cs_(test|live)_[A-Za-z0-9_]{4,160}$/.test(key) && Number.isSafeInteger(b.amount) && b.amount > 0 &&
  /^(thb|usd|aud)$/.test(currency) && typeof b.test === 'boolean' && b.test === key.startsWith('cs_test_') &&
  (kind !== 'club' || /^\d{4}-\d\d-\d\d$/.test(until));
if (!valid) return [{ json: { valid: false, duplicate: false } }];

const sent = $getWorkflowStaticData('global').sent || {};
const price = (b.amount / 100).toFixed(2).replace(/\.00$/, '') + ' ' + currency.toUpperCase();
const tag = b.test ? '[TEST] ' : '';
const link = kind === 'club' ? 'https://trendyshop.app/coloring/?vip=' + code + '#packs'
  : kind === 'pack' ? 'https://trendyshop.app/coloring/#packs' : 'https://trendyshop.app/';
const how = kind === 'club'
  ? 'On the iPhone or Android app, tap <strong>VIP</strong>, then <strong>Enter Code</strong>. Your VIP renews on <strong>' + until + '</strong> unless cancelled.'
  : 'Open the link, choose <strong>' + (kind === 'pack' ? 'Enter Code' : 'Redeem code') + '</strong>, then save your PDF. Keep this email: you need the code to download again.';
return [{ json: {
  valid: true, duplicate: Object.hasOwn(sent, key), key, email,
  subject: tag + 'Your Trendy code: ' + name,
  html: '<div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#122624">' +
    (b.test ? '<p style="background:#fff3cd;padding:10px;border-radius:8px"><strong>Test only.</strong> No real money was charged.</p>' : '') +
    '<h2 style="color:#096b50;margin:0 0 12px">Thank you for your payment</h2>' +
    '<p>' + esc(name) + '<br>Paid: <strong>' + esc(price) + '</strong></p><p>Your code:</p>' +
    '<div style="background:#0d2b26;color:#f3c86d;padding:18px;border-radius:14px;text-align:center;font-size:24px;font-weight:800;letter-spacing:2px">' + esc(code) + '</div>' +
    '<p style="text-align:center;margin:18px 0"><a href="' + esc(link) + '" style="display:inline-block;background:#096b50;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700">Open Trendy</a></p>' +
    '<p style="font-size:14px;color:#4b635e">' + how + '</p><p style="font-size:14px;color:#4b635e">' + (kind === 'club' ? 'Need help, or want to cancel? Reply to this email.' : 'Need help? Reply to this email.') + '</p></div>',
  // The code is left out on purpose: Find Members on the admin page can look it up.
  telegram: '✅ <b>' + tag + 'CUSTOMER HAS PAID</b>\n\n💰 ' + esc(price) + '\n🏷️ ' + esc(name) + '\n👤 ' + esc(email) +
    (kind === 'club' ? '\n📅 Renews ' + until : '') + '\n📧 Code emailed automatically. Nothing for you to do.',
} }];
