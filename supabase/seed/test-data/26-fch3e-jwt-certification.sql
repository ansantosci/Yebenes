-- FCH-3E positive JWT certification fixtures. ONLY after RESET COMPLETO on TEST-S.
-- No Auth identities are created; permanent TEST-ACCESS actors are reused.
BEGIN;
SET LOCAL lock_timeout='3s';
SET LOCAL statement_timeout='30s';
DO $fch3e_fixture$
DECLARE
 v_birth date;
 v_season uuid;
 v_minor uuid:=private.test_uuid('fch3e:jwt:renewal:minor');
 v_person uuid:=private.test_uuid('fch3e:jwt:renewal:person');
 v_tutor uuid;
 v_categories int;
BEGIN
 IF current_database()<>'postgres' OR current_user<>'postgres'
    OR NOT EXISTS(SELECT 1 FROM private.test_datasets WHERE id='TEST-S' AND scenario='COMPLETO')
 THEN RAISE EXCEPTION 'FCH3E_JWT_TEST_S_COMPLETO_REQUIRED'; END IF;
 SELECT t.id INTO STRICT v_season FROM public.temporadas t WHERE t.estado='activa';
 SELECT a.persona_id INTO STRICT v_tutor
   FROM private.test_access_identities a JOIN public.personas p ON p.id=a.persona_id
  WHERE a.key='tutor_family_1' AND p.auth_user_id IS NOT NULL AND p.activo IS TRUE;
 SELECT p.fecha_nacimiento INTO v_birth
   FROM public.representaciones_jugador r
   JOIN public.jugadores j ON j.id=r.jugador_id
   JOIN public.personas p ON p.id=j.persona_id
   JOIN private.test_dataset_entities own ON own.dataset_id='TEST-S'
     AND own.table_name='jugadores' AND own.entity_id=j.id
  WHERE r.representante_persona_id=v_tutor AND r.fecha_hasta IS NULL
    AND (p.fecha_nacimiento+INTERVAL '18 years')::date>CURRENT_DATE
  ORDER BY j.id LIMIT 1;
 IF v_birth IS NULL OR (v_birth+INTERVAL '14 years')::date<=CURRENT_DATE
 THEN RAISE EXCEPTION 'FCH3E_JWT_UNDER14_FIXTURE_REQUIRED'; END IF;
 SELECT count(DISTINCT r.categoria_id) INTO v_categories
   FROM public.reglas_categoria_temporada r
  WHERE r.temporada_id=v_season AND r.activo IS TRUE
    AND (r.anio_nacimiento_desde IS NULL OR extract(year FROM v_birth)::int>=r.anio_nacimiento_desde)
    AND (r.anio_nacimiento_hasta IS NULL OR extract(year FROM v_birth)::int<=r.anio_nacimiento_hasta);
 IF v_categories<>1 THEN RAISE EXCEPTION 'FCH3E_JWT_RENEWAL_CATEGORY_FIXTURE_REQUIRED'; END IF;
 IF EXISTS(SELECT 1 FROM public.jugadores WHERE id=v_minor)
 THEN RAISE EXCEPTION 'FCH3E_JWT_FIXTURE_ALREADY_EXISTS_RESET_REQUIRED'; END IF;
 INSERT INTO public.personas(id,nombre,primer_apellido,fecha_nacimiento,email_contacto,activo)
 VALUES(v_person,'FCH3E TEST-S','Renovacion JWT',v_birth,'fch3e-jwt-renewal@test.invalid',true);
 INSERT INTO public.jugadores(id,persona_id,activo,fecha_alta)
 VALUES(v_minor,v_person,true,CURRENT_DATE-45);
 INSERT INTO public.representaciones_jugador
  (id,jugador_id,representante_persona_id,fecha_desde,motivo_alta)
 VALUES(private.test_uuid('fch3e:jwt:renewal:rep'),v_minor,v_tutor,CURRENT_DATE-45,'FCH3E TEST-S JWT');
 INSERT INTO private.test_dataset_entities(dataset_id,table_name,entity_id) VALUES
 ('TEST-S','personas',v_person),('TEST-S','jugadores',v_minor),
 ('TEST-S','representaciones_jugador',private.test_uuid('fch3e:jwt:renewal:rep'));
 IF EXISTS(SELECT 1 FROM public.inscripciones WHERE jugador_id=v_minor)
 THEN RAISE EXCEPTION 'FCH3E_JWT_RENEWAL_NOT_FRESH'; END IF;
 -- A protected adult TEST-ACCESS identity is never deleted. When its current
 -- inscription is missing, arm exact TEST-S recovery BEFORE the JWT call.
 UPDATE private.test_datasets d
 SET metadata=jsonb_set(coalesce(d.metadata,'{}'::jsonb),'{fch3e_adult_renewal_armed}',
   to_jsonb(NOT EXISTS(
    SELECT 1 FROM public.inscripciones i
    JOIN public.jugadores j ON j.id=i.jugador_id
    JOIN private.test_access_identities a ON a.persona_id=j.persona_id AND a.key='adult_player'
    WHERE i.temporada_id=v_season)),true)
 WHERE d.id='TEST-S';
END $fch3e_fixture$;

-- An Administrator is a different role from Club. TEST-ACCESS has no permanent
-- administrator identity; grant it only to the TEST-ACCESS Club actor inside TEST-S.
-- The grant is registered and removed by the existing RESET on both paths.
INSERT INTO public.persona_roles(id,persona_id,rol_id,fecha_desde,activo)
SELECT private.test_uuid('fch3e:jwt:admin-grant'),a.persona_id,r.id,CURRENT_DATE-1,true
FROM private.test_access_identities a JOIN public.roles r ON r.codigo='administrador'
WHERE a.key='club';
INSERT INTO private.test_dataset_entities(dataset_id,table_name,entity_id)
SELECT 'TEST-S','persona_roles',private.test_uuid('fch3e:jwt:admin-grant')
WHERE EXISTS(SELECT 1 FROM public.persona_roles
  WHERE id=private.test_uuid('fch3e:jwt:admin-grant'));
DO $admin$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM private.test_dataset_entities
   WHERE dataset_id='TEST-S' AND table_name='persona_roles'
     AND entity_id=private.test_uuid('fch3e:jwt:admin-grant'))
 THEN RAISE EXCEPTION 'FCH3E_JWT_TEMP_ADMIN_ROLE_REQUIRED'; END IF;
END $admin$;

-- Reuse an existing generated foto_jugador requirement. Every enrollment can
-- already contain one via inicializar_requisitos_federativos: never insert a
-- second row with the unique (inscripcion_id,codigo) constraint.
-- Select ONLY an unchanged, unreviewed portrait on a TEST-S owned inscription
-- assigned to the authenticated TEST-ACCESS coach.
DO $fch3e_photo$
DECLARE v_req uuid;
BEGIN
 SELECT r.id INTO v_req
 FROM private.test_access_identities login
 JOIN public.entrenadores ent ON ent.persona_id=login.persona_id AND ent.activo IS TRUE
 JOIN public.asignaciones_entrenador_equipo ce ON ce.entrenador_id=ent.id
    AND ce.cancelada_at IS NULL AND ce.fecha_desde<=CURRENT_DATE
    AND (ce.fecha_hasta IS NULL OR ce.fecha_hasta>=CURRENT_DATE)
 JOIN public.equipos eq ON eq.id=ce.equipo_id
 JOIN public.temporadas t ON t.id=eq.temporada_id AND t.estado='activa'
 JOIN public.asignaciones_jugador_equipo aj ON aj.equipo_id=eq.id
    AND aj.fecha_desde<=pg_catalog.transaction_timestamp()
    AND (aj.fecha_hasta IS NULL OR aj.fecha_hasta>pg_catalog.transaction_timestamp())
 JOIN public.inscripciones i ON i.id=aj.inscripcion_id AND i.temporada_id=t.id
 JOIN public.jugadores j ON j.id=i.jugador_id AND j.activo IS TRUE
 JOIN private.test_dataset_entities own ON own.dataset_id='TEST-S'
    AND own.table_name='inscripciones' AND own.entity_id=i.id
 JOIN public.requisitos_federativos_inscripcion r ON r.inscripcion_id=i.id
    AND r.codigo='foto_jugador' AND r.requiere_archivo IS TRUE
    AND r.estado='pendiente' AND r.current_documento_id IS NULL
 WHERE login.key='coach' AND i.estado<>'cancelada'
 ORDER BY i.id LIMIT 1;
 IF v_req IS NULL THEN RAISE EXCEPTION 'FCH3E_JWT_COACH_PHOTO_FIXTURE_REQUIRED'; END IF;
 UPDATE private.test_datasets d
 SET metadata=jsonb_set(coalesce(d.metadata,'{}'::jsonb),'{fch3e_photo_req_id}',to_jsonb(v_req::text),true)
 WHERE d.id='TEST-S';
 -- Register the existing generated requirement for cleanup. Its identity does
 -- not change, and RESET removes it together with its owned inscription.
 INSERT INTO private.test_dataset_entities(dataset_id,table_name,entity_id)
 VALUES ('TEST-S','requisitos_federativos_inscripcion',v_req)
 ON CONFLICT DO NOTHING;
END $fch3e_photo$;
COMMIT;
