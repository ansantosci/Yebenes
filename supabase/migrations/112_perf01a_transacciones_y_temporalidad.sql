-- 112 PERF01A: Supabase TEST-only candidate for GitHub Actions (V291.27).
-- DO NOT use SQL Editor. Under the existing migrations Action, source_ref=develop,target=TEST.
-- Baseline: PG17, postgres, DATE assignments, 112 absent, seven exact function hashes.
-- The migration is one atomic DO statement; internal 37 staged operations.
-- The automatic federative recalc medical condition is removed by migration 113 in the same Action.
-- No DEMO promotion is authorized.

-- PERF01A_B3_V274 | 2026-12-05 | PERSISTENT LAB-ONLY INSTALL 112
-- Target only: local Docker / yebenes_b3_112 / b3_lab / PostgreSQL 17.
-- Source: V270 PASS. Same 616 ACL actions + 37 migration statements + seven repairs.
-- Key change: there is NO forced rollback at success. The entire PostgreSQL DO
-- statement is atomic. Any uncaught exception aborts ALL changes in this DO.
-- Backup anchor (verified externally by V274 PowerShell wrapper):
-- SHA-256 052e0e66827a9a93fe09334060c23929055655d7aac143be3d0ebdfb7d91d5a3
-- WARNING: This is not a production deployment, PostgREST/JWT, or test data installation.
-- This is intentionally ONE irreversible-on-success operation in a disposable local lab.
DO $perf01a_v274_do$
DECLARE
  v_pg text:=current_setting('server_version');
  v_phase text:='PREFLIGHT';
  v_error text;
  v_sqlstate text;
  v_failed_phase text;
  v_guard boolean:=false;
  v_compiled boolean:=false;
  v_forced boolean:=false;
  v_restored boolean:=false;
  v_acl_cut boolean:=false;
  v_acl_denied integer:=0;
  v_acl_reads integer:=0;
  v_acl_details jsonb:='{}'::jsonb;
  v_rev_columns boolean:=false;
  v_rpcs_absent boolean:=false;
  v_all_hashes boolean:=false;
  v_patched_hashes jsonb:='{}'::jsonb;
  v_source_before jsonb;
  v_source_after jsonb;
  v_grants_before jsonb;
  v_grants_after jsonb;
  v_acl_before jsonb;
  v_acl_during jsonb;
  v_acl_after jsonb;
  v_policy_before text;
  v_policy_after text;
  v_trigger_before text;
  v_trigger_after text;
  v256_registrar_orig text;
  v256_registrar_src text;
  v256_registrar_old text:='update public.jugadores set activo=true,fecha_baja=null,updated_at=now() where id=v_jugador_id;';
  v256_registrar_new text := $v234_patch_line$
      update public.jugadores set
        activo=true,
        fecha_baja=null,
        motivo_baja=null,
        perf01a_revision=perf01a_revision + CASE
          WHEN activo IS DISTINCT FROM true
            OR fecha_baja IS NOT NULL
            OR motivo_baja IS NOT NULL THEN 1 ELSE 0 END,
        updated_at=now()
      where id=v_jugador_id;$v234_patch_line$;
  v256_registrar_anchor_count integer:=0;
  v256_recalc_orig text;
  v256_recalc_src text;
  v256_recalc_select_count integer:=0;
  v256_recalc_update_count integer:=0;
  v_corr_src text;
  v_corr_patch text;
  v_anchor text;
  v_replacement text;
  v_anchor_count integer:=0;
  v_table text;
  v_op text;
  v_denied boolean;
  v_message text;
  v_state text;
  v259_steps_executed integer:=0;
  v259_steps_planned integer:=37;
  v259_source_blocks integer:=36;
  v259_stage_ok boolean:=false;
  v259_staged_objects jsonb:='{}'::jsonb;
  v259_catalog_functions_before text;
  v259_catalog_functions_after text;
  v259_assignments_count bigint;
  v259_extension_was_absent boolean:=false;
  v268_acl_replayed integer:=0;
  v268_acl_reference jsonb;
  v268_baseline_grants_ok boolean:=false;
  v268_sqlrole_entered boolean:=false;
  v268_sqlrole_reset boolean:=false;
  v270_seven_patch_lf_only boolean:=false;

BEGIN
  PERFORM set_config('perf01a.v274_result', '{"revision":"PERF01A_B3_V274_SINGLE_RESULT","status":"INCOMPLETE"}',false);
  BEGIN
    IF current_setting('server_version_num')::integer / 10000 <> 17
      OR current_database()<>'postgres' OR current_user<>'postgres'
      OR (SELECT rolsuper FROM pg_roles WHERE rolname='authenticated') IS DISTINCT FROM false
      OR NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='postgres')
      OR to_regrole('authenticator') IS NULL THEN
      RAISE EXCEPTION 'TEST_112 wrong PG17/role context';
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
         AND table_name IN ('jugadores','inscripciones') AND column_name='perf01a_revision')
       OR (SELECT count(*) FROM information_schema.columns WHERE table_schema='public'
         AND table_name='asignaciones_jugador_equipo' AND data_type='date'
         AND column_name IN ('fecha_desde','fecha_hasta'))<>2 THEN
      RAISE EXCEPTION 'V256 not baseline 111 schema';
    END IF;
    v_rpcs_absent := to_regclass('private.perf01a_rpc_idempotencia') IS NULL
      AND to_regprocedure('public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)') IS NULL
      AND to_regprocedure('public.perf01a_cambiar_estado_inscripcion_v1(uuid,text,bigint,uuid,uuid,text)') IS NULL
      AND to_regprocedure('public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)') IS NULL;
    IF NOT v_rpcs_absent THEN RAISE EXCEPTION 'V256 migration 112 candidates already present'; END IF;
    -- Hashes must match the V254 READ_ONLY real baseline.
    IF EXISTS (
      WITH targets(sig,original_md5,patch_md5) AS (VALUES
      ('public.registrar_mi_perfil(text,text,text,date,text,text,text,text)'::text,'0b856e2d10890541504f6c4caebd9ea3'::text,'2cdeb9655fe74c506ca0368658263bae'::text),
      ('public.solicitar_correcciones_inscripcion(uuid,text)'::text,'ba74c26500b54143707a8107a3fa815e'::text,'d7eae03a16875401269e88c26c870357'::text),
      ('public.actualizar_jugador_autorrepresentado(text,text,text,date,text,text,text)'::text,'db6507c3e7a8e4f2c152970f389ce2d4'::text,'0a3897822e3ae865e6edf5f7aafe193e'::text),
      ('public.responder_correcciones_jugador(text,text,text,date,text,text,text)'::text,'25ed924ee8a8d59efd8964b848e6e67e'::text,'b3cb70bbab37c59ee34a8ee81023cd33'::text),
      ('public.actualizar_menor_representado(uuid,text,text,text,date,text,text,text)'::text,'675f9a7a63f9d8dc3c631db50f300964'::text,'be116f16f13f080fd413357676868b99'::text),
      ('public.responder_correcciones_menor(uuid,text,text,text,date,text,text,text)'::text,'36a0750de32165c656a7e8ac081ee0c3'::text,'7684f5e290425c4771e47ded2d92a643'::text),
      ('private.recalcular_estado_inscripcion(uuid)'::text,'facdab04f4b7e62923d7d29f73143c09'::text,'891989ab9b2aed9e2a509ffe23f3b4cd'::text)
      ) SELECT 1 FROM targets t
      WHERE to_regprocedure(t.sig) IS NULL
         OR md5(replace(pg_get_functiondef(to_regprocedure(t.sig)),chr(13)||chr(10),chr(10))) IS DISTINCT FROM t.original_md5
         OR (SELECT prosecdef FROM pg_proc WHERE oid=to_regprocedure(t.sig)) IS DISTINCT FROM true
    ) THEN RAISE EXCEPTION 'V256 one of seven baseline DDL hashes/SECURITY DEFINER differs'; END IF;
    SELECT jsonb_object_agg(t.sig, md5(pg_get_functiondef(to_regprocedure(t.sig))))
      INTO v_source_before FROM (VALUES ('public.registrar_mi_perfil(text,text,text,date,text,text,text,text)'::text),('public.solicitar_correcciones_inscripcion(uuid,text)'::text),('public.actualizar_jugador_autorrepresentado(text,text,text,date,text,text,text)'::text),('public.responder_correcciones_jugador(text,text,text,date,text,text,text)'::text),('public.actualizar_menor_representado(uuid,text,text,text,date,text,text,text)'::text),('public.responder_correcciones_menor(uuid,text,text,text,date,text,text,text)'::text),('private.recalcular_estado_inscripcion(uuid)'::text)) t(sig);
    SELECT jsonb_object_agg(t.sig,coalesce((SELECT p.proacl::text FROM pg_proc p
      WHERE p.oid=to_regprocedure(t.sig)),'NULL'))
      INTO v_grants_before FROM (VALUES ('public.registrar_mi_perfil(text,text,text,date,text,text,text,text)'::text),('public.solicitar_correcciones_inscripcion(uuid,text)'::text),('public.actualizar_jugador_autorrepresentado(text,text,text,date,text,text,text)'::text),('public.responder_correcciones_jugador(text,text,text,date,text,text,text)'::text),('public.actualizar_menor_representado(uuid,text,text,text,date,text,text,text)'::text),('public.responder_correcciones_menor(uuid,text,text,text,date,text,text,text)'::text),('private.recalcular_estado_inscripcion(uuid)'::text)) t(sig);
    -- Existing Supabase TEST ACL preserved. No replay of local permissions.
    -- RLS policies are not changed by this migration. TEST policy hash is not local Docker hash.
    SELECT pg_get_triggerdef(t.oid,true) INTO v_trigger_before FROM pg_trigger t
      WHERE t.tgrelid='public.inscripciones'::regclass AND t.tgname='trg_v83_recalc_ins_state'
        AND t.tgenabled='O' AND NOT t.tgisinternal;
    IF v_trigger_before IS NULL THEN RAISE EXCEPTION 'V256 recalc trigger absent/disabled'; END IF;
    -- V259: guard extension and all private objects expected ABSENT before staging.
    v259_extension_was_absent := NOT EXISTS (
      SELECT 1 FROM pg_extension WHERE extname='btree_gist');
    IF NOT v259_extension_was_absent
      OR to_regclass('private.perf01a_final_state_queue') IS NOT NULL
      OR to_regclass('private.perf01a_rpc_idempotencia') IS NOT NULL
      OR to_regprocedure('public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)') IS NOT NULL
      OR to_regprocedure('public.perf01a_cambiar_estado_inscripcion_v1(uuid,text,bigint,uuid,uuid,text)') IS NOT NULL
      OR to_regprocedure('public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)') IS NOT NULL
      OR NOT EXISTS(SELECT 1 FROM pg_available_extensions WHERE name='btree_gist')
    THEN RAISE EXCEPTION 'V259 preflight migration 112 objects or btree_gist mismatch'; END IF;
    SELECT count(*) INTO v259_assignments_count FROM public.asignaciones_jugador_equipo;
    SELECT md5(COALESCE(string_agg(p.oid::text||':'||md5(coalesce(p.prosrc,'')||':'||coalesce(p.probin,'')||':'||p.prokind::text||':'||coalesce(p.proconfig::text,''))||':'||
        coalesce(p.proacl::text,'NULL'),'|' ORDER BY n.nspname,p.oid),''))
      INTO v259_catalog_functions_before FROM pg_proc p
      JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN ('public','private');
    v_guard:=true;
  EXCEPTION WHEN OTHERS THEN
    GET STACKED DIAGNOSTICS v_sqlstate=RETURNED_SQLSTATE,v_error=MESSAGE_TEXT;
    v_failed_phase:=v_phase;
  END;

  IF NOT v_guard THEN
    RAISE EXCEPTION 'V274 preflight blocked at %: % (SQLSTATE %)',coalesce(v_failed_phase,'PREFLIGHT'),coalesce(v_error,'unknown'),coalesce(v_sqlstate,'unknown');
  END IF;

  -- TEST has existing real rows; enforce DATA-SAFE conversion rather than empty-fixture refusal.
       -- Supabase TEST: preserve existing grants and policies; do NOT replay 616 local ACL actions.
      -- V259 historical 112: 36 of 38 blocks (two obsolete definitions intentionally omitted).
      -- Failure of any individual statement aborts this entire subtransaction.
      v_phase:='V259_STAGE_001_V213_/_00-19_:_00';
      EXECUTE replace($v259_ddl_001$
ALTER TABLE public.asignaciones_jugador_equipo
  ALTER COLUMN fecha_desde DROP DEFAULT,
  DROP CONSTRAINT IF EXISTS asignaciones_jugador_equipo_check;
$v259_ddl_001$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_002_V213_/_00-19_:_01';
      EXECUTE replace($v259_ddl_002$
ALTER TABLE public.asignaciones_jugador_equipo
  ALTER COLUMN fecha_desde TYPE timestamptz
    USING (fecha_desde::timestamp AT TIME ZONE 'Europe/Madrid'),
  ALTER COLUMN fecha_hasta TYPE timestamptz
    USING (CASE WHEN fecha_hasta IS NULL THEN NULL
      ELSE ((fecha_hasta + 1)::timestamp AT TIME ZONE 'Europe/Madrid') END);
$v259_ddl_002$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_003_V213_/_00-19_:_02';
      EXECUTE replace($v259_ddl_003$
ALTER TABLE public.asignaciones_jugador_equipo
  ALTER COLUMN fecha_desde SET DEFAULT transaction_timestamp(),
  ADD CONSTRAINT perf01a_112_interval_check CHECK (fecha_hasta IS NULL OR fecha_hasta > fecha_desde);
$v259_ddl_003$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_004_V213_/_00-19_:_03';
      EXECUTE replace($v259_ddl_004$
CREATE EXTENSION IF NOT EXISTS btree_gist;
$v259_ddl_004$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_005_V213_/_00-19_:_04';
      EXECUTE replace($v259_ddl_005$
ALTER TABLE public.asignaciones_jugador_equipo
  ADD CONSTRAINT perf01a_112_no_overlap
  EXCLUDE USING gist (
    inscripcion_id WITH =,
    tstzrange(fecha_desde,fecha_hasta,'[)') WITH &&
  ) DEFERRABLE INITIALLY IMMEDIATE;
$v259_ddl_005$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_006_V213_/_00-19_:_05';
      EXECUTE replace($v259_ddl_006$
create or replace function private.economia_hermanos_activos(p_persona uuid,p_temporada uuid)
returns table(persona_id uuid,jugador_id uuid,primera_asignacion date,fuente text)
language sql stable security definer set search_path='' as $$
with me as (
 select j.id jugador_id from public.jugadores j where j.persona_id=p_persona
), active as (
 select distinct j.persona_id,j.id jugador_id,(SELECT (MIN(ah.fecha_desde) AT TIME ZONE 'Europe/Madrid')::date
    FROM public.asignaciones_jugador_equipo ah
    JOIN public.inscripciones ih ON ih.id=ah.inscripcion_id
    WHERE ih.jugador_id=j.id AND ih.temporada_id=p_temporada) primera_asignacion
 from public.jugadores j
 join public.inscripciones i on i.jugador_id=j.id and i.temporada_id=p_temporada and i.estado<>'cancelada'
 join public.asignaciones_jugador_equipo a on a.inscripcion_id=i.id and a.fecha_desde <= transaction_timestamp() and (a.fecha_hasta is null or a.fecha_hasta > transaction_timestamp())
 join public.persona_participaciones_temporada pt on pt.persona_id=j.persona_id and pt.temporada_id=p_temporada and pt.faceta='jugador' and pt.estado='aceptada'
), auto_ids as (
 select distinct a2.jugador_id
 from me m
 join public.representaciones_jugador r1 on r1.jugador_id=m.jugador_id
   and r1.fecha_desde<=current_date and (r1.fecha_hasta is null or r1.fecha_hasta>=current_date)
 join public.representaciones_jugador r2 on r2.representante_persona_id=r1.representante_persona_id
   and r2.fecha_desde<=current_date and (r2.fecha_hasta is null or r2.fecha_hasta>=current_date)
 join active a2 on a2.jugador_id=r2.jugador_id
), manual_ids as (
 with recursive links(a,b) as (
   select jugador_a_id,jugador_b_id from public.economia_hermanos_vinculos_manuales where temporada_id=p_temporada and activo
   union all
   select jugador_b_id,jugador_a_id from public.economia_hermanos_vinculos_manuales where temporada_id=p_temporada and activo
 ), reach(jid) as (
   select jugador_id from me
   union
   select l.b from reach r join links l on l.a=r.jid
 )
 select jid from reach
), candidates as (
 select jugador_id,'automatico'::text fuente from auto_ids
 union all
 select jid,'manual'::text from manual_ids
 union all
 select a.jugador_id,'propio'::text from active a where a.persona_id=p_persona
), dedup as (
 select jugador_id,
        case
          when bool_or(fuente='manual') then 'manual'
          when bool_or(fuente='automatico') then 'automatico'
          else 'propio'
        end fuente
 from candidates
 group by jugador_id
)
select a.persona_id,a.jugador_id,a.primera_asignacion,d.fuente
from dedup d
join active a on a.jugador_id=d.jugador_id
$$;
$v259_ddl_006$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_007_V213_/_00-19_:_06';
      EXECUTE replace($v259_ddl_007$
create or replace function private.economia_recalcular_cuota_inscripcion(p_inscripcion uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare i public.inscripciones%rowtype; j public.jugadores%rowtype; a public.asignaciones_jugador_equipo%rowtype;
        rr record; cid uuid; concept uuid; base numeric; delta numeric;
begin
 select * into i from public.inscripciones where id=p_inscripcion;
 if i.id is null then return null; end if;
 select * into j from public.jugadores where id=i.jugador_id;
 select * into a from public.asignaciones_jugador_equipo x where x.inscripcion_id=i.id
   and x.fecha_desde <= transaction_timestamp() and (x.fecha_hasta is null or x.fecha_hasta > transaction_timestamp())
   order by x.fecha_desde desc,x.created_at desc limit 1;
 if a.id is null then
   insert into public.economia_cuota_estado(persona_id,temporada_id,equipo_id,estado_calculo,calculado_at)
   values(j.persona_id,i.temporada_id,null,'sin_equipo',now())
   on conflict(persona_id,temporada_id) do update set equipo_id=null,estado_calculo='sin_equipo',calculado_at=now();
   return null;
 end if;
 select * into rr from private.economia_resolver_cuota(a.equipo_id);
 select id into cid from public.economia_cargos where persona_id=j.persona_id and temporada_id=i.temporada_id and clave_origen='CUOTA_TEMPORADA';
 if rr.estado='pendiente_configuracion' then
   insert into public.economia_cuota_estado(persona_id,temporada_id,cargo_id,equipo_id,estado_calculo,importe_objetivo,origen_regla,regla_id,calculado_at)
   values(j.persona_id,i.temporada_id,cid,a.equipo_id,'pendiente_configuracion',null,null,null,now())
   on conflict(persona_id,temporada_id) do update set cargo_id=excluded.cargo_id,equipo_id=excluded.equipo_id,
     estado_calculo='pendiente_configuracion',importe_objetivo=null,origen_regla=null,regla_id=null,calculado_at=now();
   return cid;
 end if;
 if cid is null then
   select id into concept from public.economia_conceptos where codigo='CUOTA_TEMPORADA';
   insert into public.economia_cargos(persona_id,temporada_id,concepto_id,importe_base,descripcion,origen,equipo_origen_id,inscripcion_id,clave_origen)
   values(j.persona_id,i.temporada_id,concept,rr.importe,'Cuota de temporada','asignacion_equipo',a.equipo_id,i.id,'CUOTA_TEMPORADA') returning id into cid;
 else
   select importe_base into base from public.economia_cargos where id=cid;
   delta:=rr.importe-base;
   if delta=0 then delete from public.economia_ajustes where cargo_id=cid and clave_origen='CUOTA_RECALCULO';
   else
     insert into public.economia_ajustes(cargo_id,tipo,importe,nombre,motivo,origen,clave_origen)
     values(cid,'regularizacion',delta,'Regularizacion de cuota','Recalculo por configuracion/equipo','automatico','CUOTA_RECALCULO')
     on conflict(cargo_id,clave_origen) where clave_origen is not null do update set importe=excluded.importe,motivo=excluded.motivo,origen='automatico';
   end if;
   update public.economia_cargos set equipo_origen_id=a.equipo_id,inscripcion_id=i.id,updated_at=now() where id=cid;
 end if;
 insert into public.economia_cuota_estado(persona_id,temporada_id,cargo_id,equipo_id,estado_calculo,importe_objetivo,origen_regla,regla_id,calculado_at)
 values(j.persona_id,i.temporada_id,cid,a.equipo_id,'calculada',rr.importe,rr.origen,rr.regla_id,now())
 on conflict(persona_id,temporada_id) do update set cargo_id=excluded.cargo_id,equipo_id=excluded.equipo_id,estado_calculo='calculada',
   importe_objetivo=excluded.importe_objetivo,origen_regla=excluded.origen_regla,regla_id=excluded.regla_id,calculado_at=now();
 return cid;
end $$;
$v259_ddl_007$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_008_V213_/_00-19_:_07';
      EXECUTE replace($v259_ddl_008$
CREATE OR REPLACE FUNCTION "private"."recalcular_situacion_economica"("p_inscripcion_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
    v_ins public.inscripciones%rowtype;
    v_asign public.asignaciones_jugador_equipo%rowtype;
    v_cfg public.configuracion_economica_equipo%rowtype;
    v_sum numeric(10,2) := 0;
    v_prev public.situacion_economica_inscripcion%rowtype;
    v_estado text := 'pendiente';
    v_apto boolean := false;
begin
    select * into v_ins from public.inscripciones where id = p_inscripcion_id;
    if not found then return; end if;

    select * into v_asign
      from public.asignaciones_jugador_equipo a
     where a.inscripcion_id = p_inscripcion_id
       and (a.fecha_desde is null or a.fecha_desde <= transaction_timestamp())
       and (a.fecha_hasta is null or a.fecha_hasta > transaction_timestamp())
     order by a.fecha_desde desc nulls last, a.created_at desc
     limit 1;

    if v_asign.id is not null then
        select * into v_cfg
          from public.configuracion_economica_equipo c
         where c.temporada_id = v_ins.temporada_id
           and c.equipo_id = v_asign.equipo_id
         limit 1;
    end if;

    select coalesce(sum(p.importe),0)::numeric(10,2)
      into v_sum
      from public.pagos_inscripcion p
     where p.inscripcion_id = p_inscripcion_id
       and p.estado = 'confirmado';

    select * into v_prev
      from public.situacion_economica_inscripcion s
     where s.inscripcion_id = p_inscripcion_id;

    if v_cfg.id is null then
        v_estado := case when v_sum > 0 then 'parcial' else 'pendiente' end;
        v_apto := false;
    elsif v_cfg.requiere_pago_ficha = false then
        v_estado := case
            when v_cfg.importe_inscripcion is not null and v_cfg.importe_inscripcion > 0 and v_sum >= v_cfg.importe_inscripcion then 'pagado'
            when v_sum > 0 then 'parcial'
            else 'pendiente'
        end;
        v_apto := true;
    elsif v_cfg.importe_inscripcion is null or v_cfg.importe_inscripcion <= 0 then
        v_estado := case when v_sum > 0 then 'parcial' else 'pendiente' end;
        v_apto := false;
    else
        v_estado := case
            when v_sum >= v_cfg.importe_inscripcion then 'pagado'
            when v_sum > 0 then 'parcial'
            else 'pendiente'
        end;
        v_apto := (v_sum >= v_cfg.importe_inscripcion)
                  or (coalesce(v_prev.fraccionamiento_clubber_validado,false) and v_cfg.admite_fraccionamiento);
    end if;

    insert into public.situacion_economica_inscripcion(
        inscripcion_id, configuracion_id, equipo_id, importe_total, importe_pagado,
        estado_economico, fraccionamiento_clubber_validado,
        fecha_validacion_fraccionamiento, validado_fraccionamiento_por,
        origen_validacion_fraccionamiento, apto_para_ficha, calculado_at
    ) values (
        p_inscripcion_id,
        v_cfg.id,
        v_asign.equipo_id,
        v_cfg.importe_inscripcion,
        v_sum,
        v_estado,
        coalesce(v_prev.fraccionamiento_clubber_validado,false),
        v_prev.fecha_validacion_fraccionamiento,
        v_prev.validado_fraccionamiento_por,
        v_prev.origen_validacion_fraccionamiento,
        v_apto,
        now()
    )
    on conflict (inscripcion_id) do update set
        configuracion_id = excluded.configuracion_id,
        equipo_id = excluded.equipo_id,
        importe_total = excluded.importe_total,
        importe_pagado = excluded.importe_pagado,
        estado_economico = excluded.estado_economico,
        apto_para_ficha = excluded.apto_para_ficha,
        calculado_at = now(),
        updated_at = now();
end;
$$;
$v259_ddl_008$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_009_V213_/_00-19_:_09';
      EXECUTE replace($v259_ddl_009$
CREATE OR REPLACE FUNCTION "private"."is_trainer_of_player"("target_player_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    select exists (

        select 1

        from public.jugadores j

        join public.inscripciones i
          on i.jugador_id = j.id

        join public.asignaciones_jugador_equipo aje
          on aje.inscripcion_id = i.id

        join public.asignaciones_entrenador_equipo aee
          on aee.equipo_id = aje.equipo_id

        join public.entrenadores e
          on e.id = aee.entrenador_id

        where j.id = target_player_id

          and j.activo = true
          and e.activo = true

          and e.persona_id =
              (select private.current_person_id())

          and i.estado <> 'cancelada'

          and aje.fecha_desde <= transaction_timestamp()

          and (
              aje.fecha_hasta is null
              or aje.fecha_hasta > transaction_timestamp()
          )

          and aee.fecha_desde <= current_date

          and (
              aee.fecha_hasta is null
              or aee.fecha_hasta >= current_date
          )
    );
$$;
$v259_ddl_009$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_010_V213_/_00-19_:_10';
      EXECUTE replace($v259_ddl_010$
CREATE OR REPLACE FUNCTION "private"."encolar_notificaciones_cita"("p_cita_id" "uuid", "p_evento" "text") RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
declare
  v_jugador_id uuid;
  v_persona_id uuid;
  v_fecha_hora timestamptz;
  v_lugar text;
  v_direccion text;
  v_indicaciones text;
  v_nombre text;
  v_es_adulto boolean;
  v_fecha text;
  v_asunto text;
  v_cuerpo text;
  v_count integer:=0;
  v_rows integer:=0;
begin
  select
    c.jugador_id,
    coalesce(c.persona_id,j.persona_id),
    c.fecha_hora,
    c.lugar,
    c.direccion,
    c.indicaciones,
    concat_ws(' ',p.nombre,p.primer_apellido,p.segundo_apellido),
    (p.fecha_nacimiento is not null and p.fecha_nacimiento <= (current_date-interval '18 years')::date)
  into
    v_jugador_id,v_persona_id,v_fecha_hora,v_lugar,v_direccion,v_indicaciones,
    v_nombre,v_es_adulto
  from public.citas_reconocimiento_medico c
  left join public.jugadores j on j.id=c.jugador_id
  join public.personas p on p.id=coalesce(c.persona_id,j.persona_id)
  where c.id=p_cita_id;

  if v_persona_id is null then
    raise exception 'Cita no encontrada';
  end if;

  v_fecha:=to_char(v_fecha_hora at time zone 'Europe/Madrid','DD/MM/YYYY HH24:MI');

  if p_evento='cancelada' then
    v_asunto:='Cita de reconocimiento medico cancelada - C.D. Los Yebenes San Bruno';
    v_cuerpo:='Se ha cancelado la cita de reconocimiento medico de '||v_nombre
      ||E'\nFecha que estaba programada: '||v_fecha||E'\nLugar: '||coalesce(v_lugar,'');
  elsif p_evento='modificada' then
    v_asunto:='Cambio de cita de reconocimiento medico - C.D. Los Yebenes San Bruno';
    v_cuerpo:='Se ha modificado la cita de reconocimiento medico de '||v_nombre
      ||E'\nNueva fecha: '||v_fecha||E'\nLugar: '||coalesce(v_lugar,'');
  else
    v_asunto:='Cita de reconocimiento medico - C.D. Los Yebenes San Bruno';
    v_cuerpo:='Cita de reconocimiento medico de '||v_nombre
      ||E'\nFecha: '||v_fecha||E'\nLugar: '||coalesce(v_lugar,'');
  end if;

  if nullif(trim(coalesce(v_direccion,'')),'') is not null then
    v_cuerpo:=v_cuerpo||E'\nDireccion: '||trim(v_direccion);
  end if;
  if nullif(trim(coalesce(v_indicaciones,'')),'') is not null then
    v_cuerpo:=v_cuerpo||E'\nIndicaciones: '||trim(v_indicaciones);
  end if;

  if v_jugador_id is not null then
    -- Mantiene el flujo validado de jugador/tutor.
    if v_es_adulto then
      insert into public.notificaciones_salida(
        tipo,jugador_id,cita_id,destinatario_tipo,destinatario_persona_id,
        destinatario_email,asunto,cuerpo
      )
      select 'cita_rrmm_'||p_evento,v_jugador_id,p_cita_id,'jugador',p.id,
             p.email_contacto,v_asunto,v_cuerpo
        from public.personas p
       where p.id=v_persona_id
         and nullif(trim(coalesce(p.email_contacto,'')),'') is not null;
      get diagnostics v_rows=row_count;
      v_count:=v_count+v_rows;
    else
      insert into public.notificaciones_salida(
        tipo,jugador_id,cita_id,destinatario_tipo,destinatario_persona_id,
        destinatario_email,asunto,cuerpo
      )
      select 'cita_rrmm_'||p_evento,v_jugador_id,p_cita_id,'tutor',p.id,
             p.email_contacto,v_asunto,v_cuerpo
        from public.representaciones_jugador r
        join public.personas p on p.id=r.representante_persona_id
       where r.jugador_id=v_jugador_id
         and r.fecha_desde<=current_date
         and (r.fecha_hasta is null or r.fecha_hasta>=current_date)
         and nullif(trim(coalesce(p.email_contacto,'')),'') is not null;
      get diagnostics v_rows=row_count;
      v_count:=v_count+v_rows;
    end if;

    -- Entrenadores activos del equipo del jugador, como hasta ahora.
    insert into public.notificaciones_salida(
      tipo,jugador_id,cita_id,destinatario_tipo,destinatario_persona_id,
      destinatario_email,asunto,cuerpo
    )
    select distinct
      'cita_rrmm_'||p_evento,v_jugador_id,p_cita_id,'entrenador',p.id,
      p.email_contacto,
      case when p_evento='cancelada'
        then 'Cita RRMM cancelada de jugador de tu equipo - C.D. Los Yebenes San Bruno'
        when p_evento='modificada'
        then 'Cambio de cita RRMM de jugador de tu equipo - C.D. Los Yebenes San Bruno'
        else 'Cita RRMM de jugador de tu equipo - C.D. Los Yebenes San Bruno' end,
      v_cuerpo
      from public.inscripciones i
      join public.asignaciones_jugador_equipo aje on aje.inscripcion_id=i.id
      join public.asignaciones_entrenador_equipo aee on aee.equipo_id=aje.equipo_id
      join public.entrenadores e on e.id=aee.entrenador_id and e.activo=true
      join public.personas p on p.id=e.persona_id
     where i.jugador_id=v_jugador_id
       and aje.fecha_desde <= transaction_timestamp() and (aje.fecha_hasta is null or aje.fecha_hasta > transaction_timestamp())
       and aee.fecha_desde<=current_date and (aee.fecha_hasta is null or aee.fecha_hasta>=current_date)
       and nullif(trim(coalesce(p.email_contacto,'')),'') is not null
       and p.id<>v_persona_id;
    get diagnostics v_rows=row_count;
    v_count:=v_count+v_rows;

  else
    -- Persona sin ficha de jugador (p.ej. entrenador puro).
    if v_es_adulto then
      insert into public.notificaciones_salida(
        tipo,jugador_id,cita_id,destinatario_tipo,destinatario_persona_id,
        destinatario_email,asunto,cuerpo
      )
      select 'cita_rrmm_'||p_evento,null,p_cita_id,'entrenador',p.id,
             p.email_contacto,v_asunto,v_cuerpo
        from public.personas p
       where p.id=v_persona_id
         and nullif(trim(coalesce(p.email_contacto,'')),'') is not null;
      get diagnostics v_rows=row_count;
      v_count:=v_count+v_rows;
    else
      insert into public.notificaciones_salida(
        tipo,jugador_id,cita_id,destinatario_tipo,destinatario_persona_id,
        destinatario_email,asunto,cuerpo
      )
      select 'cita_rrmm_'||p_evento,null,p_cita_id,'tutor',p.id,
             p.email_contacto,v_asunto,v_cuerpo
        from public.autorizaciones_menor a
        join public.personas p on p.id=a.tutor_persona_id
       where a.persona_menor_id=v_persona_id
         and a.tipo='entrenador_menor'
         and a.estado='aceptada'
         and a.fecha_desde<=current_date
         and (a.fecha_hasta is null or a.fecha_hasta>=current_date)
         and nullif(trim(coalesce(p.email_contacto,'')),'') is not null;
      get diagnostics v_rows=row_count;
      v_count:=v_count+v_rows;
    end if;
  end if;

  return v_count;
end;
$$;
$v259_ddl_010$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_011_V213_/_00-19_:_11';
      EXECUTE replace($v259_ddl_011$
create or replace function public.identidad_jugadores_asignados(p_jugador_ids uuid[])
returns table(
  jugador_id uuid,
  persona_id uuid,
  nombre text,
  primer_apellido text,
  segundo_apellido text
)
language sql
stable
security definer
set search_path = public, private, pg_temp
as $$
  select distinct j.id, p.id, p.nombre, p.primer_apellido, p.segundo_apellido
  from public.jugadores j
  join public.personas p on p.id = j.persona_id
  join public.inscripciones i on i.jugador_id = j.id
  join public.asignaciones_jugador_equipo aje on aje.inscripcion_id = i.id
  where j.id = any(coalesce(p_jugador_ids, array[]::uuid[]))
    and j.activo is true
    and p.activo is true
    and private.has_capability('players.read_assigned')
    and aje.fecha_desde <= transaction_timestamp()
    and (aje.fecha_hasta is null or aje.fecha_hasta > transaction_timestamp())
    and exists (
      select 1
      from public.asignaciones_entrenador_equipo aee
      join public.entrenadores e on e.id = aee.entrenador_id
      join public.personas ep on ep.id = e.persona_id
      where aee.equipo_id = aje.equipo_id
        and e.activo is true
        and ep.activo is true
        and ep.auth_user_id = (select auth.uid())
        and aee.cancelada_at is null
        and aee.fecha_desde <= current_date
        and (aee.fecha_hasta is null or aee.fecha_hasta >= current_date)
    );
$$;
$v259_ddl_011$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_012_V213_/_00-19_:_12';
      EXECUTE replace($v259_ddl_012$
create or replace function public.configurar_economia_equipo(
  p_equipo_id uuid,
  p_importe_inscripcion numeric,
  p_admite_fraccionamiento boolean,
  p_requiere_pago_ficha boolean,
  p_observaciones text default null
) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  v_temporada_id uuid;
  v_id uuid;
  v_ins uuid;
begin
  if not private.has_capability('economy.config.manage') then
    raise exception 'No tienes capacidad para configurar importes de equipo';
  end if;
  select e.temporada_id into v_temporada_id from public.equipos e where e.id=p_equipo_id;
  if v_temporada_id is null then raise exception 'Equipo no encontrado'; end if;
  if p_requiere_pago_ficha and (p_importe_inscripcion is null or p_importe_inscripcion<=0) then raise exception 'Indica un importe mayor que cero cuando el pago es obligatorio'; end if;
  if p_importe_inscripcion is not null and p_importe_inscripcion<0 then raise exception 'El importe no puede ser negativo'; end if;
  insert into public.configuracion_economica_equipo(temporada_id,equipo_id,importe_inscripcion,admite_fraccionamiento,requiere_pago_ficha,observaciones,creado_por,actualizado_por)
  values(v_temporada_id,p_equipo_id,p_importe_inscripcion,coalesce(p_admite_fraccionamiento,false),coalesce(p_requiere_pago_ficha,true),nullif(trim(coalesce(p_observaciones,'')),''),auth.uid(),auth.uid())
  on conflict(temporada_id,equipo_id) do update set importe_inscripcion=excluded.importe_inscripcion,admite_fraccionamiento=excluded.admite_fraccionamiento,requiere_pago_ficha=excluded.requiere_pago_ficha,observaciones=excluded.observaciones,actualizado_por=auth.uid(),updated_at=now()
  returning id into v_id;
  for v_ins in select distinct a.inscripcion_id from public.asignaciones_jugador_equipo a join public.inscripciones i on i.id=a.inscripcion_id where a.equipo_id=p_equipo_id and i.temporada_id=v_temporada_id and (a.fecha_desde is null or a.fecha_desde <= transaction_timestamp()) and (a.fecha_hasta is null or a.fecha_hasta > transaction_timestamp())
  loop perform private.recalcular_situacion_economica(v_ins); end loop;
  return v_id;
end $$;
$v259_ddl_012$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_013_V213_/_00-19_:_13';
      EXECUTE replace($v259_ddl_013$
CREATE OR REPLACE FUNCTION public.participacion_autorizada_v1(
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
      AND aje.fecha_desde <= transaction_timestamp()
      AND (aje.fecha_hasta IS NULL OR aje.fecha_hasta > transaction_timestamp())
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
$v259_ddl_013$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_014_V213_/_00-19_:_14';
      EXECUTE replace($v259_ddl_014$
ALTER TABLE public.inscripciones
  ADD COLUMN perf01a_revision bigint NOT NULL DEFAULT 0,
  ADD CONSTRAINT perf01a_inscripcion_revision_nonnegative CHECK (perf01a_revision >= 0);
$v259_ddl_014$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_015_V213_/_00-19_:_15';
      EXECUTE replace($v259_ddl_015$
CREATE TABLE private.perf01a_rpc_idempotencia (
  actor_auth_user_id uuid NOT NULL,
  persona_rol_id uuid NOT NULL,
  operacion text NOT NULL,
  idempotency_key uuid NOT NULL,
  payload jsonb NOT NULL,
  respuesta jsonb,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.transaction_timestamp(),
  CONSTRAINT perf01a_rpc_idempotencia_pk
    PRIMARY KEY (actor_auth_user_id, persona_rol_id, operacion, idempotency_key),
  CONSTRAINT perf01a_rpc_idempotencia_operacion_check
    CHECK (operacion IN ('cambiar_equipo', 'cambiar_estado_inscripcion', 'cambiar_actividad_jugador'))
);
$v259_ddl_015$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_016_V213_/_00-19_:_16';
      EXECUTE replace($v259_ddl_016$
ALTER TABLE private.perf01a_rpc_idempotencia ENABLE ROW LEVEL SECURITY;
$v259_ddl_016$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_017_V213_/_00-19_:_17';
      EXECUTE replace($v259_ddl_017$
REVOKE ALL ON TABLE private.perf01a_rpc_idempotencia
  FROM PUBLIC, anon, authenticated, service_role;
$v259_ddl_017$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_018_V213_/_00-19_:_18';
      EXECUTE replace($v259_ddl_018$
CREATE FUNCTION public.perf01a_cambiar_equipo_v1(
  p_inscripcion_id uuid,
  p_equipo_nuevo_id uuid,
  p_revision_esperada bigint,
  p_persona_rol_id uuid,
  p_idempotency_key uuid,
  p_motivo text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $perf01a_equipo$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_perfil_autorizado uuid;
  v_dia_local date := (pg_catalog.transaction_timestamp() AT TIME ZONE 'Europe/Madrid')::date;
  v_jugador_id uuid;
  v_jugador_activo boolean;
  v_temporada_id uuid;
  v_categoria_id uuid;
  v_estado text;
  v_revision bigint;
  v_equipo_temporada uuid;
  v_equipo_categoria uuid;
  v_equipo_activo boolean;
  v_old_id uuid;
  v_old_equipo_id uuid;
  v_old_inicio timestamptz;
  v_new_id uuid;
  v_cambio_at timestamptz;
  v_motivo text := NULLIF(pg_catalog.btrim(COALESCE(p_motivo, '')), '');
  v_payload jsonb;
  v_saved_payload jsonb;
  v_saved_response jsonb;
  v_response jsonb;
  v_request_inserted boolean := false;
BEGIN
  -- A user-selected profile is not proof of authorization: validate the JWT,
  -- active grant and the capability on THAT grant (not another active profile).
  IF v_actor IS NULL OR p_persona_rol_id IS NULL OR p_inscripcion_id IS NULL
     OR p_idempotency_key IS NULL OR p_revision_esperada IS NULL
     OR p_revision_esperada < 0 THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_AUTH_OR_INPUT_INVALID';
  END IF;
  IF pg_catalog.length(COALESCE(v_motivo,'')) > 500 THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_MOTIVO_TOO_LONG';
  END IF;
  SELECT pr.id INTO v_perfil_autorizado
    FROM public.persona_roles pr
    JOIN public.personas titular ON titular.id = pr.persona_id
    JOIN private.rol_capacidades rc ON rc.rol_id=pr.rol_id
   WHERE pr.id = p_persona_rol_id
     AND pr.activo IS TRUE AND titular.activo IS TRUE
     AND titular.auth_user_id = v_actor
     AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,v_dia_local)
     AND rc.capacidad_codigo = 'players.manage'
   FOR SHARE OF pr, titular, rc;
  IF v_perfil_autorizado IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_PROFILE_UNAUTHORIZED';
  END IF;

  -- Locking convention shared by future status/activity writers: player first,
  -- then inscription. First retrieve the identity WITHOUT relying on untrusted UI.
  SELECT i.jugador_id INTO v_jugador_id
    FROM public.inscripciones i WHERE i.id=p_inscripcion_id;
  IF v_jugador_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_INSCRIPTION_UNAVAILABLE';
  END IF;
  SELECT j.activo INTO v_jugador_activo
    FROM public.jugadores j WHERE j.id=v_jugador_id FOR SHARE;
  SELECT i.temporada_id, i.categoria_id, i.estado, i.perf01a_revision
    INTO v_temporada_id, v_categoria_id, v_estado, v_revision
    FROM public.inscripciones i WHERE i.id=p_inscripcion_id
      AND i.jugador_id=v_jugador_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_INSCRIPTION_CHANGED';
  END IF;

  v_payload := pg_catalog.jsonb_build_object(
    'inscripcion_id',p_inscripcion_id,'equipo_nuevo_id',p_equipo_nuevo_id,
    'revision_esperada',p_revision_esperada,'motivo',v_motivo
  );
  INSERT INTO private.perf01a_rpc_idempotencia
    (actor_auth_user_id,persona_rol_id,operacion,idempotency_key,payload)
  VALUES (v_actor,p_persona_rol_id,'cambiar_equipo',p_idempotency_key,v_payload)
  ON CONFLICT DO NOTHING
  RETURNING true INTO v_request_inserted;
  SELECT l.payload,l.respuesta INTO v_saved_payload,v_saved_response
    FROM private.perf01a_rpc_idempotencia l
   WHERE l.actor_auth_user_id=v_actor AND l.persona_rol_id=p_persona_rol_id
     AND l.operacion='cambiar_equipo' AND l.idempotency_key=p_idempotency_key
   FOR UPDATE;
  IF NOT FOUND OR v_saved_payload IS DISTINCT FROM v_payload THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_IDEMPOTENCY_KEY_REUSED';
  END IF;
  -- A replay is recognized BEFORE CAS so an old expected revision is valid
  -- only for the exact operation that already committed successfully.
  IF NOT COALESCE(v_request_inserted,false) THEN
    IF v_saved_response IS NULL THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_IDEMPOTENCY_IN_PROGRESS';
    END IF;
    RETURN v_saved_response;
  END IF;

  IF v_revision IS DISTINCT FROM p_revision_esperada THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_REVISION_CONFLICT';
  END IF;
  IF v_jugador_activo IS NOT TRUE THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_PLAYER_INACTIVE';
  END IF;
  IF v_estado IN ('pendiente_revision_inicial','devuelta_familia','cancelada') THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_INSCRIPTION_STATE_BLOCKED';
  END IF;
  IF p_equipo_nuevo_id IS NOT NULL THEN
    SELECT e.temporada_id,e.categoria_id,e.activo
      INTO v_equipo_temporada,v_equipo_categoria,v_equipo_activo
    FROM public.equipos e WHERE e.id=p_equipo_nuevo_id FOR SHARE;
    IF NOT FOUND OR v_equipo_activo IS NOT TRUE
       OR v_equipo_temporada IS DISTINCT FROM v_temporada_id
       OR (v_categoria_id IS NOT NULL AND v_equipo_categoria IS DISTINCT FROM v_categoria_id) THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_TEAM_INCOMPATIBLE';
    END IF;
  END IF;

  SELECT a.id,a.equipo_id,a.fecha_desde
    INTO v_old_id,v_old_equipo_id,v_old_inicio
    FROM public.asignaciones_jugador_equipo a
   WHERE a.inscripcion_id=p_inscripcion_id AND a.fecha_hasta IS NULL
   ORDER BY a.fecha_desde DESC,a.id DESC LIMIT 1 FOR UPDATE;

  IF v_old_equipo_id IS NOT DISTINCT FROM p_equipo_nuevo_id THEN
    v_response := pg_catalog.jsonb_build_object(
      'cambiado',false,'inscripcion_id',p_inscripcion_id,
      'asignacion_id',v_old_id,'equipo_id',v_old_equipo_id,
      'revision',v_revision,'fecha_efectiva',NULL
    );
  ELSE
    -- Exactly one instant for close/open; [start,end) and GiST are prerequisites.
    v_cambio_at := pg_catalog.transaction_timestamp();
    IF v_old_id IS NOT NULL THEN
      IF v_cambio_at <= v_old_inicio THEN
        RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_TIME_NOT_MONOTONIC';
      END IF;
      UPDATE public.asignaciones_jugador_equipo
         SET fecha_hasta=v_cambio_at,
             motivo_cambio=COALESCE(v_motivo,'Cambio de equipo')
       WHERE id=v_old_id AND fecha_hasta IS NULL;
      IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_ASSIGNMENT_CONFLICT';
      END IF;
    END IF;
    IF p_equipo_nuevo_id IS NOT NULL THEN
      INSERT INTO public.asignaciones_jugador_equipo
        (inscripcion_id,equipo_id,fecha_desde,fecha_hasta,asignado_por,motivo_cambio)
      VALUES (p_inscripcion_id,p_equipo_nuevo_id,v_cambio_at,NULL,v_actor,
              COALESCE(v_motivo,'Cambio de equipo'))
      RETURNING id INTO v_new_id;
    END IF;
    UPDATE public.inscripciones
       SET perf01a_revision = perf01a_revision+1
     WHERE id=p_inscripcion_id AND perf01a_revision=p_revision_esperada
     RETURNING perf01a_revision INTO v_revision;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_REVISION_CONFLICT';
    END IF;
    INSERT INTO public.auditoria
      (entidad,entidad_id,accion,actor_auth_user_id,datos_anteriores,datos_nuevos,metadata)
    VALUES ('asignaciones_jugador_equipo',p_inscripcion_id,'perf01a_cambiar_equipo',v_actor,
      pg_catalog.jsonb_build_object('equipo_id',v_old_equipo_id,'asignacion_id',v_old_id),
      pg_catalog.jsonb_build_object('equipo_id',p_equipo_nuevo_id,'asignacion_id',v_new_id),
      pg_catalog.jsonb_build_object('revision',v_revision,'persona_rol_id',p_persona_rol_id,
        'idempotency_key',p_idempotency_key,'motivo',v_motivo));
    v_response := pg_catalog.jsonb_build_object(
      'cambiado',true,'inscripcion_id',p_inscripcion_id,
      'asignacion_id',v_new_id,'equipo_id',p_equipo_nuevo_id,
      'revision',v_revision,'fecha_efectiva',v_cambio_at
    );
  END IF;

  UPDATE private.perf01a_rpc_idempotencia
     SET respuesta=v_response
   WHERE actor_auth_user_id=v_actor AND persona_rol_id=p_persona_rol_id
     AND operacion='cambiar_equipo' AND idempotency_key=p_idempotency_key;
  RETURN v_response;
END;
$perf01a_equipo$;
$v259_ddl_018$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_019_V213_/_00-19_:_19';
      EXECUTE replace($v259_ddl_019$
REVOKE ALL ON FUNCTION public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)
  FROM PUBLIC, anon, authenticated, service_role;
$v259_ddl_019$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_020_V213_/_BATCH_00-12_:_00';
      EXECUTE replace($v259_ddl_020$
CREATE TABLE private.perf01a_final_state_queue (
  transaction_id text NOT NULL,
  inscripcion_id uuid NOT NULL REFERENCES public.inscripciones(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.transaction_timestamp(),
  CONSTRAINT perf01a_final_state_queue_pk PRIMARY KEY(transaction_id,inscripcion_id)
);
$v259_ddl_020$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_021_V213_/_BATCH_00-12_:_01';
      EXECUTE replace($v259_ddl_021$
ALTER TABLE private.perf01a_final_state_queue ENABLE ROW LEVEL SECURITY;
$v259_ddl_021$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_022_V213_/_BATCH_00-12_:_02';
      EXECUTE replace($v259_ddl_022$
REVOKE ALL ON TABLE private.perf01a_final_state_queue FROM PUBLIC, anon, authenticated, service_role;
$v259_ddl_022$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_023_V213_/_BATCH_00-12_:_03';
      EXECUTE replace($v259_ddl_023$
CREATE FUNCTION private.perf01a_lote_abierto(p_inscripcion_id uuid)
RETURNS boolean LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = ''
AS $v209_context$
 SELECT EXISTS (
   SELECT 1 FROM private.perf01a_final_state_queue q
   WHERE q.inscripcion_id=p_inscripcion_id
     AND q.transaction_id=pg_catalog.pg_current_xact_id()::text
 )
$v209_context$;
$v259_ddl_023$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_024_V213_/_BATCH_00-12_:_04';
      EXECUTE replace($v259_ddl_024$
REVOKE ALL ON FUNCTION private.perf01a_lote_abierto(uuid) FROM PUBLIC, anon, authenticated, service_role;
$v259_ddl_024$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_025_V213_/_BATCH_00-12_:_05';
      EXECUTE replace($v259_ddl_025$
CREATE OR REPLACE FUNCTION private.economia_trg_asignacion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $v209_economy$
DECLARE iid uuid; tid uuid; pid uuid;
BEGIN
 IF pg_catalog.current_setting('yebenes.test_s_reset_mode',true)='on' THEN
   IF tg_op='DELETE' THEN RETURN old; ELSE RETURN new; END IF;
 END IF;
 iid:=CASE WHEN tg_op='DELETE' THEN old.inscripcion_id ELSE new.inscripcion_id END;
 -- Only trusted, locked B2 RPCs may create the private batch context.
 IF private.perf01a_lote_abierto(iid) THEN
   IF tg_op='DELETE' THEN RETURN old; ELSE RETURN new; END IF;
 END IF;
 SELECT i.temporada_id,j.persona_id INTO tid,pid
   FROM public.inscripciones i JOIN public.jugadores j ON j.id=i.jugador_id
   WHERE i.id=iid;
 PERFORM private.economia_recalcular_cuota_inscripcion(iid);
 PERFORM private.economia_recalcular_descuentos_hermanos(pid,tid,'asignacion');
 IF tg_op='DELETE' THEN RETURN old; ELSE RETURN new; END IF;
END $v209_economy$;
$v259_ddl_025$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_026_V213_/_BATCH_00-12_:_06';
      EXECUTE replace($v259_ddl_026$
CREATE OR REPLACE FUNCTION private.trg_recalcular_economia_asignacion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $v209_situation$
DECLARE iid uuid;
BEGIN
 iid:=CASE WHEN tg_op='DELETE' THEN old.inscripcion_id ELSE new.inscripcion_id END;
 IF NOT private.perf01a_lote_abierto(iid) THEN
   PERFORM private.recalcular_situacion_economica(iid);
 END IF;
 IF tg_op='DELETE' THEN RETURN old; ELSE RETURN new; END IF;
END $v209_situation$;
$v259_ddl_026$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_027_V213_/_BATCH_00-12_:_07';
      EXECUTE replace($v259_ddl_027$
CREATE OR REPLACE FUNCTION private.trg_recalcular_estado_equipo()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $v209_federation$
DECLARE iid uuid;
BEGIN
 iid:=CASE WHEN tg_op='DELETE' THEN old.inscripcion_id ELSE new.inscripcion_id END;
 IF NOT private.perf01a_lote_abierto(iid) THEN
   PERFORM private.recalcular_estado_inscripcion(iid);
 END IF;
 IF tg_op='DELETE' THEN RETURN old; ELSE RETURN new; END IF;
END $v209_federation$;
$v259_ddl_027$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_028_V213_/_BATCH_00-12_:_08';
      EXECUTE replace($v259_ddl_028$
CREATE FUNCTION private.perf01a_finalizar_lote()
RETURNS trigger LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = ''
AS $v209_finalize$
DECLARE tid uuid; pid uuid;
BEGIN
 IF new.transaction_id IS DISTINCT FROM pg_catalog.pg_current_xact_id()::text THEN
   RAISE EXCEPTION 'PERF01A_BATCH_TRANSACTION_MISMATCH';
 END IF;
 SELECT i.temporada_id,j.persona_id INTO tid,pid
   FROM public.inscripciones i JOIN public.jugadores j ON j.id=i.jugador_id
   WHERE i.id=new.inscripcion_id;
 IF tid IS NULL OR pid IS NULL THEN
   RAISE EXCEPTION 'PERF01A_BATCH_INSCRIPTION_UNAVAILABLE';
 END IF;
 -- The old and new team rows are already written; these reads see final state.
 PERFORM private.economia_recalcular_cuota_inscripcion(new.inscripcion_id);
 PERFORM private.economia_recalcular_descuentos_hermanos(pid,tid,'asignacion');
 PERFORM private.recalcular_situacion_economica(new.inscripcion_id);
 PERFORM private.recalcular_estado_inscripcion(new.inscripcion_id);
 DELETE FROM private.perf01a_final_state_queue q
  WHERE q.transaction_id=new.transaction_id AND q.inscripcion_id=new.inscripcion_id;
 RETURN NULL;
END $v209_finalize$;
$v259_ddl_028$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_029_V213_/_BATCH_00-12_:_09';
      EXECUTE replace($v259_ddl_029$
REVOKE ALL ON FUNCTION private.perf01a_finalizar_lote() FROM PUBLIC, anon, authenticated, service_role;
$v259_ddl_029$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_030_V213_/_BATCH_00-12_:_10';
      EXECUTE replace($v259_ddl_030$
CREATE CONSTRAINT TRIGGER perf01a_final_state_deferred
AFTER INSERT ON private.perf01a_final_state_queue
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION private.perf01a_finalizar_lote();
$v259_ddl_030$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_031_V213_/_BATCH_00-12_:_11';
      EXECUTE replace($v259_ddl_031$
CREATE OR REPLACE FUNCTION public.perf01a_cambiar_equipo_v1(
  p_inscripcion_id uuid,
  p_equipo_nuevo_id uuid,
  p_revision_esperada bigint,
  p_persona_rol_id uuid,
  p_idempotency_key uuid,
  p_motivo text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $perf01a_equipo$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_perfil_autorizado uuid;
  v_dia_local date := (pg_catalog.transaction_timestamp() AT TIME ZONE 'Europe/Madrid')::date;
  v_jugador_id uuid;
  v_jugador_activo boolean;
  v_temporada_id uuid;
  v_categoria_id uuid;
  v_estado text;
  v_revision bigint;
  v_equipo_temporada uuid;
  v_equipo_categoria uuid;
  v_equipo_activo boolean;
  v_old_id uuid;
  v_old_equipo_id uuid;
  v_old_inicio timestamptz;
  v_new_id uuid;
  v_cambio_at timestamptz;
  v_motivo text := NULLIF(pg_catalog.btrim(COALESCE(p_motivo, '')), '');
  v_payload jsonb;
  v_saved_payload jsonb;
  v_saved_response jsonb;
  v_response jsonb;
  v_request_inserted boolean := false;
BEGIN
  -- A user-selected profile is not proof of authorization: validate the JWT,
  -- active grant and the capability on THAT grant (not another active profile).
  IF v_actor IS NULL OR p_persona_rol_id IS NULL OR p_inscripcion_id IS NULL
     OR p_idempotency_key IS NULL OR p_revision_esperada IS NULL
     OR p_revision_esperada < 0 THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_AUTH_OR_INPUT_INVALID';
  END IF;
  IF pg_catalog.length(COALESCE(v_motivo,'')) > 500 THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_MOTIVO_TOO_LONG';
  END IF;
  SELECT pr.id INTO v_perfil_autorizado
    FROM public.persona_roles pr
    JOIN public.personas titular ON titular.id = pr.persona_id
    JOIN private.rol_capacidades rc ON rc.rol_id=pr.rol_id
   WHERE pr.id = p_persona_rol_id
     AND pr.activo IS TRUE AND titular.activo IS TRUE
     AND titular.auth_user_id = v_actor
     AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,v_dia_local)
     AND rc.capacidad_codigo = 'players.manage'
   FOR SHARE OF pr, titular, rc;
  IF v_perfil_autorizado IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_PROFILE_UNAUTHORIZED';
  END IF;

  -- Locking convention shared by future status/activity writers: player first,
  -- then inscription. First retrieve the identity WITHOUT relying on untrusted UI.
  SELECT i.jugador_id INTO v_jugador_id
    FROM public.inscripciones i WHERE i.id=p_inscripcion_id;
  IF v_jugador_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_INSCRIPTION_UNAVAILABLE';
  END IF;
  SELECT j.activo INTO v_jugador_activo
    FROM public.jugadores j WHERE j.id=v_jugador_id FOR SHARE;
  SELECT i.temporada_id, i.categoria_id, i.estado, i.perf01a_revision
    INTO v_temporada_id, v_categoria_id, v_estado, v_revision
    FROM public.inscripciones i WHERE i.id=p_inscripcion_id
      AND i.jugador_id=v_jugador_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_INSCRIPTION_CHANGED';
  END IF;

  v_payload := pg_catalog.jsonb_build_object(
    'inscripcion_id',p_inscripcion_id,'equipo_nuevo_id',p_equipo_nuevo_id,
    'revision_esperada',p_revision_esperada,'motivo',v_motivo
  );
  INSERT INTO private.perf01a_rpc_idempotencia
    (actor_auth_user_id,persona_rol_id,operacion,idempotency_key,payload)
  VALUES (v_actor,p_persona_rol_id,'cambiar_equipo',p_idempotency_key,v_payload)
  ON CONFLICT DO NOTHING
  RETURNING true INTO v_request_inserted;
  SELECT l.payload,l.respuesta INTO v_saved_payload,v_saved_response
    FROM private.perf01a_rpc_idempotencia l
   WHERE l.actor_auth_user_id=v_actor AND l.persona_rol_id=p_persona_rol_id
     AND l.operacion='cambiar_equipo' AND l.idempotency_key=p_idempotency_key
   FOR UPDATE;
  IF NOT FOUND OR v_saved_payload IS DISTINCT FROM v_payload THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_IDEMPOTENCY_KEY_REUSED';
  END IF;
  -- A replay is recognized BEFORE CAS so an old expected revision is valid
  -- only for the exact operation that already committed successfully.
  IF NOT COALESCE(v_request_inserted,false) THEN
    IF v_saved_response IS NULL THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_IDEMPOTENCY_IN_PROGRESS';
    END IF;
    RETURN v_saved_response;
  END IF;

  IF v_revision IS DISTINCT FROM p_revision_esperada THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_REVISION_CONFLICT';
  END IF;
  IF v_jugador_activo IS NOT TRUE THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_PLAYER_INACTIVE';
  END IF;
  IF v_estado IN ('pendiente_revision_inicial','devuelta_familia','cancelada') THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_INSCRIPTION_STATE_BLOCKED';
  END IF;
  IF p_equipo_nuevo_id IS NOT NULL THEN
    SELECT e.temporada_id,e.categoria_id,e.activo
      INTO v_equipo_temporada,v_equipo_categoria,v_equipo_activo
    FROM public.equipos e WHERE e.id=p_equipo_nuevo_id FOR SHARE;
    IF NOT FOUND OR v_equipo_activo IS NOT TRUE
       OR v_equipo_temporada IS DISTINCT FROM v_temporada_id
       OR (v_categoria_id IS NOT NULL AND v_equipo_categoria IS DISTINCT FROM v_categoria_id) THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_TEAM_INCOMPATIBLE';
    END IF;
  END IF;

  SELECT a.id,a.equipo_id,a.fecha_desde
    INTO v_old_id,v_old_equipo_id,v_old_inicio
    FROM public.asignaciones_jugador_equipo a
   WHERE a.inscripcion_id=p_inscripcion_id AND a.fecha_hasta IS NULL
   ORDER BY a.fecha_desde DESC,a.id DESC LIMIT 1 FOR UPDATE;

  IF v_old_equipo_id IS NOT DISTINCT FROM p_equipo_nuevo_id THEN
    v_response := pg_catalog.jsonb_build_object(
      'cambiado',false,'inscripcion_id',p_inscripcion_id,
      'asignacion_id',v_old_id,'equipo_id',v_old_equipo_id,
      'revision',v_revision,'fecha_efectiva',NULL
    );
  ELSE
    -- Trusted batch context is persisted only within the current transaction.
    -- No session GUC or direct-user role can signal deferred recalculation.
    INSERT INTO private.perf01a_final_state_queue(transaction_id,inscripcion_id)
    VALUES (pg_catalog.pg_current_xact_id()::text,p_inscripcion_id)
    ON CONFLICT DO NOTHING;
    -- Exactly one instant for close/open; [start,end) and GiST are prerequisites.
    v_cambio_at := pg_catalog.transaction_timestamp();
    IF v_old_id IS NOT NULL THEN
      IF v_cambio_at <= v_old_inicio THEN
        RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_TIME_NOT_MONOTONIC';
      END IF;
      UPDATE public.asignaciones_jugador_equipo
         SET fecha_hasta=v_cambio_at,
             motivo_cambio=COALESCE(v_motivo,'Cambio de equipo')
       WHERE id=v_old_id AND fecha_hasta IS NULL;
      IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_ASSIGNMENT_CONFLICT';
      END IF;
    END IF;
    IF p_equipo_nuevo_id IS NOT NULL THEN
      INSERT INTO public.asignaciones_jugador_equipo
        (inscripcion_id,equipo_id,fecha_desde,fecha_hasta,asignado_por,motivo_cambio)
      VALUES (p_inscripcion_id,p_equipo_nuevo_id,v_cambio_at,NULL,v_actor,
              COALESCE(v_motivo,'Cambio de equipo'))
      RETURNING id INTO v_new_id;
    END IF;
    UPDATE public.inscripciones
       SET perf01a_revision = perf01a_revision+1
     WHERE id=p_inscripcion_id AND perf01a_revision=p_revision_esperada
     RETURNING perf01a_revision INTO v_revision;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_REVISION_CONFLICT';
    END IF;
    INSERT INTO public.auditoria
      (entidad,entidad_id,accion,actor_auth_user_id,datos_anteriores,datos_nuevos,metadata)
    VALUES ('asignaciones_jugador_equipo',p_inscripcion_id,'perf01a_cambiar_equipo',v_actor,
      pg_catalog.jsonb_build_object('equipo_id',v_old_equipo_id,'asignacion_id',v_old_id),
      pg_catalog.jsonb_build_object('equipo_id',p_equipo_nuevo_id,'asignacion_id',v_new_id),
      pg_catalog.jsonb_build_object('revision',v_revision,'persona_rol_id',p_persona_rol_id,
        'idempotency_key',p_idempotency_key,'motivo',v_motivo));
    v_response := pg_catalog.jsonb_build_object(
      'cambiado',true,'inscripcion_id',p_inscripcion_id,
      'asignacion_id',v_new_id,'equipo_id',p_equipo_nuevo_id,
      'revision',v_revision,'fecha_efectiva',v_cambio_at
    );
  END IF;

  UPDATE private.perf01a_rpc_idempotencia
     SET respuesta=v_response
   WHERE actor_auth_user_id=v_actor AND persona_rol_id=p_persona_rol_id
     AND operacion='cambiar_equipo' AND idempotency_key=p_idempotency_key;
  RETURN v_response;
END;
$perf01a_equipo$;
$v259_ddl_031$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_032_V213_/_BATCH_00-12_:_12';
      EXECUTE replace($v259_ddl_032$
REVOKE ALL ON FUNCTION public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)
FROM PUBLIC, anon, authenticated, service_role;
$v259_ddl_032$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_033_V215_/_INSCRIPTION_STATE_RPC';
      EXECUTE replace($v259_ddl_033$
CREATE FUNCTION public.perf01a_cambiar_estado_inscripcion_v1(
  p_inscripcion_id uuid,
  p_estado_nuevo text,
  p_revision_esperada bigint,
  p_persona_rol_id uuid,
  p_idempotency_key uuid,
  p_comentario text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $perf01a_estado$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_dia_local date := (pg_catalog.transaction_timestamp() AT TIME ZONE 'Europe/Madrid')::date;
  v_perfil uuid;
  v_jugador uuid;
  v_persona uuid;
  v_activo boolean;
  v_nacimiento date;
  v_temporada uuid;
  v_estado_old text;
  v_estado_final text;
  v_revision bigint;
  v_comentario text := NULLIF(BTRIM(COALESCE(p_comentario,'')), '');
  v_payload jsonb;
  v_saved_payload jsonb;
  v_saved_response jsonb;
  v_inserted boolean := false;
  v_response jsonb;
  v_docs_ok boolean;
  v_team_ok boolean;
  v_rrmm_ok boolean;
  v_econ_ok boolean;
BEGIN
  IF v_actor IS NULL OR p_inscripcion_id IS NULL OR p_persona_rol_id IS NULL
     OR p_idempotency_key IS NULL OR p_revision_esperada IS NULL
     OR p_revision_esperada < 0 OR p_estado_nuevo IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_AUTH_OR_INPUT_INVALID';
  END IF;
  IF pg_catalog.length(COALESCE(v_comentario,'')) > 1000 THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_COMENTARIO_TOO_LONG';
  END IF;
  IF p_estado_nuevo NOT IN ('datos_validados','ficha_tramitada') THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_STATE_USE_EXISTING_DOMAIN_FLOW';
  END IF;

  SELECT pr.id INTO v_perfil
    FROM public.persona_roles pr
    JOIN public.personas titular ON titular.id=pr.persona_id
    JOIN private.rol_capacidades rc ON rc.rol_id=pr.rol_id
   WHERE pr.id=p_persona_rol_id
     AND pr.activo IS TRUE AND titular.activo IS TRUE
     AND titular.auth_user_id=v_actor
     AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,v_dia_local)
     AND rc.capacidad_codigo='players.manage'
   FOR SHARE OF pr,titular,rc;
  IF v_perfil IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_PROFILE_UNAUTHORIZED';
  END IF;

  -- Lock order shared with team assignment writer: player then inscription.
  SELECT i.jugador_id INTO v_jugador
    FROM public.inscripciones i WHERE i.id=p_inscripcion_id;
  IF v_jugador IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_INSCRIPTION_UNAVAILABLE';
  END IF;
  SELECT j.persona_id,j.activo,p.fecha_nacimiento
    INTO v_persona,v_activo,v_nacimiento
    FROM public.jugadores j JOIN public.personas p ON p.id=j.persona_id
   WHERE j.id=v_jugador
   FOR SHARE OF j,p;
  IF v_persona IS NULL OR v_activo IS NOT TRUE THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_PLAYER_INACTIVE';
  END IF;
  SELECT i.estado,i.perf01a_revision,i.temporada_id
    INTO v_estado_old,v_revision,v_temporada
    FROM public.inscripciones i
   WHERE i.id=p_inscripcion_id AND i.jugador_id=v_jugador
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_INSCRIPTION_CHANGED';
  END IF;

  v_payload:=pg_catalog.jsonb_build_object(
    'inscripcion_id',p_inscripcion_id,'estado_nuevo',p_estado_nuevo,
    'revision_esperada',p_revision_esperada,'comentario',v_comentario);
  INSERT INTO private.perf01a_rpc_idempotencia
    (actor_auth_user_id,persona_rol_id,operacion,idempotency_key,payload)
  VALUES(v_actor,p_persona_rol_id,'cambiar_estado_inscripcion',p_idempotency_key,v_payload)
  ON CONFLICT DO NOTHING RETURNING true INTO v_inserted;
  SELECT l.payload,l.respuesta INTO v_saved_payload,v_saved_response
    FROM private.perf01a_rpc_idempotencia l
   WHERE l.actor_auth_user_id=v_actor AND l.persona_rol_id=p_persona_rol_id
     AND l.operacion='cambiar_estado_inscripcion' AND l.idempotency_key=p_idempotency_key
   FOR UPDATE;
  IF NOT FOUND OR v_saved_payload IS DISTINCT FROM v_payload THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_IDEMPOTENCY_KEY_REUSED';
  END IF;
  IF NOT COALESCE(v_inserted,false) THEN
    IF v_saved_response IS NULL THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_IDEMPOTENCY_IN_PROGRESS';
    END IF;
    RETURN v_saved_response;
  END IF;

  IF v_revision IS DISTINCT FROM p_revision_esperada THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_REVISION_CONFLICT';
  END IF;
  IF v_estado_old IS DISTINCT FROM p_estado_nuevo THEN
    IF NOT (
      (p_estado_nuevo='datos_validados'
         AND v_estado_old IN ('pendiente_revision_inicial','devuelta_familia'))
      OR (p_estado_nuevo='ficha_tramitada' AND v_estado_old='lista_para_federar')
    ) THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_STATE_TRANSITION_DENIED';
    END IF;

    IF p_estado_nuevo='ficha_tramitada' THEN
      -- Server-side readiness, not a client assertion. This does not constitute
      -- external federation confirmation; that remains a manual club action.
      SELECT
        EXISTS(SELECT 1 FROM public.requisitos_federativos_inscripcion r
               WHERE r.inscripcion_id=p_inscripcion_id AND r.obligatorio IS TRUE
                 AND NOT (v_nacimiento IS NOT NULL AND
                   v_nacimiento <= (v_dia_local-interval '18 years')::date
                   AND r.codigo='autorizacion_tutor'))
        AND NOT EXISTS(SELECT 1 FROM public.requisitos_federativos_inscripcion r
               WHERE r.inscripcion_id=p_inscripcion_id AND r.obligatorio IS TRUE
                 AND NOT (v_nacimiento IS NOT NULL AND
                   v_nacimiento <= (v_dia_local-interval '18 years')::date
                   AND r.codigo='autorizacion_tutor') AND r.estado <> 'validado')
        INTO v_docs_ok;
      SELECT EXISTS(
        SELECT 1 FROM public.asignaciones_jugador_equipo a
        JOIN public.equipos e ON e.id=a.equipo_id
        WHERE a.inscripcion_id=p_inscripcion_id
          AND e.temporada_id=v_temporada AND e.activo IS TRUE
          AND a.fecha_desde<=pg_catalog.transaction_timestamp()
          AND (a.fecha_hasta IS NULL OR a.fecha_hasta>pg_catalog.transaction_timestamp())
      ) INTO v_team_ok;
      SELECT EXISTS(SELECT 1 FROM public.reconocimientos_medicos m
         WHERE (m.persona_id=v_persona OR m.jugador_id=v_jugador)
           AND m.fecha_reconocimiento<=v_dia_local AND m.fecha_valido_hasta>=v_dia_local)
        INTO v_rrmm_ok;
      SELECT COALESCE(s.apto_para_ficha,false)
        INTO v_econ_ok FROM public.situacion_economica_inscripcion s
       WHERE s.inscripcion_id=p_inscripcion_id LIMIT 1;
      IF NOT (COALESCE(v_docs_ok,false)
        AND COALESCE(v_team_ok,false)
        -- RRMM pertains to match eligibility, not federative ficha.
        AND COALESCE(v_econ_ok,false)) THEN
        RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_FEDERATION_READINESS_BLOCKED';
      END IF;
    END IF;

    -- Preserve chronological order of manual and automatic transitions:
    -- the existing AFTER UPDATE trigger may promote datos_validados further.
    INSERT INTO public.historico_estados_inscripcion
      (inscripcion_id,estado_anterior,estado_nuevo,comentario,cambiado_por)
    VALUES(p_inscripcion_id,v_estado_old,p_estado_nuevo,
      COALESCE(v_comentario,'Cambio de estado desde el club'),v_actor);
    UPDATE public.inscripciones i
       SET estado=p_estado_nuevo,
           observaciones=CASE WHEN p_estado_nuevo='datos_validados' THEN '' ELSE i.observaciones END,
           validada_por=CASE WHEN p_estado_nuevo='datos_validados' THEN v_actor ELSE i.validada_por END,
           fecha_validacion=CASE WHEN p_estado_nuevo='datos_validados'
                THEN pg_catalog.transaction_timestamp() ELSE i.fecha_validacion END,
           perf01a_revision=i.perf01a_revision+1
     WHERE i.id=p_inscripcion_id AND i.perf01a_revision=p_revision_esperada;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_REVISION_CONFLICT';
    END IF;
    SELECT i.estado,i.perf01a_revision INTO v_estado_final,v_revision
      FROM public.inscripciones i WHERE i.id=p_inscripcion_id;
    INSERT INTO public.auditoria
      (entidad,entidad_id,accion,actor_auth_user_id,datos_anteriores,datos_nuevos,metadata)
    VALUES('inscripciones',p_inscripcion_id,'perf01a_cambiar_estado_inscripcion',v_actor,
      pg_catalog.jsonb_build_object('estado',v_estado_old),
      pg_catalog.jsonb_build_object('estado_solicitado',p_estado_nuevo,'estado_final',v_estado_final),
      pg_catalog.jsonb_build_object('revision',v_revision,'persona_rol_id',p_persona_rol_id,
        'idempotency_key',p_idempotency_key));
    v_response:=pg_catalog.jsonb_build_object('cambiado',true,'inscripcion_id',p_inscripcion_id,
      'estado_anterior',v_estado_old,'estado_solicitado',p_estado_nuevo,
      'estado_final',v_estado_final,'revision',v_revision);
  ELSE
    v_response:=pg_catalog.jsonb_build_object('cambiado',false,'inscripcion_id',p_inscripcion_id,
      'estado_anterior',v_estado_old,'estado_solicitado',p_estado_nuevo,
      'estado_final',v_estado_old,'revision',v_revision);
  END IF;

  UPDATE private.perf01a_rpc_idempotencia SET respuesta=v_response
   WHERE actor_auth_user_id=v_actor AND persona_rol_id=p_persona_rol_id
     AND operacion='cambiar_estado_inscripcion' AND idempotency_key=p_idempotency_key;
  RETURN v_response;
END;
$perf01a_estado$;
$v259_ddl_033$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_034_V215_/_INSCRIPTION_STATE_RPC';
      EXECUTE replace($v259_ddl_034$
REVOKE ALL ON FUNCTION public.perf01a_cambiar_estado_inscripcion_v1(uuid,text,bigint,uuid,uuid,text)
  FROM PUBLIC, anon, authenticated, service_role;
$v259_ddl_034$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_035_V219_/_PLAYER_REVISION';
      EXECUTE replace($v259_ddl_035$
ALTER TABLE public.jugadores
  ADD COLUMN perf01a_revision bigint NOT NULL DEFAULT 0,
  ADD CONSTRAINT perf01a_jugador_revision_nonnegative CHECK (perf01a_revision>=0);
$v259_ddl_035$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_036_V219_/_ACTIVITY_RPC';
      EXECUTE replace($v259_ddl_036$
CREATE FUNCTION public.perf01a_cambiar_actividad_jugador_v1(
  p_jugador_id uuid,
  p_activo_nuevo boolean,
  p_revision_esperada bigint,
  p_persona_rol_id uuid,
  p_idempotency_key uuid,
  p_motivo text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $perf01a_actividad$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_dia_local date := (pg_catalog.transaction_timestamp() AT TIME ZONE 'Europe/Madrid')::date;
  v_perfil uuid;
  v_persona_id uuid;
  v_persona_activa boolean;
  v_actual boolean;
  v_revision bigint;
  v_fecha_alta date;
  v_fecha_baja_anterior date;
  v_motivo_anterior text;
  v_motivo text := NULLIF(pg_catalog.btrim(COALESCE(p_motivo,'')), '');
  v_payload jsonb;
  v_guardado_payload jsonb;
  v_guardado_respuesta jsonb;
  v_respuesta jsonb;
  v_insertado boolean := false;
BEGIN
  -- A selected profile is not an authorization credential by itself.
  IF v_actor IS NULL OR p_persona_rol_id IS NULL OR p_jugador_id IS NULL
     OR p_idempotency_key IS NULL OR p_activo_nuevo IS NULL
     OR p_revision_esperada IS NULL OR p_revision_esperada < 0 THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_AUTH_OR_INPUT_INVALID';
  END IF;
  IF pg_catalog.length(COALESCE(v_motivo,'')) > 500 THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_MOTIVO_TOO_LONG';
  END IF;
  SELECT pr.id INTO v_perfil
    FROM public.persona_roles pr
    JOIN public.personas titular ON titular.id=pr.persona_id
    JOIN private.rol_capacidades rc ON rc.rol_id=pr.rol_id
   WHERE pr.id=p_persona_rol_id
     AND pr.activo IS TRUE AND titular.activo IS TRUE
     AND titular.auth_user_id=v_actor
     AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,v_dia_local)
     AND rc.capacidad_codigo='players.manage'
   FOR SHARE OF pr,titular,rc;
  IF v_perfil IS NULL THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_PROFILE_UNAUTHORIZED';
  END IF;

  -- Consistent player-first lock order with the two inscription RPC writers.
  SELECT j.persona_id,j.activo,j.perf01a_revision,j.fecha_alta,
         j.fecha_baja,j.motivo_baja
    INTO v_persona_id,v_actual,v_revision,v_fecha_alta,
         v_fecha_baja_anterior,v_motivo_anterior
    FROM public.jugadores j WHERE j.id=p_jugador_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_PLAYER_UNAVAILABLE';
  END IF;
  SELECT p.activo INTO v_persona_activa
    FROM public.personas p WHERE p.id=v_persona_id FOR SHARE;
  IF p_activo_nuevo IS TRUE AND v_persona_activa IS NOT TRUE THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_PERSON_INACTIVE';
  END IF;
  IF p_activo_nuevo IS FALSE AND v_fecha_alta>v_dia_local THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_DEACTIVATION_BEFORE_START';
  END IF;
  IF p_activo_nuevo IS FALSE THEN
    v_motivo:=COALESCE(v_motivo,'Baja operativa desde panel del club');
  END IF;

  v_payload:=pg_catalog.jsonb_build_object(
    'jugador_id',p_jugador_id,'activo_nuevo',p_activo_nuevo,
    'revision_esperada',p_revision_esperada,'motivo',v_motivo);
  INSERT INTO private.perf01a_rpc_idempotencia
    (actor_auth_user_id,persona_rol_id,operacion,idempotency_key,payload)
  VALUES(v_actor,p_persona_rol_id,'cambiar_actividad_jugador',p_idempotency_key,v_payload)
  ON CONFLICT DO NOTHING RETURNING true INTO v_insertado;
  SELECT l.payload,l.respuesta INTO v_guardado_payload,v_guardado_respuesta
    FROM private.perf01a_rpc_idempotencia l
   WHERE l.actor_auth_user_id=v_actor AND l.persona_rol_id=p_persona_rol_id
     AND l.operacion='cambiar_actividad_jugador' AND l.idempotency_key=p_idempotency_key
   FOR UPDATE;
  IF NOT FOUND OR v_guardado_payload IS DISTINCT FROM v_payload THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_IDEMPOTENCY_KEY_REUSED';
  END IF;
  IF NOT COALESCE(v_insertado,false) THEN
    IF v_guardado_respuesta IS NULL THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_IDEMPOTENCY_IN_PROGRESS';
    END IF;
    RETURN v_guardado_respuesta;
  END IF;
  IF v_revision IS DISTINCT FROM p_revision_esperada THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_REVISION_CONFLICT';
  END IF;

  IF v_actual IS NOT DISTINCT FROM p_activo_nuevo THEN
    v_respuesta:=pg_catalog.jsonb_build_object(
      'cambiado',false,'jugador_id',p_jugador_id,'activo',v_actual,
      'revision',v_revision,'fecha_baja',v_fecha_baja_anterior);
  ELSE
    UPDATE public.jugadores j
       SET activo=p_activo_nuevo,
           fecha_baja=CASE WHEN p_activo_nuevo THEN NULL ELSE v_dia_local END,
           motivo_baja=CASE WHEN p_activo_nuevo THEN NULL ELSE v_motivo END,
           perf01a_revision=j.perf01a_revision+1
     WHERE j.id=p_jugador_id AND j.perf01a_revision=p_revision_esperada
     RETURNING j.perf01a_revision INTO v_revision;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='PERF01A_REVISION_CONFLICT';
    END IF;
    INSERT INTO public.auditoria
      (entidad,entidad_id,accion,actor_auth_user_id,datos_anteriores,datos_nuevos,metadata)
    VALUES('jugadores',p_jugador_id,'perf01a_cambiar_actividad_jugador',v_actor,
      pg_catalog.jsonb_build_object('activo',v_actual,'fecha_baja',v_fecha_baja_anterior),
      pg_catalog.jsonb_build_object('activo',p_activo_nuevo,
        'fecha_baja',CASE WHEN p_activo_nuevo THEN NULL ELSE v_dia_local END),
      pg_catalog.jsonb_build_object('revision',v_revision,'persona_rol_id',p_persona_rol_id,
        'idempotency_key',p_idempotency_key,'motivo',v_motivo));
    v_respuesta:=pg_catalog.jsonb_build_object(
      'cambiado',true,'jugador_id',p_jugador_id,'activo',p_activo_nuevo,
      'revision',v_revision,
      'fecha_baja',CASE WHEN p_activo_nuevo THEN NULL ELSE v_dia_local END);
  END IF;
  UPDATE private.perf01a_rpc_idempotencia SET respuesta=v_respuesta
   WHERE actor_auth_user_id=v_actor AND persona_rol_id=p_persona_rol_id
     AND operacion='cambiar_actividad_jugador' AND idempotency_key=p_idempotency_key;
  RETURN v_respuesta;
END;
$perf01a_actividad$;
$v259_ddl_036$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_STAGE_037_V220_/_DORMANT_ACTIVITY_RPC';
      EXECUTE replace($v259_ddl_037$
REVOKE ALL ON FUNCTION public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)
  FROM PUBLIC, anon, authenticated, service_role;
$v259_ddl_037$,chr(13)||chr(10),chr(10));
      v259_steps_executed:=v259_steps_executed+1;
      v_phase:='V259_CHECK_ALL_112_STAGE_OBJECTS';
      v259_staged_objects := jsonb_build_object(
        'date_columns_timestamptz', (SELECT count(*)=2 FROM information_schema.columns
          WHERE table_schema='public' AND table_name='asignaciones_jugador_equipo'
            AND column_name IN ('fecha_desde','fecha_hasta')
            AND data_type='timestamp with time zone'),
        'btree_gist_installed', EXISTS(SELECT 1 FROM pg_extension WHERE extname='btree_gist'),
        'inscription_revision', EXISTS(SELECT 1 FROM information_schema.columns
          WHERE table_schema='public' AND table_name='inscripciones' AND column_name='perf01a_revision'),
        'player_revision', EXISTS(SELECT 1 FROM information_schema.columns
          WHERE table_schema='public' AND table_name='jugadores' AND column_name='perf01a_revision'),
        'idempotency_table', to_regclass('private.perf01a_rpc_idempotencia') IS NOT NULL,
        'final_state_queue', to_regclass('private.perf01a_final_state_queue') IS NOT NULL,
        'team_rpc', to_regprocedure('public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)') IS NOT NULL,
        'state_rpc', to_regprocedure('public.perf01a_cambiar_estado_inscripcion_v1(uuid,text,bigint,uuid,uuid,text)') IS NOT NULL,
        'activity_rpc', to_regprocedure('public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)') IS NOT NULL,
        'rpc_execute_closed', (
          to_regprocedure('public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)') IS NOT NULL
          AND NOT has_function_privilege('authenticated','public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)','EXECUTE')
          AND NOT has_function_privilege('authenticated','public.perf01a_cambiar_estado_inscripcion_v1(uuid,text,bigint,uuid,uuid,text)','EXECUTE')
          AND NOT has_function_privilege('authenticated','public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)','EXECUTE'))
      );
      v259_stage_ok := v259_steps_executed=v259_steps_planned
        AND (SELECT bool_and(value='true'::jsonb) FROM jsonb_each(v259_staged_objects));
      IF NOT coalesce(v259_stage_ok,false) THEN
        RAISE EXCEPTION 'V259 full 112 stage missing expected DDL objects/privileges';
      END IF;

    v_phase:='V256_PATCH_REGISTRAR_MI_PERFIL_EXACT_V234';
    v256_registrar_orig:=replace(pg_get_functiondef('public.registrar_mi_perfil(text,text,text,date,text,text,text,text)'::regprocedure),chr(13)||chr(10),chr(10));
    IF md5(v256_registrar_orig)<>'0b856e2d10890541504f6c4caebd9ea3' THEN
      RAISE EXCEPTION 'V256 registrar original PG17 hash changed';
    END IF;
    v256_registrar_anchor_count :=
      (length(v256_registrar_orig)-length(replace(v256_registrar_orig,v256_registrar_old,'')))
      /length(v256_registrar_old);
    IF v256_registrar_anchor_count<>1 THEN
      RAISE EXCEPTION 'V256 registrar V234 exact update anchor is not unique';
    END IF;
    v256_registrar_src:=replace(v256_registrar_orig,v256_registrar_old,v256_registrar_new);
    v256_registrar_src:=replace(v256_registrar_src,chr(13)||chr(10),chr(10));
    EXECUTE v256_registrar_src;

    v_phase:='V256_PATCH_SOLICITAR_CORRECCIONES';
    v_corr_src := pg_get_functiondef('public.solicitar_correcciones_inscripcion(uuid,text)'::regprocedure);
    v_corr_patch := replace(replace(v_corr_src,chr(13)||chr(10),chr(10)),chr(13),chr(10));
    v_anchor := '  where i.id=p_inscripcion_id;'||chr(10)||chr(10)||'  if v_jugador is null then';
    v_replacement := '  where i.id=p_inscripcion_id'||chr(10)||'  FOR UPDATE OF i;'||chr(10)||chr(10)||'  if v_jugador is null then';
    v_anchor_count := (length(v_corr_patch)-length(replace(v_corr_patch,v_anchor,''))) / length(v_anchor);
    IF v_anchor_count<>1 THEN RAISE EXCEPTION 'V256 V241 row-lock anchor is not unique'; END IF;
    v_corr_patch:=replace(v_corr_patch,v_anchor,v_replacement);
    v_corr_patch:=replace(v_corr_patch,
       '  v_old_observaciones text;',
       '  v_old_observaciones text;'||chr(10)||'  v238_revision_before bigint;');
    v_corr_patch:=replace(v_corr_patch,
       '    i.observaciones,'||chr(10)||'    i.jugador_id,',
       '    i.observaciones,'||chr(10)||'    i.perf01a_revision,'||chr(10)||'    i.jugador_id,');
    v_corr_patch:=replace(v_corr_patch,
       '    v_old_observaciones,'||chr(10)||'    v_jugador,',
       '    v_old_observaciones,'||chr(10)||'    v238_revision_before,'||chr(10)||'    v_jugador,');
    v_corr_patch:=replace(v_corr_patch,
       '    updated_at=now()'||chr(10)||'  where i.id=p_inscripcion_id;',
       '    updated_at=now(),'||chr(10)||
       '    perf01a_revision=i.perf01a_revision+1'||chr(10)||
       '  where i.id=p_inscripcion_id and i.perf01a_revision=v238_revision_before;'||chr(10)||
       '  if not found then'||chr(10)||
       '    raise exception using errcode=''P0001'', message=''PERF01A_REVISION_CONFLICT'';'||chr(10)||
       '  end if;');
    IF (length(v_corr_patch)-length(replace(v_corr_patch,'  v238_revision_before bigint;','')))
         /length('  v238_revision_before bigint;')<>1
       OR (length(v_corr_patch)-length(replace(v_corr_patch,'    i.perf01a_revision,','')))
         /length('    i.perf01a_revision,')<>1
       OR (length(v_corr_patch)-length(replace(v_corr_patch,'    v238_revision_before,','')))
         /length('    v238_revision_before,')<>1
       OR (length(v_corr_patch)-length(replace(v_corr_patch,'    perf01a_revision=i.perf01a_revision+1','')))
         /length('    perf01a_revision=i.perf01a_revision+1')<>1
       OR position('FOR UPDATE OF i;' in v_corr_patch)=0 THEN
      RAISE EXCEPTION 'V256 corrections patch structural replacement guard failed';
    END IF;
    EXECUTE v_corr_patch;

    v_phase:='V256_APPLY_ACTUALIZAR_JUGADOR_AUTORREPRESENTADO';
    EXECUTE replace($v256_src_01$
CREATE OR REPLACE FUNCTION public.actualizar_jugador_autorrepresentado(p_nombre text, p_primer_apellido text, p_segundo_apellido text, p_fecha_nacimiento date, p_telefono text DEFAULT NULL::text, p_tipo_documento text DEFAULT NULL::text, p_numero_documento text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_auth uuid:=auth.uid();
  v_persona uuid;
  v_jugador uuid;
  v_ins uuid;
  v_old text;
  v_norm text;
  v_owner uuid;
  v_cat uuid;
  v_temp uuid;
  v_old_nombre text;
  v_old_apellido1 text;
  v_old_apellido2 text;
  v_old_birth date;
  v_old_phone text;
  v_old_doc_type text;
  v_old_doc_number text;
  v_sensitive_changed boolean:=false;
begin
  if v_auth is null then
    raise exception 'Es necesario iniciar sesion';
  end if;
  if not private.has_role('jugador') then
    raise exception 'Solo el perfil Jugador puede modificar sus propios datos';
  end if;

  select
    p.id,
    p.nombre,
    p.primer_apellido,
    p.segundo_apellido,
    p.fecha_nacimiento,
    p.telefono
  into
    v_persona,
    v_old_nombre,
    v_old_apellido1,
    v_old_apellido2,
    v_old_birth,
    v_old_phone
  from public.personas p
  where p.auth_user_id=v_auth
    and p.activo=true
  limit 1;

  if v_persona is null then
    raise exception 'No existe Persona vinculada';
  end if;
  if p_fecha_nacimiento is null
     or p_fecha_nacimiento > (current_date - interval '18 years')::date then
    raise exception 'Este flujo solo permite jugadores mayores de edad';
  end if;
  if trim(coalesce(p_nombre,''))=''
     or trim(coalesce(p_primer_apellido,''))='' then
    raise exception 'Nombre y primer apellido son obligatorios';
  end if;

  select j.id
  into v_jugador
  from public.jugadores j
  where j.persona_id=v_persona
    and j.activo=true
  limit 1;

  if v_jugador is null then
    raise exception 'No existe Jugador activo vinculado';
  end if;

  if nullif(trim(coalesce(p_numero_documento,'')),'') is null
     or p_tipo_documento not in ('dni','nie') then
    raise exception 'El DNI o NIE propio es obligatorio';
  end if;
  if not private.documento_espanol_valido(
    p_tipo_documento,
    p_numero_documento
  ) then
    raise exception '% no valido: la letra no corresponde al numero',
      upper(p_tipo_documento);
  end if;

  v_norm:=private.normalizar_documento(p_numero_documento);

  select d.tipo, private.normalizar_documento(d.numero)
  into v_old_doc_type, v_old_doc_number
  from public.documentos_identidad d
  where d.persona_id=v_persona
    and d.activo=true
    and d.es_principal=true
  order by d.created_at desc
  limit 1;

  select d.persona_id
  into v_owner
  from public.documentos_identidad d
  where d.tipo=p_tipo_documento
    and private.normalizar_documento(d.numero)=v_norm
  limit 1;

  if v_owner is not null and v_owner<>v_persona then
    raise exception 'El documento ya pertenece a otra Persona';
  end if;

  v_sensitive_changed :=
       coalesce(trim(v_old_nombre),'')
         is distinct from coalesce(trim(p_nombre),'')
    or coalesce(trim(v_old_apellido1),'')
         is distinct from coalesce(trim(p_primer_apellido),'')
    or coalesce(trim(v_old_apellido2),'')
         is distinct from coalesce(trim(p_segundo_apellido),'')
    or v_old_birth is distinct from p_fecha_nacimiento
    or coalesce(v_old_doc_type,'')
         is distinct from coalesce(p_tipo_documento,'')
    or coalesce(v_old_doc_number,'')
         is distinct from coalesce(v_norm,'');

  update public.personas p
  set
    nombre=trim(p_nombre),
    primer_apellido=trim(p_primer_apellido),
    segundo_apellido=nullif(trim(coalesce(p_segundo_apellido,'')),''),
    fecha_nacimiento=p_fecha_nacimiento,
    telefono=nullif(trim(coalesce(p_telefono,'')),''),
    updated_at=now()
  where p.id=v_persona;

  if coalesce(v_old_doc_type,'') is distinct from coalesce(p_tipo_documento,'')
     or coalesce(v_old_doc_number,'') is distinct from coalesce(v_norm,'') then
    update public.documentos_identidad d
    set es_principal=false
    where d.persona_id=v_persona
      and d.activo=true
      and d.es_principal=true;

    if exists(
      select 1
      from public.documentos_identidad d
      where d.persona_id=v_persona
        and d.tipo=p_tipo_documento
        and private.normalizar_documento(d.numero)=v_norm
    ) then
      update public.documentos_identidad d
      set activo=true,
          es_principal=true
      where d.persona_id=v_persona
        and d.tipo=p_tipo_documento
        and private.normalizar_documento(d.numero)=v_norm;
    else
      insert into public.documentos_identidad(
        persona_id,
        tipo,
        numero,
        es_principal,
        activo
      ) values (
        v_persona,
        p_tipo_documento,
        v_norm,
        true,
        true
      );
    end if;
  end if;

  if v_sensitive_changed then
    select t.id
    into v_temp
    from public.temporadas t
    where t.estado='activa'
    order by t.fecha_inicio desc
    limit 1;

    if v_temp is not null then
      select r.categoria_id
      into v_cat
      from public.reglas_categoria_temporada r
      where r.temporada_id=v_temp
        and r.activo=true
        and extract(year from p_fecha_nacimiento)::int
          between r.anio_nacimiento_desde and r.anio_nacimiento_hasta
      order by r.anio_nacimiento_desde desc
      limit 1;

      select i.id, i.estado
      into v_ins, v_old
      from public.inscripciones i
      where i.jugador_id=v_jugador
        and i.temporada_id=v_temp
      limit 1 FOR UPDATE OF i;

      if v_ins is not null then
        update public.inscripciones i
        set
          categoria_id=coalesce(v_cat,i.categoria_id),
          estado='pendiente_revision_inicial',
          observaciones='Datos identificativos modificados por el jugador adulto. Pendiente de nueva revision.',
          perf01a_revision=i.perf01a_revision+1,
          updated_at=now()
        where i.id=v_ins;
        if not found then
          raise exception using errcode='P0001', message='PERF01A_REVISION_CONFLICT';
        end if;

        insert into public.historico_estados_inscripcion(
          inscripcion_id,
          estado_anterior,
          estado_nuevo,
          comentario,
          cambiado_por
        ) values (
          v_ins,
          v_old,
          'pendiente_revision_inicial',
          'Datos identificativos modificados por el jugador adulto',
          v_auth
        );
      end if;
    end if;
  end if;

  insert into public.auditoria(
    entidad,
    entidad_id,
    accion,
    actor_auth_user_id,
    datos_nuevos
  ) values (
    'jugador',
    v_jugador,
    case
      when v_sensitive_changed then 'modificacion_autorrepresentada_sensible'
      else 'modificacion_contacto_autorrepresentada'
    end,
    v_auth,
    jsonb_build_object(
      'persona_id',v_persona,
      'cambio_sensible',v_sensitive_changed,
      'telefono_anterior',v_old_phone,
      'telefono_nuevo',nullif(trim(coalesce(p_telefono,'')),'')
    )
  );

  return v_jugador;
end;
$function$;
$v256_src_01$,chr(13)||chr(10),chr(10));

    v_phase:='V256_APPLY_RESPONDER_CORRECCIONES_JUGADOR';
    EXECUTE replace($v256_src_02$
CREATE OR REPLACE FUNCTION public.responder_correcciones_jugador(p_nombre text, p_primer_apellido text, p_segundo_apellido text, p_fecha_nacimiento date, p_telefono text DEFAULT NULL::text, p_tipo_documento text DEFAULT NULL::text, p_numero_documento text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_auth uuid:=auth.uid();
  v_persona uuid;
  v_jugador uuid;
  v_ins uuid;
  v_estado_antes text;
  v_estado_actual text;
  v247_revision_after_helper bigint;
  v_temporada uuid;
  v_nombre text;
begin
  if v_auth is null or not private.has_role('jugador') then
    raise exception 'Solo el perfil Jugador puede responder sus correcciones';
  end if;

  select p.id
  into v_persona
  from public.personas p
  where p.auth_user_id=v_auth and p.activo=true
  limit 1;

  select j.id
  into v_jugador
  from public.jugadores j
  where j.persona_id=v_persona and j.activo=true
  limit 1;

  select t.id
  into v_temporada
  from public.temporadas t
  where t.estado='activa'
  order by t.fecha_inicio desc
  limit 1;

  select i.id,i.estado
  into v_ins,v_estado_antes
  from public.inscripciones i
  where i.jugador_id=v_jugador
    and i.temporada_id=v_temporada
  limit 1 FOR UPDATE OF i;

  if v_ins is null then
    raise exception 'No existe una inscripcion activa';
  end if;
  if v_estado_antes <> 'devuelta_familia' then
    raise exception 'No hay una solicitud de correcciones activa';
  end if;

  perform public.actualizar_jugador_autorrepresentado(
    p_nombre,
    p_primer_apellido,
    p_segundo_apellido,
    p_fecha_nacimiento,
    p_telefono,
    p_tipo_documento,
    p_numero_documento
  );

  select i.estado,i.perf01a_revision
    into v_estado_actual,v247_revision_after_helper
  from public.inscripciones i where i.id=v_ins FOR UPDATE OF i;
  if v_estado_actual is null or v247_revision_after_helper is null then
    raise exception using errcode='P0001', message='PERF01A_MISSING_INSCRIPTION';
  end if;

  -- A sensitive change already transitioned the inscription in the nested
  -- helper. Preserve that single transition, its history and its revision.
  -- Contact-only corrections did not transition it and require one update.
  if v_estado_actual is distinct from 'pendiente_revision_inicial' then
    update public.inscripciones i
    set estado='pendiente_revision_inicial',
        observaciones='Correcciones respondidas por el jugador. Pendiente de revision por el club.',
        perf01a_revision=i.perf01a_revision+1,
        updated_at=now()
    where i.id=v_ins and i.perf01a_revision=v247_revision_after_helper;
    if not found then
      raise exception using errcode='P0001', message='PERF01A_REVISION_CONFLICT';
    end if;

    insert into public.historico_estados_inscripcion(
      inscripcion_id,estado_anterior,estado_nuevo,comentario,cambiado_por
    ) values (
      v_ins,
      v_estado_actual,
      'pendiente_revision_inicial',
      'Correcciones respondidas por el jugador adulto',
      v_auth
    );
  end if;

  select concat_ws(' ',p.nombre,p.primer_apellido,p.segundo_apellido)
  into v_nombre
  from public.personas p
  where p.id=v_persona;

  insert into public.notificaciones_salida(
    tipo,jugador_id,destinatario_tipo,destinatario_persona_id,
    destinatario_email,asunto,cuerpo
  )
  select distinct on (p.id)
    'correcciones_respondidas',
    v_jugador,
    case when r.codigo='administrador' then 'administrador' else 'club' end,
    p.id,
    p.email_contacto,
    'Correcciones respondidas - C.D. Los Yebenes San Bruno',
    v_nombre||' ha respondido la solicitud de correcciones. La ficha vuelve a estar pendiente de revision por el club.'
  from public.personas p
  join public.persona_roles pr on pr.persona_id=p.id and pr.activo=true
  join public.roles r on r.id=pr.rol_id and r.codigo in ('club','administrador')
  where p.activo=true
    and nullif(trim(coalesce(p.email_contacto,'')),'') is not null
    and (pr.fecha_desde is null or pr.fecha_desde<=current_date)
    and (pr.fecha_hasta is null or pr.fecha_hasta>=current_date)
  order by p.id, case when r.codigo='club' then 0 else 1 end;

  insert into public.auditoria(
    entidad,entidad_id,accion,actor_auth_user_id,datos_nuevos
  ) values (
    'inscripcion',v_ins,'correcciones_respondidas_jugador',v_auth,
    jsonb_build_object('jugador_id',v_jugador,'estado_anterior',v_estado_antes)
  );

  return v_jugador;
end;
$function$;
$v256_src_02$,chr(13)||chr(10),chr(10));

    v_phase:='V256_APPLY_ACTUALIZAR_MENOR_REPRESENTADO';
    EXECUTE replace($v256_src_03$
CREATE OR REPLACE FUNCTION public.actualizar_menor_representado(p_jugador_id uuid, p_nombre text, p_primer_apellido text, p_segundo_apellido text, p_fecha_nacimiento date, p_tipo_documento text DEFAULT NULL::text, p_numero_documento text DEFAULT NULL::text, p_email_jugador text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_auth uuid:=auth.uid();
  v_tutor uuid;
  v_persona uuid;
  v_ins uuid;
  v_old text;
  v_norm text;
  v_owner uuid;
  v_email text:=nullif(lower(trim(coalesce(p_email_jugador,''))),'');
  v_name text;
  v_tutor_email text;
  v_authz uuid;
  v_age integer;
  v_existing_doc uuid;
begin
  if v_auth is null or not private.has_role('tutor') then
    raise exception 'Solo Tutor/Familia puede modificar menores representados';
  end if;

  select p.id into v_tutor
  from public.personas p
  where p.auth_user_id=v_auth
  limit 1;

  select j.persona_id into v_persona
  from public.jugadores j
  join public.representaciones_jugador r on r.jugador_id=j.id
  where j.id=p_jugador_id
    and r.representante_persona_id=v_tutor
    and r.fecha_desde<=current_date
    and (r.fecha_hasta is null or r.fecha_hasta>=current_date)
  order by r.fecha_desde desc
  limit 1;
  if v_persona is null then raise exception 'No representas actualmente a este jugador'; end if;

  if p_fecha_nacimiento is null or p_fecha_nacimiento <= (current_date - interval '18 years')::date then
    raise exception 'El jugador ya no puede editarse como menor representado';
  end if;
  v_age:=extract(year from age(current_date,p_fecha_nacimiento));

  if v_age>=16 and v_email is null then
    raise exception 'A partir de los 16 anos es obligatorio informar un correo propio del jugador';
  end if;

  select d.id into v_existing_doc
  from public.documentos_identidad d
  where d.persona_id=v_persona and d.activo=true and d.es_principal=true
  order by d.created_at desc
  limit 1;

  if v_age>=14 and v_existing_doc is null and nullif(trim(coalesce(p_numero_documento,'')),'') is null then
    raise exception 'A partir de los 14 anos es obligatorio informar el DNI o NIE propio del jugador';
  end if;
  if v_age>=14 and nullif(trim(coalesce(p_numero_documento,'')),'') is not null and p_tipo_documento not in ('dni','nie') then
    raise exception 'A partir de los 14 anos el documento propio debe ser DNI o NIE';
  end if;
  if nullif(trim(coalesce(p_numero_documento,'')),'') is not null
     and p_tipo_documento in ('dni','nie')
     and not private.documento_espanol_valido(p_tipo_documento,p_numero_documento) then
    raise exception '% no valido: la letra no corresponde al numero', upper(p_tipo_documento);
  end if;

  if v_email is not null and exists(
    select 1 from public.personas p
    where lower(trim(coalesce(p.email_contacto,'')))=v_email
      and p.id<>v_persona
  ) then
    raise exception 'Ese correo ya pertenece a otra Persona';
  end if;

  update public.personas p
  set nombre=trim(p_nombre),
      primer_apellido=trim(p_primer_apellido),
      segundo_apellido=nullif(trim(coalesce(p_segundo_apellido,'')),''),
      fecha_nacimiento=p_fecha_nacimiento,
      email_contacto=v_email,
      updated_at=now()
  where p.id=v_persona;

  if nullif(trim(coalesce(p_numero_documento,'')),'') is not null then
    if p_tipo_documento not in ('dni','nie','pasaporte','otro') then raise exception 'Tipo de documento no valido'; end if;
    v_norm:=private.normalizar_documento(p_numero_documento);
    select d.persona_id into v_owner
    from public.documentos_identidad d
    where d.tipo=p_tipo_documento
      and private.normalizar_documento(d.numero)=v_norm
    limit 1;
    if v_owner is not null and v_owner<>v_persona then raise exception 'El documento ya pertenece a otra persona'; end if;

    update public.documentos_identidad d
    set es_principal=false
    where d.persona_id=v_persona and d.activo=true and d.es_principal=true;

    if exists(
      select 1 from public.documentos_identidad d
      where d.persona_id=v_persona
        and d.tipo=p_tipo_documento
        and private.normalizar_documento(d.numero)=v_norm
    ) then
      update public.documentos_identidad d
      set activo=true,es_principal=true
      where d.persona_id=v_persona
        and d.tipo=p_tipo_documento
        and private.normalizar_documento(d.numero)=v_norm;
    else
      insert into public.documentos_identidad(persona_id,tipo,numero,es_principal,activo)
      values(v_persona,p_tipo_documento,v_norm,true,true);
    end if;
  end if;

  select i.id,i.estado into v_ins,v_old
  from public.inscripciones i
  join public.temporadas t on t.id=i.temporada_id
  where i.jugador_id=p_jugador_id and t.estado='activa'
  limit 1 FOR UPDATE OF i;
  if v_ins is null then raise exception 'No existe una inscripcion en la temporada activa'; end if;

  -- Revision atomica por cada modificacion recibida, con la fila bloqueada.
  update public.inscripciones i
  set estado='pendiente_revision_inicial',
      observaciones='Datos modificados por la familia. Pendiente de nueva revision.',
      perf01a_revision=i.perf01a_revision+1,
      updated_at=now()
  where i.id=v_ins;
  if not found then
    raise exception using errcode='P0001', message='PERF01A_REVISION_CONFLICT';
  end if;

  -- No escribir transiciones historicas de un estado a si mismo.
  if v_old is distinct from 'pendiente_revision_inicial' then
    insert into public.historico_estados_inscripcion(inscripcion_id,estado_anterior,estado_nuevo,comentario,cambiado_por)
    values(v_ins,v_old,'pendiente_revision_inicial','Datos modificados por el tutor',v_auth);
  end if;

  select concat_ws(' ',p.nombre,p.primer_apellido,p.segundo_apellido),tp.email_contacto
  into v_name,v_tutor_email
  from public.personas p
  left join public.personas tp on tp.id=v_tutor
  where p.id=v_persona;

  select a.id into v_authz
  from public.autorizaciones_menor a
  where a.persona_menor_id=v_persona
    and a.tipo='entrenador_menor'
    and a.estado='pendiente_email'
  order by a.solicitada_at desc
  limit 1;

  if v_authz is not null and v_email is not null then
    update public.autorizaciones_menor a
    set estado='pendiente',updated_at=now(),actualizado_por=v_auth
    where a.id=v_authz;
    if nullif(trim(coalesce(v_tutor_email,'')),'') is not null then
      insert into public.notificaciones_salida(tipo,destinatario_tipo,destinatario_persona_id,destinatario_email,asunto,cuerpo)
      values(
        'autorizacion_entrenador_menor','tutor',v_tutor,v_tutor_email,
        'Autorizacion necesaria para entrenador menor - C.D. Los Yebenes San Bruno',
        'El club solicita tu autorizacion para que '||v_name||' pueda desempenar funciones de entrenador siendo menor de edad. Accede a la plataforma con tu perfil Tutor/Familia para aceptar o rechazar la autorizacion.'
      );
    end if;
  end if;

  insert into public.auditoria(entidad,entidad_id,accion,actor_auth_user_id,datos_nuevos)
  values('jugador',p_jugador_id,'modificacion_por_tutor',v_auth,
    jsonb_build_object('persona_id',v_persona,'email_jugador',v_email));

  return p_jugador_id;
end;
$function$;
$v256_src_03$,chr(13)||chr(10),chr(10));

    v_phase:='V256_APPLY_RESPONDER_CORRECCIONES_MENOR';
    EXECUTE replace($v256_src_04$
CREATE OR REPLACE FUNCTION public.responder_correcciones_menor(p_jugador_id uuid, p_nombre text, p_primer_apellido text, p_segundo_apellido text, p_fecha_nacimiento date, p_tipo_documento text DEFAULT NULL::text, p_numero_documento text DEFAULT NULL::text, p_email_jugador text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_auth uuid:=auth.uid();
  v_tutor uuid;
  v_ins uuid;
  v_estado_antes text;
  v_estado_actual text;
  v251_revision_after_helper bigint;
  v_nombre text;
begin
  if v_auth is null or not private.has_role('tutor') then
    raise exception 'Solo Tutor/Familia puede responder correcciones';
  end if;

  select p.id into v_tutor
  from public.personas p
  where p.auth_user_id=v_auth and p.activo=true
  limit 1;

  if not exists(
    select 1
    from public.representaciones_jugador r
    where r.jugador_id=p_jugador_id
      and r.representante_persona_id=v_tutor
      and r.fecha_desde<=current_date
      and (r.fecha_hasta is null or r.fecha_hasta>=current_date)
  ) then
    raise exception 'No representas actualmente a este jugador';
  end if;

  select i.id,i.estado
  into v_ins,v_estado_antes
  from public.inscripciones i
  join public.temporadas t on t.id=i.temporada_id
  where i.jugador_id=p_jugador_id
    and t.estado='activa'
  limit 1 FOR UPDATE OF i;

  if v_ins is null then
    raise exception 'No existe una inscripcion activa';
  end if;
  if v_estado_antes <> 'devuelta_familia' then
    raise exception 'No hay una solicitud de correcciones activa';
  end if;

  perform public.actualizar_menor_representado(
    p_jugador_id,
    p_nombre,
    p_primer_apellido,
    p_segundo_apellido,
    p_fecha_nacimiento,
    p_tipo_documento,
    p_numero_documento,
    p_email_jugador
  );

  select i.estado,i.perf01a_revision into v_estado_actual,v251_revision_after_helper
  from public.inscripciones i where i.id=v_ins FOR UPDATE OF i;
  if v_estado_actual is null or v251_revision_after_helper is null then
    raise exception using errcode='P0001', message='PERF01A_MISSING_INSCRIPTION';
  end if;

  -- El helper ya realizo la transicion; no duplicar actualizacion ni historico.
  -- Rama defensiva: si no la hizo, aplicar una sola revision e historico.
  if v_estado_actual is distinct from 'pendiente_revision_inicial' then
    update public.inscripciones i
    set estado='pendiente_revision_inicial',
        observaciones='Correcciones respondidas por la familia. Pendiente de revision por el club.',
        perf01a_revision=i.perf01a_revision+1,
        updated_at=now()
    where i.id=v_ins and i.perf01a_revision=v251_revision_after_helper;
    if not found then
      raise exception using errcode='P0001', message='PERF01A_REVISION_CONFLICT';
    end if;

    insert into public.historico_estados_inscripcion(
      inscripcion_id,estado_anterior,estado_nuevo,comentario,cambiado_por
    ) values (
      v_ins,
      v_estado_actual,
      'pendiente_revision_inicial',
      'Correcciones respondidas por la familia',
      v_auth
    );
  end if;

  select concat_ws(' ',p.nombre,p.primer_apellido,p.segundo_apellido)
  into v_nombre
  from public.jugadores j
  join public.personas p on p.id=j.persona_id
  where j.id=p_jugador_id;

  insert into public.notificaciones_salida(
    tipo,jugador_id,destinatario_tipo,destinatario_persona_id,
    destinatario_email,asunto,cuerpo
  )
  select distinct on (p.id)
    'correcciones_respondidas',
    p_jugador_id,
    case when r.codigo='administrador' then 'administrador' else 'club' end,
    p.id,
    p.email_contacto,
    'Correcciones respondidas - C.D. Los Yebenes San Bruno',
    'La familia ha respondido la solicitud de correcciones de '||v_nombre||'. La ficha vuelve a estar pendiente de revision por el club.'
  from public.personas p
  join public.persona_roles pr on pr.persona_id=p.id and pr.activo=true
  join public.roles r on r.id=pr.rol_id and r.codigo in ('club','administrador')
  where p.activo=true
    and nullif(trim(coalesce(p.email_contacto,'')),'') is not null
    and (pr.fecha_desde is null or pr.fecha_desde<=current_date)
    and (pr.fecha_hasta is null or pr.fecha_hasta>=current_date)
  order by p.id, case when r.codigo='club' then 0 else 1 end;

  insert into public.auditoria(
    entidad,entidad_id,accion,actor_auth_user_id,datos_nuevos
  ) values (
    'inscripcion',v_ins,'correcciones_respondidas_familia',v_auth,
    jsonb_build_object('jugador_id',p_jugador_id,'estado_anterior',v_estado_antes)
  );

  return p_jugador_id;
end;
$function$;
$v256_src_04$,chr(13)||chr(10),chr(10));
    v_phase:='V256_PATCH_PRIVATE_RECALC_EXACT_V253';
    v256_recalc_orig:=replace(pg_get_functiondef('private.recalcular_estado_inscripcion(uuid)'::regprocedure),chr(13)||chr(10),chr(10));
    IF md5(v256_recalc_orig)<>'facdab04f4b7e62923d7d29f73143c09' THEN
      RAISE EXCEPTION 'V256 private recalc original PG17 hash changed';
    END IF;
    v256_recalc_select_count :=
      (length(v256_recalc_orig)-length(replace(v256_recalc_orig,
        $v253_select_old$   where i.id=p_inscripcion_id;$v253_select_old$,'')))
      /length($v253_select_old$   where i.id=p_inscripcion_id;$v253_select_old$);
    v256_recalc_update_count :=
      (length(v256_recalc_orig)-length(replace(v256_recalc_orig,
        $v253_update_old$    update public.inscripciones set estado=v_target,updated_at=now() where id=p_inscripcion_id;$v253_update_old$,'')))
      /length($v253_update_old$    update public.inscripciones set estado=v_target,updated_at=now() where id=p_inscripcion_id;$v253_update_old$);
    IF v256_recalc_select_count<>1 OR v256_recalc_update_count<>1 THEN
      RAISE EXCEPTION 'V256 V253 private recalc exact anchors not unique';
    END IF;
    v256_recalc_src:=replace(
      replace(v256_recalc_orig,
        $v253_select_old$   where i.id=p_inscripcion_id;$v253_select_old$,
        $v253_select_new$   where i.id=p_inscripcion_id
   for update of i;$v253_select_new$),
      $v253_update_old$    update public.inscripciones set estado=v_target,updated_at=now() where id=p_inscripcion_id;$v253_update_old$,
      $v253_update_new$    update public.inscripciones
       set estado=v_target,
           updated_at=now(),
           perf01a_revision=coalesce(perf01a_revision,0)+1
     where id=p_inscripcion_id and estado is distinct from v_target;$v253_update_new$);
    -- Canonicalize LF after all V253 replacements, including SQL literals from PowerShell.
    v256_recalc_src:=replace(v256_recalc_src,chr(13)||chr(10),chr(10));
    IF v256_recalc_src=v256_recalc_orig
      OR position('for update of i;' in v256_recalc_src)=0
      OR position('perf01a_revision=coalesce(perf01a_revision,0)+1' in v256_recalc_src)=0 THEN
      RAISE EXCEPTION 'V256 V253 private recalc patch structural guard failed';
    END IF;
    EXECUTE v256_recalc_src;

      v_phase:='V270_CHECK_SEVEN_PATCH_BODIES_LF_ONLY';
      SELECT coalesce(bool_and(position(chr(13) IN p.prosrc)=0),false)
        INTO v270_seven_patch_lf_only
      FROM (VALUES
        ('private.recalcular_estado_inscripcion(uuid)'::text),
        ('public.solicitar_correcciones_inscripcion(uuid,text)'::text),
        ('public.registrar_mi_perfil(text,text,text,date,text,text,text,text)'::text),
        ('public.responder_correcciones_jugador(text,text,text,date,text,text,text)'::text),
        ('public.responder_correcciones_menor(uuid,text,text,text,date,text,text,text)'::text),
        ('public.actualizar_menor_representado(uuid,text,text,text,date,text,text,text)'::text),
        ('public.actualizar_jugador_autorrepresentado(text,text,text,date,text,text,text)'::text)
      ) t(sig)
      JOIN pg_proc p ON p.oid=to_regprocedure(t.sig);
      IF NOT coalesce(v270_seven_patch_lf_only,false) THEN
        RAISE EXCEPTION 'V270 repaired function bodies still contain carriage returns';
      END IF;
      v_phase:='V270_VALIDATE_ALL_SEVEN_LF_CANONICAL_PATCH_HASHES';
      WITH targets(sig,original_md5,patch_md5) AS (VALUES
         ('public.registrar_mi_perfil(text,text,text,date,text,text,text,text)'::text,'0b856e2d10890541504f6c4caebd9ea3'::text,'2cdeb9655fe74c506ca0368658263bae'::text),
      ('public.solicitar_correcciones_inscripcion(uuid,text)'::text,'ba74c26500b54143707a8107a3fa815e'::text,'d7eae03a16875401269e88c26c870357'::text),
      ('public.actualizar_jugador_autorrepresentado(text,text,text,date,text,text,text)'::text,'db6507c3e7a8e4f2c152970f389ce2d4'::text,'0a3897822e3ae865e6edf5f7aafe193e'::text),
      ('public.responder_correcciones_jugador(text,text,text,date,text,text,text)'::text,'25ed924ee8a8d59efd8964b848e6e67e'::text,'b3cb70bbab37c59ee34a8ee81023cd33'::text),
      ('public.actualizar_menor_representado(uuid,text,text,text,date,text,text,text)'::text,'675f9a7a63f9d8dc3c631db50f300964'::text,'be116f16f13f080fd413357676868b99'::text),
      ('public.responder_correcciones_menor(uuid,text,text,text,date,text,text,text)'::text,'36a0750de32165c656a7e8ac081ee0c3'::text,'7684f5e290425c4771e47ded2d92a643'::text),
      ('private.recalcular_estado_inscripcion(uuid)'::text,'facdab04f4b7e62923d7d29f73143c09'::text,'891989ab9b2aed9e2a509ffe23f3b4cd'::text)
      ) SELECT jsonb_object_agg(sig,md5(replace(pg_get_functiondef(to_regprocedure(sig)),chr(13)||chr(10),chr(10))))
        INTO v_patched_hashes FROM targets;
      v_all_hashes := (SELECT bool_and((v_patched_hashes->>t.sig)=t.patch_md5)
         FROM (VALUES ('public.registrar_mi_perfil(text,text,text,date,text,text,text,text)'::text,'2cdeb9655fe74c506ca0368658263bae'::text),('public.solicitar_correcciones_inscripcion(uuid,text)'::text,'d7eae03a16875401269e88c26c870357'::text),('public.actualizar_jugador_autorrepresentado(text,text,text,date,text,text,text)'::text,'0a3897822e3ae865e6edf5f7aafe193e'::text),('public.responder_correcciones_jugador(text,text,text,date,text,text,text)'::text,'b3cb70bbab37c59ee34a8ee81023cd33'::text),('public.actualizar_menor_representado(uuid,text,text,text,date,text,text,text)'::text,'be116f16f13f080fd413357676868b99'::text),('public.responder_correcciones_menor(uuid,text,text,text,date,text,text,text)'::text,'7684f5e290425c4771e47ded2d92a643'::text),('private.recalcular_estado_inscripcion(uuid)'::text,'891989ab9b2aed9e2a509ffe23f3b4cd'::text)) t(sig,patch_md5));
      IF NOT coalesce(v_all_hashes,false) THEN
        RAISE EXCEPTION 'V270 LF-canonical patch hash differs from exactly reconstructed validated repair source';
      END IF;
      SELECT EXISTS(SELECT 1 FROM information_schema.columns
        WHERE table_schema='public' AND table_name='jugadores' AND column_name='perf01a_revision')
         AND EXISTS(SELECT 1 FROM information_schema.columns
        WHERE table_schema='public' AND table_name='inscripciones' AND column_name='perf01a_revision')
        INTO v_rev_columns;
      IF NOT v_rev_columns THEN RAISE EXCEPTION 'V256 revision columns not both available'; END IF;
       -- TEST: do not cut existing ACL; 112 RPCs remain EXECUTE-revoked until frontend integration.
       v_compiled:=v270_seven_patch_lf_only AND v259_stage_ok AND v_all_hashes AND v_rev_columns;
       IF NOT v_compiled THEN RAISE EXCEPTION 'TEST_112 compilation incomplete'; END IF;

  -- Preserve the number of existing player/team assignment records.
  IF (SELECT count(*) FROM public.asignaciones_jugador_equipo) <> v259_assignments_count THEN
    RAISE EXCEPTION 'TEST_112_ASSIGNMENT_COUNT_CHANGED';
  END IF;
  -- Persisted-state validation INSIDE the atomic DO, before PostgreSQL commits it.
  v_phase:='V274_FINAL_ATOMIC_POSTCHECK';
  IF NOT (v_guard AND v_compiled AND v_all_hashes AND v_rev_columns
           AND v259_steps_executed=37 AND v270_seven_patch_lf_only)
     OR to_regclass('private.perf01a_rpc_idempotencia') IS NULL
     OR to_regclass('private.perf01a_final_state_queue') IS NULL
     OR to_regprocedure('public.perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)') IS NULL
     OR to_regprocedure('public.perf01a_cambiar_estado_inscripcion_v1(uuid,text,bigint,uuid,uuid,text)') IS NULL
     OR to_regprocedure('public.perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname='btree_gist')
     OR (SELECT count(*) FROM information_schema.columns WHERE table_schema='public'
         AND table_name='asignaciones_jugador_equipo'
         AND column_name IN ('fecha_desde','fecha_hasta')
         AND data_type='timestamp with time zone') <> 2
   THEN RAISE EXCEPTION 'TEST_112 atomic postcheck failed in phase %',v_phase; END IF;
  IF current_user <> 'postgres' OR current_database()<>'postgres' THEN
    RAISE EXCEPTION 'V274 role/database drift before commit';
  END IF;
  PERFORM set_config('perf01a.v274_result',jsonb_build_object(
       'revision','PERF01A_112_TEST_CANDIDATE',
       'status','PASS_POSTCHECK_ONLY_IF_EXECUTED_AND_COMMITTED',
       'steps',v259_steps_executed,
       'seven_repaired_functions',v_all_hashes,
       'existing_supabase_acl_preserved',true,
       'records_preserved_by_design',true,
       'http_jwt_tested',false
     )::text,false);
END;
$perf01a_v274_do$;
SELECT current_setting('perf01a.v274_result',true)::jsonb AS "PERF01A_B3_V274_SINGLE_RESULT";
