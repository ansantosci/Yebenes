-- READ ONLY contract. Run on TEST only after migration 117; does not execute writes.
DO $contract117$
DECLARE v_name text;
BEGIN
  FOREACH v_name IN ARRAY ARRAY[
    'seguimiento_plantilla_v1','seguimiento_jugador_v1',
    'anadir_nota_seguimiento_v1','guardar_posiciones_seguimiento_v1'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
       WHERE n.nspname='public' AND p.proname=v_name
         AND has_function_privilege('authenticated',p.oid,'EXECUTE')
         AND NOT has_function_privilege('anon',p.oid,'EXECUTE')
    ) THEN RAISE EXCEPTION 'CONTRACT_117_RPC_ACL_MISSING: %',v_name; END IF;
  END LOOP;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
     WHERE n.nspname='public' AND c.relname='seguimiento_notas_jugador' AND c.relrowsecurity
  ) OR NOT EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
     WHERE n.nspname='public' AND c.relname='seguimiento_posiciones_jugador' AND c.relrowsecurity
  ) THEN RAISE EXCEPTION 'CONTRACT_117_RLS_MISSING'; END IF;
  IF has_table_privilege('authenticated','public.seguimiento_notas_jugador','SELECT')
    OR has_table_privilege('authenticated','public.seguimiento_notas_jugador','INSERT')
    OR has_table_privilege('authenticated','public.seguimiento_posiciones_jugador','SELECT')
    OR has_table_privilege('authenticated','public.seguimiento_posiciones_jugador','UPDATE')
    OR has_table_privilege('anon','public.seguimiento_notas_jugador','SELECT')
  THEN RAISE EXCEPTION 'CONTRACT_117_DIRECT_TABLE_GRANTS'; END IF;
END $contract117$;
