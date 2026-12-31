// Curated 5-Fact bilingual decks for Trendy Paint Live Scratch & Reveal cards.
// Every picture resolves to exactly 5 fun, age-appropriate (ages 4–15) facts in English & Burmese.

const EXACT_FACTS = {
  'ocean-turtle': [
    ['Sea turtles can hold their breath underwater for up to 5 hours while resting!', 'ပင်လယ်လိပ်တွေဟာ အနားယူနေချိန် ရေအောက်မှာ ၅ နာရီအထိ အသက်အောင့်ထားနိုင်ပါတယ်။'],
    ['They travel thousands of miles to lay eggs on the very same beach where they were born.', 'သူတို့မွေးဖွားခဲ့တဲ့ ကမ်းခြေဆီပဲ မိုင်ထောင်ချီကူးပြီး ဥပြန်အုလေ့ရှိပါတယ်။'],
    ['Warm sand hatches more female baby turtles; cooler sand hatches more males!', 'သဲနွေးရင် လိပ်မလေးတွေ ပိုမွေးပြီး သဲအေးရင် လိပ်ထီးလေးတွေ ပိုမွေးတတ်ပါတယ်။'],
    ['Unlike land tortoises, sea turtles cannot pull their heads or flippers inside their shells.', 'ပင်လယ်လိပ်တွေဟာ ကုန်းလိပ်တွေလို ခေါင်းနဲ့ လက်ကို အခွံထဲ ပြန်မသွင်းနိုင်ပါဘူး။'],
    ['Sea turtles have lived on Earth for over 100 million years — since the time of dinosaurs!', 'ပင်လယ်လိပ်တွေဟာ ဒိုင်နိုဆောခေတ်ကတည်းက နှစ်သန်း ၁၀၀ ကျော် ကမ္ဘာပေါ် နေထိုင်ခဲ့ကြပါတယ်။'],
  ],
  'char-chill-capybara': [
    ['Capybaras are the largest rodents in the world — and love making friends with ducks and monkeys!', 'ကပီဘာရာတွေဟာ ကမ္ဘာ့အကြီးဆုံး ကြွက်မျိုးနွယ်ဖြစ်ပြီး ဘဲတွေ၊ မျောက်တွေနဲ့ မိတ်ဆွေဖွဲ့တတ်ပါတယ်။'],
    ['They have slightly webbed feet that help them swim calmly like tiny furry boats.', 'ခြေချောင်းလေးတွေမှာ ရေကူးမှေးပါလို့ ရေထဲမှာ အေးအေးဆေးဆေး ကူးခတ်နိုင်ပါတယ်။'],
    ['Their eyes, ears, and noses sit on top of their heads so they can peek above the water.', 'မျက်လုံး၊ နားရွက်နဲ့ နှာခေါင်းတွေက ခေါင်းထိပ်မှာရှိလို့ ရေထဲကနေ ချောင်းကြည့်နိုင်ပါတယ်။'],
    ['A capybara can sleep peacefully right inside shallow water!', 'ကပီဘာရာလေးတွေဟာ ရေတိမ်လေးထဲမှာတင် အေးချမ်းစွာ အိပ်စက်နိုင်ပါတယ်။'],
    ['In winter, hot-spring zoos give them floating yuzu oranges to keep their baths cozy.', 'ဆောင်းရာသီမှာ ရေပူစမ်းထဲ လိမ္မော်သီးလေးတွေ မျှောပေးပြီး နွေးနွေးထွေးထွေး စိမ်ကြပါတယ်။'],
  ],
  'char-bubble-axolotl': [
    ['Axolotls can regrow lost legs, tails, and even tiny parts of their hearts!', 'အာဆိုလိုတယ်လေးတွေဟာ ပြတ်သွားတဲ့ ခြေထောက်၊ အမြီးတွေကို ပြန်ပေါက်အောင် လုပ်နိုင်ပါတယ်။'],
    ['Those feathery pink frills around their head are actually gills for breathing underwater.', 'ခေါင်းဘေးက ပန်းရောင်အမွှေးလေးတွေဟာ ရေအောက်မှာ အသက်ရှူတဲ့ ပါးဟက်လေးတွေပါ။'],
    ['They spend their whole lives looking young and smiling underwater.', 'သူတို့ဟာ တစ်သက်လုံး ကလေးလို ချစ်စရာအပြုံးလေးနဲ့ ရေထဲမှာပဲ နေထိုင်ကြပါတယ်။'],
    ['Wild axolotls come from ancient mountain lakes near Mexico City.', 'သဘာဝ အာဆိုလိုတယ်တွေဟာ မက္ကဆီကိုမြို့နားက ရေကန်လေးတွေမှာ နေထိုင်ကြပါတယ်။'],
    ['Their name comes from an old Aztec word meaning “water dog”!', 'သူတို့နာမည်ဟာ “ရေခွေးလေး” လို့ အဓိပ္ပာယ်ရတဲ့ ရှေးဟောင်းစကားလုံးကနေ လာတာပါ။'],
  ],
  'char-skate-shiba': [
    ['Shiba Inu dogs are famous for their curled cinnamon-roll tails and big smiles.', 'ရှီဘာအီနု ခွေးလေးတွေဟာ ကွေးနေတဲ့ အမြီးလေးနဲ့ ချစ်စရာအပြုံးကြောင့် နာမည်ကြီးပါတယ်။'],
    ['The word “Shiba” means “brushwood” in Japanese — matching their warm autumn fur!', 'ဂျပန်လို “Shiba” ဆိုတာ ဆောင်းဦးသစ်ရွက်ရောင်လေးနဲ့တူတဲ့ သစ်ကိုင်းခြောက်လေးကို ဆိုလိုပါတယ်။'],
    ['Shibas keep themselves super clean, almost like cats!', 'ရှီဘာလေးတွေဟာ ကြောင်လေးတွေလိုပဲ ကိုယ့်ကိုယ်ကိုယ် အရမ်းသန့်ရှင်းအောင် နေတတ်ပါတယ်။'],
    ['Skateboarding helps kids practice balance, focus, and safe turning.', 'စကိတ်စီးခြင်းက ဟန်ချက်ညီအောင်၊ အာရုံစိုက်တတ်အောင်နဲ့ ဘေးကင်းစွာ ကွေ့တတ်အောင် လေ့ကျင့်ပေးပါတယ်။'],
    ['Always wear a helmet and knee pads first — smart skaters stay safe!', 'စကိတ်စီးတိုင်း ဦးထုပ်နဲ့ ဒူးကာကို အရင်ဝတ်ဆင်တာ အကောင်းဆုံးပါပဲ။'],
  ],
  'fruit-apple': [
    ['Apples float in water because about a quarter of an apple is air!', 'ပန်းသီးရဲ့ လေးပုံတစ်ပုံလောက်က လေဖြစ်လို့ ရေပေါ်မှာ ပေါ်နေတတ်တယ်။'],
    ['Cut an apple across the middle and you will find a star.', 'ပန်းသီးကို အလယ်ကနေ ကန့်လန့်ဖြတ်လှီးရင် ကြယ်ပုံလေး တွေ့ရမယ်။'],
    ['Apples can be red, green or yellow.', 'ပန်းသီးတွေက အနီ၊ အစိမ်း၊ အဝါ ရောင်စုံရှိတယ်။'],
    ['Apple trees belong to the same family as roses.', 'ပန်းသီးပင်က နှင်းဆီပန်းနဲ့ မျိုးရင်းတူတယ်။'],
    ['There are thousands of different kinds of apples in the world.', 'ကမ္ဘာပေါ်မှာ ပန်းသီးအမျိုးအစား ထောင်ပေါင်းများစွာ ရှိတယ်။'],
  ],
  'fruit-banana': [
    ['A bunch of bananas is called a hand, and one banana is a finger!', 'အင်္ဂလိပ်လို ငှက်ပျောတစ်ဖီးကို “လက်”၊ တစ်လုံးကို “လက်ချောင်း” လို့ ခေါ်တယ်။'],
    ['A banana plant looks like a tree, but it is really a giant herb.', 'ငှက်ပျောပင်က သစ်ပင်နဲ့တူပေမဲ့ တကယ်တော့ အပင်ပျော့ကြီး ဖြစ်တယ်။'],
    ['Bananas curve because they grow up towards the sun.', 'ငှက်ပျောသီးတွေက နေရောင်ဘက် ကြီးထွားလို့ ကွေးနေတာ။'],
    ['Bananas float in water, just like apples.', 'ငှက်ပျောသီးလည်း ပန်းသီးလိုပဲ ရေပေါ်မှာ ပေါ်တယ်။'],
    ['Some bananas have red skin.', 'တချို့ငှက်ပျောသီးတွေက အခွံနီတယ်။'],
  ],
  'fruit-orange': [
    ['In English, the fruit was called orange before the colour was!', 'အင်္ဂလိပ်လို “orange” ဆိုတာ အသီးနာမည် အရင်ဖြစ်ပြီး နောက်မှ အရောင်နာမည် ဖြစ်လာတာ။'],
    ['Most oranges have about ten pieces inside.', 'လိမ္မော်သီးအများစုထဲမှာ အမြွှာ ၁၀ ခုလောက် ရှိတယ်။'],
    ['In hot countries, a ripe orange can still be green outside.', 'ပူတဲ့နိုင်ငံတွေမှာ မှည့်နေတဲ့ လိမ္မော်သီးက အပြင်မှာ စိမ်းနေနိုင်တယ်။'],
    ['Orange flowers are white and smell sweet.', 'လိမ္မော်ပန်းတွေက ဖြူပြီး မွှေးတယ်။'],
    ['Oranges, lemons and limes are all in one fruit family.', 'လိမ္မော်၊ ရှောက်၊ သံပရာ အားလုံး မျိုးရင်းတူ အသီးတွေ ဖြစ်တယ်။'],
  ],
  'fruit-watermelon': [
    ['A watermelon is more than nine parts water out of ten!', 'ဖရဲသီးရဲ့ ဆယ်ပုံကိုးပုံကျော်က ရေဖြစ်တယ်။'],
    ['Watermelons are cousins of cucumbers and pumpkins.', 'ဖရဲသီးက သခွားသီး၊ ရွှေဖရုံသီးတို့ရဲ့ ဆွေမျိုး ဖြစ်တယ်။'],
    ['Some watermelons are yellow inside.', 'တချို့ဖရဲသီးတွေက အထဲမှာ အဝါရောင်ဖြစ်တယ်။'],
    ['Watermelons grow on the ground on long vines.', 'ဖရဲသီးတွေက မြေပေါ်က နွယ်ပင်ရှည်တွေမှာ သီးတယ်။'],
    ['The pale spot on a watermelon is where it sat on the ground.', 'ဖရဲသီးပေါ်က အရောင်ဖျော့တဲ့ အကွက်က မြေပေါ်ထိနေခဲ့တဲ့ နေရာ ဖြစ်တယ်။'],
  ],
  'fruit-grapes': [
    ['Dry a grape and it becomes a raisin!', 'စပျစ်သီးကို အခြောက်လှန်းရင် စပျစ်သီးခြောက် ဖြစ်လာတယ်။'],
    ['Grapes grow in bunches on climbing vines.', 'စပျစ်သီးတွေက တွယ်တက်တဲ့ နွယ်ပင်ပေါ်မှာ အခိုင်လိုက် သီးတယ်။'],
    ['Grapes can be green, red, purple or nearly black.', 'စပျစ်သီးတွေက အစိမ်း၊ အနီ၊ ခရမ်း၊ အနက်နီးပါး ရောင်စုံရှိတယ်။'],
    ['People have grown grapes for thousands of years.', 'လူတွေ စပျစ်စိုက်လာတာ နှစ်ထောင်ပေါင်းများစွာ ရှိပြီ။'],
    ['Little curly stems help the vine hold on and climb.', 'ကွေးကောက်နေတဲ့ နွယ်တံလေးတွေက အပင်ကို တွယ်တက်ဖို့ ကူညီတယ်။'],
  ],
  'fruit-pineapple': [
    ['One pineapple is made from many small fruits joined together!', 'နာနတ်သီးတစ်လုံးဟာ အသီးသေးသေးလေးတွေ အများကြီး ပေါင်းထားတာ။'],
    ['Pineapples grow close to the ground, not on trees.', 'နာနတ်သီးက သစ်ပင်မြင့်ပေါ်မှာ မဟုတ်ဘဲ မြေကြီးနားမှာ သီးတယ်။'],
    ['You can plant the green top to grow a new pineapple.', 'အပေါ်က အစိမ်းရောင် သရဖူကို စိုက်ရင် နာနတ်ပင်အသစ် ပေါက်နိုင်တယ်။'],
    ['A pineapple can take more than a year to grow.', 'နာနတ်သီးတစ်လုံး ကြီးဖို့ တစ်နှစ်ကျော် ကြာနိုင်တယ်။'],
    ['It got its English name because it looks like a pine cone.', 'ထင်းရှူးသီးနဲ့ တူလို့ အင်္ဂလိပ်နာမည် “pineapple” ရတာ။'],
  ],
  'cozy-boba-panda': [
    ['Giant pandas spend around 12 hours every single day munching crunchy bamboo!', 'ပန်ဒါကြီးတွေဟာ တစ်နေ့ကို ၁၂ နာရီလောက် ဝါးပင်လေးတွေ စားနေတတ်ပါတယ်။'],
    ['Boba pearls are made from cassava root (tapioca) — that is why they are so chewy.', 'ဘိုဘာပုလဲလုံးလေးတွေကို ပီလောပီနံဥကနေ လုပ်ထားလို့ ဝါးရတာ အိအိလေးဖြစ်နေတာပါ။'],
    ['A panda actually has a special “thumb” wrist bone to grip bamboo stalks easily.', 'ပန်ဒါတွေမှာ ဝါးပင်ကို မြဲမြဲကိုင်နိုင်ဖို့ အထူး “လက်မ” အရိုးလေး ပါရှိပါတယ်။'],
    ['Bubble tea was invented in Taiwan in the 1980s and is now loved worldwide!', 'ဘိုဘာလက်ဖက်ရည်ကို ၁၉၈၀ ပြည့်နှစ်တွေမှာ ထိုင်ဝမ်မှာ စတင်ဖန်တီးခဲ့တာပါ။'],
    ['Every panda’s black-and-white pattern helps it blend into snowy mountain shadows.', 'ပန်ဒါတွေရဲ့ အဖြူအမည်းအကွက်တွေက နှင်းတောင်တန်းအရိပ်တွေကြား ပုန်းအောင်းဖို့ ကူညီပေးပါတယ်။'],
  ],
  'char-astro-cat': [
    ['Cats can jump up to 6 times their own body length in one leap!', 'ကြောင်လေးတွေဟာ သူတို့ကိုယ်အလျားရဲ့ ၆ ဆအထိ တစ်ချက်တည်း ခုန်တက်နိုင်ပါတယ်။'],
    ['In space, astronauts see 16 sunrises and 16 sunsets every single day!', 'အာကာသထဲမှာ အာကာသယာဉ်မှူးတွေဟာ တစ်နေ့ကို နေထွက်နေဝင် ၁၆ ကြိမ် မြင်ရပါတယ်။'],
    ['A cat’s whiskers are about the same width as its body to measure tight gaps.', 'ကြောင်နှုတ်ခမ်းမွေးတွေဟာ ကိုယ်အကျယ်နဲ့ညီလို့ အပေါက်ကျဉ်းတွေကို ဖြတ်နိုင်မနိုင် တိုင်းပေးပါတယ်။'],
    ['A day on Venus is actually longer than a whole year on Venus!', 'သောကြာဂြိုဟ်ပေါ်က တစ်ရက်တာဟာ သူ့ရဲ့ တစ်နှစ်တာထက်တောင် ပိုရှည်ပါတယ်။'],
    ['Footprints left on the Moon can stay there for millions of years because there is no wind.', 'လပေါ်မှာ လေမရှိလို့ ချန်ထားခဲ့တဲ့ ခြေရာတွေဟာ နှစ်သန်းပေါင်းများစွာ တည်ရှိနေနိုင်ပါတယ်။'],
  ],
};

const CATEGORY_FACTS = {
  ocean: [
    ['The ocean covers more than 70% of our blue planet Earth!', 'သမုဒ္ဒရာကြီးဟာ ကျွန်ုပ်တို့ ကမ္ဘာမြေရဲ့ ၇၀% ကျော်ကို ဖုံးလွှမ်းထားပါတယ်။'],
    ['Blue whales are the largest animals that have ever lived on Earth.', 'ဝေလငါးပြာကြီးတွေဟာ ကမ္ဘာပေါ်မှာ အကြီးဆုံး သတ္တဝါတွေ ဖြစ်ပါတယ်။'],
    ['Coral reefs are tiny living animals that build colorful underwater cities.', 'သန္တာကျောက်တန်းတွေဟာ ရောင်စုံ ရေအောက်မြို့လေးတွေ ဆောက်ပေးတဲ့ သက်ရှိလေးတွေပါ။'],
    ['Octopuses have three hearts and bright blue blood!', 'ရေဘဝဲတွေမှာ နှလုံး ၃ ခုရှိပြီး သွေးအရောင်က အပြာရောင် ဖြစ်ပါတယ်။'],
    ['Keeping beaches clean helps protect sea turtles, fish, and coral homes.', 'ကမ်းခြေကို သန့်ရှင်းအောင်ထားတာက ရေသတ္တဝါလေးတွေကို ကာကွယ်ပေးရာ ရောက်ပါတယ်။'],
  ],
  future: [
    ['Solar trains and clean wind energy help keep future cities fresh and green.', 'နေစွမ်းအင်ရထားနဲ့ လေစွမ်းအင်တွေက အနာဂတ်မြို့တွေကို သန့်ရှင်းစိမ်းလန်းစေပါတယ်။'],
    ['Bullet trains in Japan can glide faster than 300 km per hour!', 'ဂျပန်ကျည်ဆံရထားတွေဟာ တစ်နာရီ ကီလိုမီတာ ၃၀၀ ကျော်အထိ မြန်မြန်သွားနိုင်ပါတယ်။'],
    ['Robots help astronauts explore places that are too hot, cold, or far away.', 'စက်ရုပ်တွေက အရမ်းပူတဲ့၊ အေးတဲ့ နေရာတွေကို အာကာသယာဉ်မှူးတွေအစား စူးစမ်းပေးပါတယ်။'],
    ['Engineers often draw ideas on paper first before building real inventions!', 'အင်ဂျင်နီယာတွေဟာ ပစ္စည်းအစစ်မလုပ်ခင် စက္ကူပေါ် အရင်ပုံဆွဲစဉ်းစားလေ့ ရှိပါတယ်။'],
    ['Imagining friendly future tech helps kids become tomorrow’s inventors.', 'အနာဂတ်နည်းပညာတွေကို စိတ်ကူးယဉ်တာက ကလေးတွေကို တီထွင်သူလေးတွေ ဖြစ်လာစေပါတယ်။'],
  ],
  cozy: [
    ['Drawing and coloring for 10 minutes helps your brain relax and focus better.', '၁၀ မိနစ် ဆေးခြယ်တာက ဦးနှောက်ကို အပန်းပြေစေပြီး အာရုံစိုက်မှု ကောင်းစေပါတယ်။'],
    ['Warm colors like yellow and coral make pictures feel sunny and welcoming.', 'အဝါနဲ့ သန္တာရောင်လို အရောင်နွေးတွေက ပုံလေးတွေကို နွေးထွေးတောက်ပစေပါတယ်။'],
    ['Baking smells trigger happy memories in the same part of the brain as music!', 'မုန့်ဖုတ်တဲ့အနံ့တွေက ဂီတသံလိုပဲ ပျော်ရွှင်တဲ့ မှတ်ဉာဏ်တွေကို နှိုးဆွပေးပါတယ်။'],
    ['Sharing a snack or warm cup of tea makes any rainy day feel cozy.', 'မိုးရွာတဲ့နေ့မှာ မုန့်လေးမျှစားရင် အိမ်လေးက ပိုနွေးထွေးပျော်စရာကောင်းပါတယ်။'],
    ['Every artist starts with tiny playful doodles — practice builds confidence!', 'ပန်းချီဆရာတိုင်း ပုံသေးသေးလေးတွေ ဆွဲရင်းကနေ ကျွမ်းကျင်လာကြတာပါ။'],
  ],
  fantasy: [
    ['Colors next to each other (like teal and gold) make magical scenes pop!', 'စိမ်းပြာနဲ့ ရွှေရောင်လို ဆန့်ကျင်ဘက်အရောင်တွေ တွဲခြယ်ရင် ပုံလေး ပိုကြွလာပါတယ်။'],
    ['Dinosaurs lived millions of years ago — birds are their closest living relatives!', 'ဒိုင်နိုဆောတွေဟာ နှစ်သန်းချီက နေထိုင်ခဲ့ပြီး ငှက်လေးတွေက သူတို့ရဲ့ အနီးစပ်ဆုံး ဆွေမျိုးပါ။'],
    ['Rainbow light appears when sunlight splits through tiny raindrops in the sky.', 'နေရောင်ခြည်က မိုးစက်လေးတွေကို ဖြတ်သွားချိန်မှာ သက်တံရောင်စဉ် ဖြစ်ပေါ်လာပါတယ်။'],
    ['In stories, dragons symbolize courage, wisdom, and protecting loved ones.', 'ပုံပြင်တွေမှာ နဂါးလေးတွေဟာ ရဲစွမ်းသတ္တိ၊ ဉာဏ်ပညာနဲ့ ကာကွယ်မှုကို ကိုယ်စားပြုပါတယ်။'],
    ['Blending two crayons or brushes creates brand-new magic shades of your own!', 'အရောင်နှစ်ရောင် ရောစပ်လိုက်ရင် ကိုယ်ပိုင် အရောင်သစ်လေးတွေ ရရှိလာပါတယ်။'],
  ],
  festival: [
    ['Glowing paper lanterns drift upward because warm air inside is lighter than cool air.', 'မီးပုံးပျံအထဲက လေနွေးဟာ ပြင်ပလေအေးထက် ပိုပေါ့လို့ ကောင်းကင်ဆီ ပျံတက်သွားတာပါ။'],
    ['During Thadingyut, families light candles and lanterns to honor parents and teachers.', 'သီတင်းကျွတ်မှာ မိဘဆရာသမားတွေကို ဂါရဝပြုဖို့ မီးပုံး၊ ဆီမီးတွေ ထွန်းညှိကြပါတယ်။'],
    ['Indigo blue skies make golden yellow lanterns look twice as bright in art!', 'အပြာရင့်ရောင် ကောင်းကင်ပေါ်မှာ ရွှေဝါရောင်မီးပုံးတွေက နှစ်ဆပိုလင်းထင်ရှားပါတယ်။'],
    ['Wishing lanterns are meant to celebrate gratitude, kindness, and fresh beginnings.', 'မီးပုံးပွဲတော်ဟာ ကျေးဇူးတင်မှု၊ ကြင်နာမှုနဲ့ စတင်မှုအသစ်တွေကို ဂုဏ်ပြုတာပါ။'],
    ['Always enjoy real lanterns safely with adults and keep parks tidy.', 'မီးပုံးလေးတွေကို လူကြီးတွေနဲ့အတူ ဘေးကင်းစွာ ဆော့ကစားပြီး ပတ်ဝန်းကျင်သန့်ရှင်းအောင် ထားပါ။'],
  ],
};

export function getFiveFactsForArt(artId = '') {
  const id = String(artId || '').toLowerCase();
  if (EXACT_FACTS[id]) return EXACT_FACTS[id];
  if (/ocean|whale|reef|turtle|fish|sub/.test(id)) return CATEGORY_FACTS.ocean;
  if (/future|robot|mecha|train|space|moon|astro|hover|rocket|idol/.test(id)) return CATEGORY_FACTS.future;
  if (/festival|lantern|valley|parade/.test(id)) return CATEGORY_FACTS.festival;
  if (/fantasy|dino|unicorn|dragon|castle|luna/.test(id)) return CATEGORY_FACTS.fantasy;
  return CATEGORY_FACTS.cozy;
}
