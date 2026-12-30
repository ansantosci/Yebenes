-- BIGBANG-FICHAS FCH-0, 2026-12-26. READ-ONLY diagnostics for supervised TEST.
-- No INSERT/UPDATE/DELETE/DDL/transactional writes. Review project ref first.
-- Execute with Supabase SQL Editor (privileged catalog access), not in the browser.
-- No PII is selected; results are aggregated per season.

-- A. Confirm that assignments use the canonical TIMESTAMPTZ interval.
SELECT a.attname AS assignment_field,
       format_type(a.atttypid,a.atttypmod) AS effective_type
  FROM pg_catalog.pg_attribute a
 WHERE a.attrelid=to_regclass('public.asignaciones_jugador_equipo')
   AND a.attname IN ('fecha_desde','fecha_hasta')
   AND a.attnum>0 AND NOT a.attisdropped
 ORDER BY a.attname;

-- B. Confirm effective SQL definitions, not the first historical declaration.
WITH f AS (
  SELECT 'public.participacion_autorizada_v1(uuid,uuid)'::text AS signature,
         pg_catalog.pg_get_functiondef(to_regprocedure('public.participacion_autorizada_v1(uuid,uuid)')) AS body
  UNION ALL
  SELECT 'private.recalcular_estado_inscripcion(uuid)',
         pg_catalog.pg_get_functiondef(to_regprocedure('private.recalcular_estado_inscripcion(uuid)'))
)
SELECT signature,
       body IS NOT NULL AS installed,
       lower(body) LIKE '%transaction_timestamp()%' AS uses_transaction_timestamp,
       lower(body) LIKE '%aje.fecha_desde <= transaction_timestamp()%' AS has_current_assignment_from,
       lower(body) LIKE '%aje.fecha_hasta > transaction_timestamp()%' AS has_current_assignment_until,
       lower(body) LIKE '%v_docs_ok and v_equipo_ok and v_econ_ok%' AS medical_independent_recalc,
       lower(body) LIKE '%current_date%' AS contains_current_date_somewhere,
       pg_catalog.md5(body) AS effective_definition_hash
  FROM f ORDER BY signature;
-- `contains_current_date_somewhere` alone is not evidence of an assignment bug;
-- role validity may intentionally remain date-based. Review exact predicate.

-- C. Verify seasonal population: inactive players do not cease to have
-- an inscription in the season, even if they have left the club today.
SELECT t.nombre AS temporada, t.estado AS estado_temporada,
       i.estado AS estado_inscripcion, j.activo AS jugador_activo_hoy,
       COUNT(DISTINCT i.id) AS fichas
  FROM public.inscripciones i
  JOIN public.temporadas t ON t.id=i.temporada_id
  JOIN public.jugadores j ON j.id=i.jugador_id
 GROUP BY t.nombre,t.estado,i.estado,j.activo
 ORDER BY t.nombre,i.estado,j.activo;

-- D. Evidence of previously validated inscriptions later cancelled.
SELECT t.nombre AS temporada,
       COUNT(DISTINCT i.id) AS canceladas_con_validacion_previa
  FROM public.inscripciones i
  JOIN public.temporadas t ON t.id=i.temporada_id
  JOIN public.historico_estados_inscripcion h ON h.inscripcion_id=i.id
 WHERE i.estado='cancelada'
   AND (h.estado_anterior IN ('datos_validados','documentacion_validada','lista_para_federar','ficha_tramitada')
     OR h.estado_nuevo IN ('datos_validados','documentacion_validada','lista_para_federar','ficha_tramitada'))
 GROUP BY t.nombre ORDER BY t.nombre;

-- E. Do not infer a production migration or rewrite 111-117 from these results.
-- If effective private.recalcular_estado_inscripcion still has a temporal
-- CURRENT_DATE assignment predicate, schedule a separately tested >=118 migration.
