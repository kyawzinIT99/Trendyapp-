export const gifts = [
  { id: 'stars', en: 'Star party', my: 'ကြယ်ပွဲတော်', scene: 'space', theme: 'trendy-vibes', art: 'fantasy-luna-squid' },
  { id: 'sea', en: 'Under the sea', my: 'ပင်လယ်အောက်', scene: 'ocean', theme: 'ocean', art: 'ocean-turtle' },
  { id: 'cake', en: 'Cake day', my: 'ကိတ်မုန့်နေ့', scene: 'cake', theme: 'town', art: 'town-bakery' },
];

export function giftLink(gift, lang, origin = 'https://trendyshop.app') {
  const url = new URL('/gift/', origin);
  url.searchParams.set('theme', gift.id);
  url.searchParams.set('lang', lang === 'my' ? 'my' : 'en');
  return url.href;
}

export function telegramLink(url, lang) {
  const text = lang === 'my' ? 'အခမဲ့ မွေးနေ့ကတ်နဲ့ ဆေးရောင်ခြယ်စာအုပ်' : 'Make a free birthday card and coloring book with Trendy';
  return 'https://t.me/share/url?' + new URLSearchParams({ url, text });
}
