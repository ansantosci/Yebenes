-- REG-PEOPLE/I1: additive, opt-in identity-only onboarding contract.
-- Legacy registrar_mi_perfil remains unchanged for transition compatibility.
BEGIN;
DO $reg_people_preflight$
BEGIN
 IF to_regprocedure('public.registrar_mi_perfil(text,text,text,date,text,text,text,text)') IS NULL
    OR to_regclass('public.personas') IS NULL
    OR to_regclass('public.auditoria') IS NULL
 THEN RAISE EXCEPTION 'REG_PEOPLE_124_BASELINE_MISSING'; END IF;
END $reg_people_preflight$;

CREATE OR REPLACE FUNCTION public.reg_people_crear_identidad_v1(
  p_nombre text,p_primer_apellido text,p_segundo_apellido text,p_fecha_nacimiento date,
  p_telefono text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $reg_people_identity$
DECLARE
 v_uid uuid := (SELECT auth.uid());
 v_email text;
 v_persona_id uuid;
 v_nombre text := pg_catalog.btrim(coalesce(p_nombre,''));
 v_apellido text := pg_catalog.btrim(coalesce(p_primer_apellido,''));
 v_segundo text := nullif(pg_catalog.btrim(coalesce(p_segundo_apellido,'')),'');
 v_telefono text := nullif(pg_catalog.btrim(coalesce(p_telefono,'')),'');
BEGIN
 IF v_uid IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_AUTH_REQUIRED';
 END IF;
 -- A transaction-scoped lock serializes repeated requests from the same Auth account.
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('reg-people-new-identity',124));
 -- Serialize the duplicate-check/insert boundary across new accounts as well.
 -- Club-scale onboarding favors correctness over concurrent identity creation throughput.
 SELECT pg_catalog.lower(pg_catalog.btrim(u.email)) INTO v_email
 FROM auth.users u WHERE u.id=v_uid AND u.email_confirmed_at IS NOT NULL;
 IF v_email IS NULL OR v_email='' THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_EMAIL_NOT_VERIFIED';
 END IF;
 IF pg_catalog.length(v_nombre) NOT BETWEEN 1 AND 100
    OR pg_catalog.length(v_apellido) NOT BETWEEN 1 AND 100
    OR pg_catalog.length(coalesce(v_segundo,'')) > 100
    OR pg_catalog.length(coalesce(v_telefono,'')) > 40
    OR p_fecha_nacimiento IS NULL
    OR p_fecha_nacimiento > (current_date - interval '18 years')::date
    OR p_fecha_nacimiento < date '1900-01-01'
 THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_INVALID_IDENTITY'; END IF;

 SELECT p.id INTO v_persona_id FROM public.personas p
 WHERE p.auth_user_id=v_uid FOR UPDATE;
 IF v_persona_id IS NOT NULL THEN
   -- Never overwrite an existing identity via a retried onboarding request.
   RETURN v_persona_id;
 END IF;
 -- Never auto-link on matching email, civil name or birth date; ask authorized staff.
 -- The response intentionally does not reveal the conflicting person's identity.
 IF EXISTS (
   SELECT 1 FROM public.personas p
   WHERE pg_catalog.lower(pg_catalog.btrim(coalesce(p.email_contacto,'')))=v_email
      OR (pg_catalog.lower(pg_catalog.btrim(p.nombre))=pg_catalog.lower(v_nombre)
          AND pg_catalog.lower(pg_catalog.btrim(p.primer_apellido))=pg_catalog.lower(v_apellido)
          AND p.fecha_nacimiento=p_fecha_nacimiento)
 ) THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='REG_PEOPLE_IDENTITY_REVIEW_REQUIRED';
 END IF;
 INSERT INTO public.personas(auth_user_id,nombre,primer_apellido,segundo_apellido,
                             fecha_nacimiento,email_contacto,telefono,activo)
 VALUES(v_uid,v_nombre,v_apellido,v_segundo,p_fecha_nacimiento,v_email,v_telefono,true)
 RETURNING id INTO v_persona_id;
 INSERT INTO public.auditoria(entidad,entidad_id,accion,actor_auth_user_id,datos_nuevos)
 VALUES('persona',v_persona_id,'reg_people_identidad_verificada',v_uid,
        pg_catalog.jsonb_build_object('origen','onboarding','email_verificado',true));
 RETURN v_persona_id;
END;
$reg_people_identity$;

REVOKE ALL ON FUNCTION public.reg_people_crear_identidad_v1(text,text,text,date,text)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reg_people_crear_identidad_v1(text,text,text,date,text)
  TO authenticated;
COMMIT;
