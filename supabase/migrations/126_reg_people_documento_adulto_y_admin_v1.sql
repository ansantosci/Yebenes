-- REG-PEOPLE V291.170: adult identity document, admin view/write, legacy path safety.
-- Additive migration. Preserve migrations 124 and 125 unchanged.
BEGIN;
DO $reg_people_preflight$
BEGIN
 IF to_regprocedure('public.reg_people_crear_identidad_v1(text,text,text,date,text)') IS NULL
  OR to_regprocedure('public.reg_people_documento_tutor_v1(text,text)') IS NULL
  OR to_regprocedure('public.guardar_persona_admin(uuid,text,text,text,text,text,date,boolean)') IS NULL
  OR to_regprocedure('public.reg_people_activar_perfil_v1(text)') IS NULL
  OR to_regclass('public.documentos_identidad') IS NULL
 THEN RAISE EXCEPTION 'REG_PEOPLE_126_BASELINE_MISSING'; END IF;
END $reg_people_preflight$;

-- Birth date is declared at the public Auth signup stage. Comparing it with
-- onboarding catches inconsistent declarations on ALL Persona self-provisioning
-- paths, including legacy registrar_mi_perfil. Existing users and club-invited
-- minors with no signup DOB metadata keep their existing authorized flows.
-- Auth user_metadata is mutable by its owner: this is a consistency check,
-- never a substitute for documentary proof of age or administrative controls.
CREATE FUNCTION private.reg_people_guard_signup_birth_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_uid uuid := (SELECT auth.uid());v_claim text;v_claim_date date;
BEGIN
 IF v_uid IS NULL OR NEW.auth_user_id IS DISTINCT FROM v_uid THEN RETURN NEW; END IF;
 SELECT u.raw_user_meta_data->>'club_signup_birth_date' INTO v_claim
 FROM auth.users u WHERE u.id=v_uid;
 IF v_claim IS NULL THEN RETURN NEW; END IF;
 IF v_claim !~ '^\d{4}-\d{2}-\d{2}$' THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_SIGNUP_BIRTH_INVALID';
 END IF;
 BEGIN
   v_claim_date:=v_claim::date;
 EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_SIGNUP_BIRTH_INVALID';
 END;
 IF v_claim_date IS DISTINCT FROM NEW.fecha_nacimiento THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_SIGNUP_BIRTH_MISMATCH';
 END IF;
 IF v_claim_date > (CURRENT_DATE - interval '18 years')::date
    OR v_claim_date < date '1900-01-01' THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_ADULT_IDENTITY_REQUIRED';
 END IF;
 RETURN NEW;
END $body$;
CREATE TRIGGER reg_people_public_signup_birth_guard
BEFORE INSERT OR UPDATE OF fecha_nacimiento,auth_user_id ON public.personas
FOR EACH ROW EXECUTE FUNCTION private.reg_people_guard_signup_birth_v1();

-- Keep creation + DNI/NIE within ONE database transaction. If document validation
-- finds a collision, the newly inserted Persona is rolled back, not orphaned.
CREATE FUNCTION public.reg_people_crear_identidad_con_documento_v2(
  p_nombre text,p_primer_apellido text,p_segundo_apellido text,p_fecha_nacimiento date,
  p_telefono text,p_tipo text,p_numero text
)
RETURNS uuid LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_persona uuid;
BEGIN
 IF p_tipo IS NULL OR p_tipo NOT IN ('dni','nie') OR pg_catalog.btrim(coalesce(p_numero,''))='' THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_ADULT_DOCUMENT_REQUIRED';
 END IF;
 v_persona:=public.reg_people_crear_identidad_v1(p_nombre,p_primer_apellido,p_segundo_apellido,p_fecha_nacimiento,p_telefono);
 PERFORM public.reg_people_documento_tutor_v1(p_tipo,p_numero);
 RETURN v_persona;
END $body$;

-- Admin document writes: identity collisions are always manual-review cases.
CREATE FUNCTION private.reg_people_guardar_documento_admin_v1(p_persona_id uuid,p_tipo text,p_numero text)
RETURNS uuid LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_document uuid;v_norm text;
BEGIN
 IF (SELECT auth.uid()) IS NULL OR NOT private.has_role('administrador') THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_ADMIN_REQUIRED';
 END IF;
 IF p_tipo IS NULL OR p_tipo NOT IN ('dni','nie') OR pg_catalog.btrim(coalesce(p_numero,''))='' THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_INVALID_DOCUMENT';
 END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('reg-people-document',125));
 v_norm:=private.normalizar_documento(p_numero);
 IF coalesce(v_norm,'')='' THEN RAISE EXCEPTION 'REG_PEOPLE_INVALID_DOCUMENT'; END IF;
 IF EXISTS(SELECT 1 FROM public.documentos_identidad d
   WHERE d.tipo=p_tipo AND private.normalizar_documento(d.numero)=v_norm AND d.persona_id<>p_persona_id) THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_IDENTITY_REVIEW_REQUIRED';
 END IF;
 SELECT d.id INTO v_document FROM public.documentos_identidad d
 WHERE d.persona_id=p_persona_id AND d.tipo=p_tipo AND private.normalizar_documento(d.numero)=v_norm FOR UPDATE;
 UPDATE public.documentos_identidad SET es_principal=false
 WHERE persona_id=p_persona_id AND activo=true AND es_principal=true AND id IS DISTINCT FROM v_document;
 IF v_document IS NULL THEN
   INSERT INTO public.documentos_identidad(persona_id,tipo,numero,es_principal,activo)
   VALUES(p_persona_id,p_tipo,v_norm,true,true) RETURNING id INTO v_document;
 ELSE
   UPDATE public.documentos_identidad SET es_principal=true,activo=true WHERE id=v_document;
 END IF;
 INSERT INTO public.auditoria(entidad,entidad_id,accion,actor_auth_user_id,datos_nuevos)
 VALUES('persona',p_persona_id,'reg_people_documento_admin',(SELECT auth.uid()),
   pg_catalog.jsonb_build_object('tipo',p_tipo,'documento_actualizado',true));
 RETURN v_document;
END $body$;

-- Use existing admin RPC for Person save, and append DNI/NIE atomically.
-- A player minor / minor coach may have no document; adults may not.
CREATE FUNCTION public.reg_people_guardar_persona_documento_admin_v1(
  p_persona_id uuid,p_nombre text,p_primer_apellido text,p_segundo_apellido text,
  p_email text,p_telefono text,p_fecha_nacimiento date,p_activo boolean,
  p_tipo text,p_numero text
)
RETURNS uuid LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_persona uuid;v_is_adult boolean;
BEGIN
 IF (SELECT auth.uid()) IS NULL OR NOT private.has_role('administrador') THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_ADMIN_REQUIRED';
 END IF;
 IF p_fecha_nacimiento IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_BIRTH_REQUIRED';
 END IF;
 v_is_adult:=p_fecha_nacimiento <= (CURRENT_DATE - interval '18 years')::date;
 IF v_is_adult AND (p_tipo IS NULL OR p_tipo NOT IN ('dni','nie') OR pg_catalog.btrim(coalesce(p_numero,''))='') THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_ADULT_DOCUMENT_REQUIRED';
 END IF;
 v_persona:=public.guardar_persona_admin(p_persona_id,p_nombre,p_primer_apellido,p_segundo_apellido,
   p_email,p_telefono,p_fecha_nacimiento,p_activo);
 IF pg_catalog.btrim(coalesce(p_numero,''))<>'' THEN
   PERFORM private.reg_people_guardar_documento_admin_v1(v_persona,p_tipo,p_numero);
 END IF;
 RETURN v_persona;
END $body$;

-- Existing personal role entrypoint remains compatible, but requires DNI/NIE
-- for BOTH adult routes. Adult account-only users still have no sporting role.
CREATE OR REPLACE FUNCTION public.reg_people_activar_perfil_v1(p_perfil text)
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
 IF NOT EXISTS(
    SELECT 1 FROM public.documentos_identidad di WHERE di.persona_id=v_persona
       AND di.tipo IN ('dni','nie') AND di.activo IS TRUE
 ) THEN
   IF p_perfil='tutor' THEN
     RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_TUTOR_DOCUMENT_REQUIRED';
   ELSE
     RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_ADULT_DOCUMENT_REQUIRED';
   END IF;
 END IF;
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


REVOKE ALL ON FUNCTION public.reg_people_crear_identidad_con_documento_v2(text,text,text,date,text,text,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private.reg_people_guard_signup_birth_v1() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private.reg_people_guardar_documento_admin_v1(uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.reg_people_guardar_persona_documento_admin_v1(uuid,text,text,text,text,text,date,boolean,text,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.reg_people_activar_perfil_v1(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reg_people_crear_identidad_con_documento_v2(text,text,text,date,text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reg_people_guardar_persona_documento_admin_v1(uuid,text,text,text,text,text,date,boolean,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reg_people_activar_perfil_v1(text) TO authenticated;
COMMIT;
