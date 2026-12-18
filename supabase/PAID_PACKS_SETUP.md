# Trendy Studio Paid Packs — Supabase Free-Tier Setup

This keeps all free storybook HTML pages, covers, PNGs, and birthday MP4 assets on **GitHub Pages** (`trendyshop.app`, \$0 bandwidth), and stores only paid printable bundles and unlock codes inside **Supabase Free**.

## 1. Run the database & storage migration

1. Open your Supabase project -> **SQL Editor**.
2. Paste and run [`supabase/migrations/20261218_paid_packs.sql`](migrations/20261218_paid_packs.sql).
3. Confirm:
   - Tables created: `public.paid_packs` (2 starter rows), `public.pack_orders`, `public.studio_daily_metrics`
   - Private Storage bucket created: `paid-packs` (`public = false`)

## 2. Upload paid PDFs privately

1. Open **Storage -> paid-packs**.
2. Create folder `packs/` and upload:
   - `packs/future-worlds-deluxe.pdf`
   - `packs/mega-bilingual-bundle.pdf`
3. Keep the bucket **private** (never make it public). Downloads are issued as 5-minute signed URLs only after checking `pack_orders`.

## 3. Deploy the Edge Function (`trendy-paid-packs`)

Set secrets on your Supabase project:

```bash
supabase secrets set TRENDY_PACKS_ADMIN_SECRET="choose-a-long-random-secret"
# Optional if using Stripe Checkout redirects (?session_id={CHECKOUT_SESSION_ID}):
supabase secrets set STRIPE_SECRET_KEY="sk_live_..."
```

Deploy the function (`verify_jwt = false` is already configured in [`supabase/config.toml`](config.toml)):

```bash
supabase functions deploy trendy-paid-packs
```

Set these GitHub Actions / `.env` build variables for the static site so `/coloring/` connects to your Supabase project:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

## 4. Issue a manual unlock code (Telegram / QR Pay / Viber orders)

```bash
curl -X POST "https://<PROJECT_REF>.supabase.co/functions/v1/trendy-paid-packs" \
  -H "Content-Type: application/json" \
  -H "x-trendy-admin-secret: <TRENDY_PACKS_ADMIN_SECRET>" \
  -d '{"action":"admin_issue","packId":"future-worlds-deluxe","channel":"telegram","buyerEmail":"parent@example.com","maxDownloads":15}'
```

Send the returned `TRN-XXXX-XXXX` code to the buyer. They click **Unlock with code** in `/coloring/` to receive a 5-minute private PDF download link.
