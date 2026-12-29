-- FCH-3E/I4 121: structural / ACL verification, read-only on TEST-S.
-- Positive+negative real-JWT scenarios require isolated authorized TEST-S with RESET.
BEGIN;
SET TRANSACTION READ ONLY;
DO $contract121$
DECLARE v_proc oid; v_sql text; v_result text;
BEGIN
 v_proc:=to_regprocedure('public.renovar_inscripcion_jugador_v1(uuid,uuid)');
 IF v_proc IS NULL THEN RAISE EXCEPTION 'CONTRACT_121_RPC_NOT_INSTALLED'; END IF;
 IF has_function_privilege('anon',v_proc,'EXECUTE')
   OR NOT has_function_privilege('authenticated',v_proc,'EXECUTE')
 THEN RAISE EXCEPTION 'CONTRACT_121_WRONG_ACL'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_proc
      WHERE oid=v_proc AND prosecdef AND provolatile='v')
 THEN RAISE EXCEPTION 'CONTRACT_121_VOLATILE_SECURITY_DEFINER_REQUIRED'; END IF;
 v_sql:=lower(pg_catalog.pg_get_functiondef(v_proc));
 v_result:=lower(pg_catalog.pg_get_function_result(v_proc));
 IF position('set search_path to ''''' IN v_sql)=0
   AND position('set search_path = ''''' IN v_sql)=0
 THEN RAISE EXCEPTION 'CONTRACT_121_SEARCH_PATH_NOT_LOCKED'; END IF;
 IF position('inscripcion_id uuid' IN v_result)=0 OR position('creada boolean' IN v_result)=0
 THEN RAISE EXCEPTION 'CONTRACT_121_RETURN_SHAPE'; END IF;
 IF position('for update of j' IN v_sql)=0
   OR position('auth.uid()' IN v_sql)=0
   OR position('persona_role_is_active' IN v_sql)=0
   OR position('representaciones_jugador' IN v_sql)=0
   OR position('historico_estados_inscripcion' IN v_sql)=0
   OR position('public.auditoria' IN v_sql)=0
   OR position('''activa''' IN v_sql)=0
   OR position('''cancelada''' IN v_sql)=0
   OR position('return query select v_ins_id, false' IN v_sql)=0
   OR position('insert into public.inscripciones' IN v_sql)=0
 THEN RAISE EXCEPTION 'CONTRACT_121_SCOPE_OR_AUDIT_MISSING'; END IF;
 IF position('insert into public.personas' IN v_sql)>0
   OR position('insert into public.jugadores' IN v_sql)>0
   OR position('insert into public.representaciones_jugador' IN v_sql)>0
 THEN RAISE EXCEPTION 'CONTRACT_121_DUPLICATE_IDENTITY'; END IF;
 -- Negative test: RPC with no auth context must always reject before any write.
 BEGIN
   PERFORM * FROM public.renovar_inscripcion_jugador_v1(NULL::uuid,NULL::uuid);
   RAISE EXCEPTION 'CONTRACT_121_ANON_INPUT_ACCEPTED';
 EXCEPTION WHEN SQLSTATE 'P0001' THEN
   IF SQLERRM<>'FCH3E_RENEWAL_INVALID_REQUEST' THEN RAISE; END IF;
 END;
END $contract121$;
ROLLBACK;
