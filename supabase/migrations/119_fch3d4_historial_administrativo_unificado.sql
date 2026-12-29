-- FCH-3D.4 | Lectura unificada de hechos administrativos existentes.
-- No altera escrituras, historicos ni permisos generales de auditoria.
BEGIN;
DO $guard119$
BEGIN
 IF to_regclass('public.auditoria') IS NULL
    OR to_regclass('public.historico_estados_inscripcion') IS NULL
    OR to_regclass('public.asignaciones_jugador_equipo') IS NULL
    OR to_regclass('public.persona_roles') IS NULL
    OR to_regclass('private.rol_capacidades') IS NULL
    OR to_regprocedure('private.persona_role_is_active(date,date,date)') IS NULL
    OR to_regprocedure('public.perf01a_cambiar_equipo_autorizado_v2(uuid,uuid,bigint,uuid,uuid,text)') IS NULL
    OR to_regprocedure('public.perf01a_cambiar_actividad_jugador_autorizado_v2(uuid,boolean,bigint,uuid,uuid,text)') IS NULL THEN
   RAISE EXCEPTION 'FCH3D4_HISTORY_PREREQUISITES_MISSING';
 END IF;
 IF to_regprocedure('public.obtener_historial_administrativo_jugador_v1(uuid,uuid)') IS NOT NULL THEN
   RAISE EXCEPTION 'FCH3D4_HISTORY_ALREADY_EXISTS';
 END IF;
END;
$guard119$;

CREATE FUNCTION public.obtener_historial_administrativo_jugador_v1(
  p_inscripcion_id uuid,
  p_persona_rol_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $history119$
DECLARE
 v_actor uuid := (SELECT auth.uid());
 v_dia_local date := (pg_catalog.transaction_timestamp() AT TIME ZONE 'Europe/Madrid')::date;
 v_jugador_id uuid;
 v_resultado jsonb;
BEGIN
 IF v_actor IS NULL OR p_inscripcion_id IS NULL OR p_persona_rol_id IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='FCH3D4_HISTORY_AUTH_REQUIRED';
 END IF;
 -- Exigir el grant concreto del perfil seleccionado, no la union arbitraria de roles.
 IF NOT EXISTS (
   SELECT 1 FROM public.persona_roles pr
   JOIN public.personas titular ON titular.id=pr.persona_id
   JOIN private.rol_capacidades rc ON rc.rol_id=pr.rol_id
   WHERE pr.id=p_persona_rol_id AND pr.activo IS TRUE AND titular.activo IS TRUE
     AND titular.auth_user_id=v_actor
     AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,v_dia_local)
     AND rc.capacidad_codigo='players.manage'
 ) THEN
   RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='FCH3D4_HISTORY_PROFILE_UNAUTHORIZED';
 END IF;
 SELECT i.jugador_id INTO v_jugador_id
   FROM public.inscripciones i WHERE i.id=p_inscripcion_id;
 IF v_jugador_id IS NULL THEN
   RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='FCH3D4_HISTORY_INSCRIPTION_NOT_FOUND';
 END IF;

 -- No exponemos las estructuras JSON completas de auditoria (pueden incluir PII).
 -- Se proyectan solo campos controlados: tipo, anterior/nuevo, motivo, actor y fecha.
 WITH events AS (
   SELECT h.id AS id, h.fecha AS fecha, 'estado'::text AS tipo,
          h.estado_anterior::text AS anterior, h.estado_nuevo::text AS nuevo,
          h.comentario::text AS motivo, h.cambiado_por AS actor_id
   FROM public.historico_estados_inscripcion h
   WHERE h.inscripcion_id=p_inscripcion_id

   UNION ALL

   SELECT a.id, a.created_at, 'equipo'::text,
          CASE WHEN a.datos_anteriores->>'equipo_id' IS NULL THEN 'Sin equipo'
            ELSE COALESCE(e_old.nombre,'Equipo no disponible') END,
          CASE WHEN a.datos_nuevos->>'equipo_id' IS NULL THEN 'Sin equipo'
            ELSE COALESCE(e_new.nombre,'Equipo no disponible') END,
          NULLIF(a.metadata->>'motivo',''), a.actor_auth_user_id
   FROM public.auditoria a
   LEFT JOIN public.equipos e_old ON e_old.id::text=a.datos_anteriores->>'equipo_id'
   LEFT JOIN public.equipos e_new ON e_new.id::text=a.datos_nuevos->>'equipo_id'
   WHERE a.entidad='asignaciones_jugador_equipo'
     AND a.entidad_id=p_inscripcion_id AND a.accion='perf01a_cambiar_equipo'

   UNION ALL

   -- Asignaciones anteriores al registro de auditoria PERF-01A: mostrar el hecho
   -- solo si no existe el mismo evento en la auditoria (evitar duplicados).
   SELECT aje.id, aje.fecha_desde, 'equipo_historico'::text,
          NULL::text, COALESCE(e.nombre,'Equipo no disponible'),
          COALESCE(NULLIF(aje.motivo_cambio,''),'Asignacion de equipo anterior'),
          aje.asignado_por
   FROM public.asignaciones_jugador_equipo aje
   LEFT JOIN public.equipos e ON e.id=aje.equipo_id
   WHERE aje.inscripcion_id=p_inscripcion_id
     AND NOT EXISTS (
       SELECT 1 FROM public.auditoria a
       WHERE a.entidad='asignaciones_jugador_equipo'
         AND a.entidad_id=p_inscripcion_id AND a.accion='perf01a_cambiar_equipo'
         AND a.datos_nuevos->>'asignacion_id'=aje.id::text
     )

   UNION ALL

   SELECT a.id, a.created_at, 'actividad'::text,
          CASE WHEN a.datos_anteriores->>'activo'='true' THEN 'Activo'
               WHEN a.datos_anteriores->>'activo'='false' THEN 'Inactivo' END,
          CASE WHEN a.datos_nuevos->>'activo'='true' THEN 'Activo'
               WHEN a.datos_nuevos->>'activo'='false' THEN 'Inactivo' END,
          NULLIF(a.metadata->>'motivo',''), a.actor_auth_user_id
   FROM public.auditoria a
   WHERE a.entidad='jugadores' AND a.entidad_id=v_jugador_id
     AND a.accion='perf01a_cambiar_actividad_jugador'
 ), ordered_events AS (
   SELECT e.*,
      (SELECT pg_catalog.concat_ws(' ', p.nombre,p.primer_apellido,p.segundo_apellido)
         FROM public.personas p WHERE p.auth_user_id=e.actor_id LIMIT 1) AS actor_nombre
   FROM events e
 )
 SELECT COALESCE(pg_catalog.jsonb_agg(
   pg_catalog.jsonb_build_object(
     'id', id, 'fecha', fecha, 'tipo', tipo,
     'anterior', anterior, 'nuevo', nuevo, 'motivo', motivo,
     'actor', NULLIF(actor_nombre,''))
   ORDER BY fecha DESC, id DESC),'[]'::jsonb) INTO v_resultado
 FROM ordered_events;
 RETURN v_resultado;
END;
$history119$;

REVOKE ALL ON FUNCTION public.obtener_historial_administrativo_jugador_v1(uuid,uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.obtener_historial_administrativo_jugador_v1(uuid,uuid)
  TO authenticated;
COMMIT;
