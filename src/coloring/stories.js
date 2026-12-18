// Each chapter pairs a printable picture with one beat of the story.
const stories = [
  ['stars', 'The Missing Star', 'ပျောက်နေတဲ့ကြယ်', [
    ['fantasy-luna-squid', 'Luna painted the night sky. One star was missing!', 'လူနာက ကောင်းကင်ကို ဆေးခြယ်ရင်း ကြယ်တစ်ပွင့် လိုနေတာ တွေ့တယ်။'],
    ['moon-scope', 'Fox spotted a silver trail behind the moon.', 'လမင်းနောက်က ငွေရောင်လမ်းကို မြေခွေးလေး တွေ့လိုက်တယ်။', 'Telescope', 'အဝေးကြည့်မှန်ပြောင်း'],
    ['moon-rocket', 'Rabbit took off to follow the trail.', 'ယုန်လေးက အဲဒီလမ်းအတိုင်း ပျံသန်းလာတယ်။', 'Rocket', 'ဒုံးပျံ'],
    ['moon-rover', 'In a crater, a little robot found the lost star.', 'စက်ရုပ်လေးက ချိုင့်ထဲမှာ ကြယ်လေးကို တွေ့တယ်။', 'Moon rover', 'လပေါ်က ကားလေး'],
    ['moon-kite', 'Bear sent up a kite. Could it lift the star?', 'ဝက်ဝံလေးက စွန်လွှတ်တယ်။ ကြယ်လေးကို သယ်နိုင်မလား။', 'Moon kite', 'လပေါ်က စွန်'],
    ['moon-garden', 'The kite fell into a garden of star flowers.', 'စွန်လေးက ကြယ်ပန်းဥယျာဉ်ထဲ ကျသွားတယ်။', 'Star garden', 'ကြယ်ပန်းဥယျာဉ်'],
    ['moon-rings', 'A planet lent them a string of shining beads.', 'ဂြိုဟ်လေးက ပုတီးကြိုးတစ်ကုံး ငှားပေးတယ်။', 'Planet', 'ဂြိုဟ်လေး'],
    ['moon-comet', 'Kitten tied it to the star and flew up high.', 'ကြောင်လေးက ကြယ်မှာကြိုးချည်ပြီး အမြင့်ကို ပျံတက်တယ်။', 'Shooting star', 'ကြယ်ပျံ'],
    ['moon-ladder', 'The moon lowered a ladder for the last little step.', 'လမင်းက လှေကားလေး ချပေးတယ်။', 'Moon ladder', 'လှေကားလေး'],
    ['moon-home', 'Back home, Luna counted again. Every star was there.', 'အိမ်ရောက်တော့ လူနာ ပြန်ရေကြည့်တယ်။ ကြယ်တွေ စုံသွားပြီ။', 'Star house', 'ကြယ်အိမ်လေး'],
  ]],
  ['sea', 'The Pearl Map', 'ပုလဲမြေပုံ', [
    ['ocean-turtle', 'Turtle woke up to a curious tapping sound.', 'တောက်တောက်ဆိုတဲ့ အသံကြောင့် လိပ်လေး နိုးလာတယ်။'],
    ['reef-bottle', 'A bottle bumped the rocks. Inside was a tiny map.', 'ကျောက်တုံးကို ပုလင်းလေး လာတိုက်တာပါ။ အထဲမှာ မြေပုံပါတယ်။', 'Map bottle', 'မြေပုံပုလင်း'],
    ['ocean-crab', 'Crab drew the route in the sand with one claw.', 'ဂဏန်းလေးက သဲပေါ်မှာ လမ်းကြောင်း ဆွဲပြတယ်။'],
    ['ocean-submarine', 'Captain Kitten offered a ride down to the reef.', 'ကြောင်သင်္ဘောမှူးက သန္တာကျောက်တန်းဆီ လိုက်ပို့တယ်။'],
    ['reef-ray', 'Ray carried a shell that matched the mark on the map.', 'မြေပုံပေါ်က အမှတ်အသားနဲ့တူတဲ့ ခရုခွံကို ငါးလိပ်ကျောက် သယ်လာတယ်။', 'Manta ray', 'ငါးလိပ်ကျောက်'],
    ['reef-octo', 'Octopus blew a note that shook the seaweed.', 'ရေဘဝဲလေး ခရာမှုတ်တော့ ရေညှိတွေ လှုပ်သွားတယ်။', 'Shell horn', 'ခရုခရာ'],
    ['reef-chest', 'Behind it lay a chest with a single glowing pearl.', 'နောက်မှာ လင်းနေတဲ့ ပုလဲလုံးပါတဲ့ သေတ္တာရှိတယ်။', 'Treasure', 'ရတနာသေတ္တာ'],
    ['fantasy-mermaid-reef', 'The mermaid knew whose light it was.', 'အလင်းရောင်က ဘယ်သူ့ဟာလဲဆိုတာ ရေသူမ သိတယ်။'],
    ['ocean-whale', 'Whale carried the pearl up through the waves.', 'ဝေလငါးက ပုလဲကို ရေလှိုင်းကြားက သယ်လာတယ်။'],
    ['reef-light', 'The lighthouse shone again. The boats could come home!', 'မီးပြတိုက် ပြန်လင်းလာပြီ။ လှေတွေ အိမ်ပြန်လို့ရပြီ။', 'Lighthouse', 'မီးပြတိုက်'],
  ]],
  ['cake', 'A Secret Picnic', 'လျှို့ဝှက်ပျော်ပွဲစား', [
    ['town-bakery', 'Bunny baked three cakes but nobody came to the shop.', 'ယုန်လေး ကိတ်သုံးလုံး ဖုတ်ထားပေမယ့် ဆိုင်ကို ဘယ်သူမှ မလာဘူး။'],
    ['party-letter', 'Then a letter arrived. It said, “Follow the flowers!”', 'စာတစ်စောင် ရောက်လာတယ်။ ပန်းတွေနောက် လိုက်လာပါ တဲ့။', 'Letter', 'စာလေး'],
    ['town-garden', 'The sunflowers all turned toward the station.', 'နေကြာပန်းအားလုံးက ဘူတာဘက် လှည့်နေတယ်။'],
    ['town-train', 'Bear saved Bunny a seat on the morning train.', 'ဝက်ဝံလေးက မနက်ရထားမှာ ယုန်လေးအတွက် နေရာချန်ထားတယ်။'],
    ['party-market', 'At the market, Mouse handed over a bouquet.', 'ဈေးထဲမှာ ကြွက်လေးက ပန်းစည်းလေး ပေးတယ်။', 'Flower stall', 'ပန်းဆိုင်'],
    ['town-bike', 'Puppy put the flowers in a bicycle basket.', 'ခွေးလေးက ပန်းတွေကို စက်ဘီးခြင်းထဲ ထည့်တယ်။'],
    ['party-balloons', 'Three balloons bobbed above the park gate.', 'ပန်းခြံတံခါးပေါ်မှာ မိုးပျံပူဖောင်း သုံးလုံး လှုပ်နေတယ်။', 'Balloons', 'မိုးပျံပူဖောင်း'],
    ['party-band', 'A drum went boom. A trumpet answered!', 'ဗုံသံ ထွက်လာတယ်။ တံပိုးသံလည်း ကြားရတယ်။', 'Parade', 'တီးဝိုင်း'],
    ['cozy-picnic-bear', 'All the missing customers were waiting on a blanket.', 'ဆိုင်ကိုမလာတဲ့ သူငယ်ချင်းတွေ အားလုံး ဒီမှာစောင့်နေကြတာပါ။'],
    ['party-table', 'Surprise! This time the cake was for Bunny.', 'ဒီတစ်ခါ ကိတ်မုန့်က ယုန်လေးအတွက်ပါ။', 'Birthday cake', 'မွေးနေ့ကိတ်'],
  ]],
  ['rain', 'A Rainy Day Club', 'မိုးနေ့ကလပ်', [
    ['cozy-cat-room', 'Rain drummed on the roof. Kitten had an idea.', 'အမိုးပေါ်ကို မိုးစက်တွေ ကျလာတော့ ကြောင်လေး အကြံရတယ်။'],
    ['cafe-clock', 'At four, a new club would open in the bedroom.', 'လေးနာရီကျရင် အိပ်ခန်းမှာ ကလပ်အသစ် ဖွင့်မယ်။', 'Cuckoo clock', 'ငှက်နာရီ'],
    ['cool-sneaker-pop', 'Kitten put on a favorite pair of shoes to find friends.', 'ကြောင်လေးက ဖိနပ်စီးပြီး သူငယ်ချင်းတွေကို ရှာထွက်တယ်။'],
    ['cafe-umbrella', 'Puppy made room under a striped umbrella.', 'ခွေးလေးက ထီးအောက်မှာ နေရာပေးတယ်။', 'Umbrella', 'ထီးလေး'],
    ['char-chill-capybara', 'Capybara promised to bring the fluffiest towels.', 'ကပီဘာရာက ပဝါပျော့ပျော့တွေ ယူလာမယ်တဲ့။'],
    ['cozy-ramen-shop', 'Bear packed warm noodles for everyone.', 'ဝက်ဝံလေးက အားလုံးအတွက် ခေါက်ဆွဲပူပူ ထည့်ပေးတယ်။'],
    ['cozy-boba-panda', 'Panda added a cup of bubbles for each friend.', 'ပန်ဒါလေးက တစ်ယောက်တစ်ခွက်စီ ဖျော်ရည် ပေးလိုက်တယ်။'],
    ['cafe-books', 'Owl chose a story about a very small castle.', 'ဇီးကွက်လေးက ရဲတိုက်သေးသေးလေးအကြောင်း ပုံပြင်ရွေးတယ်။', 'Story time', 'ပုံပြင်ချိန်'],
    ['cafe-teapot', 'The kettle sang just as the clock struck four.', 'လေးနာရီထိုးတာနဲ့ ရေနွေးအိုးက အသံမြည်တယ်။', 'Tea time', 'လက်ဖက်ရည်ချိန်'],
    ['cafe-tent', 'Under a blanket roof, they built a castle of their own.', 'စောင်လေးနဲ့ အမိုးမိုးပြီး ကိုယ်ပိုင်ရဲတိုက်လေး ဆောက်ကြတယ်။', 'Blanket fort', 'စောင်တဲလေး'],
  ]],
  ['valley', 'The Lantern Valley', 'မီးပုံးချိုင့်ဝှမ်း', [
    ['valley-gate', 'At sunset the gate to Lantern Valley was still locked.', 'နေဝင်ချိန်အထိ မီးပုံးချိုင့်ဝှမ်းတံခါး ပိတ်နေတုန်းပဲ။', 'Garden gate', 'ဥယျာဉ်တံခါး'],
    ['fantasy-dino-jungle', 'Dino spotted tiny footprints leading to the river.', 'ဒိုင်နိုလေးက မြစ်ဆီသွားတဲ့ ခြေရာသေးသေးလေးတွေ တွေ့တယ်။'],
    ['valley-bridge', 'Elephant heard a jingle across the bridge.', 'တံတားတစ်ဖက်က ချွင်ချွင်သံကို ဆင်လေး ကြားတယ်။', 'Bridge', 'တံတားလေး'],
    ['valley-key', 'Toucan had found a key in the branches!', 'သစ်ကိုင်းကြားမှာ ငှက်လေးက သော့တွေ့ထားတယ်။', 'Golden key', 'ရွှေသော့'],
    ['valley-boat', 'Frog sailed it back across the pond.', 'ဖားလေးက သော့ကို လှေနဲ့ ပြန်သယ်လာတယ်။', 'Paper boat', 'စက္ကူလှေ'],
    ['valley-peacock', 'The gate swung open. Peacock spread a fan of feathers.', 'တံခါးပွင့်လာတော့ ဒေါင်းလေးက အမြီးဖြန့်လိုက်တယ်။', 'Peacock', 'ဒေါင်းလေး'],
    ['fantasy-unicorn-castle', 'Beyond the gate, the castle windows were dark.', 'တံခါးအလွန်က ရဲတိုက်ပြတင်းပေါက်တွေ မှောင်နေတယ်။'],
    ['fantasy-dragon-pagoda', 'Dragon offered a spark from the last lantern.', 'နဂါးလေးက နောက်ဆုံးမီးပုံးထဲက မီးပွားလေး ပေးတယ်။'],
    ['valley-balloon', 'Up in a balloon, the friends saw the whole valley.', 'မီးပုံးပျံပေါ်ကနေ ချိုင့်ဝှမ်းတစ်ခုလုံးကို မြင်ရတယ်။', 'Balloon ride', 'မီးပုံးပျံ'],
    ['valley-lantern', 'One little flame lit a hundred floating flowers.', 'မီးတောက်သေးသေးလေးက ပန်းမီးခွက်တစ်ရာကို လင်းစေတယ်။', 'Lotus light', 'ကြာမီးခွက်'],
  ]],
];

export function storyThemes(catalog) {
  return stories.map(([id, en, my, chapters]) => ({
    id: 'story-' + id, label: { en, my }, coverArtId: chapters[0][0], ageTag: '10 scenes',
    pages: chapters.map(([artId, english, burmese, title, label]) => ({
      ...(catalog[artId] || { id: artId, artId, en: title, my: label, traceEn: title.toUpperCase() }),
      story: { en: english, my: burmese },
    })),
  }));
}
