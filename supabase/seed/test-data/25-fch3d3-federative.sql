-- FCH-3D.3 synthetic federation coverage, COMPLETO scenario only.
-- Uses two existing TEST-S inscriptions tied to permanent TEST-ACCESS family users.
-- No real player, TEST-BASE record or Auth identity is created or modified.
begin;
create temporary table fch3d3_targets on commit drop as
select a.key, i.id as inscripcion_id,
       row_number() over(partition by a.key order by i.id) as seq
from private.test_access_identities a
join public.representaciones_jugador r on r.representante_persona_id=a.persona_id
  and r.fecha_hasta is null
join public.inscripciones i on i.jugador_id=r.jugador_id
join private.test_dataset_entities own on own.dataset_id='TEST-S'
  and own.table_name='inscripciones' and own.entity_id=i.id
where a.key in ('tutor_family_1','tutor_family_2');

do $$ begin
  if (select count(*) from fch3d3_targets where seq=1)<>2 then
    raise exception 'FCH3D3: expected two independent synthetic family inscriptions';
  end if;
  if (select count(distinct inscripcion_id) from fch3d3_targets where seq=1)<>2 then
    raise exception 'FCH3D3: family cases must belong to distinct inscriptions';
  end if;
end $$;

with cases(case_key,owner_key,codigo,requiere_archivo,estado) as (values
  ('family1_file','tutor_family_1','FCH3D3_FILE',true,'pendiente'),
  ('family2_file','tutor_family_2','FCH3D3_FILE',true,'pendiente'),
  ('family1_race','tutor_family_1','FCH3D3_RACE',true,'pendiente'),
  ('family1_missing','tutor_family_1','FCH3D3_MISSING',true,'pendiente'),
  ('family1_step','tutor_family_1','FCH3D3_STEP',false,'declarado_realizado')
)
insert into public.requisitos_federativos_inscripcion
 (id,inscripcion_id,codigo,nombre,obligatorio,requiere_archivo,estado)
select private.test_uuid('fch3d3:req:'||c.case_key),t.inscripcion_id,c.codigo,
       'FCH3D3 TEST-S '||c.case_key,true,c.requiere_archivo,c.estado
from cases c join fch3d3_targets t on t.key=c.owner_key and t.seq=1;

-- identidad_rffm is already created by the inscription trigger; reuse it
-- instead of inserting a duplicate (inscripcion_id,codigo) and breaking RESET.
update public.requisitos_federativos_inscripcion r
set nombre='FCH3D3 TEST-S family1_identity',estado='pendiente'
from fch3d3_targets t
where t.key='tutor_family_1' and t.seq=1
  and r.inscripcion_id=t.inscripcion_id and r.codigo='identidad_rffm';

insert into private.test_dataset_entities(dataset_id,table_name,entity_id,created_at)
select 'TEST-S','requisitos_federativos_inscripcion',r.id,now()
from public.requisitos_federativos_inscripcion r
where r.nombre like 'FCH3D3 TEST-S %'
on conflict do nothing;

do $$ begin
 if (select count(*) from private.test_dataset_entities
     where dataset_id='TEST-S' and table_name='requisitos_federativos_inscripcion'
     and entity_id in (select id from public.requisitos_federativos_inscripcion where nombre like 'FCH3D3 TEST-S %'))<>6
 then raise exception 'FCH3D3: fixture registration incomplete'; end if;
end $$;
commit;
