-- FCH-3E I2 / 120: read-only structural and ACL assertions.
-- Role-specific positive and negative JWT checks are Playwright YEB-CP-07/08.
BEGIN;
SET TRANSACTION READ ONLY;
DO $contract120$
DECLARE v_proc oid; v_photo oid; v_definition text; v_result text;
BEGIN
 v_proc := to_regprocedure('public.plantilla_alineabilidad_v1(uuid,uuid)');
 v_photo := to_regprocedure('public.fch3e_foto_plantilla_autorizada_v1(text)');
 IF v_proc IS NULL OR v_photo IS NULL THEN
   RAISE EXCEPTION 'CONTRACT_120_MISSING_RPC'; END IF;
 IF has_function_privilege('anon',v_proc,'EXECUTE')
   OR has_function_privilege('anon',v_photo,'EXECUTE')
   OR NOT has_function_privilege('authenticated',v_proc,'EXECUTE')
   OR NOT has_function_privilege('authenticated',v_photo,'EXECUTE')
 THEN RAISE EXCEPTION 'CONTRACT_120_WRONG_ACL'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc
                 WHERE oid=v_proc AND prosecdef AND provolatile='s')
   OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc
                 WHERE oid=v_photo AND prosecdef AND provolatile='s')
 THEN RAISE EXCEPTION 'CONTRACT_120_SECURITY_DEFINER_STABLE_REQUIRED'; END IF;
 v_definition := lower(pg_catalog.pg_get_functiondef(v_proc));
 v_result := lower(pg_catalog.pg_get_function_result(v_proc));
 IF position('roles rol' IN v_definition)=0
   OR v_definition !~ 'rol[.]codigo[[:space:]]*=[[:space:]]*''entrenador'''
   OR position('auth.uid()' IN v_definition)=0
   OR position('persona_role_is_active' IN v_definition)=0
   OR position('participacion_autorizada_v1' IN v_definition)=0
   OR position('perf01a_rrmm_estado_v1' IN v_definition)=0
   OR position('ficha_tramitada' IN v_definition)=0
   OR position('foto_jugador' IN v_definition)=0
 THEN RAISE EXCEPTION 'CONTRACT_120_SCOPE_LOGIC_MISSING'; END IF;
 IF position('resultado text' IN v_result)>0
   OR position('inscripcion_estado' IN v_result)>0
   OR position('fecha_valido_hasta' IN v_result)>0
   OR position('documento_id' IN v_result)>0
   OR position('observaciones' IN v_result)>0
   OR position('importe' IN v_result)>0
   OR position('ficha_tramitada boolean' IN v_result)=0
   OR position('reconocimiento_vigente boolean' IN v_result)=0
 THEN RAISE EXCEPTION 'CONTRACT_120_NOT_MINIMAL_OUTPUT'; END IF;
 IF NOT EXISTS (
   SELECT 1 FROM pg_catalog.pg_policies
    WHERE schemaname='storage' AND tablename='objects'
      AND policyname='fch3e_coach_validated_roster_portrait_read'
      AND cmd='SELECT' AND qual LIKE '%fch3e_foto_plantilla_autorizada_v1%'
 ) THEN RAISE EXCEPTION 'CONTRACT_120_PHOTO_POLICY_MISSING'; END IF;
 IF lower(pg_catalog.pg_get_functiondef(v_photo)) !~ 'r[.]current_documento_id[[:space:]]*=[[:space:]]*d[.]id'
   OR position('foto_jugador' IN lower(pg_catalog.pg_get_functiondef(v_photo)))=0
   OR lower(pg_catalog.pg_get_functiondef(v_photo)) !~ 'aee[.]cancelada_at[[:space:]]+is[[:space:]]+null'
 THEN RAISE EXCEPTION 'CONTRACT_120_PHOTO_SCOPE_MISSING'; END IF;
 IF EXISTS (SELECT 1 FROM public.plantilla_alineabilidad_v1(NULL::uuid,NULL::uuid))
 THEN RAISE EXCEPTION 'CONTRACT_120_NULL_GRANT_EXPOSED_ROWS'; END IF;
END $contract120$;
ROLLBACK;
