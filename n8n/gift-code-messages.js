// n8n Code node "Prepare gift email". The server only calls this for an active code that was not paid through Stripe.
const raw = $input.first().json;
const b = raw.body && typeof raw.body === 'object' ? raw.body : raw;
const text = v => typeof v === 'string' ? v.trim() : '';
const esc = v => String(v).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const email = text(b.email), code = text(b.code), key = text(b.idempotencyKey), until = text(b.until).slice(0, 10), name = text(b.name).slice(0, 80);
const valid = email.length <= 254 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email) &&
  /^CLUB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code) && /^gift_[A-Za-z0-9_-]{4,160}$/.test(key) &&
  /^\d{4}-\d\d-\d\d$/.test(until) && Number.isSafeInteger(b.devices) && b.devices > 0;
if (!valid) return [{ json: { valid: false } }];
const link = 'https://trendyshop.app/coloring/?vip=' + code + '#packs';
return [{ json: {
  valid: true, key, email,
  subject: 'Your free Trendy Club VIP code',
  html: '<div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#122624">' +
    '<h2 style="color:#096b50;margin:0 0 12px">A gift from Trendy Studio</h2>' +
    '<p>Hello' + (name ? ' ' + esc(name) : '') + ',<br>Here is your free Trendy Club VIP. You have nothing to pay.</p>' +
    '<p>Your code:</p>' +
    '<div style="background:#0d2b26;color:#f3c86d;padding:18px;border-radius:14px;text-align:center;font-size:24px;font-weight:800;letter-spacing:2px">' + esc(code) + '</div>' +
    '<p style="text-align:center;margin:18px 0"><a href="' + esc(link) + '" style="display:inline-block;background:#096b50;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700">Open my VIP</a></p>' +
    '<p style="font-size:14px;color:#4b635e">It works until <strong>' + esc(until) + '</strong>, on up to ' + b.devices + ' devices. It then stops by itself.</p>' +
    '<p style="font-size:14px;color:#4b635e">On the iPhone or Android app, tap <strong>VIP</strong>, then <strong>Enter Code</strong>. Keep this email: you may need the code again.</p>' +
    '<p style="font-size:14px;color:#4b635e">Need help? Reply to this email.</p></div>',
} }];
