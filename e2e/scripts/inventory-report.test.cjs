'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {createReport}=require('./inventory-report.cjs');
const f=(id,test_ids,level='diagnostica')=>({id,name:id,scope:'scope',level,test_ids});
test('resultado PASS diagnostico nunca es certificacion',()=>{
 const result=createReport({inventory:{functions:[f('RRMM',['YEB-RRM-01','YEB-RRM-02'])]},
  playwright:{generated:'2026-12-22T21:00:00Z',records:[{id:'YEB-RRM-01',status:'CORRECTO'},{id:'YEB-RRM-02',status:'CORRECTO'}]},
  regression:{gate:{status:'PASS'}},backlog:{backlog:[]},sha:'abc'});
 assert.equal(result.functions[0].execution.status,'PASS_DIAGNOSTICO');
 assert.equal(result.functions[0].execution.certified_now,false);
});
test('caso no ejecutado y fallo no se convierten en verde',()=>{
 const inventory={functions:[f('PEND',['YEB-X-01']),f('FALLA',['YEB-X-02']),f('HIST',['YEB-X-03'],'certificada_en_ejecucion_previa')]};
 const result=createReport({inventory,playwright:{generated:'date',records:[
  {id:'YEB-X-01',status:'NO_EJECUTADO'},{id:'YEB-X-02',status:'FALLO'}]},backlog:{backlog:[]}});
 assert.deepEqual(result.functions.map(x=>x.execution.status),['NO_EJECUTADO','FALLA_DIAGNOSTICA','HISTORICO_SIN_REVALIDAR']);
});
test('preserva backlog sin declararlo certificado por catalogo estatico',()=>{
 const result=createReport({inventory:{functions:[]},backlog:{backlog:[{id:'REL-115',status:'NO IMPLEMENTADO',evidence_ids:['RPC115-READ-EVIDENCE']} ]}});
 assert.equal(result.backlog_count,1);assert.equal(result.backlog[0].certified_now,false);
});
