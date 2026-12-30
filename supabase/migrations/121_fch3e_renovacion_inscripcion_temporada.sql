-- FCH-3E/I4: renewal of an EXISTING player into the ACTIVE season.
-- Identity, representation and prior season history are never duplicated/modified.
-- The insertion runs existing category/federation triggers for the new season.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='90s';

DO $guard121$
BEGIN
 IF current_database()<>'postgres' OR current_user<>'postgres' THEN
   RAISE EXCEPTION 'FCH3E_121_CONTROLLED_POSTGRES_REQUIRED';
 END IF;
 IF to_regclass('public.inscripciones') IS NULL OR to_regclass('public.representaciones_jugador') IS NULL
    OR to_regclass('public.persona_roles') IS NULL
    OR to_regprocedure('private.persona_role_is_active(date,date,date)') IS NULL
    OR to_regprocedure('public.renovar_inscripcion_jugador_v1(uuid,uuid)') IS NOT NULL
 THEN RAISE EXCEPTION 'FCH3E_121_PRECONDITIONS'; END IF;
END $guard121$;

CREATE FUNCTION public.renovar_inscripcion_jugador_v1(
  p_jugador_id uuid, p_temporada_id uuid
) RETURNS TABLE(inscripcion_id uuid, creada boolean)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $renew121$
DECLARE
 v_actor uuid:=(SELECT auth.uid());
 v_today date:=(pg_catalog.transaction_timestamp() AT TIME ZONE 'Europe/Madrid')::date;
 v_persona_id uuid;
 v_birth date;
 v_player_active boolean;
 v_person_active boolean;
 v_tutor_persona_id uuid;
 v_rep_id uuid;
 v_documento_id uuid;
 v_ins_id uuid;
 v_old_state text;
 v_cat_count integer;
 v_created boolean:=false;
 v_adult boolean;
BEGIN
 IF v_actor IS NULL OR p_jugador_id IS NULL OR p_temporada_id IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_RENEWAL_INVALID_REQUEST';
 END IF;
 -- A stale UI is never permitted to renew a planned, closing or old season.
 IF NOT EXISTS (SELECT 1 FROM public.temporadas t
                 WHERE t.id=p_temporada_id AND t.estado='activa') THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_RENEWAL_SEASON_NOT_ACTIVE';
 END IF;
 -- Serialize all renewal requests for the same player; preserve the unique
 -- (jugador_id, temporada_id) guarantee and avoid duplicate histories on retry.
 SELECT j.persona_id,j.activo,p.activo,p.fecha_nacimiento
   INTO v_persona_id,v_player_active,v_person_active,v_birth
   FROM public.jugadores j JOIN public.personas p ON p.id=j.persona_id
  WHERE j.id=p_jugador_id FOR UPDATE OF j;
 IF v_persona_id IS NULL OR v_player_active IS NOT TRUE OR v_person_active IS NOT TRUE THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_RENEWAL_PLAYER_UNAVAILABLE';
 END IF;
 IF v_birth IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_RENEWAL_BIRTH_REQUIRED';
 END IF;
 v_adult := (v_birth + INTERVAL '18 years')::date <= v_today;
 IF v_adult THEN
   -- Own identity and current Jugador role, never only the selected UI role.
   IF NOT EXISTS (
     SELECT 1 FROM public.personas owner
     JOIN public.persona_roles pr ON pr.persona_id=owner.id AND pr.activo IS TRUE
     JOIN public.roles rol ON rol.id=pr.rol_id AND rol.codigo='jugador'
     WHERE owner.id=v_persona_id AND owner.auth_user_id=v_actor
       AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,v_today)
   ) THEN
     RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_RENEWAL_ADULT_SELF_REQUIRED';
   END IF;
 ELSE
   -- The authenticated tutor must hold a CURRENT representation of THIS player.
   SELECT r.id,r.representante_persona_id
     INTO v_rep_id,v_tutor_persona_id
     FROM public.representaciones_jugador r
     JOIN public.personas tutor ON tutor.id=r.representante_persona_id
       AND tutor.activo IS TRUE AND tutor.auth_user_id=v_actor
     JOIN public.persona_roles pr ON pr.persona_id=tutor.id AND pr.activo IS TRUE
     JOIN public.roles rol ON rol.id=pr.rol_id AND rol.codigo='tutor'
    WHERE r.jugador_id=p_jugador_id
      AND r.fecha_desde<=v_today AND (r.fecha_hasta IS NULL OR r.fecha_hasta>=v_today)
      AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,v_today)
    ORDER BY r.fecha_desde DESC,r.id DESC LIMIT 1;
   IF v_rep_id IS NULL THEN
     RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_RENEWAL_TUTOR_UNAUTHORIZED';
   END IF;
 END IF;

 SELECT i.id,i.estado INTO v_ins_id,v_old_state
   FROM public.inscripciones i
  WHERE i.jugador_id=p_jugador_id AND i.temporada_id=p_temporada_id;
 IF v_ins_id IS NOT NULL THEN
   -- An existing cancelled enrolment requires Club intervention, not duplicate.
   IF v_old_state='cancelada' THEN
     RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_RENEWAL_CANCELLED_CONTACT_CLUB';
   END IF;
   RETURN QUERY SELECT v_ins_id,false;
   RETURN;
 END IF;

 -- Apply the CURRENT season's category policy; never reuse previous category.
 SELECT count(DISTINCT r.categoria_id) INTO v_cat_count
   FROM public.reglas_categoria_temporada r
  WHERE r.temporada_id=p_temporada_id AND r.activo IS TRUE
    AND (r.anio_nacimiento_desde IS NULL OR extract(year FROM v_birth)::int>=r.anio_nacimiento_desde)
    AND (r.anio_nacimiento_hasta IS NULL OR extract(year FROM v_birth)::int<=r.anio_nacimiento_hasta);
 IF v_cat_count<>1 THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_RENEWAL_CATEGORY_NOT_CONFIGURED';
 END IF;

 SELECT d.id INTO v_documento_id
   FROM public.documentos_identidad d
  WHERE d.persona_id=v_persona_id AND d.activo IS TRUE AND d.es_principal IS TRUE
  ORDER BY d.created_at DESC,d.id DESC LIMIT 1;
 IF NOT v_adult THEN
   IF extract(year FROM age(v_today,v_birth))>=14 AND v_documento_id IS NULL THEN
     RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_RENEWAL_MINOR_DOCUMENT_REQUIRED';
   END IF;
   IF extract(year FROM age(v_today,v_birth))>=16 AND NOT EXISTS (
     SELECT 1 FROM public.personas p
      WHERE p.id=v_persona_id AND nullif(pg_catalog.btrim(coalesce(p.email_contacto,'')),'') IS NOT NULL
   ) THEN
     RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_RENEWAL_MINOR_EMAIL_REQUIRED';
   END IF;
   IF v_documento_id IS NULL THEN
     SELECT d.id INTO v_documento_id
       FROM public.documentos_identidad d
      WHERE d.persona_id=v_tutor_persona_id AND d.activo IS TRUE AND d.es_principal IS TRUE
      ORDER BY d.created_at DESC,d.id DESC LIMIT 1;
     IF v_documento_id IS NULL THEN
       RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_RENEWAL_TUTOR_DOCUMENT_REQUIRED';
     END IF;
   END IF;
 END IF;

 INSERT INTO public.inscripciones(
   jugador_id,temporada_id,fecha_solicitud,estado,
   documento_identidad_usado_id,representacion_usada_id
 ) VALUES (
   p_jugador_id,p_temporada_id,v_today,'pendiente_revision_inicial',
   v_documento_id,CASE WHEN v_adult THEN NULL ELSE v_rep_id END
 ) RETURNING id INTO v_ins_id;
 v_created:=true;
 INSERT INTO public.historico_estados_inscripcion(
   inscripcion_id,estado_anterior,estado_nuevo,comentario,cambiado_por
 ) VALUES (v_ins_id,NULL,'pendiente_revision_inicial',
   'Renovación de inscripción para nueva temporada',v_actor);
 INSERT INTO public.auditoria(entidad,entidad_id,accion,actor_auth_user_id,datos_nuevos)
 VALUES ('inscripcion',v_ins_id,'renovacion_temporada',v_actor,
   jsonb_build_object('jugador_id',p_jugador_id,'temporada_id',p_temporada_id,
     'tipo','renovacion','representacion_usada_id',v_rep_id));
 RETURN QUERY SELECT v_ins_id,v_created;
END;
$renew121$;

REVOKE ALL ON FUNCTION public.renovar_inscripcion_jugador_v1(uuid,uuid)
 FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.renovar_inscripcion_jugador_v1(uuid,uuid)
 TO authenticated;

DO $acl121$
BEGIN
 IF has_function_privilege('anon','public.renovar_inscripcion_jugador_v1(uuid,uuid)','EXECUTE')
   OR NOT has_function_privilege('authenticated','public.renovar_inscripcion_jugador_v1(uuid,uuid)','EXECUTE')
 THEN RAISE EXCEPTION 'FCH3E_121_WRONG_ACL'; END IF;
END $acl121$;
COMMIT;
