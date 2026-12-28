'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const workflow=fs.readFileSync(path.join(root,'.github/workflows/certify-test-s-transactional.yml'),'utf8');
const runner=fs.readFileSync(path.join(root,'scripts/certification/fch3d4-functional-test-s.cjs'),'utf8');
const reset=fs.readFileSync(path.join(root,'supabase/seed/test-data/01-reset-test-s.sql'),'utf8');
const {MODES,safeError,isolatedCase,expectedError,statePayload,activityPayload}=require('./fch3d4-functional-test-s.cjs');
test('six statuses are exercised explicitly by functional test',()=>{
 assert.deepEqual(MODES,[
  'pendiente_revision_inicial','devuelta_familia','datos_validados',
  'documentacion_validada','lista_para_federar','ficha_tramitada']);
 assert.match(runner,/for\(const state of MODES\)/);
});
test('FCH3D4 is a cumulative step in original TEST-S job without feature dispatch',()=>{
 assert.match(workflow,/name: Exercise FCH3D4 administrative RPCs inside rollback/);
 assert.match(workflow,/name: Execute FCH3D3 real JWT\/Storage tests/);
 assert.ok(workflow.indexOf('Execute FCH3D3 real JWT/Storage tests')<workflow.indexOf('Exercise FCH3D4 administrative RPCs'));
 assert.match(workflow,/FCH3D4_TEST_S\.json/);
 assert.doesNotMatch(workflow,/inputs\.suite|env\.SUITE|\$SUITE/);
 assert.match(workflow,/reset_after:[\s\S]*?always\(\).*needs\.reset_before\.result == 'success'/);
 assert.match(workflow,/name: Check database contract 118 on TEST/);
});
test('no persistent SQL mutations: savepoints and outer rollback are mandatory',()=>{
 assert.match(runner,/await db\.query\('BEGIN'\)/);
 assert.match(runner,/await db\.query\('ROLLBACK'\)/);
 assert.match(runner,/await db\.query\('ROLLBACK TO SAVEPOINT fch34_case'\)/);
 assert.match(runner,/FCH3D4_POST_ROLLBACK_IDEMPOTENCY_RESIDUE/);
 assert.match(runner,/TEST-S/);
 assert.match(runner,/validateTarget/);
 assert.match(runner,/private\.test_dataset_entities oi/);
 assert.match(runner,/private\.test_dataset_entities oj/);
 assert.match(runner,/jwt_negative_real:false,positive_sql_claim_simulated:true/);
});
test('runner uses real negative JWT with CAS stale, never a service-role key',()=>{
 assert.match(runner,/tutor-family-2\.test@yebenes\.test/);
 assert.match(runner,/coach\.test@yebenes\.test/);
 assert.match(runner,/p_revision_esperada:stale/);
 assert.match(runner,/PERF01A_PROFILE_UNAUTHORIZED/);
 assert.doesNotMatch(runner,/SUPABASE_TEST_SERVICE_ROLE_KEY|service_role|supabaseAdmin/);
});
test('reset preserves existing TEST-S ownership workflow',()=>{
 assert.match(reset,/delete from private\.test_dataset_entities where dataset_id='TEST-S'/);
 assert.match(workflow,/action: RESET/);
 assert.match(workflow,/scenario: COMPLETO/);
});
test('reported errors are sanitized',()=>{
 assert.equal(safeError(new Error('PERF01A_REVISION_CONFLICT')),'PERF01A_REVISION_CONFLICT');
 assert.equal(safeError(new Error('https://secret.example/abc UUID 1234')),'INTEGRATION_TEST_FAILED');
});
test('a failed SQL scenario still executes savepoint rollback and release',async()=>{
 const statements=[];
 const db={query:async sql=>{statements.push(sql);return {rows:[]};}};
 await assert.rejects(isolatedCase(db,'sample',async()=>{throw Error('TEST_FAILURE')},()=>{}),/TEST_FAILURE/);
 assert.deepEqual(statements,['SAVEPOINT fch34_case','ROLLBACK TO SAVEPOINT fch34_case','RELEASE SAVEPOINT fch34_case']);
});
test('expected PostgreSQL error is confirmed after rollback to savepoint',async()=>{
 const statements=[];
 const db={query:async sql=>{statements.push(sql);return {rows:[]};}};
 await expectedError(db,async()=>{const e=Error('PERF01A_REVISION_CONFLICT');e.code='P0001';throw e},'PERF01A_REVISION_CONFLICT');
 assert.deepEqual(statements,['SAVEPOINT fch34_expected','ROLLBACK TO SAVEPOINT fch34_expected','RELEASE SAVEPOINT fch34_expected']);
});
test('RPC argument order is stable for state and player activity',()=>{
 const t={insc:'abc',player:'xyz',revision:'4',player_revision:'9',role_id:'role'};
 assert.deepEqual(statePayload(t,'datos_validados','key',null,'comment'),['abc','datos_validados','4','role','key',null,'comment']);
 assert.deepEqual(activityPayload(t,false,'key'),['xyz',false,'9','role','key','FCH3D4 TEST-S regression']);
});
