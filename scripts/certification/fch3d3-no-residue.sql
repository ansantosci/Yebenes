-- Check after RESET: stable fixture IDs and reserved TEST-S file namespace are gone.
DO $$
DECLARE n integer;
BEGIN
 -- RESET rebuilds COMPLETO: the SIX synthetic requirements must exist
 -- in their initial state, while RPC-generated documents/history must be gone.
 select count(*) into n from public.requisitos_federativos_inscripcion r
 where r.nombre like 'FCH3D3 TEST-S %'
   and r.current_documento_id is null
   and r.estado=case when r.nombre='FCH3D3 TEST-S family1_step'
      then 'declarado_realizado' else 'pendiente' end;
 if n<>6 then raise exception 'FCH3D3 restored requirement baseline %/6',n; end if;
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
 if n<>6 then raise exception 'FCH3D3 restored registry %/6',n; end if;
 raise notice 'FCH3D3 RESET: six restored cases; zero documents/history/Storage PASS';
END $$;
