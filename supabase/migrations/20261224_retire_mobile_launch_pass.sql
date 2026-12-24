-- Preserve paid memberships, redeemed codes and historical pass rows.
begin;
update public.studio_app_settings set enabled = false, updated_at = now()
  where key = 'launch_pass_60d' and enabled;
update public.studio_launch_passes set status = 'revoked'
  where status = 'active' and expires_at > now();
commit;
