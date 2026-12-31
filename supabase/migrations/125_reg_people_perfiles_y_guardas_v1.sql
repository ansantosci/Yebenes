-- REG-PEOPLE I2: identity-only onboarding, explicit personal functions, legacy protections.
-- Additive to 124. Existing administrator, coach and registration RPCs stay installed.
BEGIN;
DO $preflight$
BEGIN
 IF to_regprocedure('public.reg_people_crear_identidad_v1(text,text,text,date,text)') IS NULL
    OR to_regclass('public.persona_roles') IS NULL
    OR to_regclass('public.documentos_identidad') IS NULL
    OR to_regprocedure('private.normalizar_documento(text)') IS NULL
 THEN RAISE EXCEPTION 'REG_PEOPLE_125_BASELINE_MISSING'; END IF;
END $preflight$;

-- A confirmed Auth mailbox is a prerequisite for self-provisioning through ANY
-- path, including the still-installed registrar_mi_perfil legacy RPC.
CREATE FUNCTION private.reg_people_guard_persona_auth_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_uid uuid := (SELECT auth.uid());
BEGIN
 IF v_uid IS NULL OR NEW.auth_user_id IS DISTINCT FROM v_uid THEN RETURN NEW; END IF;
 IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id=v_uid AND u.email_confirmed_at IS NOT NULL) THEN
   RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='REG_PEOPLE_EMAIL_NOT_VERIFIED';
 END IF;
 -- A person created by the current verified account is fine; adopting a
 -- pre-existing unlinked Person on email alone is not. Administrators must
 -- resolve collisions through their separate, authorized linking workflow.
 IF TG_OP='UPDATE' AND OLD.auth_user_id IS NULL
    AND NEW.auth_user_id IS NOT NULL
    AND NOT private.has_role('administrador') THEN
   RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='REG_PEOPLE_IDENTITY_REVIEW_REQUIRED';
 END IF;
 RETURN NEW;
END $body$;
CREATE TRIGGER reg_people_auth_guard_insert BEFORE INSERT ON public.personas
 FOR EACH ROW EXECUTE FUNCTION private.reg_people_guard_persona_auth_v1();
CREATE TRIGGER reg_people_auth_guard_link BEFORE UPDATE OF auth_user_id ON public.personas
 FOR EACH ROW EXECUTE FUNCTION private.reg_people_guard_persona_auth_v1();

CREATE FUNCTION private.reg_people_guard_role_self_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_uid uuid := (SELECT auth.uid()); v_person_auth uuid; v_code text;
BEGIN
 IF v_uid IS NULL THEN RETURN NEW; END IF;
 SELECT p.auth_user_id INTO v_person_auth FROM public.personas p WHERE p.id=NEW.persona_id;
 IF v_person_auth IS DISTINCT FROM v_uid THEN RETURN NEW; END IF;
 SELECT r.codigo INTO v_code FROM public.roles r WHERE r.id=NEW.rol_id;
 IF v_code IN ('tutor','jugador') AND NEW.activo IS TRUE AND
    NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id=v_uid AND u.email_confirmed_at IS NOT NULL) THEN
   RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='REG_PEOPLE_EMAIL_NOT_VERIFIED';
 END IF;
 RETURN NEW;
END $body$;
CREATE TRIGGER reg_people_personal_role_guard BEFORE INSERT OR UPDATE OF rol_id,persona_id,activo
 ON public.persona_roles FOR EACH ROW EXECUTE FUNCTION private.reg_people_guard_role_self_v1();

-- Verified adult may activate the two personal functions, never an internal role.
-- Does NOT create an inscription or a player: the adult must request it explicitly.
CREATE FUNCTION public.reg_people_activar_perfil_v1(p_perfil text)
RETURNS text LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_uid uuid := (SELECT auth.uid()); v_persona uuid; v_rol uuid; v_existing uuid;
BEGIN
 IF v_uid IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_AUTH_REQUIRED'; END IF;
 IF p_perfil IS NULL OR p_perfil NOT IN ('tutor','jugador') THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_PERSONAL_ROLE_ONLY'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('reg-people-personal-role:'||v_uid::text,125));
 IF NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=v_uid AND u.email_confirmed_at IS NOT NULL) THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_EMAIL_NOT_VERIFIED'; END IF;
 SELECT p.id INTO v_persona FROM public.personas p
  WHERE p.auth_user_id=v_uid AND p.activo IS TRUE AND p.fecha_nacimiento <= (CURRENT_DATE-interval '18 years')::date
  FOR UPDATE;
 IF v_persona IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_ADULT_IDENTITY_REQUIRED'; END IF;
 IF p_perfil='tutor' AND NOT EXISTS(
    SELECT 1 FROM public.documentos_identidad di WHERE di.persona_id=v_persona
       AND di.tipo IN ('dni','nie') AND di.activo IS TRUE
 ) THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_TUTOR_DOCUMENT_REQUIRED'; END IF;
 SELECT id INTO v_rol FROM public.roles WHERE codigo=p_perfil;
 IF v_rol IS NULL THEN RAISE EXCEPTION 'REG_PEOPLE_PERSONAL_ROLE_MISSING'; END IF;
 SELECT id INTO v_existing FROM public.persona_roles WHERE persona_id=v_persona AND rol_id=v_rol
 ORDER BY activo DESC,created_at DESC LIMIT 1 FOR UPDATE;
 IF v_existing IS NOT NULL THEN
   UPDATE public.persona_roles SET activo=true,fecha_hasta=NULL,
     fecha_desde=coalesce(fecha_desde,current_date),updated_at=now() WHERE id=v_existing;
 ELSE
   INSERT INTO public.persona_roles(persona_id,rol_id,fecha_desde,activo)
   VALUES(v_persona,v_rol,current_date,true);
 END IF;
 INSERT INTO public.auditoria(entidad,entidad_id,accion,actor_auth_user_id,datos_nuevos)
 VALUES('persona',v_persona,'reg_people_perfil_personal',v_uid,pg_catalog.jsonb_build_object('rol',p_perfil));
 RETURN p_perfil;
END $body$;

-- A tutor can provide their own ID; disallow adopting somebody else's ID.
CREATE FUNCTION public.reg_people_documento_tutor_v1(p_tipo text,p_numero text)
RETURNS uuid LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_uid uuid := (SELECT auth.uid()); v_persona uuid; v_number text; v_document uuid;
BEGIN
 IF v_uid IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_AUTH_REQUIRED'; END IF;
 IF p_tipo IS NULL OR p_tipo NOT IN ('dni','nie') OR pg_catalog.length(pg_catalog.btrim(coalesce(p_numero,''))) NOT BETWEEN 5 AND 20 THEN
  RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_INVALID_DOCUMENT'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('reg-people-document',125));
 IF NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=v_uid AND u.email_confirmed_at IS NOT NULL) THEN
  RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_EMAIL_NOT_VERIFIED'; END IF;
 SELECT p.id INTO v_persona FROM public.personas p
   WHERE p.auth_user_id=v_uid AND p.activo IS TRUE AND p.fecha_nacimiento <= (CURRENT_DATE-interval '18 years')::date FOR UPDATE;
 IF v_persona IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_ADULT_IDENTITY_REQUIRED'; END IF;
 v_number := private.normalizar_documento(p_numero);
 IF v_number IS NULL OR v_number='' THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_INVALID_DOCUMENT'; END IF;
 IF EXISTS(SELECT 1 FROM public.documentos_identidad d
  WHERE d.tipo=p_tipo AND private.normalizar_documento(d.numero)=v_number AND d.persona_id<>v_persona) THEN
  RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_IDENTITY_REVIEW_REQUIRED'; END IF;
 SELECT d.id INTO v_document FROM public.documentos_identidad d
 WHERE d.persona_id=v_persona AND d.tipo=p_tipo AND private.normalizar_documento(d.numero)=v_number FOR UPDATE;
 -- Promote only the explicitly presented document to principal. Preserve the
 -- unique principal index and reactivate an existing inactive document safely.
 UPDATE public.documentos_identidad SET es_principal=false
   WHERE persona_id=v_persona AND es_principal=true AND id IS DISTINCT FROM v_document;
 IF v_document IS NULL THEN
   INSERT INTO public.documentos_identidad(persona_id,tipo,numero,es_principal,activo)
   VALUES(v_persona,p_tipo,v_number,true,true) RETURNING id INTO v_document;
 ELSE
   UPDATE public.documentos_identidad SET activo=true,es_principal=true WHERE id=v_document;
 END IF;
 INSERT INTO public.auditoria(entidad,entidad_id,accion,actor_auth_user_id,datos_nuevos)
 VALUES('persona',v_persona,'reg_people_documento_tutor',v_uid,pg_catalog.jsonb_build_object('tipo',p_tipo));
 RETURN v_document;
END $body$;

REVOKE ALL ON FUNCTION private.reg_people_guard_persona_auth_v1() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private.reg_people_guard_role_self_v1() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.reg_people_activar_perfil_v1(text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.reg_people_documento_tutor_v1(text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reg_people_activar_perfil_v1(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reg_people_documento_tutor_v1(text,text) TO authenticated;
-- After a verified user changes email in Auth, synchronize only that SAME linked
-- Persona. Never attach a different Person on a matching email.
CREATE FUNCTION public.reg_people_sincronizar_email_verificado_v1()
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_uid uuid := (SELECT auth.uid()); v_email text; v_persona uuid; v_current text;
BEGIN
 IF v_uid IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_AUTH_REQUIRED'; END IF;
 SELECT pg_catalog.lower(pg_catalog.btrim(u.email)) INTO v_email FROM auth.users u
  WHERE u.id=v_uid AND u.email_confirmed_at IS NOT NULL;
 IF v_email IS NULL OR v_email='' THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_EMAIL_NOT_VERIFIED'; END IF;
 SELECT p.id,p.email_contacto INTO v_persona,v_current FROM public.personas p
  WHERE p.auth_user_id=v_uid FOR UPDATE;
 IF v_persona IS NULL THEN RETURN false; END IF;
 IF pg_catalog.lower(pg_catalog.btrim(coalesce(v_current,'')))=v_email THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM public.personas p WHERE p.id<>v_persona AND
   pg_catalog.lower(pg_catalog.btrim(coalesce(p.email_contacto,'')))=v_email) THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_IDENTITY_REVIEW_REQUIRED'; END IF;
 UPDATE public.personas SET email_contacto=v_email,updated_at=now() WHERE id=v_persona;
 INSERT INTO public.auditoria(entidad,entidad_id,accion,actor_auth_user_id,datos_nuevos)
 VALUES('persona',v_persona,'reg_people_correo_auth_verificado',v_uid,pg_catalog.jsonb_build_object('correo_verificado',true));
 RETURN true;
END $body$;
REVOKE ALL ON FUNCTION public.reg_people_sincronizar_email_verificado_v1() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reg_people_sincronizar_email_verificado_v1() TO authenticated;
COMMIT;
