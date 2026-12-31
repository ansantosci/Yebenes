-- TEST-S v1.2 BASELINE: deterministic synthetic dataset.
-- Modality-sized rosters: F11=20, F7=12, F5=8; protected TEST-ACCESS identities are preserved.
begin;
insert into private.test_datasets(id,version,scenario,metadata) values('TEST-S','1.2','BASELINE','{"purpose":"small reproducible functional dataset"}')
on conflict(id) do update set version=excluded.version,scenario=excluded.scenario,loaded_at=now(),metadata=excluded.metadata;

-- Team schedules: deterministic and deliberately varied.
insert into public.horarios_equipo(id,equipo_id,dia_semana,hora_inicio,hora_fin,activo)
select private.test_uuid('schedule:'||e.codigo), e.id, 2 + (row_number() over(order by e.codigo)::int % 3),
       time '18:00' + ((row_number() over(order by e.codigo)::int % 3) * interval '30 minutes'),
       time '19:30' + ((row_number() over(order by e.codigo)::int % 3) * interval '30 minutes'), true
from public.equipos e join public.temporadas t on t.id=e.temporada_id where t.estado='activa'
on conflict(id) do update set dia_semana=excluded.dia_semana,hora_inicio=excluded.hora_inicio,hora_fin=excluded.hora_fin,activo=true;
insert into private.test_dataset_entities select 'TEST-S','horarios_equipo',private.test_uuid('schedule:'||e.codigo),now() from public.equipos e join public.temporadas t on t.id=e.temporada_id where t.estado='activa' on conflict do nothing;

-- Economic configuration is shared TEST-BASE/master state. Reuse the existing row per season/team
-- instead of creating a TEST-S-owned duplicate. RESET must never delete these rows.
insert into public.configuracion_economica_equipo(id,temporada_id,equipo_id,importe_inscripcion,admite_fraccionamiento,requiere_pago_ficha,observaciones)
select private.test_uuid('econ-config:'||e.codigo),e.temporada_id,e.id,120 + (row_number() over(order by e.codigo)%4)*30,true,true,'TEST-S v1'
from public.equipos e join public.temporadas t on t.id=e.temporada_id where t.estado='activa'
on conflict(temporada_id,equipo_id) do update
set importe_inscripcion=excluded.importe_inscripcion,
    admite_fraccionamiento=excluded.admite_fraccionamiento,
    requiere_pago_ficha=excluded.requiere_pago_ficha,
    observaciones='TEST-S v1';

-- 23 tutor Personas, one family per team.
-- TEST-S baseline models pre-127 (grandfathered) synthetic Personas. The explicit
-- false is confined to this deterministic TEST-S fixture, never to Auth signup or
-- the database default (which stays true for new real Persons).
with teams as (select e.*, row_number() over(order by e.codigo) n from public.equipos e join public.temporadas t on t.id=e.temporada_id where t.estado='activa')
insert into public.personas(id,nombre,primer_apellido,segundo_apellido,fecha_nacimiento,email_contacto,telefono,activo,identidad_verificacion_requerida)
select private.test_uuid('tutor:'||codigo),'Tutor TEST', 'Familia '||lpad(n::text,2,'0'), null,date '1985-01-01' + n::int,
       'tutor'||lpad(n::text,2,'0')||'@test.invalid','600'||lpad(n::text,6,'0'),true,false from teams
on conflict(id) do update set email_contacto=excluded.email_contacto,activo=true;
insert into private.test_dataset_entities select 'TEST-S','personas',private.test_uuid('tutor:'||e.codigo),now() from public.equipos e join public.temporadas t on t.id=e.temporada_id where t.estado='activa' on conflict do nothing;

-- Functional tutor identities must be complete enough to exercise real family flows.
with teams as (select e.codigo,row_number() over(order by e.codigo) n from public.equipos e join public.temporadas t on t.id=e.temporada_id where t.estado='activa'), docs as (
  select codigo,72000000+n::int dni_number from teams
)
insert into public.documentos_identidad(id,persona_id,tipo,numero,pais_emisor,es_principal,fecha_desde,activo)
select private.test_uuid('doc:tutor:'||codigo),private.test_uuid('tutor:'||codigo),'dni',
       lpad(dni_number::text,8,'0')||substring('TRWAGMYFPDXBNJZSQVHLCKE' from (dni_number%23)+1 for 1),
       'ES',true,date '2026-07-01',true
from docs
on conflict(id) do update set numero=excluded.numero,es_principal=true,fecha_hasta=null,activo=true;
insert into private.test_dataset_entities
select 'TEST-S','documentos_identidad',private.test_uuid('doc:tutor:'||e.codigo),now()
from public.equipos e join public.temporadas t on t.id=e.temporada_id where t.estado='activa' on conflict do nothing;

-- Player Personas sized by team modality (F11=20, F7=12, F5=8), with age derived from category rules.
with teams as (
 select e.*,c.codigo cat_codigo,coalesce(r.anio_nacimiento_hasta,2000) birth_year,row_number() over(order by e.codigo) team_n
 from public.equipos e join public.temporadas t on t.id=e.temporada_id join public.categorias c on c.id=e.categoria_id
 left join public.reglas_categoria_temporada r on r.temporada_id=e.temporada_id and r.categoria_id=e.categoria_id and r.activo
 where t.estado='activa'
), p as (select teams.*,g from teams cross join lateral generate_series(1,case teams.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g)
insert into public.personas(id,nombre,primer_apellido,segundo_apellido,fecha_nacimiento,email_contacto,activo,identidad_verificacion_requerida)
select private.test_uuid('player:'||codigo||':'||g), 'Jugador TEST', codigo||' '||lpad(g::text,2,'0'), null,
       make_date(birth_year, case when g=1 then 3 else 9 end, case when g=1 then 10 else 20 end),
       lower(codigo)||'-'||g||'@test.invalid',true,false from p
on conflict(id) do update set fecha_nacimiento=excluded.fecha_nacimiento,email_contacto=excluded.email_contacto,activo=true;
insert into private.test_dataset_entities select 'TEST-S','personas',private.test_uuid('player:'||e.codigo||':'||g),now() from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa' on conflict do nothing;

-- Player identity coverage follows the real age rule at the season reference date (2026-09-01):
-- * age >= 14: principal DNI is always present and valid;
-- * age < 14: DNI is optional, so BASELINE deliberately alternates cases with and without DNI.
-- Missing-document regression cases for players aged 14+ belong in explicit regression scenarios.
with players as (
  select e.codigo,g,p.fecha_nacimiento,row_number() over(order by e.codigo,g) n
  from public.equipos e
  join public.temporadas t on t.id=e.temporada_id
  cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g
  join public.personas p on p.id=private.test_s_player_person_id(e.codigo,g)
  where t.estado='activa'
), docs as (
  select codigo,g,73000000+n::int dni_number
  from players
  where date '2026-09-01' >= (fecha_nacimiento + interval '14 years')::date
     or (date '2026-09-01' < (fecha_nacimiento + interval '14 years')::date and n % 2 = 0)
)
update public.documentos_identidad d
set es_principal=false,
    activo=false,
    fecha_hasta=greatest(d.fecha_desde,coalesce(d.fecha_hasta,date '2026-06-30'))
where d.es_principal=true and d.activo=true
  and not exists (
    select 1 from private.test_access_identities a
    where a.persona_id=d.persona_id
  )
  and exists (
    select 1 from docs
    where private.test_s_player_person_id(docs.codigo,docs.g)=d.persona_id
      and d.id<>private.test_uuid('doc:player:'||docs.codigo||':'||docs.g)
  );

with players as (
  select e.codigo,g,p.fecha_nacimiento,row_number() over(order by e.codigo,g) n
  from public.equipos e
  join public.temporadas t on t.id=e.temporada_id
  cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g
  join public.personas p on p.id=private.test_s_player_person_id(e.codigo,g)
  where t.estado='activa'
), docs as (
  select codigo,g,73000000+n::int dni_number
  from players
  where date '2026-09-01' >= (fecha_nacimiento + interval '14 years')::date
     or (date '2026-09-01' < (fecha_nacimiento + interval '14 years')::date and n % 2 = 0)
)
insert into public.documentos_identidad(id,persona_id,tipo,numero,pais_emisor,es_principal,fecha_desde,activo)
select private.test_uuid('doc:player:'||codigo||':'||g),private.test_s_player_person_id(codigo,g),'dni',
       lpad(dni_number::text,8,'0')||substring('TRWAGMYFPDXBNJZSQVHLCKE' from (dni_number%23)+1 for 1),
       'ES',true,date '2026-07-01',true
from docs
where not exists (
  select 1 from private.test_access_identities a
  where a.persona_id=private.test_s_player_person_id(docs.codigo,docs.g)
)
on conflict(id) do update set numero=excluded.numero,es_principal=true,fecha_hasta=null,activo=true;
insert into private.test_dataset_entities
select 'TEST-S','documentos_identidad',private.test_uuid('doc:player:'||codigo||':'||g),now()
from (
  select e.codigo,g,p.fecha_nacimiento,row_number() over(order by e.codigo,g) n
  from public.equipos e
  join public.temporadas t on t.id=e.temporada_id
  cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g
  join public.personas p on p.id=private.test_s_player_person_id(e.codigo,g)
  where t.estado='activa'
) x
where (
       date '2026-09-01' >= (fecha_nacimiento + interval '14 years')::date
       or (date '2026-09-01' < (fecha_nacimiento + interval '14 years')::date and n % 2 = 0)
      )
  and not exists (
    select 1 from private.test_access_identities a
    where a.persona_id=private.test_s_player_person_id(x.codigo,x.g)
  )
on conflict do nothing;

-- Player facets, inscriptions and team assignments.
insert into public.jugadores(id,persona_id,activo,fecha_alta)
select private.test_s_player_id(e.codigo,g),private.test_s_player_person_id(e.codigo,g),true,date '2026-07-01'
from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa'
on conflict(id) do update set persona_id=excluded.persona_id,activo=true,fecha_baja=null;
insert into private.test_dataset_entities
select 'TEST-S','jugadores',private.test_s_player_id(e.codigo,g),now()
from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g
where t.estado='activa'
  and private.test_s_player_id(e.codigo,g) not in (select private.test_uuid('access-player:'||key) from private.test_access_identities where key in ('coach_player','adult_player','multiprofile'))
on conflict do nothing;

-- Representation must exist before inscription: the schema trigger validates minors at inscription time.
-- Use actual date of birth, not category, so the seed follows the same rule as production.
insert into public.representaciones_jugador(id,jugador_id,representante_persona_id,fecha_desde,motivo_alta)
select private.test_uuid('repr:'||e.codigo||':'||g),
       private.test_s_player_id(e.codigo,g),
       private.test_s_tutor_person_id(e.codigo),
       date '2026-07-01',
       'TEST-S tutor'
from public.equipos e
join public.temporadas t on t.id=e.temporada_id
cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g
join public.personas p on p.id=private.test_s_player_person_id(e.codigo,g)
where t.estado='activa'
  and date '2026-09-01' < (p.fecha_nacimiento + interval '18 years')::date
on conflict(id) do update set fecha_hasta=null;

insert into private.test_dataset_entities
select 'TEST-S','representaciones_jugador',private.test_uuid('repr:'||e.codigo||':'||g),now()
from public.equipos e
join public.temporadas t on t.id=e.temporada_id
cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g
join public.personas p on p.id=private.test_s_player_person_id(e.codigo,g)
where t.estado='activa'
  and date '2026-09-01' < (p.fecha_nacimiento + interval '18 years')::date
on conflict do nothing;

insert into public.inscripciones(id,jugador_id,temporada_id,categoria_id,fecha_solicitud,estado,observaciones)
select private.test_uuid('insc:'||e.codigo||':'||g),private.test_s_player_id(e.codigo,g),e.temporada_id,e.categoria_id,date '2026-09-01',
       (array['pendiente_revision_inicial','datos_validados','documentacion_validada','lista_para_federar','ficha_tramitada'])[((row_number() over(order by e.codigo,g)-1)%5)+1], 'TEST-S v1'
from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa'
on conflict(id) do update set estado=excluded.estado,observaciones='TEST-S v1';
insert into private.test_dataset_entities select 'TEST-S','inscripciones',private.test_uuid('insc:'||e.codigo||':'||g),now() from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa' on conflict do nothing;

insert into public.asignaciones_jugador_equipo(id,inscripcion_id,equipo_id,fecha_desde,motivo_cambio)
select private.test_uuid('player-team:'||e.codigo||':'||g),private.test_uuid('insc:'||e.codigo||':'||g),e.id,date '2026-09-01','TEST-S baseline'
from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa'
on conflict(id) do update set equipo_id=excluded.equipo_id,fecha_hasta=null;
insert into private.test_dataset_entities select 'TEST-S','asignaciones_jugador_equipo',private.test_uuid('player-team:'||e.codigo||':'||g),now() from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa' on conflict do nothing;

-- Canonical participation: every synthetic player assigned to a team must also exist in the common season/facet domain.
insert into public.persona_participaciones_temporada(
  id,persona_id,temporada_id,faceta,origen,estado,categoria_prevista_id,aceptada_at
)
select private.test_uuid('particip:baseline:'||e.codigo||':'||g),
       private.test_s_player_person_id(e.codigo,g),e.temporada_id,'jugador','administrativa','aceptada',e.categoria_id,now()
from public.equipos e
join public.temporadas t on t.id=e.temporada_id
cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g
where t.estado='activa'
on conflict(persona_id,temporada_id,faceta) do update set
  estado='aceptada',categoria_prevista_id=excluded.categoria_prevista_id,aceptada_at=coalesce(public.persona_participaciones_temporada.aceptada_at,excluded.aceptada_at),
  baja_at=null,motivo_baja=null;

insert into private.test_dataset_entities(dataset_id,table_name,entity_id)
select 'TEST-S','persona_participaciones_temporada',ppt.id
from public.persona_participaciones_temporada ppt
join public.temporadas t on t.id=ppt.temporada_id and t.estado='activa'
join public.jugadores j on j.persona_id=ppt.persona_id and j.activo
join public.inscripciones i on i.jugador_id=j.id and i.temporada_id=ppt.temporada_id
join public.asignaciones_jugador_equipo aje on aje.inscripcion_id=i.id
where ppt.faceta='jugador' and aje.fecha_desde<=current_date and (aje.fecha_hasta is null or aje.fecha_hasta>=current_date)
on conflict do nothing;

-- Roles: tutors; adult Senior players get jugador role. Synthetic users remain auth_user_id NULL.
insert into public.persona_roles(id,persona_id,rol_id,fecha_desde,activo)
select private.test_uuid('role:tutor:'||e.codigo),private.test_uuid('tutor:'||e.codigo),'5b569d29-62f1-40b9-bfb7-7a65f62ee8aa',date '2026-07-01',true
from public.equipos e join public.temporadas t on t.id=e.temporada_id where t.estado='activa' on conflict(id) do update set activo=true;
insert into private.test_dataset_entities select 'TEST-S','persona_roles',private.test_uuid('role:tutor:'||e.codigo),now() from public.equipos e join public.temporadas t on t.id=e.temporada_id where t.estado='activa' on conflict do nothing;

insert into public.persona_roles(id,persona_id,rol_id,fecha_desde,activo)
select private.test_uuid('role:player:'||e.codigo||':'||g),private.test_uuid('player:'||e.codigo||':'||g),'12451dc8-8225-4861-8b1b-f154810e84d6',date '2026-07-01',true
from public.equipos e join public.temporadas t on t.id=e.temporada_id join public.categorias c on c.id=e.categoria_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa' and c.codigo='SEN'
on conflict(id) do update set activo=true;
insert into private.test_dataset_entities select 'TEST-S','persona_roles',private.test_uuid('role:player:'||e.codigo||':'||g),now() from public.equipos e join public.temporadas t on t.id=e.temporada_id join public.categorias c on c.id=e.categoria_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa' and c.codigo='SEN' on conflict do nothing;

-- Four deterministic synthetic senior players also act as coaches.
with dual_players as (
  select j.persona_id,row_number() over(order by e.codigo,j.id) n
  from public.jugadores j
  join private.test_dataset_entities own on own.dataset_id='TEST-S' and own.table_name='jugadores' and own.entity_id=j.id
  join public.inscripciones i on i.jugador_id=j.id
  join public.asignaciones_jugador_equipo aje on aje.inscripcion_id=i.id and aje.fecha_hasta is null
  join public.equipos e on e.id=aje.equipo_id join public.temporadas t on t.id=i.temporada_id
  where t.estado='activa' and e.codigo in ('SEN-A','SEN-B','SEN-F') and j.activo
    and not exists(select 1 from public.entrenadores c where c.persona_id=j.persona_id)
  order by e.codigo,j.id limit 4
)
insert into public.entrenadores(id,persona_id,activo,curso_delegado)
select private.test_uuid('dual-coach:'||n),persona_id,true,false from dual_players
on conflict(id) do update set persona_id=excluded.persona_id,activo=true;
insert into private.test_dataset_entities(dataset_id,table_name,entity_id)
select 'TEST-S','entrenadores',c.id
from public.entrenadores c
where c.id in (select private.test_uuid('dual-coach:'||n) from generate_series(1,4)n)
on conflict do nothing;

-- 10 coach-only Personas + first two SEN-A players as player+coach = 12 coaches.
insert into public.personas(id,nombre,primer_apellido,fecha_nacimiento,email_contacto,telefono,activo,identidad_verificacion_requerida)
select private.test_uuid('coach-person:'||n),'Entrenador TEST',lpad(n::text,2,'0'),date '1980-01-01'+n::int,'entrenador'||lpad(n::text,2,'0')||'@test.invalid','620'||lpad(n::text,6,'0'),true,false from generate_series(1,10) n
on conflict(id) do update set activo=true,email_contacto=excluded.email_contacto,telefono=excluded.telefono;
insert into private.test_dataset_entities select 'TEST-S','personas',private.test_uuid('coach-person:'||n),now() from generate_series(1,10) n on conflict do nothing;

with cp as (select n,private.test_s_coach_person_id(n) persona_id from generate_series(1,12)n)
insert into public.entrenadores(id,persona_id,activo,curso_delegado)
select private.test_s_coach_id(n),persona_id,true,(n in (1,2,5,11)) from cp
on conflict(id) do update set persona_id=excluded.persona_id,activo=true,curso_delegado=excluded.curso_delegado;
insert into private.test_dataset_entities
select 'TEST-S','entrenadores',private.test_s_coach_id(n),now()
from generate_series(1,12)n
where private.test_s_coach_id(n) not in (select private.test_uuid('access-coach:'||key) from private.test_access_identities where key in ('coach','coach_player','multiprofile'))
on conflict do nothing;

-- TEST-S v1.1 normalization for permanent TEST-ACCESS coach facets.
-- Personas/entrenadores survive RESET, but season-scoped operational rows belong to TEST-S.
-- Remove any pre-existing rows for the three access coaches before rebuilding deterministic baseline rows.
with access_coaches as (
  select private.test_s_coach_id(n) entrenador_id from unnest(array[1,11,12]) n
)
delete from public.entrenador_disponibilidad d using access_coaches a
where d.entrenador_id=a.entrenador_id and d.temporada_id='f6b07c5c-9f57-44f4-a20d-189ab8608eac';
with access_coaches as (select private.test_s_coach_id(n) entrenador_id from unnest(array[1,11,12]) n)
delete from public.entrenador_licencias_rffm l using access_coaches a
where l.entrenador_id=a.entrenador_id and l.temporada_id='f6b07c5c-9f57-44f4-a20d-189ab8608eac';
with access_coaches as (select private.test_s_coach_id(n) entrenador_id from unnest(array[1,11,12]) n)
delete from public.asignaciones_entrenador_equipo x using access_coaches a
where x.entrenador_id=a.entrenador_id;
with access_coaches as (select private.test_s_coach_id(n) entrenador_id from unnest(array[1,11,12]) n)
delete from public.entrenador_temporadas s using access_coaches a
where s.entrenador_id=a.entrenador_id and s.temporada_id='f6b07c5c-9f57-44f4-a20d-189ab8608eac';

with cp as (select n,private.test_s_coach_person_id(n) persona_id from generate_series(1,12)n where n not in (1,11,12))
insert into public.persona_roles(id,persona_id,rol_id,fecha_desde,activo)
select private.test_uuid('role:coach:'||n),persona_id,'87bf69a0-d64e-4aca-aa47-277cfcad71e6',date '2026-07-01',true from cp
on conflict(id) do update set activo=true;
insert into private.test_dataset_entities select 'TEST-S','persona_roles',private.test_uuid('role:coach:'||n),now() from generate_series(1,12)n where n not in (1,11,12) on conflict do nothing;

-- Coach seasons and assignments across first 12 teams; coach 12 remains without assignment.
insert into public.entrenador_temporadas(id,entrenador_id,temporada_id,estado,disponibilidad_confirmada_at)
select private.test_uuid('coach-season:'||n),private.test_s_coach_id(n),'f6b07c5c-9f57-44f4-a20d-189ab8608eac',case when n=12 then 'sin_asignacion' else 'activo' end,case when n in(3,12) then null else now() end from generate_series(1,12)n
on conflict(id) do update set estado=excluded.estado,disponibilidad_confirmada_at=excluded.disponibilidad_confirmada_at;
insert into private.test_dataset_entities select 'TEST-S','entrenador_temporadas',private.test_uuid('coach-season:'||n),now() from generate_series(1,12)n on conflict do nothing;

with teams as (select e.id,e.codigo,row_number() over(order by e.codigo)n from public.equipos e join public.temporadas t on t.id=e.temporada_id where t.estado='activa')
insert into public.asignaciones_entrenador_equipo(id,entrenador_id,equipo_id,rol,funcion,fecha_desde)
select private.test_uuid('coach-team:'||n),private.test_s_coach_id(n),id,case when n%4=0 then 'Preparador fisico' else 'Entrenador' end,
       (array['first','second','goalkeeper','fitness'])[((n-1)%4)+1],date '2026-09-01' from teams where n<=11
on conflict(id) do update set funcion=excluded.funcion,fecha_hasta=null,cancelada_at=null;
insert into private.test_dataset_entities select 'TEST-S','asignaciones_entrenador_equipo',private.test_uuid('coach-team:'||n),now() from generate_series(1,11)n on conflict do nothing;
-- multiteam case: coach 1 also second on team 12
with t as (select id from public.equipos order by codigo offset 11 limit 1)
insert into public.asignaciones_entrenador_equipo(id,entrenador_id,equipo_id,rol,funcion,fecha_desde) select private.test_uuid('coach-team:1b'),private.test_s_coach_id(1),id,'Entrenador','second',date '2026-09-01' from t on conflict(id) do update set fecha_hasta=null;
insert into private.test_dataset_entities values('TEST-S','asignaciones_entrenador_equipo',private.test_uuid('coach-team:1b'),now()) on conflict do nothing;

-- Seven-day availability for coaches except 3 (pending) and 12 (not required). Coach 4 deliberately conflicts.
insert into public.entrenador_disponibilidad(id,entrenador_id,temporada_id,dia_semana,tipo,hora_desde,hora_hasta)
select private.test_uuid('avail:'||n||':'||d),private.test_s_coach_id(n),'f6b07c5c-9f57-44f4-a20d-189ab8608eac',d,
 case when d in(6,7) then 'todo_dia' when n=4 and d=3 then 'franja' else 'desde' end,
 case when d in(6,7) then null when n=4 and d=3 then time '21:00' else time '17:00' end,
 case when n=4 and d=3 then time '22:00' else null end
from generate_series(1,11)n cross join generate_series(1,7)d where n<>3
on conflict(id) do update set tipo=excluded.tipo,hora_desde=excluded.hora_desde,hora_hasta=excluded.hora_hasta;
insert into private.test_dataset_entities select 'TEST-S','entrenador_disponibilidad',private.test_uuid('avail:'||n||':'||d),now() from generate_series(1,11)n cross join generate_series(1,7)d where n<>3 on conflict do nothing;

-- Formation/license cases.
insert into public.entrenador_formaciones(id,entrenador_id,tipo,estado,fecha_inicio,fecha_obtencion,entidad_emisora,verificacion_estado)
values
(private.test_uuid('form:1'),private.test_s_coach_id(1),'delegado','vigente','2025-09-01','2025-10-01','RFFM','verificada'),
(private.test_uuid('form:2'),private.test_s_coach_id(2),'delegado','vigente','2025-09-01','2025-10-01','RFFM','verificada'),
(private.test_uuid('form:5'),private.test_s_coach_id(5),'uefa_c','en_curso','2026-09-01',null,'RFFM','pendiente'),
(private.test_uuid('form:6'),private.test_s_coach_id(6),'uefa_c','vigente','2025-09-01','2026-06-01','RFFM','verificada')
on conflict(id) do update set estado=excluded.estado,verificacion_estado=excluded.verificacion_estado;
insert into private.test_dataset_entities select 'TEST-S','entrenador_formaciones',private.test_uuid('form:'||n),now() from unnest(array[1,2,5,6]) n on conflict do nothing;

insert into public.entrenador_licencias_rffm(id,entrenador_id,temporada_id,tipo,numero,fecha_expedicion,fecha_caducidad,estado_excepcional,verificacion_estado)
values
(private.test_uuid('lic:1'),private.test_s_coach_id(1),'f6b07c5c-9f57-44f4-a20d-189ab8608eac','D','TEST-D-001','2026-07-01','2027-06-30',null,'verificada'),
(private.test_uuid('lic:3'),private.test_s_coach_id(3),'f6b07c5c-9f57-44f4-a20d-189ab8608eac','ET','TEST-ET-003','2026-07-01','2027-06-30',null,'pendiente'),
(private.test_uuid('lic:7'),private.test_s_coach_id(7),'f6b07c5c-9f57-44f4-a20d-189ab8608eac','D','TEST-D-007','2025-07-01','2026-06-30',null,'verificada'),
(private.test_uuid('lic:8'),private.test_s_coach_id(8),'f6b07c5c-9f57-44f4-a20d-189ab8608eac','D','TEST-D-008','2026-07-01','2027-06-30','revocada','verificada')
on conflict(id) do update set fecha_caducidad=excluded.fecha_caducidad,estado_excepcional=excluded.estado_excepcional,verificacion_estado=excluded.verificacion_estado;
insert into private.test_dataset_entities select 'TEST-S','entrenador_licencias_rffm',private.test_uuid('lic:'||n),now() from unnest(array[1,3,7,8]) n on conflict do nothing;

-- Economy states for all inscriptions.
-- The assignment trigger already creates one situacion_economica_inscripcion per inscription.
-- Reuse that row and make the four TEST economic cases mutually exclusive.
with x as (
  select e.codigo,g,row_number() over(order by e.codigo,g)n
  from public.equipos e
  join public.temporadas t on t.id=e.temporada_id
  cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g
  where t.estado='activa'
),
cases as (
  select private.test_uuid('insc:'||codigo||':'||g) as inscripcion_id,
         case n%4 when 0 then 150 when 1 then 0 when 2 then 75 else 50 end::numeric(10,2) as importe_pagado,
         case n%4 when 0 then 'pagado' when 1 then 'pendiente' else 'parcial' end as estado_economico,
         (n%4=3) as fraccionamiento_clubber_validado,
         (n%4=0 or n%4=3) as apto_para_ficha
  from x
)
update public.situacion_economica_inscripcion s
set importe_pagado=c.importe_pagado,
    estado_economico=c.estado_economico,
    fraccionamiento_clubber_validado=c.fraccionamiento_clubber_validado,
    fecha_validacion_fraccionamiento=case when c.fraccionamiento_clubber_validado then now() else null end,
    origen_validacion_fraccionamiento=case when c.fraccionamiento_clubber_validado then 'manual_club' else null end,
    apto_para_ficha=c.apto_para_ficha,
    calculado_at=now()
from cases c
where s.inscripcion_id=c.inscripcion_id;

-- RRMM matrix on first 10 players, relative to load date to preserve semantic states.
with p as (select e.codigo,g,row_number() over(order by e.codigo,g)n from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa' order by e.codigo,g limit 10)
insert into public.reconocimientos_medicos(id,jugador_id,persona_id,fecha_reconocimiento,fecha_valido_hasta,centro_medico,observaciones,resultado)
select private.test_uuid('rrmm:'||codigo||':'||g),private.test_s_player_id(codigo,g),private.test_s_player_person_id(codigo,g),current_date-400,
 case n when 1 then current_date+200 when 2 then current_date+80 when 3 then current_date+20 when 4 then current_date-10 else current_date+300 end,
 'Centro Medico TEST','TEST-S RRMM','superado' from p where n<=5
on conflict(id) do update set fecha_reconocimiento=excluded.fecha_reconocimiento,fecha_valido_hasta=excluded.fecha_valido_hasta,resultado=excluded.resultado;
insert into private.test_dataset_entities select 'TEST-S','reconocimientos_medicos',private.test_uuid('rrmm:'||codigo||':'||g),now() from (select e.codigo,g,row_number() over(order by e.codigo,g)n from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa')x where n<=5 on conflict do nothing;

-- V290.6 RESULTADO RRMM: dos secuencias deterministas para probar precedencia temporal.
-- n=1: positivo vigente anterior + negativo mas reciente => NO APTO.
-- n=2: negativo anterior + positivo vigente posterior => APTO.
with p as (select e.codigo,g,row_number() over(order by e.codigo,g)n from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa' order by e.codigo,g limit 2)
insert into public.reconocimientos_medicos(id,jugador_id,persona_id,fecha_reconocimiento,fecha_valido_hasta,centro_medico,observaciones,resultado)
select private.test_uuid('rrmm:outcome:'||codigo||':'||g),private.test_s_player_id(codigo,g),private.test_s_player_person_id(codigo,g),
 case n when 1 then current_date-10 else current_date-450 end,
 case n when 1 then current_date-10 else current_date-450 end,
 'Centro Medico TEST','TEST-S precedencia resultado','no_superado' from p
on conflict(id) do update set fecha_reconocimiento=excluded.fecha_reconocimiento,fecha_valido_hasta=excluded.fecha_valido_hasta,resultado=excluded.resultado;
insert into private.test_dataset_entities(dataset_id,table_name,entity_id,created_at)
select 'TEST-S','reconocimientos_medicos',private.test_uuid('rrmm:outcome:'||codigo||':'||g),now() from (select e.codigo,g,row_number() over(order by e.codigo,g)n from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa' order by e.codigo,g limit 2) p
on conflict do nothing;

-- Citas: future, past-pending, cancelled, no-show.
with p as (select e.codigo,g,row_number() over(order by e.codigo,g)n from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa' order by e.codigo,g limit 10)
insert into public.citas_reconocimiento_medico(id,jugador_id,persona_id,fecha_hora,lugar,direccion,indicaciones,estado)
select private.test_uuid('cita:'||codigo||':'||g),private.test_s_player_id(codigo,g),private.test_s_player_person_id(codigo,g),
 case n when 6 then now()+interval '10 days' when 7 then now()-interval '2 days' when 8 then now()+interval '15 days' else now()-interval '5 days' end,
 'Centro Medico TEST','Calle TEST 1','Escenario TEST-S',case n when 8 then 'cancelada' when 9 then 'no_asiste' else 'programada' end from p where n between 6 and 9
on conflict(id) do update set fecha_hora=excluded.fecha_hora,estado=excluded.estado;
insert into private.test_dataset_entities select 'TEST-S','citas_reconocimiento_medico',private.test_uuid('cita:'||codigo||':'||g),now() from (select e.codigo,g,row_number() over(order by e.codigo,g)n from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa')x where n between 6 and 9 on conflict do nothing;

-- Minimal documentation cases: one requirement per first six inscriptions, no physical Storage object required.
with p as (select e.codigo,g,row_number() over(order by e.codigo,g)n from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa' order by e.codigo,g limit 6)
insert into public.requisitos_federativos_inscripcion(id,inscripcion_id,codigo,nombre,obligatorio,requiere_archivo,estado,motivo_rechazo)
select private.test_uuid('req:'||codigo||':'||g),private.test_uuid('insc:'||codigo||':'||g),'TEST_DOC','Documento TEST',true,true,
 (array['pendiente','aportado','validado','rechazado','nueva_version_solicitada','declarado_realizado'])[n],case when n=4 then 'Documento ilegible TEST' end from p
on conflict(id) do update set estado=excluded.estado,motivo_rechazo=excluded.motivo_rechazo;
insert into private.test_dataset_entities select 'TEST-S','requisitos_federativos_inscripcion',private.test_uuid('req:'||codigo||':'||g),now() from (select e.codigo,g,row_number() over(order by e.codigo,g)n from public.equipos e join public.temporadas t on t.id=e.temporada_id cross join lateral generate_series(1,case e.modalidad when 'F11' then 20 when 'F7' then 12 when 'F5' then 8 else 0 end) g where t.estado='activa')x where n<=6 on conflict do nothing;

update private.test_datasets set scenario='BASELINE',loaded_at=now() where id='TEST-S';

-- V1.3 canonical future-season multifacet participation coverage (060).


insert into public.temporadas(id,nombre,anio_inicio,anio_fin,fecha_inicio,fecha_fin,estado)
values(private.test_uuid('particip:season'),'2027/2028 TEST-S',2027,2028,date '2027-07-01',date '2028-06-30','planificacion')
on conflict(id) do update set estado='planificacion',updated_at=now();
insert into private.test_dataset_entities values('TEST-S','temporadas',private.test_uuid('particip:season'),now()) on conflict do nothing;

insert into public.personas(id,nombre,primer_apellido,fecha_nacimiento,email_contacto,activo,identidad_verificacion_requerida) values
(private.test_uuid('particip:carlos'),'Carlos','Multifaceta',date '1985-01-01','carlos.multifaceta@test.invalid',true,false),
(private.test_uuid('particip:pablo'),'Pablo','Multifaceta',date '2010-01-01','pablo.multifaceta@test.invalid',true,false),
(private.test_uuid('particip:lucia'),'Lucia','Multifaceta',date '2012-01-01','lucia.multifaceta@test.invalid',true,false)
on conflict(id) do update set activo=true;
insert into private.test_dataset_entities(dataset_id,table_name,entity_id)
values('TEST-S','personas',private.test_uuid('particip:carlos')),('TEST-S','personas',private.test_uuid('particip:pablo')),('TEST-S','personas',private.test_uuid('particip:lucia'))
on conflict do nothing;

-- Multifacet identities follow the same real-document rules as the rest of BASELINE.
-- Carlos is an adult player/coach and Pablo is 14+ at the 2026-09-01 season reference date.
insert into public.documentos_identidad(id,persona_id,tipo,numero,pais_emisor,es_principal,fecha_desde,activo) values
(private.test_uuid('doc:particip:carlos'),private.test_uuid('particip:carlos'),'dni','74000101Q','ES',true,date '2026-07-01',true),
(private.test_uuid('doc:particip:pablo'),private.test_uuid('particip:pablo'),'dni','74000102V','ES',true,date '2026-07-01',true),
(private.test_uuid('doc:particip:lucia'),private.test_uuid('particip:lucia'),'dni','74000103H','ES',true,date '2026-07-01',true)
on conflict(id) do update set numero=excluded.numero,es_principal=true,fecha_hasta=null,activo=true;
insert into private.test_dataset_entities(dataset_id,table_name,entity_id)
values('TEST-S','documentos_identidad',private.test_uuid('doc:particip:carlos')),
      ('TEST-S','documentos_identidad',private.test_uuid('doc:particip:pablo')),
      ('TEST-S','documentos_identidad',private.test_uuid('doc:particip:lucia'))
on conflict do nothing;

insert into public.jugadores(id,persona_id,activo,fecha_alta) values
(private.test_uuid('particip:carlos:player'),private.test_uuid('particip:carlos'),true,date '2026-07-01'),
(private.test_uuid('particip:pablo:player'),private.test_uuid('particip:pablo'),true,date '2026-07-01'),
(private.test_uuid('particip:lucia:player'),private.test_uuid('particip:lucia'),true,date '2026-07-01')
on conflict(id) do update set activo=true;
insert into private.test_dataset_entities(dataset_id,table_name,entity_id)
values('TEST-S','jugadores',private.test_uuid('particip:carlos:player')),('TEST-S','jugadores',private.test_uuid('particip:pablo:player')),('TEST-S','jugadores',private.test_uuid('particip:lucia:player'))
on conflict do nothing;

insert into public.entrenadores(id,persona_id,activo) values
(private.test_uuid('particip:carlos:coach'),private.test_uuid('particip:carlos'),true),
(private.test_uuid('particip:pablo:coach'),private.test_uuid('particip:pablo'),true)
on conflict(id) do update set activo=true;
insert into private.test_dataset_entities(dataset_id,table_name,entity_id)
values('TEST-S','entrenadores',private.test_uuid('particip:carlos:coach')),('TEST-S','entrenadores',private.test_uuid('particip:pablo:coach'))
on conflict do nothing;

insert into public.representaciones_jugador(id,jugador_id,representante_persona_id,fecha_desde,motivo_alta)
values
(private.test_uuid('particip:rep:pablo'),private.test_uuid('particip:pablo:player'),private.test_uuid('particip:carlos'),date '2026-07-01','TEST-S multifaceta'),
(private.test_uuid('particip:rep:lucia'),private.test_uuid('particip:lucia:player'),private.test_uuid('particip:carlos'),date '2026-07-01','TEST-S multifaceta')
on conflict(id) do update set fecha_hasta=null;
insert into private.test_dataset_entities(dataset_id,table_name,entity_id)
values('TEST-S','representaciones_jugador',private.test_uuid('particip:rep:pablo')),('TEST-S','representaciones_jugador',private.test_uuid('particip:rep:lucia'))
on conflict do nothing;

insert into public.persona_participaciones_temporada(id,persona_id,temporada_id,faceta,origen,estado,solicitada_at,aceptada_at) values
(private.test_uuid('particip:carlos:player:2728'),private.test_uuid('particip:carlos'),private.test_uuid('particip:season'),'jugador','continuidad','solicitada',now(),null),
(private.test_uuid('particip:carlos:coach:2728'),private.test_uuid('particip:carlos'),private.test_uuid('particip:season'),'entrenador','continuidad','aceptada',now(),now()),
(private.test_uuid('particip:pablo:player:2728'),private.test_uuid('particip:pablo'),private.test_uuid('particip:season'),'jugador','continuidad','aceptada',now(),now()),
(private.test_uuid('particip:pablo:coach:2728'),private.test_uuid('particip:pablo'),private.test_uuid('particip:season'),'entrenador','continuidad','en_revision',now(),null),
(private.test_uuid('particip:lucia:player:2728'),private.test_uuid('particip:lucia'),private.test_uuid('particip:season'),'jugador','continuidad','aceptada',now(),now())
on conflict(persona_id,temporada_id,faceta) do update set estado=excluded.estado,solicitada_at=excluded.solicitada_at,aceptada_at=excluded.aceptada_at;

insert into private.test_dataset_entities(dataset_id,table_name,entity_id)
select 'TEST-S','persona_participaciones_temporada',id from public.persona_participaciones_temporada where temporada_id=private.test_uuid('particip:season')
on conflict do nothing;
insert into private.test_dataset_entities(dataset_id,table_name,entity_id)
select 'TEST-S','historico_participaciones_temporada',h.id
from public.historico_participaciones_temporada h join public.persona_participaciones_temporada p on p.id=h.participacion_id
where p.temporada_id=private.test_uuid('particip:season') on conflict do nothing;

do $$ begin
 if (select count(*) from public.persona_participaciones_temporada where temporada_id=private.test_uuid('particip:season'))<>5 then
   raise exception 'PARTICIPACIONES fixture: expected 5 rows';
 end if;
end $$;

commit;
