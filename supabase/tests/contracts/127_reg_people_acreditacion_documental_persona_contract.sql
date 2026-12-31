-- REG-PEOPLE 127 read-only, no Auth users and no TEST-S writes.
BEGIN TRANSACTION READ ONLY;
DO $contract$
DECLARE
 v_status regprocedure:=to_regprocedure('public.reg_people_estado_acreditacion_v1()');
 v_upload regprocedure:=to_regprocedure('public.reg_people_registrar_acreditacion_v1(text,text,text)');
 v_review regprocedure:=to_regprocedure('public.reg_people_revisar_acreditacion_admin_v1(uuid,boolean,text)');
 v_revoke regprocedure:=to_regprocedure('public.reg_people_revocar_acreditacion_admin_v1(uuid,text)');
 v_guard regprocedure:=to_regprocedure('private.reg_people_guard_role_self_v1()');
 v_fn regprocedure;v_def text;
BEGIN
 IF v_status IS NULL OR v_upload IS NULL OR v_review IS NULL OR v_revoke IS NULL OR v_guard IS NULL
 THEN RAISE EXCEPTION 'REG_PEOPLE_127_RPC_MISSING'; END IF;
 IF NOT EXISTS(SELECT 1 FROM information_schema.columns c
    WHERE c.table_schema='public' AND c.table_name='personas'
      AND c.column_name='identidad_verificacion_requerida' AND c.column_default LIKE '%true%')
 THEN RAISE EXCEPTION 'REG_PEOPLE_127_NEW_PERSON_DEFAULT_MISSING'; END IF;
 IF NOT EXISTS(SELECT 1 FROM storage.buckets WHERE id='documentacion-federativa' AND public IS FALSE)
 THEN RAISE EXCEPTION 'REG_PEOPLE_127_PRIVATE_BUCKET_MISSING'; END IF;
 FOREACH v_fn IN ARRAY ARRAY[v_status,v_upload,v_review,v_revoke] LOOP
  IF NOT has_function_privilege('authenticated',v_fn,'EXECUTE')
   OR has_function_privilege('anon',v_fn,'EXECUTE')
   OR EXISTS(SELECT 1 FROM pg_proc p,pg_catalog.aclexplode(coalesce(p.proacl,pg_catalog.acldefault('f',p.proowner))) acl
       WHERE p.oid=v_fn AND acl.grantee=0 AND acl.privilege_type='EXECUTE')
  THEN RAISE EXCEPTION 'REG_PEOPLE_127_RPC_ACL_INVALID: %',v_fn; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=v_fn AND p.prosecdef
    AND EXISTS(SELECT 1 FROM pg_catalog.unnest(p.proconfig) cfg WHERE pg_catalog.replace(cfg,'"','')='search_path='))
  THEN RAISE EXCEPTION 'REG_PEOPLE_127_SECURITY_CONTEXT_INVALID: %',v_fn; END IF;
 END LOOP;
 IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
      AND policyname='reg_people_identity_storage_read_restrict' AND permissive='RESTRICTIVE')
 OR NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
      AND policyname='reg_people_identity_storage_insert_restrict' AND permissive='RESTRICTIVE')
 OR NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
      AND policyname='reg_people_identity_storage_delete_restrict' AND permissive='RESTRICTIVE')
 OR NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='documentos'
      AND policyname='reg_people_person_identity_document_read_restrict' AND permissive='RESTRICTIVE')
 OR NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='documentos'
      AND policyname='reg_people_person_identity_document_insert_restrict' AND permissive='RESTRICTIVE')
 THEN RAISE EXCEPTION 'REG_PEOPLE_127_PRIVACY_POLICY_MISSING'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid='public.personas'::regclass
   AND t.tgname='reg_people_verification_flag_immutable' AND NOT t.tgisinternal)
 THEN RAISE EXCEPTION 'REG_PEOPLE_127_IMMUTABLE_FLAG_MISSING'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid='public.personas'::regclass
   AND t.tgname='reg_people_verified_person_identity_lock' AND NOT t.tgisinternal)
  OR NOT EXISTS(SELECT 1 FROM pg_trigger t WHERE t.tgrelid='public.documentos_identidad'::regclass
   AND t.tgname='reg_people_verified_document_identity_lock' AND NOT t.tgisinternal)
 THEN RAISE EXCEPTION 'REG_PEOPLE_127_APPROVED_IDENTITY_LOCK_MISSING'; END IF;
 SELECT pg_get_functiondef(v_revoke) INTO v_def;
 IF position('REG_PEOPLE_REVOCATION_REASON_REQUIRED' IN v_def)=0
  OR position('persona_roles' IN v_def)=0
  OR position('reg_people_acreditacion_revocada' IN v_def)=0
 THEN RAISE EXCEPTION 'REG_PEOPLE_127_REVOKE_AND_ROLE_SUSPENSION_MISSING'; END IF;
 SELECT pg_get_functiondef(v_guard) INTO v_def;
 IF position('REG_PEOPLE_IDENTITY_PROOF_PENDING' IN v_def)=0
  OR position('identidad_verificacion_requerida' IN v_def)=0
  OR position('REG_PEOPLE_EMAIL_NOT_VERIFIED' IN v_def)=0
 THEN RAISE EXCEPTION 'REG_PEOPLE_127_ROLE_GUARD_MISSING'; END IF;
 SELECT pg_get_functiondef(v_upload) INTO v_def;
 IF position('documentacion-federativa' IN v_def)=0
 OR position('identidad_persona' IN v_def)=0
 OR position('REG_PEOPLE_DOCUMENT_UPLOAD_INVALID' IN v_def)=0
 THEN RAISE EXCEPTION 'REG_PEOPLE_127_FILE_REGISTRATION_MISSING'; END IF;
 IF to_regprocedure('public.registrar_mi_perfil(text,text,text,date,text,text,text,text)') IS NULL
 OR to_regprocedure('public.reg_people_crear_identidad_con_documento_v2(text,text,text,date,text,text,text)') IS NULL
 THEN RAISE EXCEPTION 'REG_PEOPLE_127_LEGACY_COMPATIBILITY'; END IF;
END $contract$;
ROLLBACK;
