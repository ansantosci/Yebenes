-- COACH-PLAYER-01 | Notes and effective-dated playing positions, per player/season.
-- DEPLOY TEST FIRST. No DEMO changes until real JWT E2E and promotion gates pass.
-- Write access is exclusively through narrowly-scoped SECURITY DEFINER RPCs.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';
DO $guard117$
BEGIN
  IF current_database() <> 'postgres' OR current_user <> 'postgres' THEN
    RAISE EXCEPTION 'COACH_PLAYER_117_REQUIRES_CONTROLLED_POSTGRES_DEPLOY';
  END IF;
END $guard117$;

CREATE TABLE IF NOT EXISTS public.seguimiento_notas_jugador (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jugador_id uuid NOT NULL REFERENCES public.jugadores(id) ON DELETE RESTRICT,
  temporada_id uuid NOT NULL REFERENCES public.temporadas(id) ON DELETE RESTRICT,
  equipo_id uuid NOT NULL REFERENCES public.equipos(id) ON DELETE RESTRICT,
  entrenador_id uuid NOT NULL REFERENCES public.entrenadores(id) ON DELETE RESTRICT,
  comentario text NOT NULL CHECK (char_length(btrim(comentario)) BETWEEN 1 AND 1200),
  fecha_comentario timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS seguimiento_notas_jugador_lookup
  ON public.seguimiento_notas_jugador (jugador_id, temporada_id, equipo_id, fecha_comentario DESC);

CREATE TABLE IF NOT EXISTS public.seguimiento_posiciones_jugador (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jugador_id uuid NOT NULL REFERENCES public.jugadores(id) ON DELETE RESTRICT,
  temporada_id uuid NOT NULL REFERENCES public.temporadas(id) ON DELETE RESTRICT,
  equipo_id uuid NOT NULL REFERENCES public.equipos(id) ON DELETE RESTRICT,
  entrenador_id uuid NOT NULL REFERENCES public.entrenadores(id) ON DELETE RESTRICT,
  opciones text[] NOT NULL CHECK (cardinality(opciones) BETWEEN 1 AND 18),
  predominante text NOT NULL CHECK (char_length(predominante) > 0),
  vigente_desde timestamptz NOT NULL DEFAULT clock_timestamp(),
  vigente_hasta timestamptz,
  CONSTRAINT seguimiento_posiciones_intervalo_chk CHECK (vigente_hasta IS NULL OR vigente_hasta > vigente_desde),
  CONSTRAINT seguimiento_posiciones_predominante_chk CHECK (predominante = ANY(opciones))
);
CREATE UNIQUE INDEX IF NOT EXISTS seguimiento_posiciones_una_vigente
  ON public.seguimiento_posiciones_jugador (jugador_id, temporada_id)
  WHERE vigente_hasta IS NULL;
CREATE INDEX IF NOT EXISTS seguimiento_posiciones_historial_lookup
  ON public.seguimiento_posiciones_jugador (jugador_id, temporada_id, vigente_desde DESC);

ALTER TABLE public.seguimiento_notas_jugador ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seguimiento_posiciones_jugador ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.seguimiento_notas_jugador, public.seguimiento_posiciones_jugador
  FROM PUBLIC, anon, authenticated;
-- No direct SELECT/INSERT/UPDATE grants to authenticated. Authoritative reads/writes only via RPC.

CREATE OR REPLACE FUNCTION private.seguimiento_equipo_autorizado_v1(
  p_temporada_id uuid, p_equipo_id uuid, p_escritura boolean DEFAULT false
) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.equipos eq
                WHERE eq.id = p_equipo_id AND eq.temporada_id = p_temporada_id)
    AND (
      (NOT p_escritura AND private.has_capability('players.read_all')
       AND private.has_capability('structure.manage'))
      OR
      (private.has_capability('players.read_assigned')
       AND private.has_capability('teams.roster.read_assigned')
       AND EXISTS (
         SELECT 1 FROM public.entrenadores e
           JOIN public.asignaciones_entrenador_equipo a ON a.entrenador_id = e.id
          WHERE e.persona_id = private.current_person_id()
            AND e.activo = true
            AND a.equipo_id = p_equipo_id
            AND a.cancelada_at IS NULL
            AND a.fecha_desde <= CURRENT_DATE
            AND (a.fecha_hasta IS NULL OR a.fecha_hasta >= CURRENT_DATE)
       ))
    );
$$;
REVOKE ALL ON FUNCTION private.seguimiento_equipo_autorizado_v1(uuid,uuid,boolean)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.seguimiento_jugador_autorizado_v1(
  p_jugador_id uuid, p_temporada_id uuid, p_equipo_id uuid, p_escritura boolean DEFAULT false
) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT private.seguimiento_equipo_autorizado_v1(p_temporada_id,p_equipo_id,p_escritura)
    AND EXISTS (
      SELECT 1 FROM public.jugadores j
        JOIN public.inscripciones i ON i.jugador_id=j.id AND i.temporada_id=p_temporada_id
        JOIN LATERAL (
          SELECT a.equipo_id FROM public.asignaciones_jugador_equipo a
           WHERE a.inscripcion_id=i.id AND a.fecha_desde<=CURRENT_DATE
             AND (a.fecha_hasta IS NULL OR a.fecha_hasta>=CURRENT_DATE)
           ORDER BY a.fecha_desde DESC,a.id DESC LIMIT 1
        ) current_team ON current_team.equipo_id=p_equipo_id
       WHERE j.id=p_jugador_id AND j.activo=true AND i.estado <> 'cancelada'
    )
    AND (NOT p_escritura OR EXISTS (
      SELECT 1 FROM public.temporadas t
       WHERE t.id=p_temporada_id AND t.estado='activa'
    ));
$$;
REVOKE ALL ON FUNCTION private.seguimiento_jugador_autorizado_v1(uuid,uuid,uuid,boolean)
  FROM PUBLIC, anon, authenticated, service_role;

-- Lightweight current predominant position; only authorized players in this team's active roster.
CREATE OR REPLACE FUNCTION public.seguimiento_plantilla_v1(
  p_temporada_id uuid, p_equipo_id uuid
) RETURNS TABLE (jugador_id uuid, predominante text, opciones text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT private.seguimiento_equipo_autorizado_v1(p_temporada_id,p_equipo_id,false) THEN
    RAISE EXCEPTION 'No autorizado para consultar esta plantilla' USING ERRCODE='42501';
  END IF;
  RETURN QUERY
    SELECT DISTINCT j.id, pos.predominante, pos.opciones
      FROM public.jugadores j
      JOIN public.inscripciones i ON i.jugador_id=j.id AND i.temporada_id=p_temporada_id
      JOIN LATERAL (
        SELECT a.equipo_id FROM public.asignaciones_jugador_equipo a
         WHERE a.inscripcion_id=i.id AND a.fecha_desde<=CURRENT_DATE
           AND (a.fecha_hasta IS NULL OR a.fecha_hasta>=CURRENT_DATE)
         ORDER BY a.fecha_desde DESC,a.id DESC LIMIT 1
      ) current_team ON current_team.equipo_id=p_equipo_id
      LEFT JOIN LATERAL (
        SELECT x.predominante,x.opciones FROM public.seguimiento_posiciones_jugador x
         WHERE x.jugador_id=j.id AND x.temporada_id=p_temporada_id AND x.vigente_hasta IS NULL
         ORDER BY x.vigente_desde DESC LIMIT 1
      ) pos ON true
     WHERE j.activo=true AND i.estado <> 'cancelada';
END;
$$;

-- Only the team authorized for this player can read its notes; the position history
-- follows the player across internal teams of the same season.
CREATE OR REPLACE FUNCTION public.seguimiento_jugador_v1(
  p_jugador_id uuid, p_temporada_id uuid, p_equipo_id uuid
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT private.seguimiento_jugador_autorizado_v1(p_jugador_id,p_temporada_id,p_equipo_id,false) THEN
    RAISE EXCEPTION 'No autorizado para consultar el seguimiento del jugador' USING ERRCODE='42501';
  END IF;
  RETURN jsonb_build_object(
    'notas', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',n.id,'comentario',n.comentario,'fecha',n.fecha_comentario,
        'entrenador',concat_ws(' ',pe.nombre,pe.primer_apellido,pe.segundo_apellido)
      ) ORDER BY n.fecha_comentario DESC)
      FROM public.seguimiento_notas_jugador n
      JOIN public.entrenadores e ON e.id=n.entrenador_id
      JOIN public.personas pe ON pe.id=e.persona_id
      WHERE n.jugador_id=p_jugador_id AND n.temporada_id=p_temporada_id AND n.equipo_id=p_equipo_id
    ),'[]'::jsonb),
    'posiciones', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id',p.id,'opciones',p.opciones,'predominante',p.predominante,
        'desde',p.vigente_desde,'hasta',p.vigente_hasta,
        'entrenador',concat_ws(' ',pe.nombre,pe.primer_apellido,pe.segundo_apellido)
      ) ORDER BY p.vigente_desde DESC)
      FROM public.seguimiento_posiciones_jugador p
      JOIN public.entrenadores e ON e.id=p.entrenador_id
      JOIN public.personas pe ON pe.id=e.persona_id
      WHERE p.jugador_id=p_jugador_id AND p.temporada_id=p_temporada_id
    ),'[]'::jsonb)
  );
END;
$$;

-- Append-only notes: actor and timestamp are always determined by the server.
CREATE OR REPLACE FUNCTION public.anadir_nota_seguimiento_v1(
  p_jugador_id uuid, p_temporada_id uuid, p_equipo_id uuid, p_comentario text
) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_entrenador uuid; v_id uuid;
BEGIN
  IF NOT private.seguimiento_jugador_autorizado_v1(p_jugador_id,p_temporada_id,p_equipo_id,true) THEN
    RAISE EXCEPTION 'No autorizado para anadir notas' USING ERRCODE='42501';
  END IF;
  IF char_length(btrim(coalesce(p_comentario,''))) NOT BETWEEN 1 AND 1200 THEN
    RAISE EXCEPTION 'El comentario debe tener entre 1 y 1200 caracteres' USING ERRCODE='22023';
  END IF;
  SELECT e.id INTO v_entrenador FROM public.entrenadores e
    WHERE e.persona_id=private.current_person_id() AND e.activo=true ORDER BY e.id LIMIT 1;
  IF v_entrenador IS NULL THEN RAISE EXCEPTION 'Entrenador no encontrado' USING ERRCODE='42501'; END IF;
  INSERT INTO public.seguimiento_notas_jugador(jugador_id,temporada_id,equipo_id,entrenador_id,comentario)
    VALUES(p_jugador_id,p_temporada_id,p_equipo_id,v_entrenador,btrim(p_comentario)) RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- Serialize writes by player row lock. Every effective change closes the previous
-- period and starts a new one, even when performed on the same calendar day.
CREATE OR REPLACE FUNCTION public.guardar_posiciones_seguimiento_v1(
  p_jugador_id uuid, p_temporada_id uuid, p_equipo_id uuid,
  p_opciones text[], p_predominante text
) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_entrenador uuid;
  v_previous public.seguimiento_posiciones_jugador%ROWTYPE;
  v_id uuid;
  v_now timestamptz;
  v_options text[];
  v_allowed CONSTANT text[] := ARRAY[
    'portero','central_d','central_i','lateral_d','lateral_i','carrilero_d','carrilero_i',
    'libero','pivote','medio_centro','volante_d','volante_i','mediapunta',
    'extremo_d','extremo_i','segundo_delantero','delantero_centro','falso_nueve'
  ];
BEGIN
  IF NOT private.seguimiento_jugador_autorizado_v1(p_jugador_id,p_temporada_id,p_equipo_id,true) THEN
    RAISE EXCEPTION 'No autorizado para cambiar posiciones' USING ERRCODE='42501';
  END IF;
  IF p_opciones IS NULL OR cardinality(p_opciones) NOT BETWEEN 1 AND 18
     OR array_position(p_opciones,NULL) IS NOT NULL
     OR NOT p_opciones <@ v_allowed
     OR p_predominante IS NULL OR NOT (p_predominante=ANY(p_opciones)) THEN
    RAISE EXCEPTION 'Selecciona posiciones validas y una predominante incluida' USING ERRCODE='22023';
  END IF;
  SELECT array_agg(DISTINCT value ORDER BY value) INTO v_options FROM unnest(p_opciones) AS x(value);
  IF cardinality(v_options) <> cardinality(p_opciones) THEN
    RAISE EXCEPTION 'No se admiten posiciones duplicadas' USING ERRCODE='22023';
  END IF;
  PERFORM 1 FROM public.jugadores WHERE id=p_jugador_id FOR UPDATE;
  -- Authorization rechecked after obtaining the lock (concurrent team transfers).
  IF NOT private.seguimiento_jugador_autorizado_v1(p_jugador_id,p_temporada_id,p_equipo_id,true) THEN
    RAISE EXCEPTION 'Asignacion modificada durante la operacion' USING ERRCODE='42501';
  END IF;
  SELECT e.id INTO v_entrenador FROM public.entrenadores e
    WHERE e.persona_id=private.current_person_id() AND e.activo=true ORDER BY e.id LIMIT 1;
  IF v_entrenador IS NULL THEN RAISE EXCEPTION 'Entrenador no encontrado' USING ERRCODE='42501'; END IF;
  SELECT * INTO v_previous FROM public.seguimiento_posiciones_jugador
    WHERE jugador_id=p_jugador_id AND temporada_id=p_temporada_id AND vigente_hasta IS NULL FOR UPDATE;
  IF FOUND AND v_previous.predominante=p_predominante AND v_previous.opciones=v_options THEN
    RETURN v_previous.id;
  END IF;
  v_now:=clock_timestamp();
  IF v_previous.id IS NOT NULL THEN
    v_now:=greatest(v_now,v_previous.vigente_desde + interval '1 microsecond');
    UPDATE public.seguimiento_posiciones_jugador SET vigente_hasta=v_now WHERE id=v_previous.id;
  END IF;
  INSERT INTO public.seguimiento_posiciones_jugador
    (jugador_id,temporada_id,equipo_id,entrenador_id,opciones,predominante,vigente_desde)
    VALUES (p_jugador_id,p_temporada_id,p_equipo_id,v_entrenador,v_options,p_predominante,v_now)
    RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

REVOKE ALL ON FUNCTION public.seguimiento_plantilla_v1(uuid,uuid),
  public.seguimiento_jugador_v1(uuid,uuid,uuid),
  public.anadir_nota_seguimiento_v1(uuid,uuid,uuid,text),
  public.guardar_posiciones_seguimiento_v1(uuid,uuid,uuid,text[],text)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seguimiento_plantilla_v1(uuid,uuid),
  public.seguimiento_jugador_v1(uuid,uuid,uuid),
  public.anadir_nota_seguimiento_v1(uuid,uuid,uuid,text),
  public.guardar_posiciones_seguimiento_v1(uuid,uuid,uuid,text[],text)
  TO authenticated;
COMMIT;
