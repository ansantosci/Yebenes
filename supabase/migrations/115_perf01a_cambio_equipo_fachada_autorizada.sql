-- 115 | PERF-01A | Fachada de cambio de equipo sin alterar el contrato cerrado de 112.
-- APPEND ONLY. No cambia RLS, tablas, triggers, datos ni las funciones v1.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '75s';
DO $guard115$
BEGIN
 IF current_database() <> 'postgres' OR current_user <> 'postgres' THEN
   RAISE EXCEPTION 'PERF01A_115_REQUIRES_CONTROLLED_POSTGRES_DEPLOY';
 END IF;
 IF to_regprocedure('public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)') IS NULL
    OR to_regprocedure('public.perf01a_cambiar_estado_inscripcion_v1(uuid,text,bigint,uuid,uuid,text)') IS NULL
    OR to_regprocedure('public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)') IS NULL
    OR to_regprocedure('public.perf01a_cambiar_equipo_autorizado_v2(uuid,uuid,bigint,uuid,uuid,text)') IS NOT NULL
 THEN RAISE EXCEPTION 'PERF01A_115_PRECONDITIONS_NOT_MET'; END IF;
 IF has_function_privilege('authenticated','public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)','EXECUTE')
    OR has_function_privilege('authenticated','public.perf01a_cambiar_estado_inscripcion_v1(uuid,text,bigint,uuid,uuid,text)','EXECUTE')
    OR has_function_privilege('authenticated','public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)','EXECUTE')
 THEN RAISE EXCEPTION 'PERF01A_115_V1_ACL_CONTRACT_NOT_MET'; END IF;
END $guard115$;

CREATE FUNCTION public.perf01a_cambiar_equipo_autorizado_v2(
  p_inscripcion_id uuid,
  p_equipo_nuevo_id uuid,
  p_revision_esperada bigint,
  p_persona_rol_id uuid,
  p_idempotency_key uuid,
  p_motivo text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $body115$
BEGIN
  -- Asegurar JWT real; la v1 revalida rol activo, titular, capacidad players.manage,
  -- revision CAS, idempotencia, compatibilidad del equipo y auditoria.
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_AUTH_REQUIRED';
  END IF;
  RETURN public.perf01a_cambiar_equipo_v1(
    p_inscripcion_id, p_equipo_nuevo_id, p_revision_esperada,
    p_persona_rol_id, p_idempotency_key, p_motivo
  );
END;
$body115$;

REVOKE ALL ON FUNCTION public.perf01a_cambiar_equipo_autorizado_v2(uuid,uuid,bigint,uuid,uuid,text)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.perf01a_cambiar_equipo_autorizado_v2(uuid,uuid,bigint,uuid,uuid,text)
  TO authenticated;
COMMIT;
