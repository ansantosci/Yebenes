-- Ejecutar EXCLUSIVAMENTE en SQL Editor de Supabase TEST tras confirmar proyecto. SOLO LECTURA.
BEGIN READ ONLY;
WITH rpc AS (
 SELECT p.proname, p.oid::regprocedure::text AS signature,
 has_function_privilege('authenticated',p.oid,'EXECUTE') AS authenticated_execute,
 has_function_privilege('anon',p.oid,'EXECUTE') AS anon_execute
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.proname IN
 ('perf01a_cambiar_equipo_autorizado_v2','perf01a_cambiar_equipo_v1',
 'perf01a_cambiar_estado_inscripcion_v1','perf01a_cambiar_actividad_jugador_v1',
 'procesar_preparacion_mayoria_edad','procesar_mayorias_edad')
), jobs AS (
 SELECT jobname,schedule,active FROM cron.job
 WHERE jobname IN ('mantenimiento-diario-club','notificaciones-operativas-cada-minuto')
)
SELECT jsonb_build_object('scope','TEST_READ_ONLY','rpc',COALESCE((SELECT jsonb_agg(to_jsonb(rpc)) FROM rpc),'[]'::jsonb),
'jobs',COALESCE((SELECT jsonb_agg(to_jsonb(jobs)) FROM jobs),'[]'::jsonb),
'expected_rpc_count',6,'expected_job_count',2) AS yebenes_regression_catalog;
ROLLBACK;
