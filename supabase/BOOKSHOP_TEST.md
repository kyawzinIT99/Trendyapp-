# World Sketchbooks: local preview only

The production build contains only sample pages and free downloads. Stripe Checkout creation is
restricted to test credentials, enabled local web clients and fixed US$2 one-time prices.
No native purchase UI. Do not use live keys or the production Supabase project.

1. Use the six master PDFs from the owner’s private archive. To regenerate on the owner's Mac,
   run the private `scripts/world-books.py` with ReportLab, pypdf and Poppler. Keep the six PDFs in
   `.studio-books.local/atlas/{lanterns,fuji,reef}-{A4,A5}.pdf` outside public and Git.
2. Follow [the sandbox setup](PAID_PACKS_SETUP.md) in an isolated project.
   Upload all six private PDFs to the **private** paid-packs bucket inside world/ with the
   same file names, then load `supabase/fixtures/world-books-test.sql` in the test database.
   Use the updated test function. Do not run the fixture as a production migration.
3. In STRIPE_TEST_PRICES configure one entry per title, replacing each example key with a
   distinct Stripe test Price ID. Each Price must be active, one-time and US$2.00:
   ```json
   {
     "price_example1":{"id":"world-lanterns","kind":"pack","currency":"usd","amount":200},
     "price_example2":{"id":"world-fuji","kind":"pack","currency":"usd","amount":200},
     "price_example3":{"id":"world-reef","kind":"pack","currency":"usd","amount":200}
   }
   ```
   The shared Buy panel also sells the two Studio packs and VIP. To test those, add test Prices for
   `cozy-cute-bold-easy` (pack, thb, 6900), `shop-school-commercial-pack` (pack, thb, 10000),
   `club-monthly` (club, thb, 14900, monthly) and `club-yearly` (club, thb, 119000, yearly), and upload
   each pack PDF to `packs/<id>.pdf` in the private bucket. The allowlist is `CHECKOUT_PRODUCTS` in
   `functions/trendy-paid-packs/stripe.js`; display details are in `src/shop/products.js`.
4. Use a dedicated test environment with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY for
   that test project. Set VITE_TRENDY_BOOK_SANDBOX=1, run `npm run dev -- --port 5186` and open `http://127.0.0.1:5186/`.
   The default dev port 5174 is not an allowed checkout origin.
   Do not expose secret keys in the frontend. A successful return displays status, not codes.
5. Verify each title with a Stripe test payment and test email receiver. Close one checkout
   after payment before redirect, redeem its TRN code at the shop, inspect both paper sizes,
   then refund in test mode and verify that no further URLs are issued. Before any public
   launch check discounts, currency settings, delivery, product licences and owner approval.
