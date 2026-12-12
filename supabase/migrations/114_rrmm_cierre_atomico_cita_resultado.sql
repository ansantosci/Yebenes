-- 114 / V291.31-R4. APPEND ONLY: do not edit migration 113 or its RPC v1.
-- CANDIDATE FOR CONTROLLED TEST. Apply only through the authorized TEST workflow after preflight.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='75s';
DO $guard$
BEGIN
 IF current_database()<>'postgres' OR current_user<>'postgres'
    OR current_setting('server_version_num')::integer/10000<>17
 THEN RAISE EXCEPTION 'RRMM_114_REQUIRES_SUPABASE_TEST_ACTION'; END IF;
 IF to_regprocedure('public.perf01a_registrar_resultado_rrmm_v1(uuid,text)') IS NULL
    OR to_regclass('public.citas_reconocimiento_medico') IS NULL
    OR to_regclass('public.historico_citas_rrmm') IS NULL
    OR to_regprocedure('private.recalcular_estado_inscripcion(uuid)') IS NULL
    OR to_regprocedure('private.trg_rrmm_v83()') IS NULL
    OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.reconocimientos_medicos'::regclass
                  AND tgname='trg_v83_rrmm_after' AND tgenabled='O')
 THEN RAISE EXCEPTION 'RRMM_114_PREREQUISITES_MISSING'; END IF;
 IF to_regprocedure('public.perf01a_registrar_reconocimiento_rrmm_v2(uuid,uuid,uuid,date,date,text)') IS NOT NULL
 THEN RAISE EXCEPTION 'RRMM_114_ALREADY_APPLIED'; END IF;
END $guard$;

-- Retain all v83 enrollment recalculations. Appointment reconciliation only occurs
-- when a recognition is INSERTed confirmed or changes outcome to confirmed.
-- Explicitly preserve v1/113 update callers: UPDATE NULL -> superado/no_superado
-- must reconcile the appointments in the SAME transaction as v1.
CREATE FUNCTION private.trg_rrmm_v114() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $body$
DECLARE
 v_persona uuid; v_ins uuid; v_ultima uuid; v_cita record; v_confirmar boolean:=false;
 v_citas uuid[]:=ARRAY[]::uuid[]; v_cita_id uuid;
BEGIN
 v_persona:=NEW.persona_id;
 IF v_persona IS NULL AND NEW.jugador_id IS NOT NULL THEN
  SELECT j.persona_id INTO v_persona FROM public.jugadores j WHERE j.id=NEW.jugador_id;
 END IF;
 IF v_persona IS NOT NULL THEN
  -- Lock by person to serialize RPC v1, v2 and other confirmed recognition writes.
  IF NEW.resultado IN ('superado','no_superado') THEN
   IF TG_OP='INSERT' THEN
    v_confirmar:=true;
   ELSIF TG_OP='UPDATE' THEN
    v_confirmar:=OLD.resultado IS DISTINCT FROM NEW.resultado;
   END IF;
  END IF;
  IF v_confirmar THEN
   PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('rrmm-person:'||v_persona::text));
   -- Phase 1: lock the complete eligible set in a deterministic order.
   -- Concurrent cancel/modify operations must finish before the final choice.
   -- An in-progress appointment row is rechecked by READ COMMITTED after waiting.
   FOR v_cita IN
     SELECT c.* FROM public.citas_reconocimiento_medico c
      WHERE c.persona_id=v_persona AND c.estado='programada'
        AND (c.fecha_hora AT TIME ZONE 'Europe/Madrid')::date<=NEW.fecha_reconocimiento
      ORDER BY c.fecha_hora,c.id FOR UPDATE OF c
   LOOP
    v_citas:=pg_catalog.array_append(v_citas,v_cita.id);
   END LOOP;
   -- Phase 2: the last locked date/time + UUID is administratively performed.
   v_ultima:=v_citas[pg_catalog.array_length(v_citas,1)];
   FOREACH v_cita_id IN ARRAY v_citas LOOP
    SELECT c.* INTO v_cita FROM public.citas_reconocimiento_medico c WHERE c.id=v_cita_id;
    UPDATE public.citas_reconocimiento_medico c
       SET estado=CASE WHEN c.id=v_ultima THEN 'realizada' ELSE 'cancelada' END,
           reconocimiento_medico_id=CASE WHEN c.id=v_ultima THEN NEW.id ELSE NULL END,
           updated_at=now()
     WHERE c.id=v_cita_id AND c.estado='programada';
    UPDATE public.notificaciones_salida SET estado='cancelado'
     WHERE cita_id=v_cita_id AND estado='pendiente';
    INSERT INTO public.historico_citas_rrmm(
      cita_id,accion,datos_anteriores,datos_nuevos,actor_auth_user_id)
    SELECT v_cita_id,
       CASE WHEN v_cita_id=v_ultima THEN 'realizada_por_registro_rrmm' ELSE 'cancelada' END,
       to_jsonb(v_cita),
       to_jsonb(c)||CASE WHEN v_cita_id<>v_ultima
          THEN pg_catalog.jsonb_build_object('_motivo','reconocimiento_confirmado_posterior')
          ELSE '{}'::jsonb END,
       auth.uid()
      FROM public.citas_reconocimiento_medico c WHERE c.id=v_cita_id;
   END LOOP;
  END IF;
  FOR v_ins IN SELECT i.id FROM public.inscripciones i
     JOIN public.jugadores j ON j.id=i.jugador_id WHERE j.persona_id=v_persona
  LOOP PERFORM private.recalcular_estado_inscripcion(v_ins); END LOOP;
 END IF;
 RETURN NEW;
END $body$;
REVOKE ALL ON FUNCTION private.trg_rrmm_v114() FROM PUBLIC,anon,authenticated;
DROP TRIGGER trg_v83_rrmm_after ON public.reconocimientos_medicos;
CREATE TRIGGER trg_v114_rrmm_after AFTER INSERT OR UPDATE ON public.reconocimientos_medicos
 FOR EACH ROW EXECUTE FUNCTION private.trg_rrmm_v114();

-- One transactional RPC creates a confirmed recognition; trigger reconciles all
-- eligible appointments. Optional p_cita_id validates UI context but does not
-- restrict reconciliation to a single appointment.
-- The established 113 API v1 remains unchanged for existing callers.
CREATE FUNCTION public.perf01a_registrar_reconocimiento_rrmm_v2(
 p_persona_id uuid,p_jugador_id uuid,p_cita_id uuid,
 p_fecha date,p_valido_hasta date,p_resultado text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $rpc$
DECLARE
 v_actor uuid:=auth.uid();
 v_persona uuid; v_cita public.citas_reconocimiento_medico%rowtype;
 v_rec uuid; v_today date:=(pg_catalog.transaction_timestamp() AT TIME ZONE 'Europe/Madrid')::date;
BEGIN
 IF v_actor IS NULL OR private.has_any_role(ARRAY['administrador','club']::text[]) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'RRMM_114_FORBIDDEN'; END IF;
 IF p_resultado IS NULL OR p_resultado NOT IN ('superado','no_superado')
 THEN RAISE EXCEPTION 'RRMM_114_INVALID_RESULT'; END IF;
 IF p_persona_id IS NULL OR p_fecha IS NULL OR p_valido_hasta IS NULL
 THEN RAISE EXCEPTION 'RRMM_114_MISSING_FIELDS'; END IF;
 IF p_fecha>v_today OR p_valido_hasta<p_fecha
 THEN RAISE EXCEPTION 'RRMM_114_INVALID_DATES'; END IF;
 IF p_resultado='no_superado' AND p_valido_hasta<>p_fecha
 THEN RAISE EXCEPTION 'RRMM_114_NEGATIVE_EXPIRY'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.personas WHERE id=p_persona_id)
 THEN RAISE EXCEPTION 'RRMM_114_PERSON_NOT_FOUND'; END IF;
 IF p_jugador_id IS NOT NULL THEN
  SELECT j.persona_id INTO v_persona FROM public.jugadores j WHERE j.id=p_jugador_id;
  IF NOT FOUND OR v_persona IS DISTINCT FROM p_persona_id
  THEN RAISE EXCEPTION 'RRMM_114_PLAYER_PERSON_MISMATCH'; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(pg_catalog.hashtext('rrmm-person:'||p_persona_id::text));
 IF p_cita_id IS NOT NULL THEN
  SELECT * INTO v_cita FROM public.citas_reconocimiento_medico WHERE id=p_cita_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'RRMM_114_APPOINTMENT_NOT_FOUND'; END IF;
  IF v_cita.estado<>'programada' OR v_cita.reconocimiento_medico_id IS NOT NULL
  THEN RAISE EXCEPTION 'RRMM_114_APPOINTMENT_NOT_OPEN'; END IF;
  IF COALESCE(v_cita.persona_id,(SELECT persona_id FROM public.jugadores WHERE id=v_cita.jugador_id))
        IS DISTINCT FROM p_persona_id
  THEN RAISE EXCEPTION 'RRMM_114_APPOINTMENT_PERSON_MISMATCH'; END IF;
  IF (v_cita.fecha_hora AT TIME ZONE 'Europe/Madrid')::date>v_today
    OR (v_cita.fecha_hora AT TIME ZONE 'Europe/Madrid')::date>p_fecha
  THEN RAISE EXCEPTION 'RRMM_114_APPOINTMENT_NOT_OCCURRED'; END IF;
 END IF;
 -- Exclude accidental duplicate confirmed episodes, including across simultaneous requests
 -- for the same person. Existing NULL episodes are preserved, not reinterpreted.
 IF EXISTS(SELECT 1 FROM public.reconocimientos_medicos m
     WHERE (m.persona_id=p_persona_id OR (p_jugador_id IS NOT NULL AND m.jugador_id=p_jugador_id))
       AND m.fecha_reconocimiento=p_fecha AND m.resultado IN ('superado','no_superado'))
 THEN RAISE EXCEPTION 'RRMM_114_ALREADY_CONFIRMED_ON_DATE'; END IF;
 INSERT INTO public.reconocimientos_medicos
   (persona_id,jugador_id,fecha_reconocimiento,fecha_valido_hasta,resultado,registrado_por)
 VALUES(p_persona_id,p_jugador_id,p_fecha,p_valido_hasta,p_resultado,v_actor)
 RETURNING id INTO v_rec;
 -- AFTER trigger reconciles ALL eligible historical appointments atomically for
 -- this confirmed recognition (including the p_cita_id appointment if supplied).
 -- There must NOT be a second explicit single-appointment close here.
 RETURN pg_catalog.jsonb_build_object('reconocimiento_id',v_rec,
    'resultado',p_resultado,'cita_id_solicitada',p_cita_id,
    'citas_resueltas_automaticamente',true);
END $rpc$;
REVOKE ALL ON FUNCTION public.perf01a_registrar_reconocimiento_rrmm_v2(uuid,uuid,uuid,date,date,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.perf01a_registrar_reconocimiento_rrmm_v2(uuid,uuid,uuid,date,date,text)
 TO authenticated;
DO $assert$
BEGIN
 IF has_function_privilege('anon','public.perf01a_registrar_reconocimiento_rrmm_v2(uuid,uuid,uuid,date,date,text)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.perf01a_registrar_reconocimiento_rrmm_v2(uuid,uuid,uuid,date,date,text)','EXECUTE')
    OR to_regprocedure('public.perf01a_registrar_resultado_rrmm_v1(uuid,text)') IS NULL
 THEN RAISE EXCEPTION 'RRMM_114_ACL_OR_BACKCOMPAT_FAILED'; END IF;
END $assert$;
COMMIT;
