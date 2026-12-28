-- FCH-3D.4 | 118 | Administrative inscription state and player activity facades.
-- APPEND ONLY. Keep the 112 v1 implementations and 115 team facade closed/unchanged.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='75s';

DO $guard118$
BEGIN
 IF current_database()<>'postgres' OR current_user<>'postgres' THEN
   RAISE EXCEPTION 'FCH3D4_118_CONTROLLED_POSTGRES_REQUIRED';
 END IF;
 IF to_regprocedure('public.perf01a_cambiar_estado_inscripcion_v1(uuid,text,bigint,uuid,uuid,text)') IS NULL
    OR to_regprocedure('public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)') IS NULL
    OR to_regclass('private.perf01a_rpc_idempotencia') IS NULL
    OR to_regprocedure('public.solicitar_correcciones_inscripcion(uuid,text)') IS NULL
    OR to_regprocedure('public.perf01a_cambiar_estado_inscripcion_autorizado_v2(uuid,text,bigint,uuid,uuid,text,text)') IS NOT NULL
    OR to_regprocedure('public.perf01a_cambiar_actividad_jugador_autorizado_v2(uuid,boolean,bigint,uuid,uuid,text)') IS NOT NULL
 THEN RAISE EXCEPTION 'FCH3D4_118_PRECONDITIONS'; END IF;
 IF has_function_privilege('authenticated','public.perf01a_cambiar_estado_inscripcion_v1(uuid,text,bigint,uuid,uuid,text)','EXECUTE')
   OR has_function_privilege('authenticated','public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)','EXECUTE')
 THEN RAISE EXCEPTION 'FCH3D4_118_INTERNAL_V1_NOT_CLOSED'; END IF;
END $guard118$;

-- Reuse the private idempotency registry; do not introduce a parallel mechanism.
ALTER TABLE private.perf01a_rpc_idempotencia
  DROP CONSTRAINT perf01a_rpc_idempotencia_operacion_check;
ALTER TABLE private.perf01a_rpc_idempotencia
  ADD CONSTRAINT perf01a_rpc_idempotencia_operacion_check
  CHECK(operacion IN ('cambiar_equipo','cambiar_estado_inscripcion','cambiar_actividad_jugador','cambiar_estado_admin'));

CREATE FUNCTION public.perf01a_cambiar_estado_inscripcion_autorizado_v2(
  p_inscripcion_id uuid,
  p_estado_nuevo text,
  p_revision_esperada bigint,
  p_persona_rol_id uuid,
  p_idempotency_key uuid,
  p_observaciones text DEFAULT NULL,
  p_comentario text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path=''
AS $body118_state$
DECLARE
 v_actor uuid:=(SELECT auth.uid());
 v_dia_local date:=(pg_catalog.transaction_timestamp() AT TIME ZONE 'Europe/Madrid')::date;
 v_perfil uuid;
 v_jugador_id uuid;
 v_jugador_activo boolean;
 v_persona_id uuid;
 v_nacimiento date;
 v_temporada_id uuid;
 v_estado_old text;
 v_estado_final text;
 v_obs_old text;
 v_obs_final text;
 v_revision bigint;
 v_comment text:=NULLIF(pg_catalog.btrim(COALESCE(p_comentario,'')),'');
 v_observaciones text:=CASE WHEN p_observaciones IS NULL THEN NULL ELSE pg_catalog.btrim(p_observaciones) END;
 v_docs_ok boolean;
 v_team_ok boolean;
 v_econ_ok boolean;
 v_payload jsonb;
 v_old_payload jsonb;
 v_old_response jsonb;
 v_inserted boolean:=false;
 v_called jsonb;
 v_response jsonb;
 v_changed boolean:=false;
BEGIN
 IF v_actor IS NULL OR p_inscripcion_id IS NULL OR p_persona_rol_id IS NULL
    OR p_idempotency_key IS NULL OR p_revision_esperada IS NULL OR p_revision_esperada<0
    OR p_estado_nuevo IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_AUTH_OR_INPUT_INVALID';
 END IF;
 IF p_estado_nuevo NOT IN ('pendiente_revision_inicial','devuelta_familia','datos_validados',
    'documentacion_validada','lista_para_federar','ficha_tramitada') THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_STATE_NOT_SELECTABLE';
 END IF;
 IF pg_catalog.length(COALESCE(v_comment,''))>1000 OR pg_catalog.length(COALESCE(v_observaciones,''))>10000 THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_TEXT_TOO_LONG';
 END IF;
 SELECT pr.id INTO v_perfil
   FROM public.persona_roles pr
   JOIN public.personas titular ON titular.id=pr.persona_id
   JOIN private.rol_capacidades rc ON rc.rol_id=pr.rol_id
  WHERE pr.id=p_persona_rol_id AND pr.activo IS TRUE AND titular.activo IS TRUE
    AND titular.auth_user_id=v_actor
    AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,v_dia_local)
    AND rc.capacidad_codigo='players.manage'
  FOR SHARE OF pr,titular,rc;
 IF v_perfil IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_PROFILE_UNAUTHORIZED';
 END IF;

 -- Existing PERF-01A lock order: player before inscription.
 SELECT i.jugador_id INTO v_jugador_id FROM public.inscripciones i WHERE i.id=p_inscripcion_id;
 IF v_jugador_id IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_INSCRIPTION_UNAVAILABLE';
 END IF;
 SELECT j.activo,j.persona_id,p.fecha_nacimiento
   INTO v_jugador_activo,v_persona_id,v_nacimiento
   FROM public.jugadores j JOIN public.personas p ON p.id=j.persona_id
  WHERE j.id=v_jugador_id FOR SHARE OF j,p;
 IF v_jugador_activo IS NOT TRUE THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_PLAYER_INACTIVE';
 END IF;
 SELECT i.estado,i.observaciones,i.perf01a_revision,i.temporada_id
   INTO v_estado_old,v_obs_old,v_revision,v_temporada_id
   FROM public.inscripciones i WHERE i.id=p_inscripcion_id AND i.jugador_id=v_jugador_id
   FOR UPDATE;
 IF NOT FOUND THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_INSCRIPTION_CHANGED';
 END IF;

 v_payload:=pg_catalog.jsonb_build_object('inscripcion_id',p_inscripcion_id,
  'estado_nuevo',p_estado_nuevo,'revision_esperada',p_revision_esperada,
  'observaciones',v_observaciones,'comentario',v_comment);
 INSERT INTO private.perf01a_rpc_idempotencia
   (actor_auth_user_id,persona_rol_id,operacion,idempotency_key,payload)
 VALUES(v_actor,p_persona_rol_id,'cambiar_estado_admin',p_idempotency_key,v_payload)
 ON CONFLICT DO NOTHING RETURNING true INTO v_inserted;
 SELECT l.payload,l.respuesta INTO v_old_payload,v_old_response
   FROM private.perf01a_rpc_idempotencia l
  WHERE l.actor_auth_user_id=v_actor AND l.persona_rol_id=p_persona_rol_id
    AND l.operacion='cambiar_estado_admin' AND l.idempotency_key=p_idempotency_key FOR UPDATE;
 IF NOT FOUND OR v_old_payload IS DISTINCT FROM v_payload THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_IDEMPOTENCY_KEY_REUSED';
 END IF;
 IF NOT COALESCE(v_inserted,false) THEN
   IF v_old_response IS NULL THEN
     RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_IDEMPOTENCY_IN_PROGRESS';
   END IF;
   RETURN v_old_response;
 END IF;
 IF v_revision IS DISTINCT FROM p_revision_esperada THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_REVISION_CONFLICT';
 END IF;
 IF v_estado_old='cancelada' OR (v_estado_old='ficha_tramitada' AND p_estado_nuevo<>'ficha_tramitada') THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_STATE_TERMINAL';
 END IF;

 -- The established correction RPC owns recipient resolution, historical entry
 -- and notification outbox. Call it in THIS transaction, never emulate it.
 IF p_estado_nuevo='devuelta_familia' AND
    (v_estado_old IS DISTINCT FROM 'devuelta_familia' OR v_obs_old IS DISTINCT FROM v_observaciones) THEN
   IF NULLIF(v_observaciones,'') IS NULL THEN
     RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_CORRECTION_REASON_REQUIRED';
   END IF;
   PERFORM public.solicitar_correcciones_inscripcion(p_inscripcion_id,v_observaciones);
   v_changed:=true;
 ELSIF p_estado_nuevo='datos_validados'
    AND v_estado_old IN ('pendiente_revision_inicial','devuelta_familia') THEN
   -- Respect v1's validation stamp and automatic trigger/historical behaviour.
   v_called:=public.perf01a_cambiar_estado_inscripcion_v1(
     p_inscripcion_id,'datos_validados',p_revision_esperada,p_persona_rol_id,p_idempotency_key,v_comment);
   v_changed:=COALESCE((v_called->>'cambiado')::boolean,false);
 ELSIF p_estado_nuevo='ficha_tramitada' AND v_estado_old<>'ficha_tramitada' THEN
   -- v1 enforces current federation/economy/team readiness, not medical fitness.
   v_called:=public.perf01a_cambiar_estado_inscripcion_v1(
     p_inscripcion_id,'ficha_tramitada',p_revision_esperada,p_persona_rol_id,p_idempotency_key,v_comment);
   v_changed:=COALESCE((v_called->>'cambiado')::boolean,false);
 ELSIF v_estado_old IS DISTINCT FROM p_estado_nuevo THEN
   -- No forced validation of personal data by selecting a calculated state.
   IF p_estado_nuevo IN ('documentacion_validada','lista_para_federar') THEN
     IF v_estado_old NOT IN ('datos_validados','documentacion_validada','lista_para_federar') THEN
       RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_VALIDATE_DATA_FIRST';
     END IF;
     SELECT EXISTS(SELECT 1 FROM public.requisitos_federativos_inscripcion r
       WHERE r.inscripcion_id=p_inscripcion_id AND r.obligatorio IS TRUE
       AND NOT (v_nacimiento IS NOT NULL
         AND v_nacimiento <= (v_dia_local-interval '18 years')::date AND r.codigo='autorizacion_tutor'))
       AND NOT EXISTS(SELECT 1 FROM public.requisitos_federativos_inscripcion r
       WHERE r.inscripcion_id=p_inscripcion_id AND r.obligatorio IS TRUE
       AND NOT (v_nacimiento IS NOT NULL
         AND v_nacimiento <= (v_dia_local-interval '18 years')::date AND r.codigo='autorizacion_tutor')
       AND r.estado<>'validado') INTO v_docs_ok;
     IF NOT COALESCE(v_docs_ok,false) THEN
       RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_DOCUMENTATION_NOT_VALIDATED';
     END IF;
   END IF;
   IF p_estado_nuevo='lista_para_federar' THEN
     SELECT EXISTS(SELECT 1 FROM public.asignaciones_jugador_equipo a
       JOIN public.equipos e ON e.id=a.equipo_id
       WHERE a.inscripcion_id=p_inscripcion_id AND e.temporada_id=v_temporada_id
         AND e.activo IS TRUE
         AND a.fecha_desde<=pg_catalog.transaction_timestamp()
         AND (a.fecha_hasta IS NULL OR a.fecha_hasta>pg_catalog.transaction_timestamp()))
       INTO v_team_ok;
     SELECT COALESCE(s.apto_para_ficha,false) INTO v_econ_ok
       FROM public.situacion_economica_inscripcion s
       WHERE s.inscripcion_id=p_inscripcion_id LIMIT 1;
     IF NOT (COALESCE(v_team_ok,false) AND COALESCE(v_econ_ok,false)) THEN
       RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_FEDERATION_READINESS_BLOCKED';
     END IF;
   END IF;
   -- Manual event precedes the existing AFTER UPDATE automatic recalc event.
   INSERT INTO public.historico_estados_inscripcion
      (inscripcion_id,estado_anterior,estado_nuevo,comentario,cambiado_por)
   VALUES(p_inscripcion_id,v_estado_old,p_estado_nuevo,
      COALESCE(v_comment,'Cambio de estado desde el club'),v_actor);
   UPDATE public.inscripciones i
      SET estado=p_estado_nuevo,
          observaciones=COALESCE(v_observaciones,i.observaciones),
          perf01a_revision=i.perf01a_revision+1,
          updated_at=pg_catalog.transaction_timestamp()
    WHERE i.id=p_inscripcion_id AND i.perf01a_revision=p_revision_esperada;
   IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_REVISION_CONFLICT'; END IF;
   v_changed:=true;
 END IF;

 -- Observations are independent of historical transition comments. Avoid stale
 -- writes: inscription is still locked and final revision is re-read.
 SELECT i.estado,i.observaciones,i.perf01a_revision
   INTO v_estado_final,v_obs_final,v_revision
   FROM public.inscripciones i WHERE i.id=p_inscripcion_id;
 IF p_estado_nuevo<>'devuelta_familia' AND v_observaciones IS NOT NULL
    AND v_observaciones IS DISTINCT FROM v_obs_final THEN
   UPDATE public.inscripciones i
      SET observaciones=v_observaciones,perf01a_revision=i.perf01a_revision+1,
          updated_at=pg_catalog.transaction_timestamp()
    WHERE i.id=p_inscripcion_id
    RETURNING i.perf01a_revision INTO v_revision;
   v_changed:=true;
 END IF;
 SELECT i.estado,i.observaciones,i.perf01a_revision
   INTO v_estado_final,v_obs_final,v_revision
   FROM public.inscripciones i WHERE i.id=p_inscripcion_id;
 IF v_changed AND v_called IS NULL THEN
   INSERT INTO public.auditoria
      (entidad,entidad_id,accion,actor_auth_user_id,datos_anteriores,datos_nuevos,metadata)
   VALUES('inscripciones',p_inscripcion_id,'fch3d4_estado_administrativo',v_actor,
      pg_catalog.jsonb_build_object('estado',v_estado_old,'observaciones',v_obs_old),
      pg_catalog.jsonb_build_object('estado',v_estado_final,'observaciones',v_obs_final),
      pg_catalog.jsonb_build_object('revision',v_revision,'persona_rol_id',p_persona_rol_id,
        'idempotency_key',p_idempotency_key,'estado_solicitado',p_estado_nuevo,'comentario',v_comment));
 END IF;
 v_response:=pg_catalog.jsonb_build_object('cambiado',v_changed,
   'inscripcion_id',p_inscripcion_id,'estado_anterior',v_estado_old,
   'estado_solicitado',p_estado_nuevo,'estado_final',v_estado_final,
   'observaciones',v_obs_final,'revision',v_revision);
 UPDATE private.perf01a_rpc_idempotencia SET respuesta=v_response
   WHERE actor_auth_user_id=v_actor AND persona_rol_id=p_persona_rol_id
     AND operacion='cambiar_estado_admin' AND idempotency_key=p_idempotency_key;
 RETURN v_response;
END;
$body118_state$;

CREATE FUNCTION public.perf01a_cambiar_actividad_jugador_autorizado_v2(
  p_jugador_id uuid,p_activo_nuevo boolean,p_revision_esperada bigint,
  p_persona_rol_id uuid,p_idempotency_key uuid,p_motivo text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path=''
AS $body118_activity$
BEGIN
 IF (SELECT auth.uid()) IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='PERF01A_AUTH_REQUIRED';
 END IF;
 -- Reuse the existing 112 CAS, role check, audit, dates and idempotency.
 RETURN public.perf01a_cambiar_actividad_jugador_v1(
   p_jugador_id,p_activo_nuevo,p_revision_esperada,
   p_persona_rol_id,p_idempotency_key,p_motivo
 );
END;
$body118_activity$;

REVOKE ALL ON FUNCTION public.perf01a_cambiar_estado_inscripcion_autorizado_v2(uuid,text,bigint,uuid,uuid,text,text)
  FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.perf01a_cambiar_actividad_jugador_autorizado_v2(uuid,boolean,bigint,uuid,uuid,text)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.perf01a_cambiar_estado_inscripcion_autorizado_v2(uuid,text,bigint,uuid,uuid,text,text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.perf01a_cambiar_actividad_jugador_autorizado_v2(uuid,boolean,bigint,uuid,uuid,text)
  TO authenticated;
COMMIT;
