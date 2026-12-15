-- Contract 115 (READ ONLY): checks the authorized facade and all 112 closed contracts.
DO $contract115$
DECLARE
  v_public regprocedure := to_regprocedure('public.perf01a_cambiar_equipo_autorizado_v2(uuid,uuid,bigint,uuid,uuid,text)');
  v_body text;
  v_owner text;
BEGIN
 IF v_public IS NULL THEN RAISE EXCEPTION 'CONTRACT_115_MISSING_FACADE'; END IF;
 IF NOT EXISTS (
   SELECT 1 FROM pg_proc p
   WHERE p.oid=v_public AND p.prosecdef IS TRUE
     AND p.prorettype='jsonb'::regtype
     AND EXISTS (SELECT 1 FROM unnest(p.proconfig) cfg WHERE replace(cfg,'"','')='search_path=')
 ) THEN RAISE EXCEPTION 'CONTRACT_115_FACADE_CONFIGURATION'; END IF;
 IF NOT has_function_privilege('authenticated',v_public,'EXECUTE')
    OR has_function_privilege('anon',v_public,'EXECUTE')
    OR EXISTS (SELECT 1 FROM pg_proc p, LATERAL aclexplode(COALESCE(p.proacl,acldefault('f',p.proowner))) acl WHERE p.oid=v_public AND acl.grantee=0 AND acl.privilege_type='EXECUTE')
 THEN RAISE EXCEPTION 'CONTRACT_115_FACADE_ACL'; END IF;
 IF has_function_privilege('authenticated','public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)','EXECUTE')
    OR has_function_privilege('authenticated','public.perf01a_cambiar_estado_inscripcion_v1(uuid,text,bigint,uuid,uuid,text)','EXECUTE')
    OR has_function_privilege('authenticated','public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)','EXECUTE')
 THEN RAISE EXCEPTION 'CONTRACT_115_V1_PERMISSION_REGRESSION'; END IF;
 v_owner := pg_get_userbyid((SELECT p.proowner FROM pg_proc p WHERE p.oid=v_public));
 IF v_owner <> pg_get_userbyid((SELECT p.proowner FROM pg_proc p
     WHERE p.oid='public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)'::regprocedure))
 THEN RAISE EXCEPTION 'CONTRACT_115_OWNER_MISMATCH'; END IF;
 v_body := pg_get_functiondef(v_public);
 IF position('auth.uid()' in v_body)=0 OR position('public.perf01a_cambiar_equipo_v1(' in v_body)=0
 THEN RAISE EXCEPTION 'CONTRACT_115_DELEGATION_MISSING'; END IF;
END $contract115$;
