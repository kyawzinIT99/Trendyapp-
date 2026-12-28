-- Live AI Voice was removed on 28 December 2026. This table only counted its daily use.
-- "restrict" stops the removal if anything else still depends on the table.
drop table if exists public.studio_voice_usage restrict;
