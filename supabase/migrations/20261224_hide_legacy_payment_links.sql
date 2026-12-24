-- Keep existing free catalogue fields available without publishing old payment URLs.
revoke select (stripe_payment_link) on public.paid_packs from public, anon, authenticated;
