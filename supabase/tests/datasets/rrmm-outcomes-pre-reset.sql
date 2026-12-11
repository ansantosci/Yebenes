-- V290.6 pre-reset gate. Requires release migration before destructive RESET.
DO $rrmm$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='reconocimientos_medicos' AND column_name='resultado') THEN
   RAISE EXCEPTION 'V290_6_SCHEMA_NOT_READY_DO_NOT_RESET';
 END IF;
 IF to_regprocedure('private.perf01a_rrmm_estado_v1(uuid,uuid,date)') IS NULL
   OR to_regprocedure('public.perf01a_rrmm_aptitud_jugador_v1(uuid)') IS NULL THEN
   RAISE EXCEPTION 'V290_6_BACKEND_NOT_READY_DO_NOT_RESET';
 END IF;
END $rrmm$;
