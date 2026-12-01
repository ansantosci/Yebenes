-- 111 contract | PERF-01A | Sin mutaciones, valido para TEST y DEMO.
-- Comprueba firma, ACL, SECURITY DEFINER, alcance y columnas minimas.
-- Los resultados con JWT reales y la latencia se validan FUERA de este contrato.
BEGIN;

DO $contract$
DECLARE
  v_proc oid;
  v_def text;
  v_settings text[];
  v_owner oid;
  v_secdef boolean;
  v_volatility "char";
  v_set boolean;
  v_lang text;
  v_comment text;
  v_needle text;
BEGIN
  SELECT p.oid, p.proowner, p.prosecdef, p.provolatile, p.proretset,
         p.proconfig, lang.lanname, obj_description(p.oid, 'pg_proc')
    INTO v_proc, v_owner, v_secdef, v_volatility, v_set,
         v_settings, v_lang, v_comment
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  JOIN pg_catalog.pg_language lang ON lang.oid = p.prolang
  WHERE n.nspname = 'public'
    AND p.proname = 'participacion_autorizada_v1'
    AND pg_catalog.pg_get_function_identity_arguments(p.oid) =
        'p_temporada_id uuid, p_persona_rol_id uuid';

  IF v_proc IS NULL THEN
    RAISE EXCEPTION '111 contract: exact RPC signature missing';
  END IF;
  IF v_lang <> 'sql' OR v_secdef IS DISTINCT FROM TRUE
     OR v_volatility <> 's' OR v_set IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION '111 contract: function must be SQL STABLE SETOF SECURITY DEFINER';
  END IF;
  -- PostgreSQL puede serializar SET search_path = '' como search_path="".
  -- Ambas representaciones corresponden al valor vacio; cualquier otro path falla.
  IF NOT (
    'search_path=' = ANY(COALESCE(v_settings, ARRAY[]::text[]))
    OR 'search_path=""' = ANY(COALESCE(v_settings, ARRAY[]::text[]))
  ) THEN
    RAISE EXCEPTION '111 contract: SECURITY DEFINER search_path must be empty';
  END IF;
  IF COALESCE(v_comment, '') NOT LIKE 'PERF-01A / backend 111:%' THEN
    RAISE EXCEPTION '111 contract: missing version marker';
  END IF;

  -- Impedir el EXECUTE que PostgreSQL concede por defecto a PUBLIC.
  IF EXISTS (
    SELECT 1 FROM pg_catalog.aclexplode(
      COALESCE((SELECT p.proacl FROM pg_catalog.pg_proc p WHERE p.oid=v_proc),
               pg_catalog.acldefault('f',v_owner))
    ) a WHERE a.grantee=0 AND a.privilege_type='EXECUTE'
  ) THEN
    RAISE EXCEPTION '111 contract: function must not grant EXECUTE to PUBLIC';
  END IF;
  IF has_function_privilege('anon', v_proc, 'EXECUTE')
     OR NOT has_function_privilege('authenticated', v_proc, 'EXECUTE') THEN
    RAISE EXCEPTION '111 contract: anon must be denied and authenticated permitted';
  END IF;

  v_def := lower(pg_catalog.pg_get_functiondef(v_proc));
  -- Predicados de seguridad que no deben desaparecer en futuras migraciones.
  FOREACH v_needle IN ARRAY ARRAY[
    'pr.id = p_persona_rol_id',
    'titular.auth_user_id = (select auth.uid())',
    'private.persona_role_is_active',
    'players.read_all',
    'players.read_assigned',
    'pr.activo is true',
    'titular.activo is true',
    'i.temporada_id = p_temporada_id',
    'eq.temporada_id = i.temporada_id',
    'aee.cancelada_at is null',
    'i.estado <> ''cancelada''',
    'sel.asignacion_id is not null',
    'ent.persona_id = scope.persona_id',
    'left join lateral',
    'order by aje.fecha_desde desc, aje.id desc'
  ] LOOP
    IF position(v_needle IN v_def)=0 THEN
      RAISE EXCEPTION '111 contract: security/equivalence predicate missing: %', v_needle;
    END IF;
  END LOOP;

  IF v_def LIKE '%reconocimientos_medicos%'
     OR v_def LIKE '%pagos_inscripcion%'
     OR v_def LIKE '%documentos_identidad%'
     OR v_def LIKE '%fecha_nacimiento%'
     OR v_def LIKE '%email_contacto%'
     OR v_def LIKE '%telefono%' THEN
    RAISE EXCEPTION '111 contract: RPC must not expose non-minimal data';
  END IF;

  -- El nuevo servicio no debe exponer historiales: comprobar salida publicada.
  IF pg_catalog.pg_get_function_result(v_proc) NOT LIKE 'TABLE(jugador_id uuid, inscripcion_id uuid, temporada_id uuid,%'
     OR pg_catalog.pg_get_function_result(v_proc) NOT LIKE '%equipo_nombre text, asignacion_id uuid)' THEN
    RAISE EXCEPTION '111 contract: expected minimal result projection differs';
  END IF;

  -- Ejecucion SQL real sin datos ni privilegios de identidad de usuario.
  IF EXISTS (SELECT 1 FROM public.participacion_autorizada_v1(NULL::uuid,NULL::uuid)) THEN
    RAISE EXCEPTION '111 contract: null context must return no rows';
  END IF;
END
$contract$;

ROLLBACK;
