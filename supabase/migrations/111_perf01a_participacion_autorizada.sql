-- 111 | PERF-01A | Lectura minima de participacion autorizada por concesion y temporada.
-- Fuente: V118, equivalencia V116/V117 y HEAD develop 87c5248.
-- No altera tablas, RLS, triggers, RPC existentes ni datos.
-- Al desplegarse, el historial SHA-256 es inmutable; correcciones por nueva migracion.
BEGIN;
SET LOCAL check_function_bodies = on;

-- Impedir reemplazar accidentalmente cualquier sobrecarga con este nombre.
DO $guard$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_catalog.pg_proc p
    JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'participacion_autorizada_v1'
  ) THEN
    RAISE EXCEPTION '111: participacion_autorizada_v1 already exists; do not overwrite';
  END IF;
END
$guard$;

CREATE FUNCTION public.participacion_autorizada_v1(
  p_temporada_id uuid,
  p_persona_rol_id uuid
)
RETURNS TABLE (
  jugador_id uuid,
  inscripcion_id uuid,
  temporada_id uuid,
  persona_id uuid,
  nombre text,
  primer_apellido text,
  segundo_apellido text,
  categoria_id uuid,
  categoria_nombre text,
  inscripcion_estado text,
  jugador_activo boolean,
  equipo_id uuid,
  equipo_nombre text,
  asignacion_id uuid
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  WITH perfil AS (
    SELECT
      pr.persona_id,
      COALESCE(BOOL_OR(rc.capacidad_codigo = 'players.read_all'), FALSE) AS leer_todos,
      COALESCE(BOOL_OR(rc.capacidad_codigo = 'players.read_assigned'), FALSE) AS leer_asignados
    FROM public.persona_roles pr
    JOIN public.personas titular ON titular.id = pr.persona_id
    JOIN private.rol_capacidades rc
      ON rc.rol_id = pr.rol_id
     AND rc.capacidad_codigo IN ('players.read_all', 'players.read_assigned')
    WHERE p_temporada_id IS NOT NULL
      AND pr.id = p_persona_rol_id
      AND pr.activo IS TRUE
      AND titular.activo IS TRUE
      AND titular.auth_user_id = (SELECT auth.uid())
      AND private.persona_role_is_active(pr.fecha_desde, pr.fecha_hasta, CURRENT_DATE)
    GROUP BY pr.persona_id
  )
  SELECT
    j.id AS jugador_id,
    i.id AS inscripcion_id,
    i.temporada_id,
    pj.id AS persona_id,
    pj.nombre::text,
    pj.primer_apellido::text,
    pj.segundo_apellido::text,
    i.categoria_id,
    cat.nombre::text AS categoria_nombre,
    i.estado::text AS inscripcion_estado,
    j.activo AS jugador_activo,
    eq.id AS equipo_id,
    eq.nombre::text AS equipo_nombre,
    CASE WHEN eq.id IS NOT NULL THEN sel.asignacion_id ELSE NULL END AS asignacion_id
  FROM perfil scope
  JOIN public.inscripciones i ON i.temporada_id = p_temporada_id
  JOIN public.jugadores j ON j.id = i.jugador_id
  JOIN public.personas pj ON pj.id = j.persona_id
  LEFT JOIN public.categorias cat ON cat.id = i.categoria_id
  -- Elegir primero la asignacion mas reciente de la inscripcion.
  -- No filtrar previamente por entrenador: evitar rescatar un equipo antiguo.
  LEFT JOIN LATERAL (
    SELECT aje.id AS asignacion_id, aje.equipo_id
    FROM public.asignaciones_jugador_equipo aje
    WHERE aje.inscripcion_id = i.id
      AND aje.fecha_desde <= CURRENT_DATE
      AND (aje.fecha_hasta IS NULL OR aje.fecha_hasta >= CURRENT_DATE)
    ORDER BY aje.fecha_desde DESC, aje.id DESC
    LIMIT 1
  ) sel ON TRUE
  -- No publicar una asignacion a un equipo de otra temporada.
  LEFT JOIN public.equipos eq
    ON eq.id = sel.equipo_id
   AND eq.temporada_id = i.temporada_id
  WHERE scope.leer_todos
     OR (
       scope.leer_asignados
       AND j.activo IS TRUE
       AND pj.activo IS TRUE
       AND i.estado <> 'cancelada'
       AND sel.asignacion_id IS NOT NULL
       AND eq.id IS NOT NULL
       AND EXISTS (
         SELECT 1
         FROM public.asignaciones_entrenador_equipo aee
         JOIN public.entrenadores ent ON ent.id = aee.entrenador_id
         WHERE aee.equipo_id = eq.id
           AND ent.persona_id = scope.persona_id
           AND ent.activo IS TRUE
           AND aee.cancelada_at IS NULL
           AND aee.fecha_desde <= CURRENT_DATE
           AND (aee.fecha_hasta IS NULL OR aee.fecha_hasta >= CURRENT_DATE)
       )
     )
  ORDER BY pj.primer_apellido, pj.segundo_apellido NULLS LAST,
           pj.nombre, j.id;
$function$;

-- RPC SECURITY DEFINER: acceso solamente al rol autenticado.
REVOKE ALL ON FUNCTION public.participacion_autorizada_v1(uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.participacion_autorizada_v1(uuid, uuid)
  TO authenticated;

COMMENT ON FUNCTION public.participacion_autorizada_v1(uuid, uuid) IS
  'PERF-01A / backend 111: participacion por concesion de perfil y temporada; solo lectura, minimo dato personal autorizado.';

-- Smoke de ejecucion en la MISMA transaccion: un fallo revierte funcion y ACL.
-- Un perfil NULL no puede conceder acceso, con independencia del rol del migrador.
DO $smoke$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.participacion_autorizada_v1(NULL::uuid, NULL::uuid)
  ) THEN
    RAISE EXCEPTION '111: null scope unexpectedly returned participation data';
  END IF;
END
$smoke$;

COMMIT;
