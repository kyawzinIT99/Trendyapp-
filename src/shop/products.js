// Display details for the shared Buy panel. The server owns the real prices and
// scripts/bookshop.test.mjs fails if these ever differ from it.
const myDigits = n => String(n).replace(/\d/g, d => '၀၁၂၃၄၅၆၇၈၉'[d]);
// New Year sale on the Pip books. It ends by itself; the server holds the same amount and end.
export const BOOK_SALE = { amount: 100, until: Date.parse('2027-01-02T17:00:00Z') };
const book = (slug, en, my, place, pages = 24) => ({
  kind: 'pack', currency: 'usd', amount: 200, sale: BOOK_SALE, en, my, image: `/shop-books/${slug}-1.jpg`,
  includesEn: [`${pages} pages to colour, draw and solve · ${place}`, 'A4 and A5 PDF', 'Home or one classroom'],
  includesMy: [`ပုံဆွဲ ဆေးခြယ်ရန် ${myDigits(pages)} မျက်နှာ`, 'A4 နှင့် A5 PDF', 'အိမ် သို့မဟုတ် စာသင်ခန်းတစ်ခန်းအတွက်'],
});
const club = {
  kind: 'club', currency: 'usd', image: '',
  includesEn: ['All VIP paintings and stories', 'All birthday themes and music', 'Renews automatically until cancelled'],
  includesMy: ['VIP ဆေးခြယ်ပုံနှင့် ပုံပြင်အားလုံး', 'မွေးနေ့ပုံစံနှင့် သီချင်းအားလုံး', 'မပယ်ဖျက်မချင်း အလိုအလျောက် သက်တမ်းတိုးသည်'],
};

export const PRODUCTS = {
  'world-lanterns': book('lanterns', 'Lanterns on the Ping', 'ပင်းမြစ်ပေါ်က မီးပုံးများ', 'Chiang Mai'),
  'world-bagan': book('bagan', 'Balloons over Bagan', 'ပုဂံပေါ်က မိုးပျံပူဖောင်းများ', 'Bagan'),
  'world-fuji': book('fuji', 'Next Stop, Fuji', 'နောက်မှတ်တိုင် ဖူဂျီ', 'Mount Fuji'),
  'world-reef': book('reef', 'Reef in Bloom', 'ရောင်စုံသန္တာကျောက်တန်း', 'Queensland'),
  'world-moon': book('moon', 'Goodnight, Moon Pip', 'လပေါ်က Pip', 'The Moon'),
  'world-penguins': book('penguins', 'Penguins on Ice', 'ရေခဲပေါ်က ပင်ဂွင်းများ', 'Antarctica'),
  'world-safari': book('safari', 'Giraffes at Sunrise', 'နေထွက်ချိန်က သစ်ကုလားအုတ်များ', 'The Mara'),
  'world-pyramids': book('pyramids', 'Camels and Pyramids', 'ကုလားအုတ်နှင့် ပိရမစ်များ', 'Giza'),
  'world-paris': book('paris', 'Cupcakes in Paris', 'ပဲရစ်က ကပ်ကိတ်များ', 'Paris'),
  'world-rainforest': book('rainforest', 'Toucan Treetops', 'သစ်ပင်ထိပ်က တူးကန်ငှက်များ', 'The Amazon'),
  'world-dinosaurs': book('dinosaurs', 'Dinosaur Valley', 'ဒိုင်နိုဆော ချိုင့်ဝှမ်း', 'Alberta'),
  'world-dragons': book('dragons', 'The Dragon Castle', 'နဂါးရဲတိုက်', 'Conwy'),
  'world-pandas': book('pandas', 'Pandas in the Bamboo', 'ဝါးတောထဲက ပန်ဒါများ', 'Sichuan'),
  'world-tulips': book('tulips', 'Tulips and Windmills', 'ကျူးလစ်ပန်းနှင့် လေရဟတ်များ', 'Lisse'),
  'world-peacocks': book('peacocks', 'Peacocks in Jaipur', 'ဂျိုင်ပူရ်က ဥဒေါင်းများ', 'Jaipur'),
  'world-unicorns': book('unicorns', 'Unicorn Island', 'ယူနီကွန်းကျွန်း', 'Isle of Skye', 32),
  'world-mermaids': book('mermaids', 'Mermaids of Palawan', 'ပလာဝမ်က ရေသူမများ', 'Palawan', 32),
  'world-koalas': book('koalas', 'Koalas Down Under', 'သြစတြေးလျက ကိုအာလာများ', 'Gum Tree Valley', 32),
  'world-cats': book('cats', 'Cats of Istanbul', 'အစ္စတန်ဘူလ်က ကြောင်လေးများ', 'Istanbul', 32),
  'world-alps': book('alps', 'The Mountain Train', 'တောင်ပေါ်ရထား', 'The Alps', 32),
  'world-llamas': book('llamas', 'Llamas of Peru', 'ပီရူးက လာမာလေးများ', 'Machu Picchu, Peru', 32),
  'world-reindeer': book('reindeer', 'Reindeer Lights', 'ဖင်လန်က သမင်လေးများ', 'Rovaniemi, Finland', 32),
  'world-axolotls': book('axolotls', 'Axolotl Fiesta', 'မက္ကဆီကို ပွဲတော်', 'Xochimilco, Mexico City', 32),
  'world-lemurs': book('lemurs', 'Lemur Island', 'မာဒါဂတ်စကာ လီမာကျွန်း', 'Morondava, Madagascar', 32),
  'world-kiwis': book('kiwis', 'Kiwis on Tour', 'ကီဝီငှက်လေးများ ခရီးသွားမယ်', 'Waitomo, New Zealand', 32),
  'world-capybaras': book('capybaras', 'Capybara Spa Day', 'ကာပီဘာရာ ရေပူစမ်း', 'The Pantanal, Brazil', 32),
  'world-hedgehogs': book('hedgehogs', 'Hedgehog Wood', 'ဖြူကောင်လေးများရဲ့ တောအုပ်', 'The New Forest, England', 32),
  'world-otters': book('otters', 'Otter Bay', 'ဖျံလေးများရဲ့ ပင်လယ်အော်', 'Vancouver Island, Canada', 32),
  'world-sloths': book('sloths', 'The Slow Sloth Club', 'ဖြည်းဖြည်းလေး စလော့ကလပ်', 'Monteverde, Costa Rica', 32),
  'world-redpandas': book('redpandas', 'Red Panda Peak', 'ပန်ဒါနီလေးများရဲ့ တောင်ထိပ်', 'The Himalaya, Nepal', 32),
  'cozy-cute-bold-easy': {
    kind: 'pack', currency: 'thb', amount: 6900, image: '/previews/cozy-cute-bold-easy-1.webp',
    en: 'Cozy & Cute Bold & Easy Pack', my: 'ချစ်စရာ Cozy & Cute ဆေးခြယ်စာအုပ်',
    includesEn: ['36 pages: a cover and 35 pictures to colour', 'A4 and A5 PDF', 'Personal use at home'],
    includesMy: ['၃၆ မျက်နှာ PDF', 'A4 နှင့် A5 PDF', 'အိမ်သုံးအတွက်သာ'],
  },
  'shop-school-commercial-pack': {
    kind: 'pack', currency: 'thb', amount: 10000, image: '/previews/shop-school-commercial-pack-1.webp',
    en: 'Shop & School Commercial Print License', my: 'ဆိုင်နှင့် ကျောင်းသုံး လိုင်စင်',
    includesEn: ['109-page PDF', 'Sell printed copies, not the PDF'],
    includesMy: ['၁၀၉ မျက်နှာ PDF', 'ပုံနှိပ်စာအုပ်သာ ရောင်းနိုင်ပြီး PDF ပြန်မရောင်းရပါ'],
  },
  'club-monthly': { ...club, amount: 1000, interval: 'month', en: 'Trendy Club VIP', my: 'Trendy Club VIP', planEn: 'Monthly', planMy: 'လစဉ်' },
  'club-yearly': { ...club, amount: 3500, interval: 'year', en: 'Trendy Club VIP', my: 'Trendy Club VIP', planEn: 'Yearly', planMy: 'နှစ်စဉ်' },
};
export const CLUB_PRODUCTS = ['club-monthly', 'club-yearly'];
// Printable books on real sale. The server keeps its own list and refuses anything else.
export const BOOKS_ON_SALE = ['cozy-cute-bold-easy', 'world-lanterns', 'world-bagan', 'world-fuji', 'world-reef', 'world-moon',
  'world-penguins', 'world-safari', 'world-pyramids', 'world-paris', 'world-rainforest',
  'world-dinosaurs', 'world-dragons', 'world-pandas', 'world-tulips', 'world-peacocks', 'world-unicorns', 'world-mermaids', 'world-koalas', 'world-cats', 'world-alps', 'world-llamas', 'world-reindeer', 'world-axolotls', 'world-lemurs', 'world-kiwis', 'world-capybaras', 'world-hedgehogs', 'world-otters', 'world-sloths', 'world-redpandas'];

export const saleOn = (product, now = Date.now()) => Boolean(product?.sale) && now < product.sale.until;

export function formatPrice({ currency, amount, interval }, my = false) {
  const value = amount / 100;
  const price = currency === 'usd' ? 'US$' + value.toFixed(2) : value.toLocaleString('en-US') + ' THB';
  if (!interval) return price;
  return price + (interval === 'year' ? (my ? ' / နှစ်' : ' / year') : (my ? ' / လ' : ' / month'));
}
