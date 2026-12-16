/**
 * Trendy Marketplace Support & Seller Assistant Bot.
 *
 * Strict Guardrails:
 * 1. Website-only scope: answers ONLY questions about Trendy Marketplace,
 *    the signed-in user's account name, their items, and storefront products.
 * 2. Strict Privacy & Security Block: NEVER reveals internal backend settings,
 *    webhooks, API keys, tokens, admin configs, or the store owner's personal info.
 * 3. Max 300 characters per message (blocks large text / spam pastes).
 * 4. Blocks URLs / external links (http://, https://, www., domain links).
 * 5. Blocks PNG / image / file uploads or data-URI payloads.
 */

import { formatItemPrice } from './currency.js';

export const BOT_MAX_CHARS = 300;

const URL_PATTERN = /(?:https?:\/\/|www\.|[a-z0-9-]+\.(?:com|net|org|io|co|au|th|mm|me|app|dev|xyz)(?:\/|\b))/i;
const FILE_OR_IMAGE_PATTERN = /(?:data:image\/|\.(?:png|jpe?g|gif|webp|svg|bmp|pdf|zip|exe|docx?|xlsx?)\b)/i;

// Strictly blocks any attempt to probe internal settings, credentials, or owner personal info
const CONFIDENTIAL_PATTERN =
  /(n8n|webhook|api\s*key|secret|token|\.env|backend\s*setting|admin\s*setting|system\s*setting|server\s*config|database|spreadsheet|google\s*sheet|sheet\s*id|credential|password\s*hash|kyaw\s*zin|kyawzin|owner\s*email|owner\s*phone|owner\s*address|owner\s*bank|personal\s*info|private\s*info|who\s*is\s*the\s*owner|owner'?s\s*personal|bank\s*number|visa)/i;

const WEBSITE_KEYWORDS = [
  'trendy', 'order', 'orders', 'buy', 'buyer', 'shop', 'shopper', 'cart', 'bag', 'checkout',
  'track', 'tracking', 'courier', 'delivery', 'deliver', 'shipping', 'ship', 'parcel', 'post',
  'auspost', 'australia', 'thailand', 'myanmar', 'startrack', 'sendle', 'dhl', 'kerry', 'flash',
  'dispatch', 'seller', 'owner', 'admin', 'panel', 'center', 'csv', 'bulk', 'upload', 'template',
  'export', 'column', 'columns', 'category', 'categories', 'restricted', 'product', 'products',
  'item', 'items', 'photo', 'video', 'stock', 'price', 'currency', 'aud', 'thb', 'mmk', 'usd',
  'voucher', 'promo', 'code', 'discount', 'freeship', 'trendy10', 'save20k',
  'pay', 'payment', 'stripe', 'telegram', 'mpu', 'card',
  'sign', 'login', 'log in', 'register', 'password', 'otp', 'email', 'mobile', 'phone', 'account', 'name', 'logout', 'sign out',
  'review', 'rating', 'return', 'refund', 'variant', 'size', 'color', 'wishlist', 'saved', 'favorite',
  'birthday', 'card', 'မွေးနေ့', 'coloring', 'colouring', 'ဆေးရောင်ခြယ်',
  'help', 'problem', 'issue', 'error', 'fail', 'failed', 'how', 'where', 'why', 'what', 'my', 'hi', 'hello',
];

export const CUSTOMER_QUICK_QUESTIONS = [
  'What products are available right now?',
  'How do I track my Australia or Thailand order?',
  'Which voucher codes can I use at checkout?',
  'How do I sign in, register, or reset password?',
  'Share feedback or report an issue',
];

export const SELLER_QUICK_QUESTIONS = [
  'Show my account name and my listed items',
  'What are the required Bulk CSV columns and rules?',
  'Why did my Bulk CSV upload show a Seller Reminder?',
  'How do I enter a courier tracking number in My Dispatch?',
  'How do I add a short product preview video?',
];

export function validateBotInput(rawText) {
  const text = String(rawText || '').trim();
  if (!text) {
    return { ok: false, reason: 'Please type a short question about Trendy Marketplace.' };
  }
  if (text.length > BOT_MAX_CHARS) {
    return {
      ok: false,
      reason: `Message too long (${text.length}/${BOT_MAX_CHARS} chars). Large text pastes are restricted — please keep your question under ${BOT_MAX_CHARS} characters.`,
    };
  }
  if (FILE_OR_IMAGE_PATTERN.test(text)) {
    return {
      ok: false,
      reason: 'PNG, image, and file uploads are disabled in this support bot. Please describe your Trendy website question in short text only.',
    };
  }
  if (URL_PATTERN.test(text)) {
    return {
      ok: false,
      reason: 'External URLs and links are restricted in this support bot. Please ask your Trendy website question without pasting links.',
    };
  }
  if (CONFIDENTIAL_PATTERN.test(text)) {
    return {
      ok: false,
      reason: 'Restricted: For privacy and security, I cannot discuss internal website settings, backend configurations, or personal owner information. I can only help with your account name, products, orders, vouchers, and Trendy Marketplace features.',
    };
  }
  return { ok: true, text };
}

function summarizeItemsForUser(context, mode) {
  const name = context?.userName ? context.userName : 'Guest';
  const list = mode === 'seller'
    ? (Array.isArray(context?.sellerItems) ? context.sellerItems : [])
    : (Array.isArray(context?.catalogItems) ? context.catalogItems : []);

  if (mode === 'seller') {
    if (list.length === 0) {
      return `Account: ${name}\nYou currently have 0 listed products in your shop. Use "Add New Item" or "Bulk CSV" in your Seller Center to publish your first products!`;
    }
    const lowStock = list.filter((it) => Number(it.stock || 0) <= 5);
    const preview = list
      .slice(0, 5)
      .map((it) => `• ${it.name} — ${formatItemPrice(it, 'en')} · Stock: ${it.stock ?? 0}`)
      .join('\n');
    return [
      `Account: ${name}`,
      `Your Shop Summary: ${list.length} product${list.length === 1 ? '' : 's'} listed${lowStock.length ? ` (${lowStock.length} low stock)` : ''}.`,
      preview,
      list.length > 5 ? `...and ${list.length - 5} more in My Products.` : '',
    ].filter(Boolean).join('\n');
  }

  if (list.length === 0) {
    return `Hi ${name}! Our catalog is loading — check back in a moment to browse all 13 departments.`;
  }
  const sample = list
    .slice(0, 5)
    .map((it) => `• ${it.name} (${it.category_name}) — ${formatItemPrice(it, 'en')}`)
    .join('\n');
  return [
    `Hi ${name}! Trendy currently has ${list.length} active products across 13 departments, including:`,
    sample,
    'Use the top search bar or category chips to filter, or ask me about any product name!',
  ].join('\n');
}

function searchCatalogAnswer(query, context) {
  const catalog = Array.isArray(context?.catalogItems) ? context.catalogItems : [];
  if (catalog.length === 0) return null;
  const words = query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => {
      const hasUnicode = /[^\u0020-\u007E]/.test(w);
      if (hasUnicode) return w.length >= 2;
      return w.length >= 3 && !['what', 'price', 'have', 'find', 'show', 'item', 'items', 'product', 'products', 'about', 'does', 'cost', 'much', 'with', 'from', 'your', 'this', 'that'].includes(w);
    });
  if (words.length === 0) return null;

  const matches = catalog.filter((it) => {
    const hay = `${it.name || ''} ${it.category_name || ''} ${it.category_slug || ''} ${it.description || ''} ${it.badge || ''}`.toLowerCase();
    return words.some((w) => hay.includes(w));
  });
  if (matches.length === 0) return null;

  const lines = matches
    .slice(0, 4)
    .map((it) => `• ${it.name} — ${formatItemPrice(it, 'en')} · ${it.stock > 0 ? `In Stock (${it.stock})` : 'Out of Stock'}`);
  return [
    `Found ${matches.length} matching item${matches.length === 1 ? '' : 's'} on Trendy:`,
    ...lines,
    'Tap any item card on the storefront to choose variants, view reviews, or add to your bag.',
  ].join('\n');
}

const KNOWLEDGE_BASE = [
  {
    id: 'account_and_items',
    match: /(my account|my name|who am i|my items|my products|my shop|how many items|list my|what products|available right now)/i,
    answer: (mode, ctx) => summarizeItemsForUser(ctx, mode),
  },
  {
    id: 'bulk_csv',
    match: /(csv|bulk|spreadsheet|excel|template|column|restricted|reminder)/i,
    answer: () =>
      [
        'Bulk CSV Upload Guide (Seller Center → Bulk CSV):',
        '1. Required columns: name, category, price, stock, image_url, description (optional: currency, original_price, badge). Max 100 items per file.',
        '2. Currencies: Use AUD, THB, USD, or MMK (in the currency column or A$, ฿, $ prefix — defaults to AUD).',
        '3. Approved categories: hardware, phones, laptops, fashion, shoes, beauty, home, kitchen, health, sports, baby, groceries, automotive, pet, wearables, ai, digital.',
        '4. If a Seller Reminder appears: fix the listed row numbers (short description < 10 chars, unapproved category, invalid photo path, or restricted items) — Publish unlocks automatically once all rows pass.',
      ].join('\n'),
  },
  {
    id: 'dispatch_tracking_seller',
    match: /(dispatch|my dispatch|tracking number|auspost|startrack|sendle|dhl|kerry|flash|booked|picked up|in transit|delivered|track)/i,
    answer: (mode) =>
      mode === 'seller'
        ? [
            'Seller Dispatch Guide (Seller Center → My Dispatch):',
            '1. Australia & Thailand buyer orders for your sold items appear automatically in My Dispatch showing the buyer\'s chosen courier.',
            '2. Tap "Book on [Courier] ↗" to book/print a label on the courier site, pack the parcel, and hand it to the courier.',
            '3. Pick the status (Picked Up / In Transit / Delivered), paste the official courier tracking number (e.g., AP123456789AU), and tap Update.',
            '4. The buyer\'s Orders tab updates live. Other sellers can never see or edit your orders.',
          ].join('\n')
        : [
            'Live Order Tracking Guide (Orders Tab):',
            '1. Open the Orders tab at the bottom of the app to view your placed orders.',
            '2. Australia & Thailand orders move through: Booked → Picked Up → In Transit → Delivered.',
            '3. Once the seller hands your parcel to your chosen courier (Australia Post, StarTrack, Sendle, DHL, Kerry, Flash) and enters the tracking number, tap "Open carrier trail" for live scans.',
            '4. Myanmar orders update directly through our store order tracker.',
          ].join('\n'),
  },
  {
    id: 'vouchers',
    match: /(voucher|promo|discount|freeship|trendy10|save20k|coupon|free shipping)/i,
    answer: () =>
      [
        'Active Trendy Vouchers (Apply in Checkout):',
        '• TRENDY10 — 10% off storewide (no minimum spend).',
        '• FREESHIP — Free courier delivery (minimum spend ~A$67 / 100,000 MMK).',
        '• SAVE20K — 20,000 MMK (~A$13) off (minimum spend ~A$100 / 150,000 MMK).',
        'Tip: Tap any voucher pill directly inside Checkout to apply or remove it in one tap.',
      ].join('\n'),
  },
  {
    id: 'payments',
    match: /(pay|payment|stripe|telegram pay|mpu|card|invoice|declined|payid|promptpay|transfer)/i,
    answer: () =>
      [
        'Payments & Currencies on Trendy:',
        '• Direct Buyer ↔ Seller Settlement: Buyers and sellers arrange payment directly (PayID / Bank Transfer in Australia, PromptPay in Thailand, or Cash on Delivery).',
        '• Non-Custodial Marketplace: Trendy does not hold funds, act as a financial intermediary, or store raw bank account numbers.',
        '• Supported display currencies: AUD (Australia), THB (Thailand), and MMK (Myanmar). Once payment is confirmed between buyer and seller, the seller ships and enters live courier tracking.',
      ].join('\n'),
  },
  {
    id: 'account_auth',
    match: /(sign in|login|log in|register|password|otp|code|sign out|logout|forgot)/i,
    answer: () =>
      [
        'Account Sign In & Security:',
        '• Sign In: Enter your registered Email or Mobile number + Password (instant, no email code needed).',
        '• Register: New accounts verify once with a 6-digit email code and set a password.',
        '• Forgot Password: Tap "Forgot password?" on the Sign In screen to verify your email and set a new password.',
        '• Sign Out: Tap Sign Out in the header or Seller Center to return cleanly to the Home storefront.',
      ].join('\n'),
  },
  {
    id: 'seller_isolation',
    match: /(other seller|privacy|permission|who can see|isolate|own items)/i,
    answer: () =>
      [
        'Multi-Seller Privacy & Isolation:',
        '• Each seller has their own Seller Center (My Products, Add New Item, Bulk CSV, My Dispatch, Help Bot).',
        '• Products: You can only edit prices, photos, videos, or delete items belonging to your account.',
        '• Dispatch: You can only view and update courier tracking for orders containing your own sold items.',
      ].join('\n'),
  },
  {
    id: 'media_video',
    match: /(video|photo|preview|duration|replay)/i,
    answer: () =>
      [
        'Product Photos & Timed Preview Videos:',
        '• In Seller Center → My Products or Add New Item, upload product photos and an optional short video (max 15 MB).',
        '• Choose a preview duration (5s, 10s, 15s, or 20s) so shoppers can tap "Watch Preview" on the product page before buying.',
      ].join('\n'),
  },
  {
    id: 'checkout_cart',
    match: /(checkout|cart|bag|order|buy|address|state|suburb|variant|size|color|review|rating|return|refund)/i,
    answer: () =>
      [
        'Shopping, Checkout & Reviews:',
        '1. Open any product to pick its SKU variant (size/color/pack), view the Seller Store badge, and read or post Customer Ratings & Reviews.',
        '2. Your Cart groups items by Seller Store and tracks your FREESHIP progress.',
        '3. At Checkout, choose your country (Australia, Thailand, or Myanmar), enter your delivery address, pick your courier, apply a voucher, and confirm your order.',
      ].join('\n'),
  },
  {
    id: 'coloring_book',
    match: /(?:colou?ring(?:\s+(?:book|page|pdf|studio))?|ဆေးရောင်ခြယ်)/iu,
    answer: () =>
      [
        'Trendy Coloring Book Studio (Menu → Coloring Book, or trendyshop.app/coloring/):',
        '• Personalize a 10-page printable A4 / US Letter coloring book with your child’s name, Burmese/English words, and tracing lines.',
        '• Free 2-page PDF sample & full book ready right on your phone — no login needed.',
        '',
        'ဆေးရောင်ခြယ်စာအုပ် (Menu → Coloring Book):',
        '• ကလေးနာမည်နှင့် မြန်မာ / အင်္ဂလိပ် ပုံဆွဲ + စာရေးလေ့ကျင့် ၁၀ မျက်နှာ A4 PDF စာအုပ်ကို ဖုန်းထဲမှာပဲ ချက်ချင်း ဖန်တီးနိုင်ပါတယ်။',
      ].join('\n'),
  },
  {
    id: 'birthday_studio',
    match: /(?:birthday(?:\s+(?:studio|card|video))?|မွေးနေ့)/iu,
    answer: () =>
      [
        'Trendy Birthday Studio (Menu → Birthday Studio, or trendyshop.app/birthday/):',
        '• Create a personalised 30-second Space Birthday video card (MP4) or free PNG in Burmese, English, or both.',
        '• Runs directly on your device — no account, payment, or uploads needed.',
        '',
        'မွေးနေ့ ဗီဒီယိုကတ် (Menu → Birthday Studio):',
        '• မြန်မာ / အင်္ဂလိပ် ၃၀ စက္ကန့် မွေးနေ့ ဗီဒီယိုကတ်နှင့် အခမဲ့ PNG ကို ဖုန်းထဲမှာပဲ ချက်ချင်း ဖန်တီးနိုင်ပါတယ်။',
      ].join('\n'),
  },
  {
    id: 'greeting',
    match: /^(?:hi|hello|hey|help|support|start)(?:\b|$)|^(?:မင်္ဂလာပါ|ဟယ်လို|ကူညီပါ|สวัสดี|ช่วยด้วย)(?:\s|$|[!.,?။])/iu,
    answer: (mode, ctx) => {
      const greetingName = ctx?.userName ? ` ${ctx.userName}` : '';
      return mode === 'seller'
        ? `Hello${greetingName}! I am your Trendy Seller Assistant. Ask me about your listed items, Bulk CSV rules, My Dispatch tracking, or product photos/videos (text only, max 300 chars, no links or PNGs).`
        : `Hello${greetingName}! I am the Trendy Support Bot. Ask me about our products, placing orders, courier tracking, vouchers, or your account (text only, max 300 chars, no links or PNGs).`;
    },
  },
];

export function replyToBotMessage(rawText, mode = 'customer', context = {}) {
  const check = validateBotInput(rawText);
  if (!check.ok) {
    return { rejected: true, text: check.reason };
  }

  for (const entry of KNOWLEDGE_BASE) {
    if (entry.match.test(check.text)) {
      return { rejected: false, text: entry.answer(mode, context) };
    }
  }

  // Try matching a specific product in the live storefront catalog
  const catalogMatch = searchCatalogAnswer(check.text, context);
  if (catalogMatch) {
    return { rejected: false, text: catalogMatch };
  }

  const lower = check.text.toLowerCase();
  const isWebsiteRelated = WEBSITE_KEYWORDS.some((kw) => lower.includes(kw));

  if (!isWebsiteRelated) {
    return {
      rejected: true,
      text: 'Restricted topic: I can only help with Trendy Marketplace questions (your account name, products, orders, courier tracking, checkout, vouchers, Bulk CSV, and My Dispatch). Outside topics, internal settings, owner personal info, links, large text, and PNG uploads are not allowed.',
    };
  }

  return {
    rejected: false,
    text:
      mode === 'seller'
        ? 'I can help with your Seller Center: your account & listed items, Bulk CSV rules & reminders, multi-currency pricing (AUD/THB/USD/MMK), My Dispatch tracking, and product photos/videos. Tap a quick question above or ask specifically!'
        : 'I can help with Trendy Storefront: searching products, placing orders, Australia/Thailand/Myanmar courier tracking, vouchers (TRENDY10, FREESHIP, SAVE20K), sign-in/register, and reviews. Tap a quick question above or ask specifically!',
  };
}
