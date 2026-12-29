-- FCH-3D.4 contract 118 - READ ONLY. Run against TEST after deployment of 118.
DO $contract118$
DECLARE
 v_state regprocedure:=to_regprocedure('public.perf01a_cambiar_estado_inscripcion_autorizado_v2(uuid,text,bigint,uuid,uuid,text,text)');
 v_activity regprocedure:=to_regprocedure('public.perf01a_cambiar_actividad_jugador_autorizado_v2(uuid,boolean,bigint,uuid,uuid,text)');
 v_fn regprocedure;
 v_text text;
BEGIN
 IF v_state IS NULL OR v_activity IS NULL THEN RAISE EXCEPTION 'CONTRACT_118_FACADE_ABSENT'; END IF;
 FOREACH v_fn IN ARRAY ARRAY[v_state,v_activity] LOOP
  IF NOT EXISTS(SELECT 1 FROM pg_proc p
     WHERE p.oid=v_fn AND p.prosecdef IS TRUE AND p.prorettype='jsonb'::regtype
       AND EXISTS(SELECT 1 FROM unnest(p.proconfig) cfg WHERE replace(cfg,'"','')='search_path='))
  THEN RAISE EXCEPTION 'CONTRACT_118_SECURITY_CONFIGURATION'; END IF;
  IF NOT has_function_privilege('authenticated',v_fn,'EXECUTE')
     OR has_function_privilege('anon',v_fn,'EXECUTE')
     OR EXISTS(SELECT 1 FROM pg_proc p,
       LATERAL aclexplode(COALESCE(p.proacl,acldefault('f',p.proowner))) acl
       WHERE p.oid=v_fn AND acl.grantee=0 AND acl.privilege_type='EXECUTE')
  THEN RAISE EXCEPTION 'CONTRACT_118_EXECUTE_POLICY'; END IF;
 END LOOP;
 IF has_function_privilege('authenticated','public.perf01a_cambiar_estado_inscripcion_v1(uuid,text,bigint,uuid,uuid,text)','EXECUTE')
   OR has_function_privilege('authenticated','public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)','EXECUTE')
 THEN RAISE EXCEPTION 'CONTRACT_118_INTERNAL_V1_EXPOSED'; END IF;
 SELECT pg_get_functiondef(v_state) INTO v_text;
 IF position('PERF01A_REVISION_CONFLICT' IN v_text)=0
   OR position('solicitar_correcciones_inscripcion' IN v_text)=0
   OR position('perf01a_cambiar_estado_inscripcion_v1' IN v_text)=0
   OR position('lista_para_federar' IN v_text)=0
   OR position('ficha_tramitada' IN v_text)=0
   OR position('perf01a_rpc_idempotencia' IN v_text)=0
 THEN RAISE EXCEPTION 'CONTRACT_118_STATE_GUARDS_MISSING'; END IF;
 SELECT pg_get_functiondef(v_activity) INTO v_text;
 IF position('perf01a_cambiar_actividad_jugador_v1' IN v_text)=0
 THEN RAISE EXCEPTION 'CONTRACT_118_ACTIVITY_DELEGATION_MISSING'; END IF;
END $contract118$;
