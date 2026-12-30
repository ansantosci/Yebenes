-- FCH-3E/I5: safe, audited Administrator replacement of a minor player's tutor.
-- The adult handover remains entirely owned by the existing scheduled
-- procesar_preparacion_mayoria_edad / procesar_mayorias_edad functions.
-- No password management, account creation, or role elevation here.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='90s';

DO $guard122$
BEGIN
 IF current_database()<>'postgres' OR current_user<>'postgres' THEN
   RAISE EXCEPTION 'FCH3E_122_CONTROLLED_POSTGRES_REQUIRED';
 END IF;
 IF to_regclass('public.representaciones_jugador') IS NULL
    OR to_regclass('public.documentos_identidad') IS NULL
    OR to_regclass('public.auditoria') IS NULL
    OR to_regclass('public.notificaciones_salida') IS NULL
    OR to_regprocedure('private.persona_role_is_active(date,date,date)') IS NULL
    OR to_regprocedure('public.procesar_preparacion_mayoria_edad()') IS NULL
    OR to_regprocedure('public.procesar_mayorias_edad()') IS NULL
    OR to_regprocedure('public.cambiar_tutor_jugador_v1(uuid,uuid,text,uuid)') IS NOT NULL
 THEN RAISE EXCEPTION 'FCH3E_122_PRECONDITIONS'; END IF;
END $guard122$;

CREATE FUNCTION public.cambiar_tutor_jugador_v1(
  p_jugador_id uuid,
  p_nuevo_tutor_persona_id uuid,
  p_motivo text,
  p_representacion_actual_id uuid DEFAULT NULL
) RETURNS TABLE(representacion_id uuid, representacion_anterior_id uuid)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=''
AS $tutor122$
DECLARE
 v_actor uuid:=(SELECT auth.uid());
 -- RLS and the inherited representation model use CURRENT_DATE inclusively;
 -- use the SAME effective date to avoid any day-boundary access discrepancy.
 v_today date:=CURRENT_DATE;
 v_persona_id uuid;
 v_jugador_nombre text;
 v_birth date;
 v_jugador_activo boolean;
 v_persona_activa boolean;
 v_old_id uuid;
 v_old_persona_id uuid;
 v_old_desde date;
 v_new_id uuid;
 v_new_email text;
 v_old_email text;
 v_reason text:=pg_catalog.btrim(coalesce(p_motivo,''));
BEGIN
 IF v_actor IS NULL OR NOT private.has_role('administrador') THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_TUTOR_UNAUTHORIZED';
 END IF;
 IF p_jugador_id IS NULL OR p_nuevo_tutor_persona_id IS NULL
    OR pg_catalog.char_length(v_reason)<12 OR pg_catalog.char_length(v_reason)>500 THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_TUTOR_INVALID_REQUEST';
 END IF;
 -- Lock the player, serializing concurrent representation changes to this
 -- identity, with CAS against the client's observed active representation.
 SELECT j.persona_id,j.activo,p.activo,p.fecha_nacimiento,
        pg_catalog.concat_ws(' ',p.nombre,p.primer_apellido,p.segundo_apellido)
   INTO v_persona_id,v_jugador_activo,v_persona_activa,v_birth,v_jugador_nombre
   FROM public.jugadores j JOIN public.personas p ON p.id=j.persona_id
  WHERE j.id=p_jugador_id FOR UPDATE OF j;
 IF v_persona_id IS NULL OR v_jugador_activo IS NOT TRUE OR v_persona_activa IS NOT TRUE THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_TUTOR_PLAYER_UNAVAILABLE';
 END IF;
 IF v_birth IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_TUTOR_BIRTH_REQUIRED';
 END IF;
 -- An adult's legal-exception representation is NEVER created by a
 -- checkbox or a reason string. It requires a separate legal review.
 IF (v_birth+INTERVAL '18 years')::date<=v_today THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_TUTOR_ADULT_MANUAL_REVIEW';
 END IF;

 SELECT r.id,r.representante_persona_id,r.fecha_desde
   INTO v_old_id,v_old_persona_id,v_old_desde
   FROM public.representaciones_jugador r
  WHERE r.jugador_id=p_jugador_id AND r.fecha_hasta IS NULL
  FOR UPDATE;
 IF v_old_id IS DISTINCT FROM p_representacion_actual_id THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_TUTOR_STALE';
 END IF;
 IF v_old_persona_id=p_nuevo_tutor_persona_id THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_TUTOR_SAME_PERSON';
 END IF;
 -- fecha_hasta is INCLUSIVE in all existing family ACLs. Revoke the
 -- previous tutor before today, or reject if the existing relationship
 -- started today (the DATE-only schema cannot record two shifts today).
 IF v_old_id IS NOT NULL AND v_old_desde>=v_today THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_TUTOR_SAME_DAY';
 END IF;
 IF EXISTS (
   SELECT 1 FROM public.representaciones_jugador r
   WHERE r.jugador_id=p_jugador_id AND r.fecha_hasta IS NOT NULL
     AND r.fecha_hasta>=v_today
 ) THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_TUTOR_OVERLAPPING_HISTORY';
 END IF;

 -- Choose an ALREADY REGISTERED adult with their OWN authenticated account,
 -- an effective Tutor role and a principal DNI/NIE. Never create identities.
 SELECT p.email_contacto INTO v_new_email
   FROM public.personas p
  WHERE p.id=p_nuevo_tutor_persona_id AND p.activo IS TRUE
    AND p.auth_user_id IS NOT NULL AND p.fecha_nacimiento IS NOT NULL
    AND (p.fecha_nacimiento+INTERVAL '18 years')::date<=v_today
    AND EXISTS (
      SELECT 1 FROM public.persona_roles pr
      JOIN public.roles rol ON rol.id=pr.rol_id AND rol.codigo='tutor'
      WHERE pr.persona_id=p.id AND pr.activo IS TRUE
        AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,v_today)
    );
 IF NOT FOUND THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_TUTOR_TARGET_UNAVAILABLE';
 END IF;
 IF NOT EXISTS (
   SELECT 1 FROM public.documentos_identidad d
   WHERE d.persona_id=p_nuevo_tutor_persona_id
     AND d.activo IS TRUE AND d.es_principal IS TRUE
     AND d.tipo IN ('dni','nie')
 ) THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_TUTOR_TARGET_DOCUMENT_REQUIRED';
 END IF;

 IF v_old_id IS NOT NULL THEN
   SELECT p.email_contacto INTO v_old_email FROM public.personas p
    WHERE p.id=v_old_persona_id;
   UPDATE public.representaciones_jugador
      SET fecha_hasta=v_today-1,motivo_fin='Cambio de tutor',finalizado_por=v_actor
    WHERE id=v_old_id AND fecha_hasta IS NULL;
   IF NOT FOUND THEN
     RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FCH3E_TUTOR_STALE';
   END IF;
 END IF;
 INSERT INTO public.representaciones_jugador(
   jugador_id,representante_persona_id,fecha_desde,motivo_alta,
   excepcion_representacion_adulto,creado_por
 ) VALUES (
   p_jugador_id,p_nuevo_tutor_persona_id,v_today,
   'Cambio administrativo de tutor',false,v_actor
 ) RETURNING id INTO v_new_id;

 INSERT INTO public.auditoria(
   entidad,entidad_id,accion,actor_auth_user_id,datos_anteriores,datos_nuevos,metadata
 ) VALUES (
   'jugador',p_jugador_id,'fch3e_cambio_tutor',v_actor,
   pg_catalog.jsonb_build_object('representacion_id',v_old_id,'tutor_persona_id',v_old_persona_id),
   pg_catalog.jsonb_build_object('representacion_id',v_new_id,'tutor_persona_id',p_nuevo_tutor_persona_id),
   pg_catalog.jsonb_build_object('motivo',v_reason,'fecha_efectiva',v_today,'origen','admin_fichas')
 );
 -- Standard outbound queue; no direct email calls or plaintext credentials.
 IF nullif(pg_catalog.btrim(coalesce(v_old_email,'')),'') IS NOT NULL THEN
   INSERT INTO public.notificaciones_salida(
     tipo,jugador_id,destinatario_tipo,destinatario_persona_id,
     destinatario_email,asunto,cuerpo
   ) VALUES (
     'fch3e_tutor_finalizado',p_jugador_id,'tutor',v_old_persona_id,
     v_old_email,'Finalización de representación - C.D. Los Yébenes San Bruno',
     'La representación ordinaria del jugador '||v_jugador_nombre||
       ' ha finalizado. Si consideras que se trata de un error, contacta con el club.'
   );
 END IF;
 IF nullif(pg_catalog.btrim(coalesce(v_new_email,'')),'') IS NOT NULL THEN
   INSERT INTO public.notificaciones_salida(
     tipo,jugador_id,destinatario_tipo,destinatario_persona_id,
     destinatario_email,asunto,cuerpo
   ) VALUES (
     'fch3e_tutor_asignado',p_jugador_id,'tutor',p_nuevo_tutor_persona_id,
     v_new_email,'Nueva representación - C.D. Los Yébenes San Bruno',
     'El club ha registrado tu representación de '||v_jugador_nombre||
       '. Accede con tu cuenta habitual de Tutor para revisar los datos disponibles.'
   );
 END IF;
 RETURN QUERY SELECT v_new_id,v_old_id;
END;
$tutor122$;

REVOKE ALL ON FUNCTION public.cambiar_tutor_jugador_v1(uuid,uuid,text,uuid)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.cambiar_tutor_jugador_v1(uuid,uuid,text,uuid)
 TO authenticated,service_role;
COMMIT;
