'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const file=p=>fs.readFileSync(path.join(root,p),'utf8');
const workflow=file('.github/workflows/certify-test-s-transactional.yml');
const runner=file('scripts/certification/fch3e-jwt-test-s.cjs');
const fixture=file('supabase/seed/test-data/26-fch3e-jwt-certification.sql');
const reset=file('supabase/seed/test-data/01-reset-test-s.sql');
const verify=file('scripts/certification/fch3e-no-residue.sql');
const api=require('./fch3e-jwt-test-s.cjs');
test('120-123 use one existing workflow with both RESET gates and fail closed verdict',()=>{
 assert.match(workflow,/name: 03 - Certify TEST-S transactions \(isolated\)/);
 assert.equal((workflow.match(/action: RESET/g)||[]).length,2);
 assert.match(workflow,/validateEvidence/);
 assert.match(workflow,/Seed FCH3E controlled real-JWT positive fixtures/);
 assert.match(workflow,/fch3e-no-residue[.]sql/);
 assert.doesNotMatch(workflow,/push:|schedule:/);
});
test('one runner covers four real JWT positive features, mandatory photograph and JWT negative checks',()=>{
 for(const name of ['plantilla_alineabilidad_v1','fch3e_foto_plantilla_autorizada_v1',
  'renovar_inscripcion_jugador_v1','cambiar_tutor_jugador_v1','perf01a_cambiar_actividad_jugador_autorizado_v2',
  'photo_storage_positive=true','positive_mutations_certified=true','assertDenial','auth/v1/token']){
  assert.ok(runner.includes(name),`missing ${name}`);
 }
 assert.doesNotMatch(runner,/positive_sql_claim_simulated:\s*true|skip\(|\.skip\(/);
});
test('positive TEST-S fixtures do not create or change Auth logins',()=>{
 assert.match(fixture,/test_access_identities/);
 assert.match(fixture,/test_dataset_entities/);
 assert.match(fixture,/fch3e_adult_renewal_armed/);
 assert.match(fixture,/admin-grant/);
 assert.match(fixture,/fch3e_photo_req_id/);
 assert.match(fixture,/codigo='foto_jugador'/);
 assert.doesNotMatch(fixture,/INSERT INTO public[.]requisitos_federativos_inscripcion/i);
 assert.doesNotMatch(fixture,/auth[.]users|ALTER TABLE|CREATE ROLE|service_role|create extension/i);
});
test('crash-resilient RESET registers generated RPC children before dependency teardown',()=>{
 const p=reset.indexOf('FCH3E JWT: crash-resilient');
 assert.ok(p>=0);
 assert.ok(p<reset.indexOf('-- break the known circular reference'));
 for(const s of ['inscripciones','requisitos_federativos_inscripcion','historico_estados_inscripcion',
  'situacion_economica_inscripcion','representaciones_jugador','notificaciones_salida',
  'private.perf01a_rpc_idempotencia','public.auditoria'])assert.ok(reset.includes(s));
 assert.ok(reset.includes('fch3e_adult_renewal_armed'));
});
test('independent post RESET checks enforce zero residue',()=>{
 assert.match(verify,/BEGIN TRANSACTION READ ONLY/);
 for(const s of ['fch3e:jwt:renewal:minor','fch3e:jwt:admin-grant','fch3e-portrait-',
  'perf01a_rpc_idempotencia','storage.objects','test_dataset_entities','FCH3E_TEST_S_RESIDUE'])
  assert.ok(verify.includes(s));
});
test('typed UUID check rejects injection or non-UUID',()=>{
 assert.throws(()=>api.safeUUID('x\' ; delete from public.personas;--'));
 assert.equal(api.safeUUID('00000000-0000-4000-8000-000000000001'),'00000000-0000-4000-8000-000000000001');
});
test('negative RPC checks require explicit P0001, not any 500 error',()=>{
 assert.throws(()=>api.assertDenial({ok:false,status:500,data:{code:'500'}},null));
 assert.doesNotThrow(()=>api.assertDenial({ok:false,status:400,data:{code:'P0001',message:'FCH3E_RENEWAL_TUTOR_UNAUTHORIZED'}},'FCH3E_RENEWAL_TUTOR_UNAUTHORIZED'));
});
test('foreign reads never accept unexpected non-empty data',()=>{
 assert.doesNotThrow(()=>api.assertNotAccessible({ok:true,data:[]},'test'));
 assert.throws(()=>api.assertNotAccessible({ok:true,data:[{id:1}]},'test'));
 assert.throws(()=>api.assertNotAccessible({ok:false,status:500},'test'));
});
test('authenticated positive REST list must be an actual list',()=>{
 assert.deepEqual(api.strictArray({ok:true,data:[{}]},'ok'),[{}]);
 assert.throws(()=>api.strictArray({ok:true,data:{}},'bad'));
});
