-- V291.26. TEST-S dataset contractual verification. READ ONLY and fail closed.
BEGIN READ ONLY;
SELECT set_config('app.rrmm_dataset_scope', :'dataset_scope', true);
DO $rrmm$
DECLARE
  sc text := current_setting('app.rrmm_dataset_scope');
  missing_col boolean;
  rows_count integer;
  num_neg_after integer;
  num_pos_after integer;
  pending_past integer;
  expected integer := 7;
BEGIN
  IF sc <> 'TEST-S' THEN RAISE EXCEPTION 'V290_6_BAD_SCOPE'; END IF;
  SELECT NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='reconocimientos_medicos' AND column_name='resultado') INTO missing_col;
  IF missing_col THEN RAISE EXCEPTION 'V290_6_RESULTADO_SCHEMA_NOT_INSTALLED'; END IF;
  -- Match eligibility is separate from federative inscription/ficha status.
  -- The 113 evaluator must exist; do NOT tie medical outcomes to the inscription state recalculator.
  IF to_regprocedure('private.perf01a_rrmm_estado_v1(uuid,uuid,date)') IS NULL
     OR to_regprocedure('public.perf01a_rrmm_aptitud_jugador_v1(uuid)') IS NULL THEN
    RAISE EXCEPTION 'V291_26_MEDICAL_ELIGIBILITY_RPC_MISSING'; END IF;
  SELECT count(*) INTO rows_count FROM public.reconocimientos_medicos r JOIN private.test_dataset_entities e ON e.entity_id=r.id AND e.dataset_id=sc AND e.table_name='reconocimientos_medicos';
  IF rows_count < expected THEN RAISE EXCEPTION 'V290_6_NOT_ENOUGH_OUTCOME_FIXTURES % %', sc, rows_count; END IF;
  WITH matched AS (
     SELECT r.jugador_id, r.fecha_reconocimiento, r.fecha_valido_hasta, r.resultado
       FROM public.reconocimientos_medicos r
      WHERE EXISTS (SELECT 1 FROM private.test_dataset_entities e WHERE e.entity_id=r.id AND e.dataset_id=sc AND e.table_name='reconocimientos_medicos')
  ), last_result AS (
    SELECT m.*,row_number() OVER(PARTITION BY jugador_id ORDER BY fecha_reconocimiento DESC) rn FROM matched m
  )
  SELECT count(*) FILTER(WHERE latest.resultado='no_superado' AND prior.resultado='superado' AND prior.fecha_valido_hasta>=current_date),
         count(*) FILTER(WHERE latest.resultado='superado' AND latest.fecha_valido_hasta>=current_date AND prior.resultado='no_superado')
    INTO num_neg_after,num_pos_after
    FROM last_result latest JOIN matched prior ON prior.jugador_id=latest.jugador_id AND prior.fecha_reconocimiento<latest.fecha_reconocimiento
   WHERE latest.rn=1;
  IF num_neg_after < 1 OR num_pos_after < 1 THEN
     RAISE EXCEPTION 'V290_6_OUTCOME_ORDERING_FAILED neg_after=% pos_after=%',num_neg_after,num_pos_after;
  END IF;
  -- No result for an overdue appointment should remain visible as pending.
  SELECT count(*) INTO pending_past FROM public.citas_reconocimiento_medico c
   WHERE c.estado='programada' AND c.fecha_hora < now() AND c.reconocimiento_medico_id IS NULL
     AND EXISTS(SELECT 1 FROM private.test_dataset_entities e WHERE e.entity_id=c.id AND e.dataset_id=sc AND e.table_name='citas_reconocimiento_medico');
  IF pending_past < 1 THEN RAISE EXCEPTION 'V290_6_OVERDUE_PENDING_APPOINTMENT_MISSING'; END IF;
  RAISE NOTICE 'V290_6_DATASET_CONTRACT_PASS scope=% outcomes=% negative_after_positive=% positive_after_negative=% pending_overdue=%',sc,rows_count,num_neg_after,num_pos_after,pending_past;
END $rrmm$;
ROLLBACK;
