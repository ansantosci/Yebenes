-- Read-only contract: 119 must be deployed before client use.
DO $contract119$
DECLARE v_oid oid;
BEGIN
 v_oid:=to_regprocedure('public.obtener_historial_administrativo_jugador_v1(uuid,uuid)');
 IF v_oid IS NULL THEN RAISE EXCEPTION 'FCH3D4_HISTORY_FUNCTION_MISSING'; END IF;
 IF NOT (SELECT p.prosecdef AND p.provolatile='s' FROM pg_proc p WHERE p.oid=v_oid) THEN
   RAISE EXCEPTION 'FCH3D4_HISTORY_SECURITY_OR_VOLATILITY_WRONG';
 END IF;
 IF has_function_privilege('anon',v_oid,'EXECUTE')
    OR EXISTS (SELECT 1 FROM pg_proc p,
        LATERAL aclexplode(COALESCE(p.proacl,acldefault('f',p.proowner))) acl
      WHERE p.oid=v_oid AND acl.grantee=0 AND acl.privilege_type='EXECUTE')
    OR NOT has_function_privilege('authenticated',v_oid,'EXECUTE') THEN
   RAISE EXCEPTION 'FCH3D4_HISTORY_GRANTS_WRONG';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_proc p WHERE p.oid=v_oid
   AND EXISTS (SELECT 1 FROM unnest(p.proconfig) cfg
     WHERE replace(cfg,'"','')='search_path=')) THEN
   RAISE EXCEPTION 'FCH3D4_HISTORY_SEARCH_PATH_WRONG';
 END IF;
END;
$contract119$;
