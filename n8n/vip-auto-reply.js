// n8n Code node "Check limits". Anyone can type any address into Register Email, so:
// one reply per address per 24 hours, a daily maximum, and nothing the visitor typed appears in the email.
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
if (Object.hasOwn(recent, key) || Object.keys(recent).length >= MAX_PER_DAY) {
  data.replied = recent;
  return [];
}
recent[key] = now;
data.replied = recent;

const link = 'https://trendyshop.app/coloring/#packs';
const button = text => '<p style="text-align:center;margin:18px 0"><a href="' + link + '" style="display:inline-block;background:#096b50;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700">' + text + '</a></p>';
return [{ json: {
  email,
  subject: 'How to get Trendy Club VIP',
  html: '<div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#122624;line-height:1.6">' +
    '<h2 style="color:#096b50;margin:0 0 12px">Thank you for asking about Trendy Club VIP</h2>' +
    '<p><strong>149 THB a month</strong> or <strong>1,190 THB a year</strong>. It renews automatically until you cancel.</p>' +
    '<ol><li>Open trendyshop.app and tap <strong>Buy</strong>.</li><li>Pay by card. Your code will arrive by email.</li>' +
    '<li>Open the Trendy app, tap <strong>VIP</strong>, then <strong>Enter Code</strong>.</li></ol>' + button('See VIP plans') +
    '<hr style="border:0;border-top:1px solid #dfe8e5;margin:22px 0">' +
    '<h2 style="color:#096b50;margin:0 0 12px">Trendy Club VIP အကြောင်း မေးမြန်းသည့်အတွက် ကျေးဇူးတင်ပါသည်</h2>' +
    '<p><strong>တစ်လ 149 THB</strong> သို့မဟုတ် <strong>တစ်နှစ် 1,190 THB</strong>။ မပယ်ဖျက်မချင်း အလိုအလျောက် သက်တမ်းတိုးပါသည်။</p>' +
    '<ol><li>trendyshop.app ကိုဖွင့်ပြီး <strong>ဝယ်မည်</strong> ကိုနှိပ်ပါ။</li><li>ကတ်ဖြင့် ပေးချေပါ။ ကုဒ်ကို အီးမေးလ်ဖြင့် ရရှိပါမည်။</li>' +
    '<li>Trendy app တွင် <strong>VIP</strong> ကိုနှိပ်ပြီး ကုဒ်ထည့်ပါ။</li></ol>' + button('VIP အစီအစဉ်များ ကြည့်ရန်') +
    '<p style="font-size:13px;color:#4b635e">For parents and guardians. You got this email because this address was entered in Trendy. If that was not you, please ignore it. Questions? Reply to this email.</p></div>',
} }];
