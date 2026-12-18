-- 116 | SEC-NOTIF-TEST | Enable supported scheduling/HTTP extensions.
-- Scope: infrastructure only. No jobs, secrets, HTTP requests or SMTP actions.
-- Portable: first install in TEST; later a no-op on DEMO if extensions already exist.
-- Deploy through the controlled migrations workflow; do not execute in SQL Editor.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';

DO $guard116$
BEGIN
  IF current_database() <> 'postgres' OR current_user <> 'postgres' THEN
    RAISE EXCEPTION 'SEC_NOTIF_116_REQUIRES_CONTROLLED_POSTGRES_DEPLOY';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron')
     OR NOT EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_net') THEN
    RAISE EXCEPTION 'SEC_NOTIF_116_REQUIRED_EXTENSIONS_NOT_AVAILABLE';
  END IF;
END $guard116$;

-- Official Supabase placement: pg_cron in pg_catalog; pg_net in extensions.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

DO $verify116$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_extension e
    WHERE e.extname = 'pg_cron' AND e.extnamespace = 'pg_catalog'::regnamespace
  ) THEN
    RAISE EXCEPTION 'SEC_NOTIF_116_PG_CRON_SCHEMA_MISMATCH';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_extension e
    WHERE e.extname = 'pg_net' AND e.extnamespace = 'extensions'::regnamespace
  ) THEN
    RAISE EXCEPTION 'SEC_NOTIF_116_PG_NET_SCHEMA_MISMATCH';
  END IF;
END $verify116$;
COMMIT;
