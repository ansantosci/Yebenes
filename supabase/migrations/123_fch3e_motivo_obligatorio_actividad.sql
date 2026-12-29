-- FCH-3E/I6: require an explicit operator reason on both activity transitions.
-- Preserve the existing facade, its grant, and the canonical PERF-01A v1 CAS,
-- idempotency, dates, actor checks and immutable audit. No data backfill.
BEGIN;
DO $fch3e_123_preflight$
BEGIN
 IF to_regprocedure('public.perf01a_cambiar_actividad_jugador_autorizado_v2(uuid,boolean,bigint,uuid,uuid,text)') IS NULL
    OR to_regprocedure('public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)') IS NULL
 THEN RAISE EXCEPTION 'FCH3E_I6_REQUIRES_MIGRATION_118'; END IF;
END $fch3e_123_preflight$;

CREATE OR REPLACE FUNCTION public.perf01a_cambiar_actividad_jugador_autorizado_v2(
  p_jugador_id uuid,p_activo_nuevo boolean,p_revision_esperada bigint,
  p_persona_rol_id uuid,p_idempotency_key uuid,p_motivo text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path=''
AS $fch3e_123_activity$
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_AUTH_REQUIRED';
 END IF;
 IF p_motivo IS NULL OR pg_catalog.char_length(pg_catalog.btrim(p_motivo)) NOT BETWEEN 12 AND 500 THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_ACTIVITY_REASON_REQUIRED';
 END IF;
 -- The existing v1 function is the sole writer and owner of player status,
 -- CAS revision, idempotency, security checks, and audit history.
 RETURN public.perf01a_cambiar_actividad_jugador_v1(
   p_jugador_id,p_activo_nuevo,p_revision_esperada,
   p_persona_rol_id,p_idempotency_key,pg_catalog.btrim(p_motivo)
 );
END;
$fch3e_123_activity$;

REVOKE ALL ON FUNCTION public.perf01a_cambiar_actividad_jugador_autorizado_v2(uuid,boolean,bigint,uuid,uuid,text)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.perf01a_cambiar_actividad_jugador_autorizado_v2(uuid,boolean,bigint,uuid,uuid,text)
  TO authenticated;
COMMIT;
