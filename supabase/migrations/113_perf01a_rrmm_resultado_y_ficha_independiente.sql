-- 113 PERF01A: RRMM resultados + ficha federativa independiente. GitHub Actions TEST only.
-- Do not run manually or promote to DEMO. Requires 112 applied first.
-- No result inferred for legacy recognition: NULL remains unknown.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='75s';
DO $v2917_guard$
BEGIN
 IF current_database()<>'postgres' OR current_user<>'postgres'
    OR current_setting('server_version_num')::integer/10000<>17
 THEN RAISE EXCEPTION 'V291_27_STOP_REQUIRES_SUPABASE_TEST_ACTION'; END IF;
 IF to_regclass('private.perf01a_rpc_idempotencia') IS NULL
     OR to_regprocedure('public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)') IS NULL
     OR to_regclass('public.reconocimientos_medicos') IS NULL
    OR to_regclass('public.auditoria') IS NULL
    OR to_regprocedure('private.has_any_role(text[])') IS NULL
    OR to_regprocedure('auth.uid()') IS NULL
    OR to_regprocedure('private.recalcular_estado_inscripcion(uuid)') IS NULL
    OR to_regprocedure('public.auditar_cambios_entrenador_v92()') IS NULL
    OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='authenticated')
    OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='anon')
 THEN RAISE EXCEPTION 'V291_7_STOP_MISSING_CLONE_BASELINE'; END IF;
 IF EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid='public.reconocimientos_medicos'::regclass
                 AND attname='resultado' AND attnum>0 AND NOT attisdropped)
    OR to_regprocedure('public.perf01a_registrar_resultado_rrmm_v1(uuid,text)') IS NOT NULL
    OR to_regprocedure('public.perf01a_rrmm_aptitud_jugador_v1(uuid)') IS NOT NULL
 THEN RAISE EXCEPTION 'V291_7_STOP_SCHEMA_ALREADY_MODIFIED'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_trigger t
         WHERE t.tgrelid='public.reconocimientos_medicos'::regclass
           AND t.tgname='reconocimientos_medicos_audit_v92'
           AND t.tgenabled='O' AND NOT t.tgisinternal)
 THEN RAISE EXCEPTION 'V291_7_STOP_AUDIT_TRIGGER_MISSING'; END IF;
 IF (SELECT count(*) FROM public.reconocimientos_medicos WHERE jugador_id IS NOT NULL
        AND persona_id IS NOT NULL AND fecha_valido_hasta<fecha_reconocimiento)<>0
 THEN RAISE EXCEPTION 'V291_7_STOP_BAD_LEGACY_DATES'; END IF;
END $v2917_guard$;
-- Preservar historicos: NULL NO presupone resultado positivo.
ALTER TABLE public.reconocimientos_medicos ADD COLUMN resultado text;
ALTER TABLE public.reconocimientos_medicos ADD CONSTRAINT v2917_rrmm_resultado_check
 CHECK (resultado IS NULL OR resultado IN ('superado','no_superado'));
-- Resolver episodios: ignorar hechos futuros y resultados sin confirmar.
-- Una cita sin resolver no invalida un positivo previo vigente.
-- Si hay negativos o contradicciones en la fecha mas reciente confirmada, NO APTO.
CREATE FUNCTION private.perf01a_rrmm_estado_v1(
  p_persona uuid,p_jugador uuid,p_dia date
) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $med$
 WITH confirmados AS (
   SELECT m.fecha_reconocimiento,m.fecha_valido_hasta,m.resultado
     FROM public.reconocimientos_medicos m
    WHERE m.resultado IN ('superado','no_superado')
      AND m.fecha_reconocimiento<=p_dia
      AND ((p_persona IS NOT NULL AND m.persona_id=p_persona)
        OR (p_jugador IS NOT NULL AND m.jugador_id=p_jugador))
 ), ultimo AS (SELECT max(fecha_reconocimiento) AS fecha FROM confirmados),
 recientes AS (
   SELECT c.* FROM confirmados c JOIN ultimo u ON c.fecha_reconocimiento=u.fecha
 )
 SELECT CASE WHEN count(*)=0 THEN 'pendiente'
             WHEN bool_and(resultado='superado' AND fecha_valido_hasta>=p_dia) IS TRUE
               THEN 'apto'
             ELSE 'no_apto' END
   FROM recientes
$med$;
REVOKE ALL ON FUNCTION private.perf01a_rrmm_estado_v1(uuid,uuid,date)
 FROM PUBLIC,anon,authenticated;
-- La misma auditoria historica v92 registra UPDATE reales (no duplicar).
CREATE FUNCTION public.perf01a_registrar_resultado_rrmm_v1(
 p_reconocimiento_id uuid,p_resultado text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $rpc$
DECLARE v_actor uuid:=auth.uid(); v_previo text; v_fecha date;
BEGIN
 IF v_actor IS NULL OR private.has_any_role(ARRAY['administrador','club']::text[]) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'PERF01A_RRMM_FORBIDDEN'; END IF;
 IF p_resultado IS NULL OR p_resultado NOT IN ('superado','no_superado')
 THEN RAISE EXCEPTION 'PERF01A_RRMM_INVALID_RESULT'; END IF;
 IF p_reconocimiento_id IS NULL THEN RAISE EXCEPTION 'PERF01A_RRMM_MISSING_ID'; END IF;
 SELECT m.resultado,m.fecha_reconocimiento INTO v_previo,v_fecha
   FROM public.reconocimientos_medicos m
  WHERE m.id=p_reconocimiento_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'PERF01A_RRMM_NOT_FOUND'; END IF;
 IF v_fecha>(pg_catalog.transaction_timestamp() AT TIME ZONE 'Europe/Madrid')::date
 THEN RAISE EXCEPTION 'PERF01A_RRMM_FUTURE_DATE'; END IF;
 IF v_previo IS NOT DISTINCT FROM p_resultado THEN
  RETURN pg_catalog.jsonb_build_object('changed',false,'resultado',p_resultado);
 END IF;
 UPDATE public.reconocimientos_medicos SET resultado=p_resultado,registrado_por=v_actor
  WHERE id=p_reconocimiento_id;
 RETURN pg_catalog.jsonb_build_object('changed',true,'resultado',p_resultado);
END $rpc$;
REVOKE ALL ON FUNCTION public.perf01a_registrar_resultado_rrmm_v1(uuid,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.perf01a_registrar_resultado_rrmm_v1(uuid,text)
 TO authenticated;
-- Vista limitada para fichas: solo estado derivado, nunca fechas/resultados clinicos.
-- Limitar a club/admin hasta definir reglas de lectura para entrenador y familia.
CREATE FUNCTION public.perf01a_rrmm_aptitud_jugador_v1(p_jugador_id uuid)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $read$
DECLARE v_actor uuid:=auth.uid(); v_persona uuid; v_estado text;
        v_dia date:=(pg_catalog.transaction_timestamp() AT TIME ZONE 'Europe/Madrid')::date;
BEGIN
 IF v_actor IS NULL OR private.has_any_role(ARRAY['administrador','club']::text[]) IS DISTINCT FROM true
 THEN RAISE EXCEPTION 'PERF01A_RRMM_FORBIDDEN'; END IF;
 SELECT j.persona_id INTO v_persona FROM public.jugadores j WHERE j.id=p_jugador_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'PERF01A_RRMM_PLAYER_NOT_FOUND'; END IF;
 v_estado:=private.perf01a_rrmm_estado_v1(v_persona,p_jugador_id,v_dia);
 RETURN pg_catalog.jsonb_build_object('estado',v_estado,
     'apto_para_partidos',(v_estado='apto'),'fecha_consulta',v_dia);
END $read$;
REVOKE ALL ON FUNCTION public.perf01a_rrmm_aptitud_jugador_v1(uuid)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.perf01a_rrmm_aptitud_jugador_v1(uuid)
 TO authenticated;
-- DEFENSA EN PROFUNDIDAD contra bypass: denegar escrituras directas a 'resultado'.
-- Conserva INSERT/UPDATE por columna para flujos LEGACY y revoca DELETE directo.
-- Debe validarse contra todos los consumidores antes de promover a TEST.
REVOKE INSERT,UPDATE,DELETE ON TABLE public.reconocimientos_medicos
 FROM PUBLIC,anon,authenticated;
DO $v2917_acl$
DECLARE v_cols text;
BEGIN
 SELECT pg_catalog.string_agg(pg_catalog.quote_ident(a.attname),', ' ORDER BY a.attnum)
 INTO v_cols FROM pg_catalog.pg_attribute a
 WHERE a.attrelid='public.reconocimientos_medicos'::regclass
   AND a.attnum>0 AND NOT a.attisdropped
   AND a.attgenerated='' AND a.attname<>'resultado';
 IF v_cols IS NULL THEN RAISE EXCEPTION 'V291_7_STOP_NO_LEGACY_COLUMNS'; END IF;
 EXECUTE 'GRANT INSERT ('||v_cols||'), UPDATE ('||v_cols||') ON TABLE public.reconocimientos_medicos TO authenticated';
END $v2917_acl$;
DO $v2917_assert$
BEGIN
 IF has_function_privilege('anon','public.perf01a_registrar_resultado_rrmm_v1(uuid,text)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.perf01a_registrar_resultado_rrmm_v1(uuid,text)','EXECUTE')
    OR has_column_privilege('anon','public.reconocimientos_medicos','resultado','INSERT')
    OR has_column_privilege('authenticated','public.reconocimientos_medicos','resultado','INSERT')
    OR has_column_privilege('authenticated','public.reconocimientos_medicos','resultado','UPDATE')
    OR has_table_privilege('authenticated','public.reconocimientos_medicos','DELETE')
 THEN RAISE EXCEPTION 'V291_7_STOP_DIRECT_WRITE_BYPASS'; END IF;
END $v2917_assert$;

-- Separar la tramitacion federativa de la aptitud medica: 112 instala el recalculo
-- historico con v_rrmm_ok. Se sustituye SOLO su condicion booleana, sin alterar
-- la logica de documentos, equipo, economia, auditoria o fecha de las asignaciones.
-- Este cambio es deliberadamente posterior a la validacion de siete hashes en 112.
DO $test113_ficha_independiente$
DECLARE
  v_definition text;
  v_old constant text := 'if v_docs_ok and v_equipo_ok and v_rrmm_ok and v_econ_ok then';
  v_new constant text := 'if v_docs_ok and v_equipo_ok and v_econ_ok then';
BEGIN
  IF to_regprocedure('private.recalcular_estado_inscripcion(uuid)') IS NULL THEN
    RAISE EXCEPTION 'TEST_113_RECALC_MISSING';
  END IF;
  v_definition := pg_catalog.pg_get_functiondef('private.recalcular_estado_inscripcion(uuid)'::regprocedure);
  IF (length(v_definition)-length(replace(v_definition,v_old,''))) / length(v_old) <> 1 THEN
    RAISE EXCEPTION 'TEST_113_RECALC_MEDICAL_ANCHOR_NOT_UNIQUE';
  END IF;
  IF v_definition LIKE '%' || v_new || '%' THEN
    RAISE EXCEPTION 'TEST_113_RECALC_ALREADY_CHANGED';
  END IF;
  EXECUTE replace(v_definition,v_old,v_new);
  IF pg_catalog.pg_get_functiondef('private.recalcular_estado_inscripcion(uuid)'::regprocedure)
      NOT LIKE '%' || v_new || '%' THEN
    RAISE EXCEPTION 'TEST_113_RECALC_CHANGE_NOT_PERSISTED';
  END IF;
END $test113_ficha_independiente$;

COMMIT;
-- NO APTO PARA EJECUCION AUTOMATICA: pendiente de verificar project ref y adaptar integracion front/dataset.
-- No implementa automaticamente el estado «pendiente de resultados» de citas vencidas.
