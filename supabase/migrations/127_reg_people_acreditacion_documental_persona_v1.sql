-- REG-PEOPLE V291.172: a single Persona identity evidence in the existing
-- private federative-document bucket and public.documentos ledger.
-- No copies are generated for federation; no personal file access for coaches.
-- Additive; existing 124/125/126 migrations and workflows unchanged.
BEGIN;
DO $preflight$
BEGIN
 IF to_regclass('public.personas') IS NULL OR to_regclass('public.documentos') IS NULL
  OR to_regclass('public.documentos_identidad') IS NULL OR to_regclass('storage.objects') IS NULL
  OR to_regprocedure('private.reg_people_guard_role_self_v1()') IS NULL
  OR NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id='documentacion-federativa' AND public IS FALSE)
 THEN RAISE EXCEPTION 'REG_PEOPLE_127_PRIVATE_DOCUMENT_BASELINE_REQUIRED'; END IF;
END $preflight$;

-- Existing Persons are grandfathered: never retroactively deactivate a tutor,
-- player or coach. New Personas must be reviewed before self-activating an adult role.
ALTER TABLE public.personas ADD COLUMN identidad_verificacion_requerida boolean NOT NULL DEFAULT false;
ALTER TABLE public.personas ALTER COLUMN identidad_verificacion_requerida SET DEFAULT true;
CREATE FUNCTION private.reg_people_guard_verification_flag_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF NEW.identidad_verificacion_requerida IS DISTINCT FROM OLD.identidad_verificacion_requerida
 THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_VERIFICATION_FLAG_IMMUTABLE'; END IF;
 RETURN NEW;
END $body$;
CREATE TRIGGER reg_people_verification_flag_immutable
BEFORE UPDATE OF identidad_verificacion_requerida ON public.personas
FOR EACH ROW EXECUTE FUNCTION private.reg_people_guard_verification_flag_v1();

-- Reuse public.documentos (persona_id) rather than creating a second document
-- catalog. The scan is stored in the pre-existing nonpublic federation bucket,
-- under its own isolated prefix, and never shared by a player/tutor automatically.
CREATE INDEX IF NOT EXISTS reg_people_person_identity_document_latest_idx
 ON public.documentos(persona_id,created_at DESC)
 WHERE tipo='identidad_persona';

CREATE FUNCTION private.reg_people_identity_file_allowed_v1(p_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $body$
 SELECT p_path ~ '^identidades/[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|jpeg|png|webp|pdf)$'
   AND EXISTS(SELECT 1 FROM public.personas p
     WHERE p.id::text=pg_catalog.split_part(p_path,'/',2)
       AND (p.auth_user_id=(SELECT auth.uid())
         OR (SELECT private.has_role('administrador'))))
$body$;

CREATE FUNCTION private.reg_people_identity_file_upload_allowed_v1(p_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $body$
 SELECT private.reg_people_identity_file_allowed_v1(p_path)
  AND EXISTS(SELECT 1 FROM public.personas p JOIN auth.users u ON u.id=p.auth_user_id
    WHERE p.id::text=pg_catalog.split_part(p_path,'/',2)
      AND p.auth_user_id=(SELECT auth.uid()) AND p.activo IS TRUE
      AND u.email_confirmed_at IS NOT NULL
      AND EXISTS(SELECT 1 FROM public.documentos_identidad di
       WHERE di.persona_id=p.id AND di.activo IS TRUE AND di.tipo IN ('dni','nie')))
$body$;

CREATE FUNCTION private.reg_people_identity_orphan_delete_allowed_v1(p_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $body$
 SELECT private.reg_people_identity_file_upload_allowed_v1(p_path)
   AND NOT EXISTS(SELECT 1 FROM public.documentos d
    WHERE d.storage_bucket='documentacion-federativa' AND d.storage_path=p_path)
$body$;

-- Restrictive policies are important because another existing permissive policy
-- on documentacion-federativa must not expose scans to assigned coaches.
CREATE POLICY reg_people_identity_storage_read_allow ON storage.objects
 FOR SELECT TO authenticated
 USING (bucket_id='documentacion-federativa' AND name LIKE 'identidades/%'
        AND private.reg_people_identity_file_allowed_v1(name));
CREATE POLICY reg_people_identity_storage_read_restrict ON storage.objects
 AS RESTRICTIVE FOR SELECT TO authenticated
 USING (bucket_id<>'documentacion-federativa' OR name NOT LIKE 'identidades/%'
        OR private.reg_people_identity_file_allowed_v1(name));
CREATE POLICY reg_people_identity_storage_insert_allow ON storage.objects
 FOR INSERT TO authenticated
 WITH CHECK (bucket_id='documentacion-federativa' AND name LIKE 'identidades/%'
        AND private.reg_people_identity_file_upload_allowed_v1(name));
CREATE POLICY reg_people_identity_storage_insert_restrict ON storage.objects
 AS RESTRICTIVE FOR INSERT TO authenticated
 WITH CHECK (bucket_id<>'documentacion-federativa' OR name NOT LIKE 'identidades/%'
        OR private.reg_people_identity_file_upload_allowed_v1(name));
CREATE POLICY reg_people_identity_storage_update_restrict ON storage.objects
 AS RESTRICTIVE FOR UPDATE TO authenticated
 USING (bucket_id<>'documentacion-federativa' OR name NOT LIKE 'identidades/%')
 WITH CHECK (bucket_id<>'documentacion-federativa' OR name NOT LIKE 'identidades/%');
CREATE POLICY reg_people_identity_storage_delete_allow ON storage.objects
 FOR DELETE TO authenticated
 USING (bucket_id='documentacion-federativa' AND name LIKE 'identidades/%'
        AND private.reg_people_identity_orphan_delete_allowed_v1(name));
CREATE POLICY reg_people_identity_storage_delete_restrict ON storage.objects
 AS RESTRICTIVE FOR DELETE TO authenticated
 USING (bucket_id<>'documentacion-federativa' OR name NOT LIKE 'identidades/%'
        OR private.reg_people_identity_orphan_delete_allowed_v1(name));

-- Anon has no USAGE on private schema, and must never access the identity prefix.
-- These checks are independent of any permissive policy for other bucket paths.
CREATE POLICY reg_people_identity_storage_read_anon_restrict ON storage.objects
 AS RESTRICTIVE FOR SELECT TO anon
 USING (bucket_id<>'documentacion-federativa' OR name NOT LIKE 'identidades/%');
CREATE POLICY reg_people_identity_storage_insert_anon_restrict ON storage.objects
 AS RESTRICTIVE FOR INSERT TO anon
 WITH CHECK (bucket_id<>'documentacion-federativa' OR name NOT LIKE 'identidades/%');
CREATE POLICY reg_people_identity_storage_update_anon_restrict ON storage.objects
 AS RESTRICTIVE FOR UPDATE TO anon
 USING (bucket_id<>'documentacion-federativa' OR name NOT LIKE 'identidades/%')
 WITH CHECK (bucket_id<>'documentacion-federativa' OR name NOT LIKE 'identidades/%');
CREATE POLICY reg_people_identity_storage_delete_anon_restrict ON storage.objects
 AS RESTRICTIVE FOR DELETE TO anon
 USING (bucket_id<>'documentacion-federativa' OR name NOT LIKE 'identidades/%');

-- Even existing club-level RLS must not give access to identity scans.
CREATE POLICY reg_people_person_identity_document_read_restrict ON public.documentos
 AS RESTRICTIVE FOR SELECT TO authenticated
 USING (tipo IS DISTINCT FROM 'identidad_persona' OR private.has_role('administrador'));
CREATE POLICY reg_people_person_identity_document_insert_restrict ON public.documentos
 AS RESTRICTIVE FOR INSERT TO authenticated
 WITH CHECK (tipo IS DISTINCT FROM 'identidad_persona');
CREATE POLICY reg_people_person_identity_document_write_restrict ON public.documentos
 AS RESTRICTIVE FOR UPDATE TO authenticated
 USING (tipo IS DISTINCT FROM 'identidad_persona')
 WITH CHECK (tipo IS DISTINCT FROM 'identidad_persona');
CREATE POLICY reg_people_person_identity_document_delete_restrict ON public.documentos
 AS RESTRICTIVE FOR DELETE TO authenticated
 USING (tipo IS DISTINCT FROM 'identidad_persona');

-- Self-service status only for the owner. Never expose a signed URL in the RPC.
CREATE FUNCTION public.reg_people_estado_acreditacion_v1()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_persona uuid;v_required boolean;v_doc record;
BEGIN
 SELECT p.id,p.identidad_verificacion_requerida INTO v_persona,v_required
 FROM public.personas p WHERE p.auth_user_id=(SELECT auth.uid()) AND p.activo IS TRUE;
 IF v_persona IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_PERSON_REQUIRED'; END IF;
 SELECT d.id,d.estado,d.motivo_rechazo INTO v_doc
 FROM public.documentos d WHERE d.persona_id=v_persona AND d.tipo='identidad_persona'
 ORDER BY d.created_at DESC,d.id DESC LIMIT 1;
 RETURN pg_catalog.jsonb_build_object('requerida',v_required,
   'estado',COALESCE(v_doc.estado,'sin_documento'),
   'motivo_rechazo',CASE WHEN v_doc.estado='rechazado' THEN v_doc.motivo_rechazo ELSE NULL END,
   'validada',NOT v_required OR EXISTS(SELECT 1 FROM public.documentos d
     WHERE d.persona_id=v_persona AND d.tipo='identidad_persona' AND d.estado='aceptado'));
END $body$;

CREATE FUNCTION public.reg_people_registrar_acreditacion_v1(
 p_storage_path text,p_nombre_original text,p_mime_type text)
RETURNS uuid LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_persona uuid;v_id uuid;v_mime text;v_size bigint;
BEGIN
 SELECT p.id INTO v_persona FROM public.personas p JOIN auth.users u ON u.id=p.auth_user_id
 WHERE p.auth_user_id=(SELECT auth.uid()) AND p.activo IS TRUE AND u.email_confirmed_at IS NOT NULL FOR UPDATE OF p;
 IF v_persona IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_VERIFIED_PERSON_REQUIRED'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.documentos_identidad di
  WHERE di.persona_id=v_persona AND di.tipo IN ('dni','nie') AND di.activo IS TRUE)
 THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_DOCUMENT_NUMBER_REQUIRED'; END IF;
 IF NOT private.reg_people_identity_file_upload_allowed_v1(p_storage_path)
 THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_DOCUMENT_PATH_INVALID'; END IF;
 IF EXISTS(SELECT 1 FROM public.documentos
  WHERE persona_id=v_persona AND tipo='identidad_persona' AND estado='aceptado')
 THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_IDENTITY_ALREADY_VERIFIED'; END IF;
 SELECT s.metadata->>'mimetype',COALESCE((s.metadata->>'size')::bigint,0)
 INTO v_mime,v_size FROM storage.objects s
 WHERE s.bucket_id='documentacion-federativa' AND s.name=p_storage_path;
 IF NOT FOUND OR v_mime NOT IN ('image/jpeg','image/png','image/webp','application/pdf')
   OR v_mime IS DISTINCT FROM p_mime_type OR v_size<=0 OR v_size>5242880
   OR pg_catalog.length(pg_catalog.btrim(COALESCE(p_nombre_original,''))) NOT BETWEEN 1 AND 180
 THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_DOCUMENT_UPLOAD_INVALID'; END IF;
 UPDATE public.documentos SET estado='caducado'
 WHERE persona_id=v_persona AND tipo='identidad_persona'
  AND estado IN ('subido','en_revision','rechazado');
 INSERT INTO public.documentos(persona_id,tipo,nombre_original,storage_bucket,storage_path,estado,fecha_subida)
 VALUES(v_persona,'identidad_persona',p_nombre_original,'documentacion-federativa',p_storage_path,'en_revision',now())
 RETURNING id INTO v_id;
 INSERT INTO public.auditoria(entidad,entidad_id,accion,actor_auth_user_id,datos_nuevos)
 VALUES('persona',v_persona,'reg_people_acreditacion_aportada',(SELECT auth.uid()),
   pg_catalog.jsonb_build_object('documento_id',v_id));
 RETURN v_id;
END $body$;

CREATE FUNCTION public.reg_people_revisar_acreditacion_admin_v1(
 p_documento_id uuid,p_aprobar boolean,p_motivo text DEFAULT NULL)
RETURNS text LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_persona uuid;v_estado text;
BEGIN
 IF (SELECT auth.uid()) IS NULL OR NOT private.has_role('administrador')
 THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_ADMIN_REQUIRED'; END IF;
 SELECT d.persona_id INTO v_persona FROM public.documentos d
 WHERE d.id=p_documento_id AND d.tipo='identidad_persona' AND d.estado='en_revision' FOR UPDATE;
 IF v_persona IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_DOCUMENT_NOT_REVIEWABLE'; END IF;
 IF p_aprobar IS FALSE AND pg_catalog.btrim(COALESCE(p_motivo,''))=''
 THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_REJECTION_REASON_REQUIRED'; END IF;
 IF p_aprobar IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_REVIEW_DECISION_REQUIRED'; END IF;
 IF p_aprobar AND NOT EXISTS(SELECT 1 FROM public.documentos_identidad di
   WHERE di.persona_id=v_persona AND di.activo IS TRUE AND di.tipo IN ('dni','nie'))
 THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_DOCUMENT_NUMBER_REQUIRED'; END IF;
 v_estado:=CASE WHEN p_aprobar THEN 'aceptado' ELSE 'rechazado' END;
 UPDATE public.documentos SET estado=v_estado,fecha_revision=now(),
   revisado_por=(SELECT auth.uid()),motivo_rechazo=CASE WHEN p_aprobar THEN NULL ELSE p_motivo END
 WHERE id=p_documento_id;
 INSERT INTO public.auditoria(entidad,entidad_id,accion,actor_auth_user_id,datos_nuevos)
 VALUES('persona',v_persona,'reg_people_acreditacion_revisada',(SELECT auth.uid()),
   pg_catalog.jsonb_build_object('documento_id',p_documento_id,'estado',v_estado));
 RETURN v_estado;
END $body$;

-- An approved scan cannot continue validating a DIFFERENT identity document or
-- date of birth. Administrators must revoke the approval (with audit) first.
CREATE FUNCTION private.reg_people_lock_verified_person_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
BEGIN
 IF OLD.identidad_verificacion_requerida IS TRUE AND (
   NEW.nombre IS DISTINCT FROM OLD.nombre OR NEW.primer_apellido IS DISTINCT FROM OLD.primer_apellido
   OR NEW.segundo_apellido IS DISTINCT FROM OLD.segundo_apellido
   OR NEW.fecha_nacimiento IS DISTINCT FROM OLD.fecha_nacimiento
   OR NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id
 ) AND EXISTS(SELECT 1 FROM public.documentos d
   WHERE d.persona_id=OLD.id AND d.tipo='identidad_persona' AND d.estado='aceptado')
 THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_REVOKE_PROOF_BEFORE_IDENTITY_CHANGE'; END IF;
 RETURN NEW;
END $body$;
CREATE TRIGGER reg_people_verified_person_identity_lock
BEFORE UPDATE OF nombre,primer_apellido,segundo_apellido,fecha_nacimiento,auth_user_id ON public.personas
FOR EACH ROW EXECUTE FUNCTION private.reg_people_lock_verified_person_v1();

CREATE FUNCTION private.reg_people_lock_verified_document_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_persona uuid;
BEGIN
 IF TG_OP='DELETE' THEN v_persona:=OLD.persona_id; ELSE v_persona:=NEW.persona_id; END IF;
 IF EXISTS(SELECT 1 FROM public.documentos d JOIN public.personas p ON p.id=d.persona_id
    WHERE d.persona_id=v_persona AND d.tipo='identidad_persona'
      AND d.estado='aceptado' AND p.identidad_verificacion_requerida IS TRUE) THEN
  IF TG_OP<>'UPDATE' THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_REVOKE_PROOF_BEFORE_DOCUMENT_CHANGE';
  END IF;
  IF NEW.tipo IS DISTINCT FROM OLD.tipo OR NEW.numero IS DISTINCT FROM OLD.numero
   OR NEW.activo IS DISTINCT FROM OLD.activo OR NEW.es_principal IS DISTINCT FROM OLD.es_principal
  THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_REVOKE_PROOF_BEFORE_DOCUMENT_CHANGE'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END $body$;
CREATE TRIGGER reg_people_verified_document_identity_lock
BEFORE INSERT OR UPDATE OR DELETE ON public.documentos_identidad
FOR EACH ROW EXECUTE FUNCTION private.reg_people_lock_verified_document_v1();

-- A deliberate revocation invalidates the accepted proof and suspends the
-- personal adult roles gated by it, preserving the grants' audit history.
CREATE FUNCTION public.reg_people_revocar_acreditacion_admin_v1(p_documento_id uuid,p_motivo text)
RETURNS text LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_persona uuid;v_required boolean;v_birth date;
BEGIN
 IF (SELECT auth.uid()) IS NULL OR NOT private.has_role('administrador')
 THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_ADMIN_REQUIRED'; END IF;
 IF pg_catalog.length(pg_catalog.btrim(COALESCE(p_motivo,'')))<5
 THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_REVOCATION_REASON_REQUIRED'; END IF;
 SELECT d.persona_id,p.identidad_verificacion_requerida,p.fecha_nacimiento
 INTO v_persona,v_required,v_birth FROM public.documentos d
 JOIN public.personas p ON p.id=d.persona_id
 WHERE d.id=p_documento_id AND d.tipo='identidad_persona' AND d.estado='aceptado'
 FOR UPDATE OF d,p;
 IF v_persona IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_ACCEPTED_PROOF_REQUIRED'; END IF;
 UPDATE public.documentos SET estado='rechazado',fecha_revision=now(),
   revisado_por=(SELECT auth.uid()),motivo_rechazo=p_motivo WHERE id=p_documento_id;
 IF v_required AND v_birth <= (CURRENT_DATE - interval '18 years')::date THEN
  UPDATE public.persona_roles pr SET activo=false,fecha_hasta=CURRENT_DATE,updated_at=now()
  FROM public.roles r WHERE pr.persona_id=v_persona AND pr.rol_id=r.id
    AND r.codigo IN ('tutor','jugador') AND pr.activo IS TRUE;
 END IF;
 INSERT INTO public.auditoria(entidad,entidad_id,accion,actor_auth_user_id,datos_nuevos)
 VALUES('persona',v_persona,'reg_people_acreditacion_revocada',(SELECT auth.uid()),
   pg_catalog.jsonb_build_object('documento_id',p_documento_id,'motivo',p_motivo,'perfiles_suspendidos',v_required));
 RETURN 'rechazado';
END $body$;

-- Protect all new personal role grants, including the legacy self-registration path.
-- Adult personal roles of Persons already present before 127 retain their validity.
CREATE OR REPLACE FUNCTION private.reg_people_guard_role_self_v1()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE v_uid uuid:=(SELECT auth.uid());v_persona record;v_code text;
BEGIN
 SELECT p.auth_user_id,p.fecha_nacimiento,p.identidad_verificacion_requerida INTO v_persona
 FROM public.personas p WHERE p.id=NEW.persona_id;
 SELECT r.codigo INTO v_code FROM public.roles r WHERE r.id=NEW.rol_id;
 IF v_code IN ('tutor','jugador') AND NEW.activo IS TRUE THEN
  -- A minor player authorized through the Club keeps their own permitted player
  -- role. The document requirement is for ADULT personal grants, not minors.
  IF v_persona.identidad_verificacion_requerida IS TRUE
    AND (v_code='tutor' OR v_persona.fecha_nacimiento <= (CURRENT_DATE - interval '18 years')::date)
    AND NOT EXISTS(
   SELECT 1 FROM public.documentos d WHERE d.persona_id=NEW.persona_id
    AND d.tipo='identidad_persona' AND d.estado='aceptado')
  THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_IDENTITY_PROOF_PENDING'; END IF;
  IF v_uid IS NOT NULL AND v_persona.auth_user_id=v_uid AND NOT EXISTS(
   SELECT 1 FROM auth.users u WHERE u.id=v_uid AND u.email_confirmed_at IS NOT NULL)
  THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_EMAIL_NOT_VERIFIED'; END IF;
 END IF;
 RETURN NEW;
END $body$;

-- Explicit grants; none of these methods can be invoked by anon or PUBLIC.
REVOKE ALL ON FUNCTION private.reg_people_identity_file_allowed_v1(text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private.reg_people_identity_file_upload_allowed_v1(text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private.reg_people_identity_orphan_delete_allowed_v1(text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private.reg_people_guard_verification_flag_v1() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private.reg_people_lock_verified_person_v1() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private.reg_people_lock_verified_document_v1() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.reg_people_revocar_acreditacion_admin_v1(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION private.reg_people_guard_role_self_v1() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.reg_people_estado_acreditacion_v1() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.reg_people_registrar_acreditacion_v1(text,text,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.reg_people_revisar_acreditacion_admin_v1(uuid,boolean,text) FROM PUBLIC,anon,authenticated,service_role;
-- RLS expressions must be callable by the role they filter; private schema is not in PostgREST exposed schemas.
GRANT EXECUTE ON FUNCTION private.reg_people_identity_file_allowed_v1(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.reg_people_identity_file_upload_allowed_v1(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.reg_people_identity_orphan_delete_allowed_v1(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reg_people_estado_acreditacion_v1() TO authenticated;
GRANT EXECUTE ON FUNCTION public.reg_people_registrar_acreditacion_v1(text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reg_people_revisar_acreditacion_admin_v1(uuid,boolean,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reg_people_revocar_acreditacion_admin_v1(uuid,text) TO authenticated;
COMMIT;
