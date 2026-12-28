-- After global RESET: the isolated FCH extra requirements and file namespace are gone.
DO $$
DECLARE n integer;
BEGIN
 -- Only the isolated suite creates FCH3D3 extras. Generic COMPLETO must NOT
 -- seed those requirements for unrelated deployments/regressions.
 select count(*) into n from public.requisitos_federativos_inscripcion r
 where r.nombre like 'FCH3D3 TEST-S %';
 if n<>0 then raise exception 'FCH3D3 residual requirements %',n; end if;
 select count(*) into n from public.documentos_federativos d
 join public.requisitos_federativos_inscripcion r on r.id=d.requisito_id
 where r.nombre like 'FCH3D3 TEST-S %';
 if n<>0 then raise exception 'FCH3D3 residual documents %',n; end if;
 select count(*) into n from public.historial_requisitos_federativos h
 join public.requisitos_federativos_inscripcion r on r.id=h.requisito_id
 where r.nombre like 'FCH3D3 TEST-S %';
 if n<>0 then raise exception 'FCH3D3 residual history %',n; end if;
 select count(*) into n from storage.objects
 where bucket_id='documentacion-federativa'
 and name ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/fch3d3/';
 if n<>0 then raise exception 'FCH3D3 residual Storage objects %',n; end if;
 select count(*) into n from private.test_dataset_entities own
 join public.requisitos_federativos_inscripcion r on r.id=own.entity_id
 where own.dataset_id='TEST-S' and own.table_name='requisitos_federativos_inscripcion'
 and r.nombre like 'FCH3D3 TEST-S %';
 if n<>0 then raise exception 'FCH3D3 residual registry %',n; end if;
 raise notice 'FCH3D3 RESET: isolated fixture absent; zero document/history/Storage residue PASS';
END $$;
