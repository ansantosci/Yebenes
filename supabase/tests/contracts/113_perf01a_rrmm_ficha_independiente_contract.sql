-- 113 contract: verifies schema and effective separation of medical and federative eligibility.
DO $test113_contract$
DECLARE v_sql text;
BEGIN
 IF to_regprocedure('public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)') IS NULL
  OR to_regprocedure('public.perf01a_registrar_resultado_rrmm_v1(uuid,text)') IS NULL
  OR to_regprocedure('public.perf01a_rrmm_aptitud_jugador_v1(uuid)') IS NULL
  OR to_regprocedure('private.perf01a_rrmm_estado_v1(uuid,uuid,date)') IS NULL
  OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
    AND table_name='reconocimientos_medicos' AND column_name='resultado')
  THEN RAISE EXCEPTION 'TEST_113_CONTRACT_OBJECTS_MISSING'; END IF;
 v_sql:=pg_catalog.pg_get_functiondef('private.recalcular_estado_inscripcion(uuid)'::regprocedure);
 IF v_sql LIKE '%if v_docs_ok and v_equipo_ok and v_rrmm_ok and v_econ_ok then%'
    OR v_sql NOT LIKE '%if v_docs_ok and v_equipo_ok and v_econ_ok then%'
 THEN RAISE EXCEPTION 'TEST_113_FICHA_STILL_MEDICAL_GATED'; END IF;
 IF has_function_privilege('anon','public.perf01a_registrar_resultado_rrmm_v1(uuid,text)','EXECUTE')
    OR has_column_privilege('authenticated','public.reconocimientos_medicos','resultado','UPDATE')
    OR has_column_privilege('authenticated','public.reconocimientos_medicos','resultado','INSERT')
 THEN RAISE EXCEPTION 'TEST_113_DIRECT_WRITE_OR_ANON_BYPASS'; END IF;
END $test113_contract$;
