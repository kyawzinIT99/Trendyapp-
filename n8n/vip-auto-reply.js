// n8n Code node "Check limits". Anyone can type any address into Register Email, so:
// one reply per address and choice per 24 hours, a daily maximum, and nothing the visitor typed appears in the email.
const DAY = 86400000, MAX_PER_DAY = 30;
const raw = $input.first().json;
const email = typeof raw.buyerEmail === 'string' ? raw.buyerEmail.trim().toLowerCase() : '';
if (email.length > 254 || !/^[^\s@,;:<>()"\\]+@[^\s@,;:<>()"\\]+\.[^\s@,;:<>()"\\]+$/.test(email)) return [];

// Keeps a short fingerprint for 24 hours, not the address itself.
let a = 0xdeadbeef, b = 0x41c6ce57;
for (const ch of email) {
  const c = ch.codePointAt(0);
  a = Math.imul(a ^ c, 2654435761);
  b = Math.imul(b ^ c, 1597334677);
}
const key = (a >>> 0).toString(36) + (b >>> 0).toString(36);

const data = $getWorkflowStaticData('global');
const now = Date.now();
const recent = Object.fromEntries(Object.entries(data.replied || {}).filter(([, at]) => at > now - DAY));
data.replied = recent;
// Only the choice from our own list changes the email: books first, or VIP first.
const interest = ['vip', 'book', 'question'].includes(raw.interest) ? raw.interest : '';
// Older apps send no choice and get the VIP email, so they share its turn.
const turn = key + ':' + (interest || 'vip');
// The caller tells the owner and the visitor why no email went out.
if (Object.hasOwn(recent, turn)) return [{ json: { skipped: 'repeat' } }];
if (Object.keys(recent).length >= MAX_PER_DAY) return [{ json: { skipped: 'full' } }];
recent[turn] = now;
const button = (link, text) => '<p style="text-align:center;margin:18px 0"><a href="' + link + '" style="display:inline-block;background:#096b50;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700">' + text + '</a></p>';
const shop = 'https://trendyshop.app/', club = 'https://trendyshop.app/coloring/#packs';
const h = text => '<h3 style="color:#096b50;margin:18px 0 6px">' + text + '</h3>';
// The New Year sale price ends by itself, at the same moment as on the website (src/shop/products.js).
const onSale = now < Date.parse('2027-01-02T17:00:00Z');
const parts = {
  en: {
    book: h('Printable books') +
      '<p><strong>Pip’s World books: ' + (onSale ? 'US$1 each until 2 January 2027 (New Year sale, normally US$2).' : 'US$2 each.') + '</strong> 24 or 32 pages to colour, draw and solve, as A4 and A5 PDF files to print at home. You pay once.</p>' +
      '<ol><li>Open trendyshop.app, choose a book and tap <strong>Buy</strong>.</li><li>Pay by card. Your book code will arrive by email.</li>' +
      '<li>Tap <strong>Redeem code</strong> on the website, or <strong>Have code?</strong> in the Trendy app.</li></ol>' + button(shop, 'See the books'),
    vip: h('Trendy Club VIP') +
      '<p><strong>US$10 a month</strong> or <strong>US$35 a year</strong>. It renews automatically until you cancel.</p>' +
      '<ol><li>Open the VIP plans below and tap <strong>Buy</strong>.</li><li>Pay by card. Your code will arrive by email.</li>' +
      '<li>Open the Trendy app, tap <strong>VIP</strong>, then <strong>Enter Code</strong>.</li></ol>' + button(club, 'See VIP plans'),
  },
  my: {
    book: h('ပုံနှိပ်နိုင်သော စာအုပ်များ') +
      '<p><strong>Pip’s World စာအုပ် တစ်အုပ် ' + (onSale ? 'US$1 (နှစ်သစ်ကူး အထူးဈေး၊ ၂၀၂၇ ဇန်နဝါရီ ၂ ရက်အထိ၊ ပုံမှန် US$2)။' : 'US$2။') + '</strong> ၂၄ မျက်နှာ၊ အိမ်တွင် ပုံနှိပ်ရန် A4 နှင့် A5 PDF။ တစ်ကြိမ်သာ ပေးချေရပါသည်။</p>' +
      '<ol><li>trendyshop.app ကိုဖွင့်ပြီး စာအုပ်ရွေးကာ <strong>ဝယ်မည်</strong> ကိုနှိပ်ပါ။</li><li>ကတ်ဖြင့် ပေးချေပါ။ ကုဒ်ကို အီးမေးလ်ဖြင့် ရရှိပါမည်။</li>' +
      '<li>ဝဘ်ဆိုက် သို့မဟုတ် Trendy app တွင် စာအုပ်ကုဒ်ကို ထည့်ပါ။</li></ol>' + button(shop, 'စာအုပ်များ ကြည့်ရန်'),
    vip: h('Trendy Club VIP') +
      '<p><strong>တစ်လ US$10</strong> သို့မဟုတ် <strong>တစ်နှစ် US$35</strong>။ မပယ်ဖျက်မချင်း အလိုအလျောက် သက်တမ်းတိုးပါသည်။</p>' +
      '<ol><li>အောက်ပါ VIP အစီအစဉ်များကိုဖွင့်ပြီး <strong>ဝယ်မည်</strong> ကိုနှိပ်ပါ။</li><li>ကတ်ဖြင့် ပေးချေပါ။ ကုဒ်ကို အီးမေးလ်ဖြင့် ရရှိပါမည်။</li>' +
      '<li>Trendy app တွင် <strong>VIP</strong> ကိုနှိပ်ပြီး ကုဒ်ထည့်ပါ။</li></ol>' + button(club, 'VIP အစီအစဉ်များ ကြည့်ရန်'),
  },
};
const order = lang => interest === 'book' ? parts[lang].book + parts[lang].vip : parts[lang].vip + parts[lang].book;
const asked = interest === 'question';
// English for everyone. Burmese is added only when the customer was using Trendy in Burmese.
const burmese = raw.lang === 'my';
return [{ json: {
  email,
  subject: interest === 'book' ? 'How to get your Trendy book' : asked ? 'We received your question' : 'How to get Trendy Club VIP or a book',
  html: '<div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#122624;line-height:1.6">' +
    '<h2 style="color:#096b50;margin:0 0 12px">Thank you for writing to Trendy</h2>' +
    (asked ? '<p>We received your question, and our owner can see it. You can also reply to this email.</p>' : '') + order('en') +
    (burmese ? '<hr style="border:0;border-top:1px solid #dfe8e5;margin:22px 0">' +
    '<h2 style="color:#096b50;margin:0 0 12px">Trendy ကို ဆက်သွယ်သည့်အတွက် ကျေးဇူးတင်ပါသည်</h2>' +
    (asked ? '<p>သင့်မေးခွန်းကို လက်ခံရရှိပါပြီ။ ဤအီးမေးလ်ကိုလည်း ပြန်စာ ပို့နိုင်ပါသည်။</p>' : '') + order('my') : '') +
    '<p style="font-size:13px;color:#4b635e">For parents and guardians. You got this email because this address was entered in Trendy. If that was not you, please ignore it. Questions? Reply to this email.</p></div>',
} }];
