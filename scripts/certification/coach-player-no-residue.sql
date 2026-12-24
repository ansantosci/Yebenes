-- Strict post-RESET check, TEST-S only. Failure produces exit code !=0.
DO $check$
DECLARE remaining bigint;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM private.test_datasets WHERE id='TEST-S') THEN
    RAISE EXCEPTION 'TEST_S_MISSING_AFTER_RESET';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM private.test_dataset_entities WHERE dataset_id='TEST-S' AND table_name='jugadores') THEN
    RAISE EXCEPTION 'TEST_S_PLAYER_REGISTRY_MISSING_AFTER_RESET';
  END IF;
  SELECT count(*) INTO remaining FROM (
    SELECT n.id FROM public.seguimiento_notas_jugador n JOIN private.test_dataset_entities e
      ON e.dataset_id='TEST-S' AND e.table_name='jugadores' AND e.entity_id=n.jugador_id
    UNION ALL
    SELECT p.id FROM public.seguimiento_posiciones_jugador p JOIN private.test_dataset_entities e
      ON e.dataset_id='TEST-S' AND e.table_name='jugadores' AND e.entity_id=p.jugador_id
  ) residue;
  IF remaining <> 0 THEN
    RAISE EXCEPTION 'COACH_PLAYER_TEST_S_RESIDUE: %',remaining;
  END IF;
END $check$;
