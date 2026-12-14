-- Contract 114: structural/API/security invariants after migration 114.
-- READ ONLY. Never insert, update, delete, or call mutating RPCs here.
DO $contract114$
DECLARE
  v_v2 regprocedure;
  v_trg record;
  v_body text;
  v_rpc text;
BEGIN
  -- Published v1/113 API must survive migration 114 without alteration.
  IF to_regprocedure('public.perf01a_registrar_resultado_rrmm_v1(uuid,text)') IS NULL THEN
    RAISE EXCEPTION 'CONTRACT_114_MISSING_V1';
  END IF;

  v_v2 := to_regprocedure('public.perf01a_registrar_reconocimiento_rrmm_v2(uuid,uuid,uuid,date,date,text)');
  IF v_v2 IS NULL THEN
    RAISE EXCEPTION 'CONTRACT_114_MISSING_V2';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE p.oid = v_v2
      AND n.nspname = 'public'
      AND p.prosecdef
      AND p.prorettype = 'jsonb'::regtype
      AND EXISTS (SELECT 1 FROM unnest(p.proconfig) cfg WHERE replace(cfg, '"', '') = 'search_path=')
  ) THEN
    RAISE EXCEPTION 'CONTRACT_114_V2_SIGNATURE_OR_SECURITY';
  END IF;

  IF has_function_privilege('anon',v_v2,'EXECUTE')
     OR NOT has_function_privilege('authenticated',v_v2,'EXECUTE')
  THEN
    RAISE EXCEPTION 'CONTRACT_114_V2_ACL';
  END IF;
  IF has_column_privilege('authenticated','public.reconocimientos_medicos','resultado','UPDATE')
     OR has_column_privilege('authenticated','public.reconocimientos_medicos','resultado','INSERT')
  THEN
    RAISE EXCEPTION 'CONTRACT_114_DIRECT_RESULT_WRITE';
  END IF;

  SELECT t.tgfoid, t.tgenabled, t.tgtype, t.tgisinternal
    INTO v_trg
    FROM pg_trigger t
   WHERE t.tgname = 'trg_v114_rrmm_after'
     AND t.tgrelid = 'public.reconocimientos_medicos'::regclass;
  IF NOT FOUND OR v_trg.tgenabled <> 'O' OR v_trg.tgisinternal
    OR v_trg.tgfoid <> to_regprocedure('private.trg_rrmm_v114()')
  THEN RAISE EXCEPTION 'CONTRACT_114_TRIGGER_MISSING_OR_INACTIVE'; END IF;

  IF EXISTS(SELECT 1 FROM pg_trigger t
      WHERE t.tgrelid='public.reconocimientos_medicos'::regclass
        AND t.tgname='trg_v83_rrmm_after')
  THEN RAISE EXCEPTION 'CONTRACT_114_OLD_TRIGGER_STILL_ATTACHED'; END IF;
  IF NOT EXISTS(SELECT 1 FROM pg_trigger t
      WHERE t.tgrelid='public.reconocimientos_medicos'::regclass
        AND t.tgname='trg_v84_rrmm_persona_before' AND t.tgenabled='O')
     OR NOT EXISTS(SELECT 1 FROM pg_trigger t
      WHERE t.tgrelid='public.reconocimientos_medicos'::regclass
        AND t.tgname='reconocimientos_medicos_audit_v92' AND t.tgenabled='O')
  THEN RAISE EXCEPTION 'CONTRACT_114_RETAINED_TRIGGERS_MISSING'; END IF;

  v_body := pg_get_functiondef('private.trg_rrmm_v114()'::regprocedure);
  v_rpc := pg_get_functiondef(v_v2);
  -- Guard the semantic rules against accidental refactors that remove them.
  IF position('NEW.resultado IN (' in v_body)=0
     OR position('FOR UPDATE OF c' in v_body)=0
     OR position('Europe/Madrid' in v_body)=0
     OR position('ORDER BY c.fecha_hora,c.id' in v_body)=0
     OR position('ELSE ''cancelada''' in v_body)=0
     OR position('''realizada_por_registro_rrmm''' in v_body)=0
     OR position('private.recalcular_estado_inscripcion' in v_body)=0
     OR position('historico_citas_rrmm' in v_body)=0
     OR position('notificaciones_salida' in v_body)=0
  THEN RAISE EXCEPTION 'CONTRACT_114_TRIGGER_INVARIANT_MISSING'; END IF;

  IF position('pg_advisory_xact_lock' in v_rpc)=0
     OR position('RRMM_114_INVALID_RESULT' in v_rpc)=0
     OR position('RRMM_114_ALREADY_CONFIRMED_ON_DATE' in v_rpc)=0
     OR position('RRMM_114_APPOINTMENT_PERSON_MISMATCH' in v_rpc)=0
     OR position('RRMM_114_APPOINTMENT_NOT_OCCURRED' in v_rpc)=0
  THEN RAISE EXCEPTION 'CONTRACT_114_RPC_INVARIANT_MISSING'; END IF;

  IF to_regprocedure('public.programar_cita_rrmm_persona(uuid,timestamp with time zone,text,text,text)') IS NULL
     OR to_regprocedure('public.cancelar_cita_rrmm(uuid)') IS NULL
     OR to_regprocedure('public.marcar_no_asiste_cita_rrmm(uuid)') IS NULL
     OR to_regprocedure('public.modificar_cita_rrmm(uuid,timestamp with time zone,text,text,text)') IS NULL
  THEN RAISE EXCEPTION 'CONTRACT_114_APPOINTMENT_APIS_MISSING'; END IF;
END $contract114$;
