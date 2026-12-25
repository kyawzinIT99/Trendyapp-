-- Isolated test database only, after uploading both PDFs for each title to private paid-packs/world/.
-- No overwrite: a conflicting ID must be reviewed.
insert into public.paid_packs
  (id, title_en, title_my, page_count, cover_path, storage_path, active)
values
  ('world-lanterns','Lanterns on the Ping','ပင်းမြစ်ပေါ်က မီးပုံးများ',24,'/shop-books/lanterns-1.jpg','world/lanterns-A4.pdf',true),
  ('world-fuji','Next Stop, Fuji','နောက်မှတ်တိုင် ဖူဂျီ',24,'/shop-books/fuji-1.jpg','world/fuji-A4.pdf',true),
  ('world-reef','Reef in Bloom','ရောင်စုံသန္တာကျောက်တန်း',24,'/shop-books/reef-1.jpg','world/reef-A4.pdf',true),
  ('world-bagan','Balloons over Bagan','ပုဂံပေါ်က မိုးပျံပူဖောင်းများ',24,'/shop-books/bagan-1.jpg','world/bagan-A4.pdf',true),
  ('world-moon','Goodnight, Moon Pip','လပေါ်က Pip',24,'/shop-books/moon-1.jpg','world/moon-A4.pdf',true),
  ('world-penguins','Penguins on Ice','ရေခဲပေါ်က ပင်ဂွင်းများ',24,'/shop-books/penguins-1.jpg','world/penguins-A4.pdf',true),
  ('world-safari','Giraffes at Sunrise','နေထွက်ချိန်က သစ်ကုလားအုတ်များ',24,'/shop-books/safari-1.jpg','world/safari-A4.pdf',true),
  ('world-pyramids','Camels and Pyramids','ကုလားအုတ်နှင့် ပိရမစ်များ',24,'/shop-books/pyramids-1.jpg','world/pyramids-A4.pdf',true),
  ('world-paris','Cupcakes in Paris','ပဲရစ်က ကပ်ကိတ်များ',24,'/shop-books/paris-1.jpg','world/paris-A4.pdf',true),
  ('world-rainforest','Toucan Treetops','သစ်ပင်ထိပ်က တူးကန်ငှက်များ',24,'/shop-books/rainforest-1.jpg','world/rainforest-A4.pdf',true),
  ('world-dinosaurs','Dinosaur Valley','ဒိုင်နိုဆော ချိုင့်ဝှမ်း',24,'/shop-books/dinosaurs-1.jpg','world/dinosaurs-A4.pdf',true),
  ('world-dragons','The Dragon Castle','နဂါးရဲတိုက်',24,'/shop-books/dragons-1.jpg','world/dragons-A4.pdf',true),
  ('world-pandas','Pandas in the Bamboo','ဝါးတောထဲက ပန်ဒါများ',24,'/shop-books/pandas-1.jpg','world/pandas-A4.pdf',true),
  ('world-tulips','Tulips and Windmills','ကျူးလစ်ပန်းနှင့် လေရဟတ်များ',24,'/shop-books/tulips-1.jpg','world/tulips-A4.pdf',true),
  ('world-peacocks','Peacocks in Jaipur','ဂျိုင်ပူရ်က ဥဒေါင်းများ',24,'/shop-books/peacocks-1.jpg','world/peacocks-A4.pdf',true),
  ('world-unicorns','Unicorn Island','ယူနီကွန်းကျွန်း',32,'/shop-books/unicorns-1.jpg','world/unicorns-A4.pdf',true),
  ('world-mermaids','Mermaids of Palawan','ပလာဝမ်က ရေသူမများ',32,'/shop-books/mermaids-1.jpg','world/mermaids-A4.pdf',true),
  ('world-koalas','Koalas Down Under','သြစတြေးလျက ကိုအာလာများ',32,'/shop-books/koalas-1.jpg','world/koalas-A4.pdf',true),
  ('world-cats','Cats of Istanbul','အစ္စတန်ဘူလ်က ကြောင်လေးများ',32,'/shop-books/cats-1.jpg','world/cats-A4.pdf',true),
  ('world-alps','The Mountain Train','တောင်ပေါ်ရထား',32,'/shop-books/alps-1.jpg','world/alps-A4.pdf',true),
  ('world-llamas','Llamas of Peru','ပီရူးက လာမာလေးများ',32,'/shop-books/llamas-1.jpg','world/llamas-A4.pdf',true),
  ('world-reindeer','Reindeer Lights','ဖင်လန်က သမင်လေးများ',32,'/shop-books/reindeer-1.jpg','world/reindeer-A4.pdf',true),
  ('world-axolotls','Axolotl Fiesta','မက္ကဆီကို ပွဲတော်',32,'/shop-books/axolotls-1.jpg','world/axolotls-A4.pdf',true),
  ('world-lemurs','Lemur Island','မာဒါဂတ်စကာ လီမာကျွန်း',32,'/shop-books/lemurs-1.jpg','world/lemurs-A4.pdf',true),
  ('world-kiwis','Kiwis on Tour','ကီဝီငှက်လေးများ ခရီးသွားမယ်',32,'/shop-books/kiwis-1.jpg','world/kiwis-A4.pdf',true),
  ('world-capybaras','Capybara Spa Day','ကာပီဘာရာ ရေပူစမ်း',32,'/shop-books/capybaras-1.jpg','world/capybaras-A4.pdf',true),
  ('world-hedgehogs','Hedgehog Wood','ဖြူကောင်လေးများရဲ့ တောအုပ်',32,'/shop-books/hedgehogs-1.jpg','world/hedgehogs-A4.pdf',true),
  ('world-otters','Otter Bay','ဖျံလေးများရဲ့ ပင်လယ်အော်',32,'/shop-books/otters-1.jpg','world/otters-A4.pdf',true),
  ('world-sloths','The Slow Sloth Club','ဖြည်းဖြည်းလေး စလော့ကလပ်',32,'/shop-books/sloths-1.jpg','world/sloths-A4.pdf',true),
  ('world-redpandas','Red Panda Peak','ပန်ဒါနီလေးများရဲ့ တောင်ထိပ်',32,'/shop-books/redpandas-1.jpg','world/redpandas-A4.pdf',true);

insert into public.paid_packs
  (id, title_en, title_my, price_thb, page_count, cover_path, storage_path, active)
values
  ('cozy-cute-bold-easy','Cozy & Cute Bold & Easy Pack (A4 & A5)','ချစ်စရာ Cozy & Cute ဆေးခြယ်စာအုပ် (A4 & A5)',69,36,'/cover-boba.jpg','packs/cozy-cute-bold-easy.pdf',true),
  ('shop-school-commercial-pack','Shop & School Commercial Print License','ဆိုင်နှင့် ကျောင်းသုံး ပြန်ရောင်းချခွင့် လိုင်စင်အစုံ',100,109,'/cover-shiba.jpg','packs/shop-school-commercial-pack.pdf',true);
