-- EJECUTAR SOLO EN SUPABASE TEST. No cambia cron.job ni cron.job_run_details.
-- Ejecutar como propietario con visibilidad completa de pg_cron (SQL Editor).
-- Devuelve SOLO nombres, planificaciones, estados y marcas temporales de DOS jobs.
-- V0.6.7: hasta 500 ejecuciones POR TRABAJO (no 500 globales).
-- No devuelve comandos SQL, URLs, respuestas HTTP, datos de negocio ni secretos.
BEGIN;
CREATE OR REPLACE FUNCTION public.yebenes_audit_cron_snapshot_v1()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, cron
AS $function$
  SELECT jsonb_build_object(
    'jobs', COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'jobname', j.jobname, 'schedule', j.schedule, 'active', j.active)
      ORDER BY j.jobname)
      FROM cron.job AS j
      WHERE j.jobname IN ('mantenimiento-diario-club', 'notificaciones-operativas-cada-minuto')),'[]'::jsonb),
    'runs', COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'jobname', x.jobname, 'status', x.status,
      'start_time', x.start_time, 'end_time', x.end_time)
      ORDER BY x.start_time DESC)
      FROM (
        SELECT jobname, status, start_time, end_time
        FROM (
          SELECT j.jobname, d.status, d.start_time, d.end_time,
                 row_number() OVER (PARTITION BY j.jobname ORDER BY d.start_time DESC) AS rn
          FROM cron.job_run_details AS d
          JOIN cron.job AS j ON j.jobid = d.jobid
          WHERE j.jobname IN ('mantenimiento-diario-club', 'notificaciones-operativas-cada-minuto')
            AND d.start_time >= now() - interval '72 hours'
        ) per_job
        WHERE rn <= 500
      ) AS x),'[]'::jsonb)
  );
$function$;
-- Function must be owned by the privileged SQL Editor role; check below.
REVOKE ALL ON FUNCTION public.yebenes_audit_cron_snapshot_v1() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.yebenes_audit_cron_snapshot_v1() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.yebenes_audit_cron_snapshot_v1() TO yebenes_audit_reader;
COMMIT;
SELECT p.proname, pg_get_userbyid(p.proowner) AS owner,
       p.prosecdef AS security_definer,
       has_function_privilege('yebenes_audit_reader', p.oid, 'EXECUTE') AS reader_can_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS app_can_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.proname='yebenes_audit_cron_snapshot_v1';
SELECT jsonb_array_length(s.snapshot->'jobs') AS jobs_visibles,
       jsonb_array_length(s.snapshot->'runs') AS ejecuciones_72h
FROM (SELECT public.yebenes_audit_cron_snapshot_v1() AS snapshot) s;
