-- Isolated test database only, after uploading both PDFs for each title to private paid-packs/world/.
-- No overwrite: a conflicting ID must be reviewed.
insert into public.paid_packs
  (id, title_en, title_my, page_count, cover_path, storage_path, active)
values
  ('world-lanterns','Lanterns on the Ping','ပင်းမြစ်ပေါ်က မီးပုံးများ',24,'/shop-books/lanterns-1.jpg','world/lanterns-A4.pdf',true),
  ('world-fuji','Next Stop, Fuji','နောက်မှတ်တိုင် ဖူဂျီ',24,'/shop-books/fuji-1.jpg','world/fuji-A4.pdf',true),
  ('world-reef','Reef in Bloom','ရောင်စုံသန္တာကျောက်တန်း',24,'/shop-books/reef-1.jpg','world/reef-A4.pdf',true),
  ('world-bagan','Balloons over Bagan','ပုဂံပေါ်က မိုးပျံပူဖောင်းများ',24,'/shop-books/bagan-1.jpg','world/bagan-A4.pdf',true),
  ('world-moon','Goodnight, Moon Pip','လပေါ်က Pip',24,'/shop-books/moon-1.jpg','world/moon-A4.pdf',true);

insert into public.paid_packs
  (id, title_en, title_my, price_thb, page_count, cover_path, storage_path, active)
values
  ('cozy-cute-bold-easy','Cozy & Cute Bold & Easy Pack (A4 & A5)','ချစ်စရာ Cozy & Cute ဆေးခြယ်စာအုပ် (A4 & A5)',69,36,'/cover-boba.jpg','packs/cozy-cute-bold-easy.pdf',true),
  ('shop-school-commercial-pack','Shop & School Commercial Print License','ဆိုင်နှင့် ကျောင်းသုံး ပြန်ရောင်းချခွင့် လိုင်စင်အစုံ',100,109,'/cover-shiba.jpg','packs/shop-school-commercial-pack.pdf',true);
