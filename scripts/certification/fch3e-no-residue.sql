-- Fail-closed read-only post-RESET proof. Never changes TEST/TEST-ACCESS data.
BEGIN TRANSACTION READ ONLY;
DO $fch3e_no_residue$
BEGIN
 IF current_database()<>'postgres' OR NOT EXISTS(
   SELECT 1 FROM private.test_access_identities a
   JOIN public.personas p ON p.id=a.persona_id AND p.auth_user_id IS NOT NULL
   WHERE a.key='club')
 THEN RAISE EXCEPTION 'FCH3E_TEST_TARGET_OR_ACCESS_MISSING'; END IF;
 IF EXISTS(SELECT 1 FROM public.personas WHERE id=private.test_uuid('fch3e:jwt:renewal:person'))
    OR EXISTS(SELECT 1 FROM public.jugadores WHERE id=private.test_uuid('fch3e:jwt:renewal:minor'))
    OR EXISTS(SELECT 1 FROM public.persona_roles WHERE id=private.test_uuid('fch3e:jwt:admin-grant'))
    OR EXISTS(SELECT 1 FROM public.representaciones_jugador WHERE id=private.test_uuid('fch3e:jwt:renewal:rep'))
    OR EXISTS(SELECT 1 FROM public.notificaciones_salida n
      WHERE n.tipo IN ('fch3e_tutor_finalizado','fch3e_tutor_asignado')
       AND n.jugador_id=private.test_uuid('fch3e:jwt:renewal:minor'))
    OR EXISTS(SELECT 1 FROM private.perf01a_rpc_idempotencia x
      WHERE x.operacion='cambiar_actividad_jugador'
        AND x.payload->>'motivo' LIKE 'FCH3E TEST-S CERT%')
    OR EXISTS(SELECT 1 FROM public.auditoria a WHERE
      a.accion='fch3e_cambio_tutor'
      AND a.metadata->>'motivo' LIKE 'FCH3E TEST-S CERT%')
    OR EXISTS(SELECT 1 FROM storage.objects o
      WHERE o.bucket_id='documentacion-federativa'
        AND o.name LIKE '%/fch3d3/fch3e-portrait-%')
    OR EXISTS(SELECT 1 FROM private.test_dataset_entities e
      WHERE e.dataset_id='TEST-S' AND (
        (e.table_name='personas' AND e.entity_id=private.test_uuid('fch3e:jwt:renewal:person'))
        OR (e.table_name='jugadores' AND e.entity_id=private.test_uuid('fch3e:jwt:renewal:minor'))
        OR (e.table_name='persona_roles' AND e.entity_id=private.test_uuid('fch3e:jwt:admin-grant'))
        OR (e.table_name='representaciones_jugador' AND e.entity_id=private.test_uuid('fch3e:jwt:renewal:rep'))
      ))
 THEN RAISE EXCEPTION 'FCH3E_TEST_S_RESIDUE'; END IF;
END $fch3e_no_residue$;
ROLLBACK;
