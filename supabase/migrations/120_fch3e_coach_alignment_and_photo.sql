-- FCH-3E I2 | Coach: roster identity, two eligibility signals, photo only.
-- To be applied by the existing controlled TEST/DEMO promotion process.
-- No direct SELECT of medical, federation documents or economic information.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '90s';

DO $guard120$
BEGIN
 IF current_database() <> 'postgres' OR current_user <> 'postgres'
 THEN RAISE EXCEPTION 'FCH3E_120_REQUIRES_CONTROLLED_POSTGRES_DEPLOY'; END IF;
 IF to_regprocedure('public.participacion_autorizada_v1(uuid,uuid)') IS NULL
    OR to_regprocedure('private.perf01a_rrmm_estado_v1(uuid,uuid,date)') IS NULL
    OR to_regclass('storage.objects') IS NULL
    OR to_regclass('private.rol_capacidades') IS NULL
 THEN RAISE EXCEPTION 'FCH3E_120_MISSING_BASELINE'; END IF;
 IF to_regprocedure('public.plantilla_alineabilidad_v1(uuid,uuid)') IS NOT NULL
    OR to_regprocedure('public.fch3e_foto_plantilla_autorizada_v1(text)') IS NOT NULL
 THEN RAISE EXCEPTION 'FCH3E_120_ALREADY_INSTALLED'; END IF;
END $guard120$;

-- A coach receives no raw inscription state, clinical result, dates, document
-- contents, economic values or family identity. The role grant is validated by
-- auth.uid() against the actual coach role (not the union of active roles).
CREATE FUNCTION public.plantilla_alineabilidad_v1(
  p_temporada_id uuid, p_persona_rol_id uuid
) RETURNS TABLE (
  jugador_id uuid, nombre text, primer_apellido text, segundo_apellido text,
  categoria_id uuid, categoria_nombre text, jugador_activo boolean,
  equipo_id uuid, equipo_nombre text, asignacion_id uuid,
  ficha_tramitada boolean, reconocimiento_vigente boolean, foto_path text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $body$
 WITH concesion AS (
  SELECT pr.id,pr.persona_id
    FROM public.persona_roles pr
    JOIN public.roles rol ON rol.id=pr.rol_id AND rol.codigo='entrenador'
    JOIN public.personas coach ON coach.id=pr.persona_id
   WHERE pr.id=p_persona_rol_id
     AND pr.activo IS TRUE AND coach.activo IS TRUE
     AND coach.auth_user_id=(SELECT auth.uid())
     AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,CURRENT_DATE)
     AND EXISTS (
       SELECT 1 FROM private.rol_capacidades rc
        WHERE rc.rol_id=pr.rol_id AND rc.capacidad_codigo='players.read_assigned'
     )
     AND EXISTS (
       SELECT 1 FROM private.rol_capacidades rc
        WHERE rc.rol_id=pr.rol_id AND rc.capacidad_codigo='teams.roster.read_assigned'
     )
     AND EXISTS (
       SELECT 1 FROM public.temporadas t
        WHERE t.id=p_temporada_id AND t.estado='activa'
     )
 ), autorizados AS (
  -- Defense in depth: even an accidentally overprivileged coach grant must
  -- NEVER broaden the result of the legacy authorized-participation RPC.
  SELECT p.* FROM public.participacion_autorizada_v1(p_temporada_id,p_persona_rol_id) p
  JOIN concesion c ON TRUE
  WHERE p.jugador_activo IS TRUE AND p.equipo_id IS NOT NULL
    AND p.inscripcion_estado <> 'cancelada'
    AND EXISTS (
      SELECT 1 FROM public.asignaciones_entrenador_equipo aee
      JOIN public.entrenadores ent ON ent.id=aee.entrenador_id
      WHERE aee.equipo_id=p.equipo_id AND ent.persona_id=c.persona_id
        AND ent.activo IS TRUE AND aee.cancelada_at IS NULL
        AND aee.fecha_desde<=CURRENT_DATE
        AND (aee.fecha_hasta IS NULL OR aee.fecha_hasta>=CURRENT_DATE)
    )
 )
 SELECT a.jugador_id, a.nombre, a.primer_apellido, a.segundo_apellido,
        a.categoria_id, a.categoria_nombre, a.jugador_activo,
        a.equipo_id, a.equipo_nombre, a.asignacion_id,
        (a.inscripcion_estado='ficha_tramitada') AS ficha_tramitada,
        (private.perf01a_rrmm_estado_v1(a.persona_id,a.jugador_id,
          (pg_catalog.transaction_timestamp() AT TIME ZONE 'Europe/Madrid')::date)='apto') AS reconocimiento_vigente,
        (SELECT d.storage_path
           FROM public.requisitos_federativos_inscripcion r
           JOIN public.documentos_federativos d ON d.id=r.current_documento_id
          WHERE r.inscripcion_id=a.inscripcion_id
            AND r.codigo='foto_jugador' AND r.estado='validado'
            AND d.inscripcion_id=a.inscripcion_id AND d.jugador_id=a.jugador_id
            AND d.estado='validado'
            AND d.mime_type IN ('image/jpeg','image/png','image/webp')
          ORDER BY d.aportado_at DESC,d.id DESC LIMIT 1)::text AS foto_path
 FROM autorizados a;
$body$;
REVOKE ALL ON FUNCTION public.plantilla_alineabilidad_v1(uuid,uuid)
 FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.plantilla_alineabilidad_v1(uuid,uuid)
 TO authenticated;

-- Storage authorization for EXACTLY the validated current player portrait,
-- scoped to the logged-in coach's CURRENT team. Never grant federative files.
CREATE FUNCTION public.fch3e_foto_plantilla_autorizada_v1(p_path text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $body$
 SELECT (SELECT auth.uid()) IS NOT NULL AND p_path IS NOT NULL AND EXISTS (
   SELECT 1
     FROM public.documentos_federativos d
     JOIN public.requisitos_federativos_inscripcion r
       ON r.current_documento_id=d.id AND r.inscripcion_id=d.inscripcion_id
     JOIN public.inscripciones i ON i.id=d.inscripcion_id AND i.jugador_id=d.jugador_id
     JOIN public.jugadores j ON j.id=i.jugador_id
     JOIN public.personas jugador ON jugador.id=j.persona_id
     JOIN LATERAL (
       SELECT a.equipo_id FROM public.asignaciones_jugador_equipo a
        WHERE a.inscripcion_id=i.id
          AND (a.fecha_desde IS NULL OR a.fecha_desde <= pg_catalog.transaction_timestamp())
          AND (a.fecha_hasta IS NULL OR a.fecha_hasta > pg_catalog.transaction_timestamp())
        ORDER BY a.fecha_desde DESC,a.id DESC LIMIT 1
     ) equipo_actual ON TRUE
     JOIN public.equipos eq ON eq.id=equipo_actual.equipo_id AND eq.temporada_id=i.temporada_id
     JOIN public.temporadas t ON t.id=i.temporada_id AND t.estado='activa'
     JOIN public.asignaciones_entrenador_equipo aee
       ON aee.equipo_id=eq.id AND aee.cancelada_at IS NULL
       AND aee.fecha_desde<=CURRENT_DATE
       AND (aee.fecha_hasta IS NULL OR aee.fecha_hasta>=CURRENT_DATE)
     JOIN public.entrenadores ent ON ent.id=aee.entrenador_id AND ent.activo IS TRUE
     JOIN public.personas coach ON coach.id=ent.persona_id
       AND coach.activo IS TRUE AND coach.auth_user_id=(SELECT auth.uid())
     JOIN public.persona_roles pr ON pr.persona_id=coach.id AND pr.activo IS TRUE
       AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,CURRENT_DATE)
     JOIN public.roles rol ON rol.id=pr.rol_id AND rol.codigo='entrenador'
    WHERE d.storage_path=p_path AND r.codigo='foto_jugador'
      AND r.estado='validado' AND d.estado='validado'
      AND d.mime_type IN ('image/jpeg','image/png','image/webp')
      AND j.activo IS TRUE AND jugador.activo IS TRUE
      AND i.estado <> 'cancelada'
      AND EXISTS (SELECT 1 FROM private.rol_capacidades rc
                   WHERE rc.rol_id=pr.rol_id AND rc.capacidad_codigo='teams.roster.read_assigned')
      AND EXISTS (SELECT 1 FROM private.rol_capacidades rc
                   WHERE rc.rol_id=pr.rol_id AND rc.capacidad_codigo='players.read_assigned')
 );
$body$;
REVOKE ALL ON FUNCTION public.fch3e_foto_plantilla_autorizada_v1(text)
 FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.fch3e_foto_plantilla_autorizada_v1(text)
 TO authenticated;

CREATE POLICY fch3e_coach_validated_roster_portrait_read
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id='documentacion-federativa'
         AND public.fch3e_foto_plantilla_autorizada_v1(name));

DO $acl120$
BEGIN
 IF has_function_privilege('anon','public.plantilla_alineabilidad_v1(uuid,uuid)','EXECUTE')
    OR has_function_privilege('anon','public.fch3e_foto_plantilla_autorizada_v1(text)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.plantilla_alineabilidad_v1(uuid,uuid)','EXECUTE')
 THEN RAISE EXCEPTION 'FCH3E_120_ACL_FAILED'; END IF;
 IF EXISTS (SELECT 1 FROM public.plantilla_alineabilidad_v1(NULL::uuid,NULL::uuid))
 THEN RAISE EXCEPTION 'FCH3E_120_NULL_GRANT_EXPOSED_ROWS'; END IF;
END $acl120$;
COMMIT;
