export const gifts = [
  { id: 'stars', en: 'Star party', my: 'ကြယ်ပွဲတော်', scene: 'space', theme: 'trendy-vibes', art: 'fantasy-luna-squid' },
  { id: 'sea', en: 'Under the sea', my: 'ပင်လယ်အောက်', scene: 'ocean', theme: 'ocean', art: 'ocean-turtle' },
  { id: 'cake', en: 'Cake day', my: 'ကိတ်မုန့်နေ့', scene: 'cake', theme: 'town', art: 'town-bakery' },
  { id: 'rain', en: 'Rainy day', my: 'မိုးနေ့', scene: 'blossom', theme: 'cozy-adventure', art: 'cozy-cat-room' },
  { id: 'valley', en: 'Lanterns', my: 'မီးပုံး', scene: 'lanterns', theme: 'places-buildings', art: 'valley-lantern' },
  { id: 'cyber', en: 'Sky-Train Rescue', my: 'မိုးပျံရထား', scene: 'space', theme: 'future-worlds', art: 'future-hover-board' },
  { id: 'toys', en: 'Toy Arcade', my: 'အရုပ်ဆိုင်', scene: 'balloons', theme: 'toys-cartoons', art: 'char-plush-monster' },
  { id: 'galaxy', en: 'Starlight Quest', my: 'ကြယ်ခရီး', scene: 'fireworks', theme: 'future-worlds', art: 'char-astro-cat' },
  { id: 'dino', en: 'Dino Crystal Cave', my: 'ဒိုင်နိုဆော ဖန်ဂူ', scene: 'rainbow', theme: 'cozy-adventure', art: 'fantasy-dino-jungle' },
  { id: 'boba', en: 'Midnight Ramen', my: 'ညလယ်ခေါက်ဆွဲ', scene: 'cake', theme: 'cozy-adventure', art: 'cozy-ramen-shop' },
  { id: 'reef', en: 'Neon Reef', my: 'နီယွန် သန္တာ', scene: 'ocean', theme: 'ocean', art: 'future-holo-sub' },
  { id: 'skycafe', en: 'Cloud Cafe', my: 'တိမ်ပေါ်က ကဖေး', scene: 'pastel-clouds', theme: 'cozy-adventure', art: 'cozy-cloud-cafe' },
  { id: 'festival', en: 'Star Parade', my: 'ကြယ်စီတန်းပွဲ', scene: 'lanterns', theme: 'places-buildings', art: 'festival-lantern-parade' },
  { id: 'shiba', en: 'Skate Shiba Day', my: 'စကိတ်ရှီဘာနေ့', scene: 'balloons', theme: 'toys-cartoons', art: 'char-skate-shiba' },
  { id: 'aurora', en: 'Aurora Express', my: 'ရောင်နီမိုးပျံရထား', scene: 'golden-aurora', theme: 'future-worlds', art: 'future-crystal-train' },
  { id: 'capy', en: 'Capybara Spa', my: 'ကပီဘာရာ ရေပူစမ်း', scene: 'ocean', theme: 'toys-cartoons', art: 'char-chill-capybara' },
  { id: 'bakery', en: 'Sunny Bakery', my: 'နေသာမုန့်ဆိုင်', scene: 'cake', theme: 'town', art: 'town-bakery' },
  { id: 'dragon', en: 'Mech Dragon Skies', my: 'မိုးပျံနဂါးကမ္ဘာ', scene: 'fireworks', theme: 'future-worlds', art: 'future-mech-dragon' },
  { id: 'axolotl', en: 'Gamer Axolotl', my: 'ဂိမ်းဆော့အာဆိုလိုတယ်', scene: 'neon', theme: 'toys-cartoons', art: 'char-bubble-axolotl' },
  { id: 'panda', en: 'Boba Panda Night', my: 'ဘိုဘာပန်ဒါညခင်း', scene: 'lanterns', theme: 'cozy-adventure', art: 'cozy-boba-panda' },
];

export const sources = ['store', 'telegram', 'copy', 'share', 'print', 'story', 'seller', 'facebook', 'whatsapp'];

export function storyPath(gift, lang) {
  return '/stories/' + (lang === 'my' ? 'my' : 'en') + '/' + gift.id + '/';
}

export function publicLink(gift, lang, edition, source) {
  if (edition !== 'story') return giftLink(gift, lang, undefined, edition, source);
  const url = new URL(storyPath(gift, lang), 'https://trendyshop.app');
  if (sources.includes(source)) url.searchParams.set('via', source);
  return url.href;
}

export function giftLink(gift, lang, origin = 'https://trendyshop.app', edition = 'story', source) {
  const url = new URL('/gift/', origin);
  url.searchParams.set('theme', gift.id);
  url.searchParams.set('lang', lang === 'my' ? 'my' : 'en');
  if (edition === 'quick' || edition === 'all') url.searchParams.set('book', edition);
  if (sources.includes(source)) url.searchParams.set('via', source);
  return url.href;
}

export function telegramLink(url, lang) {
  const text = lang === 'my' ? 'အခမဲ့ မွေးနေ့ကတ်နဲ့ ဆေးရောင်ခြယ်စာအုပ်' : 'Make a free birthday card and coloring book with Trendy';
  return 'https://t.me/share/url?' + new URLSearchParams({ url, text });
}
