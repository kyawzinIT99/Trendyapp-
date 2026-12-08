import { createSellerActions } from './handler.js';

const storefront = 'https://kyawzinit99.github.io';
const extraOrigins = (Deno.env.get('TRENDY_SELLER_ORIGINS') || '').split(',').map((value) => value.trim()).filter(Boolean);

Deno.serve(createSellerActions({
  supabaseUrl: Deno.env.get('SUPABASE_URL'),
  supabasePublishableKey: Deno.env.get('TRENDY_SUPABASE_PUBLISHABLE_KEY') || Deno.env.get('SUPABASE_ANON_KEY'),
  courierWebhookUrl: Deno.env.get('TRENDY_COURIER_WEBHOOK_URL'),
  courierSecret: Deno.env.get('TRENDY_COURIER_WEBHOOK_SECRET'),
  allowedOrigins: [storefront, ...extraOrigins],
}));
