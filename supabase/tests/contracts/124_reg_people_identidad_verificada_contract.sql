-- REG-PEOPLE/I1: read-only deployment contract (no Auth writes, no test identities).
BEGIN TRANSACTION READ ONLY;
DO $reg_people_contract$
DECLARE
 v_rpc regprocedure:=to_regprocedure('public.reg_people_crear_identidad_v1(text,text,text,date,text)');
 v_def text;
BEGIN
 IF v_rpc IS NULL THEN RAISE EXCEPTION 'REG_PEOPLE_124_RPC_MISSING'; END IF;
 IF NOT has_function_privilege('authenticated',v_rpc,'EXECUTE')
    OR has_function_privilege('anon',v_rpc,'EXECUTE')
    OR EXISTS (SELECT 1 FROM pg_proc p, pg_catalog.aclexplode(coalesce(p.proacl,pg_catalog.acldefault('f',p.proowner))) acl
               WHERE p.oid=v_rpc AND acl.grantee=0 AND acl.privilege_type='EXECUTE')
 THEN RAISE EXCEPTION 'REG_PEOPLE_124_GRANTS_INVALID'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=v_rpc AND p.prosecdef=true
   AND EXISTS(SELECT 1 FROM unnest(p.proconfig) cfg WHERE replace(cfg,'"','')='search_path='))
 THEN RAISE EXCEPTION 'REG_PEOPLE_124_SECURITY_CONTEXT'; END IF;
 SELECT pg_get_functiondef(v_rpc) INTO v_def;
 IF position('email_confirmed_at IS NOT NULL' IN v_def)=0
    OR position('auth.uid()' IN v_def)=0
    OR position('pg_advisory_xact_lock' IN v_def)=0
    OR position('REG_PEOPLE_IDENTITY_REVIEW_REQUIRED' IN v_def)=0
    OR position('REG_PEOPLE_INVALID_IDENTITY' IN v_def)=0
    OR position('INSERT INTO public.personas' IN v_def)=0
    OR position('INSERT INTO public.auditoria' IN v_def)=0
 THEN RAISE EXCEPTION 'REG_PEOPLE_124_GUARDS_MISSING'; END IF;
 IF position('persona_roles' IN v_def)>0 OR position('public.jugadores' IN v_def)>0
 THEN RAISE EXCEPTION 'REG_PEOPLE_124_UNEXPECTED_ROLE_OR_PLAYER_WRITE'; END IF;
 IF to_regprocedure('public.registrar_mi_perfil(text,text,text,date,text,text,text,text)') IS NULL
 THEN RAISE EXCEPTION 'REG_PEOPLE_124_LEGACY_COMPAT_MISSING'; END IF;
END $reg_people_contract$;
ROLLBACK;
