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
# Optional: comma-separated CLUB- codes allowed on 10 devices instead of 3. Never write them in source.
supabase secrets set TRENDY_CLUB_GROUP_CODES="<private codes>"
# Do not set live Stripe keys. The public checkout is intentionally unavailable.
```

Deploy the function (`verify_jwt = false` is already configured in [`supabase/config.toml`](config.toml)):

```bash
supabase functions deploy trendy-paid-packs
```

Set these GitHub Actions / `.env` build variables for the static site so `/coloring/` connects to your Supabase project:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

## Stripe sandbox only

Use a **separate** test project with its own empty order tables, synthetic buyers and mail sink.
Apply the pack and Club migrations before `20261223_stripe_sandbox.sql`. Never point a test payment
at live content. Existing purchases are not backfilled. The client does not expose payment links;
the return page checks status only. Keep production and any previously published Payment Links
disabled independently. Changing this code cannot disable Stripe-hosted URLs already shared.

Server secrets only (never VITE variables):

- `TRENDY_STRIPE_MODE=sandbox`, `STRIPE_TEST_SECRET_KEY` (test or restricted test key),
  `STRIPE_TEST_WEBHOOK_SECRET` (test endpoint signing secret).
- `STRIPE_TEST_PRICES`: JSON object keyed by exact test Price ID. Example only:
  `{"price_testBook":{"kind":"pack","id":"cozy-cute-bold-easy","currency":"thb","amount":6900},"price_testMonthly":{"kind":"club","id":"club-monthly","currency":"thb","amount":14900}}`.
  Use integer minor units. Only one line, one unit, no discounts, taxes, trials, prorations,
  currencies converted at checkout or plan switching. Allowlist each supported currency/price.
  Club must use a recurring monthly or yearly Price matching the plan. Use dedicated test Prices.
- `TRENDY_TEST_DELIVERY_URL` and `TRENDY_TEST_DELIVERY_TOKEN`: HTTPS test-only email receiver.
  Verify Bearer auth and durably deduplicate on the Idempotency-Key header (Checkout Session ID).
  Body: `{email,code,product,idempotencyKey}`. Queue the **existing** code for the sandbox inbox;
  do not issue another. Return 2xx JSON `{accepted:true,idempotencyKey}` only after durable acceptance.
  Never log the payload. A delivery error returns a webhook error; retries after the 30s lease use
  the original code. Monitor pending receipts and resend failed events after the lease if needed.

Use test Checkout with a customer email and a return URL ending in
`/coloring/?session_id={CHECKOUT_SESSION_ID}#packs`. Subscribe the test destination at
`/functions/v1/trendy-paid-packs/stripe-webhook` to:
`checkout.session.completed`, `checkout.session.async_payment_succeeded`, `invoice.paid`,
`invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.paused`,
`customer.subscription.resumed`, `customer.subscription.deleted`, `charge.refunded`,
`refund.created`, `refund.updated`, `charge.refund.updated`. Stripe reads pin 2024-06-20.
Successful partial refunds are recorded, full refunds revoke the affected charge only; a future
paid period may restore a refunded subscription unless cancelled. Scheduled cancellation retains
the paid period. Issued PDF URLs expire after five minutes. Already saved copies cannot be recalled.

Run `node --test scripts/*.test.mjs` with local PostgreSQL binaries on PATH and a non-root user.
Tests use signed fixtures, an ephemeral database and fake delivery. Before release, repeat in Stripe
test mode with real test Price IDs, a test clock, interrupted redirects, duplicate/resend events,
mail verification and device checks. Public checkout is deliberately absent, even after tests pass.
Production enablement needs a separate reviewed change and the owner's approval.

## 4. Offline issue (isolated tests only)

The deployed handler defaults to rejecting both legacy manual issue actions,
even with an owner secret. Only isolated test fixtures enable allowOfflineIssue.

An inquiry or invoice draft is not proof of payment. Never wire an inquiry to manual issue.
Use the owner-only admin_check_payment action with a Stripe test Checkout Session ID to
check the original verified purchase and delivery status. Do not reissue on pending delivery.

```bash
curl -X POST "https://<PROJECT_REF>.supabase.co/functions/v1/trendy-paid-packs" \
  -H "Content-Type: application/json" \
  -H "x-trendy-admin-secret: <TRENDY_PACKS_ADMIN_SECRET>" \
  -d '{"action":"admin_issue","packId":"future-worlds-deluxe","channel":"manual","paymentRef":"offline-example","buyerEmail":"parent@example.com","maxDownloads":15}'
```

Send the returned `TRN-XXXX-XXXX` code to the buyer. They click **Unlock with code** in `/coloring/` to receive a 5-minute private PDF download link.
