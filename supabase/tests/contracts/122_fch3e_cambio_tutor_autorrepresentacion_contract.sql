-- FCH-3E/I5: read-only structural/ACL verification. No test players edited.
-- Authenticated Administrator/Club/Tutor real-JWT scenarios require isolated TEST-S.
BEGIN;
SET TRANSACTION READ ONLY;
DO $contract122$
DECLARE v_proc oid; v_sql text;
BEGIN
 v_proc:=to_regprocedure('public.cambiar_tutor_jugador_v1(uuid,uuid,text,uuid)');
 IF v_proc IS NULL THEN RAISE EXCEPTION 'CONTRACT_122_RPC_NOT_INSTALLED'; END IF;
 IF has_function_privilege('anon',v_proc,'EXECUTE')
    OR NOT has_function_privilege('authenticated',v_proc,'EXECUTE')
 THEN RAISE EXCEPTION 'CONTRACT_122_WRONG_ACL'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc
      WHERE oid=v_proc AND prosecdef AND provolatile='v')
 THEN RAISE EXCEPTION 'CONTRACT_122_SECURITY_DEFINER_VOLATILE_REQUIRED'; END IF;
 v_sql:=lower(pg_catalog.pg_get_functiondef(v_proc));
 IF position('set search_path to ''''' IN v_sql)=0
   AND position('set search_path = ''''' IN v_sql)=0
 THEN RAISE EXCEPTION 'CONTRACT_122_SEARCH_PATH'; END IF;
 IF position('private.has_role(''administrador'')' IN v_sql)=0
   OR position('auth.uid()' IN v_sql)=0
   OR position('for update of j' IN v_sql)=0
   OR position('for update' IN v_sql)=0
   OR position('is distinct from p_representacion_actual_id' IN v_sql)=0
   OR position('representaciones_jugador' IN v_sql)=0
   OR position('persona_role_is_active' IN v_sql)=0
   OR position('public.documentos_identidad' IN v_sql)=0
   OR position('v_today-1' IN v_sql)=0
   OR position('public.auditoria' IN v_sql)=0
   OR position('public.notificaciones_salida' IN v_sql)=0
   OR position('fch3e_tutor_adult_manual_review' IN v_sql)=0
 THEN RAISE EXCEPTION 'CONTRACT_122_SAFEGUARDS_OR_HISTORY_MISSING'; END IF;
 IF position('insert into public.personas' IN v_sql)>0
   OR position('insert into public.persona_roles' IN v_sql)>0
   OR position('insert into auth.users' IN v_sql)>0
   OR position('update public.inscripciones' IN v_sql)>0
   OR position('update public.documentos_identidad' IN v_sql)>0
 THEN RAISE EXCEPTION 'CONTRACT_122_MUST_NOT_CHANGE_IDENTITY_OR_HISTORY'; END IF;
 -- No session = no authorization: must reject BEFORE any mutation.
 BEGIN
   PERFORM * FROM public.cambiar_tutor_jugador_v1(NULL::uuid,NULL::uuid,NULL::text,NULL::uuid);
   RAISE EXCEPTION 'CONTRACT_122_NO_AUTH_ACCEPTED';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN
   IF SQLERRM<>'FCH3E_TUTOR_UNAUTHORIZED' THEN RAISE; END IF;
 END;
 -- Verify the two existing scheduled processors remain installed. They are
 -- NOT invoked by this RPC and do not belong to browser sessions.
 IF to_regprocedure('public.procesar_preparacion_mayoria_edad()') IS NULL
    OR to_regprocedure('public.procesar_mayorias_edad()') IS NULL
 THEN RAISE EXCEPTION 'CONTRACT_122_ADULT_PROCESSORS_MISSING'; END IF;
END $contract122$;
ROLLBACK;
