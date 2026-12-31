-- REG-PEOPLE I2-I4; read-only proof after migration 125, safe on shared TEST.
BEGIN TRANSACTION READ ONLY;
DO $reg_people_125_contract$
DECLARE
 v_activ regprocedure:=to_regprocedure('public.reg_people_activar_perfil_v1(text)');
 v_doc regprocedure:=to_regprocedure('public.reg_people_documento_tutor_v1(text,text)');
 v_sync regprocedure:=to_regprocedure('public.reg_people_sincronizar_email_verificado_v1()');
 v_person_guard regprocedure:=to_regprocedure('private.reg_people_guard_persona_auth_v1()');
 v_role_guard regprocedure:=to_regprocedure('private.reg_people_guard_role_self_v1()');
 v_proc regprocedure; v_def text;
BEGIN
 IF v_activ IS NULL OR v_doc IS NULL OR v_sync IS NULL
    OR v_person_guard IS NULL OR v_role_guard IS NULL
 THEN RAISE EXCEPTION 'REG_PEOPLE_125_FUNCTION_MISSING'; END IF;
 FOREACH v_proc IN ARRAY ARRAY[v_activ,v_doc,v_sync] LOOP
  IF NOT has_function_privilege('authenticated',v_proc,'EXECUTE')
   OR has_function_privilege('anon',v_proc,'EXECUTE')
   OR EXISTS(SELECT 1 FROM pg_proc p, pg_catalog.aclexplode(coalesce(p.proacl,pg_catalog.acldefault('f',p.proowner))) acl
      WHERE p.oid=v_proc AND acl.grantee=0 AND acl.privilege_type='EXECUTE')
  THEN RAISE EXCEPTION 'REG_PEOPLE_125_PUBLIC_GRANT_INVALID: %',v_proc; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=v_proc AND p.prosecdef
     AND EXISTS(SELECT 1 FROM pg_catalog.unnest(p.proconfig) cfg WHERE pg_catalog.replace(cfg,'"','')='search_path='))
  THEN RAISE EXCEPTION 'REG_PEOPLE_125_SECURITY_CONTEXT_INVALID: %',v_proc; END IF;
 END LOOP;
 IF has_function_privilege('anon',v_person_guard,'EXECUTE')
    OR has_function_privilege('authenticated',v_person_guard,'EXECUTE')
    OR has_function_privilege('anon',v_role_guard,'EXECUTE')
 THEN RAISE EXCEPTION 'REG_PEOPLE_125_PRIVATE_GUARD_EXPOSED'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid='public.personas'::regclass
     AND t.tgname='reg_people_auth_guard_insert' AND t.tgenabled<>'D')
    OR NOT EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid='public.personas'::regclass
     AND t.tgname='reg_people_auth_guard_link' AND t.tgenabled<>'D')
    OR NOT EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid='public.persona_roles'::regclass
     AND t.tgname='reg_people_personal_role_guard' AND t.tgenabled<>'D')
 THEN RAISE EXCEPTION 'REG_PEOPLE_125_LEGACY_GUARDS_NOT_INSTALLED'; END IF;
 SELECT pg_get_functiondef(v_activ) INTO v_def;
 IF position('REG_PEOPLE_PERSONAL_ROLE_ONLY' IN v_def)=0
  OR position('REG_PEOPLE_EMAIL_NOT_VERIFIED' IN v_def)=0
  OR position('REG_PEOPLE_ADULT_IDENTITY_REQUIRED' IN v_def)=0
  OR position('REG_PEOPLE_TUTOR_DOCUMENT_REQUIRED' IN v_def)=0
  OR position('pg_advisory_xact_lock' IN v_def)=0
  OR position('persona_roles' IN v_def)=0
  OR position('public.inscripciones' IN v_def)>0
  OR position('public.jugadores' IN v_def)>0
 THEN RAISE EXCEPTION 'REG_PEOPLE_125_PROFILE_GUARDS_INVALID'; END IF;
 SELECT pg_get_functiondef(v_doc) INTO v_def;
 IF position('REG_PEOPLE_IDENTITY_REVIEW_REQUIRED' IN v_def)=0
    OR position('normalizar_documento' IN v_def)=0
    OR position('documentos_identidad' IN v_def)=0
 THEN RAISE EXCEPTION 'REG_PEOPLE_125_DOCUMENT_GUARDS_INVALID'; END IF;
 SELECT pg_get_functiondef(v_sync) INTO v_def;
 IF position('email_confirmed_at IS NOT NULL' IN v_def)=0
    OR position('auth.uid()' IN v_def)=0
    OR position('REG_PEOPLE_IDENTITY_REVIEW_REQUIRED' IN v_def)=0
 THEN RAISE EXCEPTION 'REG_PEOPLE_125_EMAIL_SYNC_GUARDS_INVALID'; END IF;
 IF to_regprocedure('public.registrar_mi_perfil(text,text,text,date,text,text,text,text)') IS NULL
   OR NOT EXISTS(SELECT 1 FROM pg_proc WHERE proname='registrar_menor' AND pronamespace='public'::regnamespace)
 THEN RAISE EXCEPTION 'REG_PEOPLE_125_LEGACY_REGISTRATION_MISSING'; END IF;
END $reg_people_125_contract$;
ROLLBACK;
