-- Contract 116 | READ ONLY. Runs in TEST and DEMO; never schedules jobs.
DO $contract116$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_extension e
    WHERE e.extname = 'pg_cron' AND e.extnamespace = 'pg_catalog'::regnamespace
  ) THEN
    RAISE EXCEPTION 'CONTRACT_116_PG_CRON_MISSING_OR_WRONG_SCHEMA';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_extension e
    WHERE e.extname = 'pg_net' AND e.extnamespace = 'extensions'::regnamespace
  ) THEN
    RAISE EXCEPTION 'CONTRACT_116_PG_NET_MISSING_OR_WRONG_SCHEMA';
  END IF;
  IF to_regclass('cron.job') IS NULL OR to_regclass('net._http_response') IS NULL THEN
    RAISE EXCEPTION 'CONTRACT_116_REQUIRED_EXTENSION_OBJECTS_MISSING';
  END IF;
END $contract116$;
