-- Reset only entities registered as TEST-S v1. TEST-BASE and control identities survive.
begin;
-- FCH3E JWT: crash-resilient inventory of exact TEST-S positive RPC writes.
-- A fresh renewal UUID is generated inside the HTTP transaction. Register it
-- before the ordinary dependency-first RESET, even if the CI runner crashed.
WITH intended AS (
 SELECT j.id AS jugador_id FROM public.jugadores j
 JOIN private.test_dataset_entities own ON own.dataset_id='TEST-S'
   AND own.table_name='jugadores' AND own.entity_id=j.id
 WHERE j.id=private.test_uuid('fch3e:jwt:renewal:minor')
 UNION ALL
 SELECT j.id FROM public.jugadores j
 JOIN private.test_access_identities a ON a.persona_id=j.persona_id
 JOIN private.test_datasets d ON d.id='TEST-S'
 WHERE a.key='adult_player' AND d.metadata->>'fch3e_adult_renewal_armed'='true'
)
INSERT INTO private.test_dataset_entities(dataset_id,table_name,entity_id)
SELECT 'TEST-S','inscripciones',i.id FROM public.inscripciones i
JOIN intended x ON x.jugador_id=i.jugador_id
JOIN public.temporadas t ON t.id=i.temporada_id AND t.estado='activa'
ON CONFLICT DO NOTHING;
INSERT INTO private.test_dataset_entities(dataset_id,table_name,entity_id)
SELECT 'TEST-S','requisitos_federativos_inscripcion',r.id
FROM public.requisitos_federativos_inscripcion r
JOIN private.test_dataset_entities own ON own.dataset_id='TEST-S'
 AND own.table_name='inscripciones' AND own.entity_id=r.inscripcion_id
ON CONFLICT DO NOTHING;
INSERT INTO private.test_dataset_entities(dataset_id,table_name,entity_id)
SELECT 'TEST-S','historico_estados_inscripcion',h.id
FROM public.historico_estados_inscripcion h
JOIN private.test_dataset_entities own ON own.dataset_id='TEST-S'
 AND own.table_name='inscripciones' AND own.entity_id=h.inscripcion_id
ON CONFLICT DO NOTHING;
INSERT INTO private.test_dataset_entities(dataset_id,table_name,entity_id)
SELECT 'TEST-S','situacion_economica_inscripcion',s.id
FROM public.situacion_economica_inscripcion s
JOIN private.test_dataset_entities own ON own.dataset_id='TEST-S'
 AND own.table_name='inscripciones' AND own.entity_id=s.inscripcion_id
ON CONFLICT DO NOTHING;
INSERT INTO private.test_dataset_entities(dataset_id,table_name,entity_id)
SELECT 'TEST-S','representaciones_jugador',r.id
FROM public.representaciones_jugador r
JOIN private.test_dataset_entities own ON own.dataset_id='TEST-S'
 AND own.table_name='jugadores' AND own.entity_id=r.jugador_id
ON CONFLICT DO NOTHING;
INSERT INTO private.test_dataset_entities(dataset_id,table_name,entity_id)
SELECT 'TEST-S','notificaciones_salida',n.id
FROM public.notificaciones_salida n
JOIN private.test_dataset_entities own ON own.dataset_id='TEST-S'
 AND own.table_name='jugadores' AND own.entity_id=n.jugador_id
ON CONFLICT DO NOTHING;
-- Only TEST-S activity idempotency keys and audit events are cleaned. No
-- protected TEST-ACCESS persona/role/player is ever marked for deletion.
DELETE FROM private.perf01a_rpc_idempotencia x
WHERE x.operacion='cambiar_actividad_jugador'
 AND x.payload->>'motivo' LIKE 'FCH3E TEST-S CERT%'
 AND EXISTS(SELECT 1 FROM private.test_dataset_entities own
            WHERE own.dataset_id='TEST-S' AND own.table_name='jugadores'
              AND own.entity_id=(x.payload->>'jugador_id')::uuid);
DELETE FROM public.auditoria a
WHERE EXISTS(SELECT 1 FROM private.test_dataset_entities own
             WHERE own.dataset_id='TEST-S'
               AND own.table_name IN ('jugadores','inscripciones')
               AND own.entity_id=a.entidad_id);
-- break the known circular reference before deleting documents/requisites
update public.requisitos_federativos_inscripcion r set current_documento_id=null
where exists (select 1 from private.test_dataset_entities e where e.dataset_id='TEST-S' and e.table_name='requisitos_federativos_inscripcion' and e.entity_id=r.id);
-- FCH-3D.3: RPC-generated document and history IDs are random, NOT registered
-- individually. Clean them transitively using only TEST-S-owned inscriptions.
-- This is repair-safe even when a test crashed before adding registry entries.
-- No TEST-BASE or real inscription can match the ownership predicate.
delete from public.historial_requisitos_federativos h
where exists (
  select 1 from private.test_dataset_entities own
  where own.dataset_id='TEST-S' and own.table_name='inscripciones'
    and own.entity_id=h.inscripcion_id
);
delete from public.documentos_federativos d
where exists (
  select 1 from private.test_dataset_entities own
  where own.dataset_id='TEST-S' and own.table_name='inscripciones'
    and own.entity_id=d.inscripcion_id
);

-- entrenador_privacidad is keyed by entrenador_id, not id.
delete from public.entrenador_privacidad x
where exists (
  select 1
  from private.test_dataset_entities e
  where e.dataset_id='TEST-S'
    and e.table_name='entrenador_privacidad'
    and e.entity_id=x.entrenador_id
);

-- Repair-safe cleanup: older/interrupted TEST-S runs may leave identity documents
-- whose registry row no longer exists. Remove any document owned by a TEST-S person
-- before the generic registry-driven deletion so BASELINE can recreate principal IDs.
delete from public.documentos_identidad d
where exists (
  select 1
  from private.test_dataset_entities e
  where e.dataset_id='TEST-S'
    and e.table_name='personas'
    and e.entity_id=d.persona_id
);

-- TEST-S reset is an administrative teardown, not a business deletion.
-- Reception lines are immutable in normal operation; suspend only the DELETE guard
-- inside this transaction so registered synthetic rows can be removed. If anything
-- fails later, the transaction rollback restores the trigger state automatically.
select private.test_set_reception_delete_guard(false);

-- 062+ logistics creates children automatically (lot, validity and lot reservations).
-- They may survive an interrupted run without registry rows. Remove every such child
-- transitively from registered TEST-S reception lines / assignments before generic teardown.
delete from public.equipacion_ajustes_stock a
where exists (
  select 1 from public.equipacion_stock_lotes l
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='equipacion_recepcion_lineas'
   and e.entity_id=l.recepcion_linea_id
  where l.id=a.lote_id
)
or exists (
  select 1 from public.equipacion_asignacion_lotes al
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='equipacion_asignaciones'
   and e.entity_id=al.asignacion_id
  where al.lote_id=a.lote_id
);

delete from public.equipacion_asignacion_lotes al
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S' and e.table_name='equipacion_asignaciones'
    and e.entity_id=al.asignacion_id
)
or exists (
  select 1 from public.equipacion_stock_lotes l
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='equipacion_recepcion_lineas'
   and e.entity_id=l.recepcion_linea_id
  where l.id=al.lote_id
);

delete from public.equipacion_stock_lote_vigencia v
where exists (
  select 1 from public.equipacion_stock_lotes l
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='equipacion_recepcion_lineas'
   and e.entity_id=l.recepcion_linea_id
  where l.id=v.lote_id
);

delete from public.equipacion_stock_lotes l
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S' and e.table_name='equipacion_recepcion_lineas'
    and e.entity_id=l.recepcion_linea_id
);

-- Repair-safe logistics closure: derive children from registered TEST-S needs, not only
-- from registry rows for each child. Interrupted/older fixtures may have created assignments
-- and deliveries without registering those generated rows.
delete from public.equipacion_ajustes_stock a
where exists (
  select 1
  from public.equipacion_stock_lotes l
  join public.equipacion_asignacion_lotes al on al.lote_id=l.id
  join public.equipacion_asignaciones x on x.id=al.asignacion_id
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='equipacion_necesidades'
   and e.entity_id=x.necesidad_id
  where l.id=a.lote_id
);

delete from public.equipacion_asignacion_lotes al
where exists (
  select 1
  from public.equipacion_asignaciones x
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='equipacion_necesidades'
   and e.entity_id=x.necesidad_id
  where x.id=al.asignacion_id
);

delete from public.equipacion_devoluciones dv
where exists (
  select 1
  from public.equipacion_entregas d
  join public.equipacion_asignaciones x on x.id=d.asignacion_id
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='equipacion_necesidades'
   and e.entity_id=x.necesidad_id
  where d.id=dv.entrega_id
);

delete from public.equipacion_entregas d
where exists (
  select 1
  from public.equipacion_asignaciones x
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='equipacion_necesidades'
   and e.entity_id=x.necesidad_id
  where x.id=d.asignacion_id
);

delete from public.equipacion_movimientos_stock m
where m.asignacion_id is not null and exists (
  select 1
  from public.equipacion_asignaciones x
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='equipacion_necesidades'
   and e.entity_id=x.necesidad_id
  where x.id=m.asignacion_id
);

-- 079 soft-preparation displacement audit references both the affected and beneficiary
-- assignments with ON DELETE RESTRICT. A real frontend displacement test can therefore leave
-- audit rows that must be removed before TEST-S assignments are torn down. Scope the cleanup
-- transitively through registered TEST-S needs so non-synthetic audit history is preserved.
delete from public.equipacion_preparaciones_desplazadas d
where exists (
  select 1
  from public.equipacion_asignaciones x
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='equipacion_necesidades'
   and e.entity_id=x.necesidad_id
  where x.id=d.asignacion_afectada_id
     or x.id=d.asignacion_beneficiaria_id
);

delete from public.equipacion_asignaciones x
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S' and e.table_name='equipacion_necesidades'
    and e.entity_id=x.necesidad_id
);

-- Third logistics root: lots may be created directly for TEST-S articles (manual,
-- historical/reusable or scenario stock) without a reception-line registry relation.
-- Close every FK below those lots before the generic article teardown.
delete from public.equipacion_ajustes_stock a
where exists (
  select 1
  from public.equipacion_stock_lotes l
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='equipacion_articulos'
   and e.entity_id=l.articulo_id
  where l.id=a.lote_id
);

delete from public.equipacion_asignacion_lotes al
where exists (
  select 1
  from public.equipacion_stock_lotes l
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='equipacion_articulos'
   and e.entity_id=l.articulo_id
  where l.id=al.lote_id
);

delete from public.equipacion_stock_lote_vigencia v
where exists (
  select 1
  from public.equipacion_stock_lotes l
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='equipacion_articulos'
   and e.entity_id=l.articulo_id
  where l.id=v.lote_id
);

delete from public.equipacion_stock_lotes l
where exists (
  select 1
  from private.test_dataset_entities e
  where e.dataset_id='TEST-S' and e.table_name='equipacion_articulos'
    and e.entity_id=l.articulo_id
);

-- Change requests reference needs/persons with RESTRICT and can survive interrupted runs.
delete from public.equipacion_solicitud_cambios sc
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S'
    and ((e.table_name='equipacion_necesidades' and e.entity_id=sc.necesidad_id)
      or (e.table_name='personas' and e.entity_id=sc.persona_id))
);

-- Trigger-generated stock movements are children of TEST-S logistics rows but may not
-- have their own registry entry. Delete them transitively before the generic teardown.
delete from public.equipacion_movimientos_stock m
where (m.recepcion_linea_id is not null and exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S' and e.table_name='equipacion_recepcion_lineas'
    and e.entity_id=m.recepcion_linea_id
))
or (m.asignacion_id is not null and exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S' and e.table_name='equipacion_asignaciones'
    and e.entity_id=m.asignacion_id
));

-- Stock rows can predate registry hardening and still reference TEST-S articles.
-- Remove them transitively before deleting registered articles, even when the stock row
-- itself has no test_dataset_entities entry.
delete from public.equipacion_stock s
where exists (
  select 1
  from private.test_dataset_entities e
  where e.dataset_id='TEST-S'
    and e.table_name='equipacion_articulos'
    and e.entity_id=s.articulo_id
);

-- 067 economic state is trigger-derived. During TEST-S teardown, deleting/changing
-- assignments or participations would otherwise recreate economia_cuota_estado after it
-- has been cleaned. Suspend only the 067 recalculation triggers inside this transaction.
select private.test_set_economia_reset_mode(true);

-- 060 backfill can create participation rows for pre-existing TEST-S people before
-- those participation IDs have ever been registered in test_dataset_entities.
-- Remove participation history and participation rows transitively by TEST-S person
-- before the generic registry-driven teardown.
delete from public.historico_participaciones_temporada h
where exists (
  select 1
  from public.persona_participaciones_temporada p
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S'
   and e.table_name='personas'
   and e.entity_id=p.persona_id
  where p.id=h.participacion_id
);

delete from public.persona_participaciones_temporada p
where exists (
  select 1
  from private.test_dataset_entities e
  where e.dataset_id='TEST-S'
    and e.table_name='personas'
    and e.entity_id=p.persona_id
);

-- 066-068 repair-safe economic closure.
-- Primary rule: if a charge is registered as TEST-S, delete every ledger child that
-- references that exact cargo_id. This is independent of how the child was created.
-- Secondary rule covers trigger-generated charges belonging to TEST-S persons even if
-- the charge itself was not explicitly registered.
delete from public.economia_regularizaciones_pendientes x
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S'
    and e.table_name='economia_cargos'
    and e.entity_id=x.cargo_id
) or exists (
  select 1
  from public.economia_cargos c
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='personas' and e.entity_id=c.persona_id
  where c.id=x.cargo_id
);

delete from public.economia_cargo_equipacion x
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S'
    and e.table_name='economia_cargos'
    and e.entity_id=x.cargo_id
) or exists (
  select 1
  from public.economia_cargos c
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='personas' and e.entity_id=c.persona_id
  where c.id=x.cargo_id
);

delete from public.economia_devoluciones x
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S'
    and e.table_name='economia_cargos'
    and e.entity_id=x.cargo_id
) or exists (
  select 1
  from public.economia_cargos c
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='personas' and e.entity_id=c.persona_id
  where c.id=x.cargo_id
);

delete from public.economia_pagos x
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S'
    and e.table_name='economia_cargos'
    and e.entity_id=x.cargo_id
) or exists (
  select 1
  from public.economia_cargos c
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='personas' and e.entity_id=c.persona_id
  where c.id=x.cargo_id
);

delete from public.economia_ajustes x
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S'
    and e.table_name='economia_cargos'
    and e.entity_id=x.cargo_id
) or exists (
  select 1
  from public.economia_cargos c
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='personas' and e.entity_id=c.persona_id
  where c.id=x.cargo_id
);

-- 067 automatic fee triggers can create charges for TEST-S persons without a
-- test_dataset_entities row for the charge itself. Their ledger children have already
-- been closed above; now remove those derived root charges before deleting the persons.
delete from public.economia_cargos c
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S'
    and e.table_name='personas'
    and e.entity_id=c.persona_id
);

-- 066: 1:1 economic extension uses cargo_id as its primary key, not id.
delete from public.economia_cargo_equipacion x
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S'
    and e.table_name='economia_cargo_equipacion'
    and e.entity_id=x.cargo_id
)
or exists (
  select 1
  from public.economia_cargos c
  join private.test_dataset_entities e
    on e.dataset_id='TEST-S' and e.table_name='economia_cargos' and e.entity_id=c.id
  where c.id=x.cargo_id
);

-- 067: configuration/state tables use natural/composite primary keys, not id.
-- Delete them by TEST-S ownership scope before the generic id-based teardown.
delete from public.economia_cuota_estado x
where exists (select 1 from private.test_dataset_entities e
              where e.dataset_id='TEST-S' and e.table_name='personas' and e.entity_id=x.persona_id)
   or exists (select 1 from private.test_dataset_entities e
              where e.dataset_id='TEST-S' and e.table_name='temporadas' and e.entity_id=x.temporada_id);

delete from public.economia_cuota_equipo_config x
where exists (select 1 from private.test_dataset_entities e
              where e.dataset_id='TEST-S' and e.table_name='equipos' and e.entity_id=x.equipo_id)
   or exists (select 1 from private.test_dataset_entities e
              where e.dataset_id='TEST-S' and e.table_name='temporadas' and e.entity_id=x.temporada_id);

delete from public.economia_cuota_categoria_config x
where exists (select 1 from private.test_dataset_entities e
              where e.dataset_id='TEST-S' and e.table_name='temporadas' and e.entity_id=x.temporada_id);

delete from public.economia_descuento_hermanos_reglas x
where exists (select 1 from private.test_dataset_entities e
              where e.dataset_id='TEST-S' and e.table_name='temporadas' and e.entity_id=x.temporada_id);

delete from public.economia_cuota_temporada_config x
where exists (select 1 from private.test_dataset_entities e
              where e.dataset_id='TEST-S' and e.table_name='temporadas' and e.entity_id=x.temporada_id);

-- Canonical coach coverage assignments are shared-layer rows. Remove them before
-- deleting coach facets, including rows left by older versions without registry ownership.
delete from public.asignaciones_entrenador_equipo a
where a.id in (
  select md5('canonical-coach-cover:'||e.id::text||':'||g)::uuid
  from public.equipos e
  join public.temporadas t on t.id=e.temporada_id
  cross join generate_series(1,2) g
  where t.estado='activa'
);

-- REL-115 / TEST-S: an authorized team change can create a new assignment
-- without registering its ID in test_dataset_entities. Remove all assignments
-- belonging to registered TEST-S inscriptions before deleting their parents.
-- Never delete catalog teams or assignments of non-TEST-S inscriptions.
delete from public.asignaciones_jugador_equipo a
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S'
    and e.table_name='inscripciones'
    and e.entity_id=a.inscripcion_id
);

-- TEST-S medical operations may create appointments, appointment history and
-- medical examinations without inventory rows. Remove the dependent graph by
-- ownership of the synthetic player, never by global appointment status.
-- Notification rows referencing those appointments must go first.
delete from public.notificaciones_salida n
where n.cita_id in (
  select c.id from public.citas_reconocimiento_medico c
  join private.test_dataset_entities e on e.dataset_id='TEST-S'
    and e.table_name='jugadores' and e.entity_id=c.jugador_id
);

delete from public.historico_citas_rrmm h
where exists (
  select 1 from public.citas_reconocimiento_medico c
  join private.test_dataset_entities e on e.dataset_id='TEST-S'
    and e.table_name='jugadores' and e.entity_id=c.jugador_id
  where c.id=h.cita_id
);

delete from public.citas_reconocimiento_medico c
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S' and e.table_name='jugadores'
    and e.entity_id=c.jugador_id
);

delete from public.reconocimientos_medicos r
where exists (
  select 1 from private.test_dataset_entities e
  where e.dataset_id='TEST-S' and e.table_name='jugadores'
    and e.entity_id=r.jugador_id
);

-- COACH-PLAYER-01: clean only dependent notes and position periods owned by
-- registered TEST-S players/teams/seasons/coaches before parent teardown.
-- These tables do not exist on a TEST database until migration 117 is applied;
-- the conditional dynamic SQL keeps older TEST-S resets backward compatible.
DO $coach_player_reset$
DECLARE v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY['seguimiento_notas_jugador','seguimiento_posiciones_jugador'] LOOP
    IF to_regclass(format('public.%I',v_table)) IS NOT NULL THEN
      EXECUTE format($cleanup$
        DELETE FROM public.%I x WHERE EXISTS (
          SELECT 1 FROM private.test_dataset_entities e
          WHERE e.dataset_id='TEST-S' AND (
            (e.table_name='jugadores' AND e.entity_id=x.jugador_id) OR
            (e.table_name='equipos' AND e.entity_id=x.equipo_id) OR
            (e.table_name='temporadas' AND e.entity_id=x.temporada_id) OR
            (e.table_name='entrenadores' AND e.entity_id=x.entrenador_id)
          )
        )
      $cleanup$,v_table);
    END IF;
  END LOOP;
END $coach_player_reset$;

-- remaining registered entities use id as their primary key
-- persona_participaciones_temporada and historico_participaciones_temporada are intentionally
-- excluded here: lines above already delete both transitively by TEST-S person. Keeping them
-- in the registry-driven loop would make RESET attempt a second teardown of the same graph.
DO $$ declare t text; begin
  foreach t in array ARRAY[
    -- 056-058 dependencies must be removed before their parents.
    -- 067 economic dependencies must be removed before persons, players, teams, charges and seasons.
    'economia_regularizaciones_pendientes','economia_hermanos_vinculos_manuales',
    
    'economia_devoluciones','economia_pagos','economia_ajustes','economia_cargos',
    'economia_modalidades_equipacion','economia_conceptos',
    'equipacion_ajustes_stock','equipacion_asignacion_lotes',
    'equipacion_stock_lote_vigencia','equipacion_stock_lotes',
    'equipacion_movimientos_stock',
    'equipacion_entregas','equipacion_asignaciones','equipacion_recepcion_lineas','equipacion_recepciones',
    'equipacion_pedido_lineas','equipacion_pedidos','equipacion_dorsales','equipacion_necesidades',
    'equipacion_tallas_excepcion','equipacion_tallas_persona','equipacion_personas_temporada',
    'equipacion_stock','equipacion_pack_articulos',
    'equipacion_packs','equipacion_proveedor_temporadas','equipacion_config_temporada','equipacion_proveedores','equipacion_articulos','marcas',
    'notificaciones_salida','historico_citas_rrmm','citas_reconocimiento_medico','reconocimientos_medicos',
    'documentos_federativos','requisitos_federativos_inscripcion','pagos_inscripcion','situacion_economica_inscripcion',
    'historico_estados_temporada','historico_estados_inscripcion','asignaciones_jugador_equipo','inscripciones','representaciones_jugador',
'entrenador_licencias_rffm','entrenador_formaciones','entrenador_disponibilidad',
    'entrenador_temporadas','asignaciones_entrenador_equipo','autorizaciones_menor',
    'entrenadores','jugadores','persona_roles','documentos_identidad','horarios_equipo','configuracion_economica_equipo','personas','temporadas'
  ] loop
    execute format('delete from public.%I x where exists (select 1 from private.test_dataset_entities e where e.dataset_id=$1 and e.table_name=$2 and e.entity_id=x.id)',t) using 'TEST-S',t;
  end loop;
end $$;
-- V96.4.10 FIX: retire the historical ECONOMIA 067 C fixture team transitively.
-- Old executions may have lost the TEST-S ownership row while leaving the team and its
-- team-specific fee configuration behind. Clean the restrictive child explicitly first;
-- other team references are already removed above or use ON DELETE SET NULL/CASCADE.
delete from public.economia_cuota_equipo_config
where equipo_id=private.test_uuid('econ067:team:c');

delete from public.equipos
where codigo='E067C'
  and nombre='ECONOMIA 067 C'
  and id=private.test_uuid('econ067:team:c');

select private.test_set_economia_reset_mode(false);

select private.test_set_reception_delete_guard(true);

delete from private.test_dataset_entities where dataset_id='TEST-S';
delete from private.test_datasets where id='TEST-S';
commit;
