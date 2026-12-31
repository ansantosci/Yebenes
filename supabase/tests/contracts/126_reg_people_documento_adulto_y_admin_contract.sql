-- REG-PEOPLE V291.170: read-only deployment contract; never creates Auth users.
BEGIN TRANSACTION READ ONLY;
DO $contract$
DECLARE v_self regprocedure:=to_regprocedure('public.reg_people_crear_identidad_con_documento_v2(text,text,text,date,text,text,text)');
 v_admin regprocedure:=to_regprocedure('public.reg_people_guardar_persona_documento_admin_v1(uuid,text,text,text,text,text,date,boolean,text,text)');
 v_private regprocedure:=to_regprocedure('private.reg_people_guardar_documento_admin_v1(uuid,text,text)');
 v_birth_guard regprocedure:=to_regprocedure('private.reg_people_guard_signup_birth_v1()');
 v_role regprocedure:=to_regprocedure('public.reg_people_activar_perfil_v1(text)');
 v_fn regprocedure;v_def text;
BEGIN
 IF v_self IS NULL OR v_admin IS NULL OR v_private IS NULL OR v_role IS NULL OR v_birth_guard IS NULL
 THEN RAISE EXCEPTION 'REG_PEOPLE_126_RPC_MISSING'; END IF;
 FOREACH v_fn IN ARRAY ARRAY[v_self,v_admin,v_role] LOOP
  IF NOT has_function_privilege('authenticated',v_fn,'EXECUTE')
    OR has_function_privilege('anon',v_fn,'EXECUTE')
    OR EXISTS(SELECT 1 FROM pg_proc p,pg_catalog.aclexplode(coalesce(p.proacl,pg_catalog.acldefault('f',p.proowner))) acl
      WHERE p.oid=v_fn AND acl.grantee=0 AND acl.privilege_type='EXECUTE')
  THEN RAISE EXCEPTION 'REG_PEOPLE_126_ACL_INVALID: %',v_fn; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=v_fn AND p.prosecdef
    AND EXISTS(SELECT 1 FROM pg_catalog.unnest(p.proconfig) cfg WHERE pg_catalog.replace(cfg,'"','')='search_path='))
  THEN RAISE EXCEPTION 'REG_PEOPLE_126_SEARCH_PATH_INVALID: %',v_fn; END IF;
 END LOOP;
 IF has_function_privilege('authenticated',v_private,'EXECUTE') OR has_function_privilege('anon',v_private,'EXECUTE')
 OR has_function_privilege('authenticated',v_birth_guard,'EXECUTE') OR has_function_privilege('anon',v_birth_guard,'EXECUTE')
 THEN RAISE EXCEPTION 'REG_PEOPLE_126_PRIVATE_RPC_EXPOSED'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger t
  WHERE t.tgrelid='public.personas'::regclass AND t.tgname='reg_people_public_signup_birth_guard'
   AND NOT t.tgisinternal AND t.tgfoid=v_birth_guard)
 THEN RAISE EXCEPTION 'REG_PEOPLE_126_SIGNUP_BIRTH_GUARD_MISSING'; END IF;
 SELECT pg_get_functiondef(v_birth_guard) INTO v_def;
 IF position('club_signup_birth_date' IN v_def)=0
   OR position('REG_PEOPLE_SIGNUP_BIRTH_MISMATCH' IN v_def)=0
   OR position('REG_PEOPLE_ADULT_IDENTITY_REQUIRED' IN v_def)=0
 THEN RAISE EXCEPTION 'REG_PEOPLE_126_SIGNUP_BIRTH_CHECK_MISSING'; END IF;
 SELECT pg_get_functiondef(v_self) INTO v_def;
 IF position('reg_people_crear_identidad_v1' IN v_def)=0
  OR position('reg_people_documento_tutor_v1' IN v_def)=0
  OR position('REG_PEOPLE_ADULT_DOCUMENT_REQUIRED' IN v_def)=0
 THEN RAISE EXCEPTION 'REG_PEOPLE_126_ATOMIC_ONBOARDING_MISSING'; END IF;
 SELECT pg_get_functiondef(v_admin) INTO v_def;
 IF position('REG_PEOPLE_BIRTH_REQUIRED' IN v_def)=0
  OR position('REG_PEOPLE_ADULT_DOCUMENT_REQUIRED' IN v_def)=0
  OR position('guardar_persona_admin' IN v_def)=0
  OR position('reg_people_guardar_documento_admin_v1' IN v_def)=0
 THEN RAISE EXCEPTION 'REG_PEOPLE_126_ADMIN_DOC_MISSING'; END IF;
 SELECT pg_get_functiondef(v_role) INTO v_def;
 IF position('REG_PEOPLE_TUTOR_DOCUMENT_REQUIRED' IN v_def)=0
  OR position('REG_PEOPLE_ADULT_DOCUMENT_REQUIRED' IN v_def)=0
  OR position('REG_PEOPLE_EMAIL_NOT_VERIFIED' IN v_def)=0
 THEN RAISE EXCEPTION 'REG_PEOPLE_126_ROLE_GUARD_MISSING'; END IF;
 IF to_regprocedure('public.registrar_mi_perfil(text,text,text,date,text,text,text,text)') IS NULL
 THEN RAISE EXCEPTION 'REG_PEOPLE_126_LEGACY_COMPATIBILITY'; END IF;
END $contract$;
ROLLBACK;
