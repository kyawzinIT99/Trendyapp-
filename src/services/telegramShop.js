// A direct Telegram link can open the shop through the bot's existing Studio URL.
// Only forward launch data in the fragment, never VIP codes or unrelated query values.
export function telegramShopTarget({ search, hash }) {
  const query = new URLSearchParams(search);
  const fragment = new URLSearchParams(hash.slice(1));
  const launch = query.get('tgWebAppStartParam') || fragment.get('tgWebAppStartParam');
  if (launch !== 'bookshop') return null;
  const reserved = ['admin', 'draw', 'book', 'paint', 'theme', 'scene', 'view', 'session_id', 'code', 'vip'];
  if (reserved.some(key => query.has(key))) return null;
  if (hash && !hash.startsWith('#tgWebApp')) return null;
  return '../' + hash;
}
