-- FCH-3E/I6: read-only deployment contract; never write player rows.
BEGIN TRANSACTION READ ONLY;
DO $fch3e_contract_123$
DECLARE
 v_facade regprocedure:=to_regprocedure('public.perf01a_cambiar_actividad_jugador_autorizado_v2(uuid,boolean,bigint,uuid,uuid,text)');
 v_impl text;
BEGIN
 IF v_facade IS NULL THEN RAISE EXCEPTION 'CONTRACT_123_ACTIVITY_FACADE_ABSENT'; END IF;
 IF NOT has_function_privilege('authenticated',v_facade,'EXECUTE')
   OR has_function_privilege('anon',v_facade,'EXECUTE')
   OR has_function_privilege('authenticated','public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)','EXECUTE')
 THEN RAISE EXCEPTION 'CONTRACT_123_ACTIVITY_EXECUTE_POLICY'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc p
   WHERE p.oid=v_facade AND p.prosecdef IS TRUE AND p.prorettype='jsonb'::regtype
     AND EXISTS(SELECT 1 FROM unnest(p.proconfig) cfg WHERE replace(cfg,'"','')='search_path='))
 THEN RAISE EXCEPTION 'CONTRACT_123_SECURITY_CONFIGURATION'; END IF;
 SELECT pg_get_functiondef(v_facade) INTO v_impl;
 IF position('FCH3E_ACTIVITY_REASON_REQUIRED' IN v_impl)=0
   OR position('char_length' IN v_impl)=0
   OR position('btrim' IN v_impl)=0
   OR position('BETWEEN 12 AND 500' IN v_impl)=0
   OR position('auth.uid()' IN v_impl)=0
   OR position('perf01a_cambiar_actividad_jugador_v1' IN v_impl)=0
 THEN RAISE EXCEPTION 'CONTRACT_123_MANDATORY_REASON_NOT_ENFORCED'; END IF;
END $fch3e_contract_123$;
ROLLBACK;
