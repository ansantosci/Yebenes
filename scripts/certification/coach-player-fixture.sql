-- Read-only TEST-S fixture selection. No guessing UUIDs or touching real users.
-- Run after RESET; exact one result, identity coach.test@yebenes.test.
WITH candidates AS (
  SELECT DISTINCT j.id AS jugador_id, eq.id AS equipo_id, t.id AS temporada_id, eq.codigo
  FROM private.test_access_identities ta
  JOIN public.entrenadores c ON c.persona_id=ta.persona_id AND c.activo
  JOIN public.asignaciones_entrenador_equipo ace ON ace.entrenador_id=c.id
    AND ace.cancelada_at IS NULL AND ace.fecha_desde<=current_date
    AND (ace.fecha_hasta IS NULL OR ace.fecha_hasta>=current_date)
  JOIN public.equipos eq ON eq.id=ace.equipo_id
  JOIN public.temporadas t ON t.id=eq.temporada_id AND t.estado='activa'
  JOIN public.asignaciones_jugador_equipo aj ON aj.equipo_id=eq.id
    AND aj.fecha_desde<=current_date AND (aj.fecha_hasta IS NULL OR aj.fecha_hasta>=current_date)
  JOIN public.inscripciones ins ON ins.id=aj.inscripcion_id AND ins.temporada_id=t.id AND ins.estado<>'cancelada'
  JOIN public.jugadores j ON j.id=ins.jugador_id AND j.activo
  JOIN private.test_dataset_entities own ON own.dataset_id='TEST-S'
    AND own.table_name='jugadores' AND own.entity_id=j.id
  WHERE ta.key='coach' AND ta.email='coach.test@yebenes.test'
)
SELECT jugador_id, equipo_id, temporada_id FROM candidates ORDER BY codigo, jugador_id LIMIT 1;
