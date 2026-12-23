-- Isolated test database only, after uploading both PDFs for each title to private paid-packs/world/.
-- No overwrite: a conflicting ID must be reviewed.
insert into public.paid_packs
  (id, title_en, title_my, page_count, cover_path, storage_path, active)
values
  ('world-lanterns','Lanterns on the Ping','ပင်းမြစ်ပေါ်က မီးပုံးများ',12,'/shop-books/lanterns-1.jpg','world/lanterns-A4.pdf',true),
  ('world-fuji','Next Stop, Fuji','နောက်မှတ်တိုင် ဖူဂျီ',12,'/shop-books/fuji-1.jpg','world/fuji-A4.pdf',true),
  ('world-reef','Reef in Bloom','ရောင်စုံသန္တာကျောက်တန်း',12,'/shop-books/reef-1.jpg','world/reef-A4.pdf',true);
