'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {validateMode,argumentsFor}=require('./v115-jwt-functional.cjs');
test('write mode is explicit',()=>{assert.equal(validateMode('READ_ONLY'),'READ_ONLY');assert.equal(validateMode('PERSIST_TEST_S'),'PERSIST_TEST_S');assert.throws(()=>validateMode('DEMO'))});
test('RPC argument contract preserves six fields',()=>{const p=argumentsFor({inscripcion_id:'a',new_team:'b',revision:4},'role','key');assert.deepEqual(Object.keys(p),['p_inscripcion_id','p_equipo_nuevo_id','p_revision_esperada','p_persona_rol_id','p_idempotency_key','p_motivo'])});

// R1: PostgreSQL UUIDs can use synthetic version/variant bits.
const {requireUuid}=require("./v115-jwt-functional.cjs");
test("accepts canonical PostgreSQL UUID independent of version bits",()=>{
  assert.equal(requireUuid("00000000-0000-0000-0000-000000000001","fixture"),"00000000-0000-0000-0000-000000000001");
});
test("rejects malformed or non-string UUID with field-specific error",()=>{
  assert.throws(()=>requireUuid("123","NEW_TEAM"),/INVALID_FIXTURE_NEW_TEAM/);
  assert.throws(()=>requireUuid(123,"INSCRIPCION_ID"),/INVALID_FIXTURE_INSCRIPCION_ID/);
});

const {isAuthorizationDenial}=require('./v115-jwt-functional.cjs');
test('coach denial requires precise backend authorization reason',()=>{
 assert.equal(isAuthorizationDenial({status:400,body:{code:'P0001',message:'PERF01A_PROFILE_UNAUTHORIZED'}}),true);
 for(const body of [{code:'22P02',message:'invalid input syntax for type uuid'},{code:'P0001',message:'PERF01A_REVISION_CONFLICT'},{}]) assert.equal(isAuthorizationDenial({status:400,body}),false);
 assert.equal(isAuthorizationDenial({status:401,body:{code:'P0001',message:'PERF01A_PROFILE_UNAUTHORIZED'}}),false);
});

// R4: catalog teams are shared; destination compatibility is enforced by the existing pick query.
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('./v115-jwt-functional.cjs'),'utf8');
const {pick}=require('./v113-rpc115-rollback.cjs');
test('R4 keeps synthetic inscription and origin assignment guards before HTTP',()=>{
 const fixture=source.indexOf("'NO_TEST_S_FIXTURE'");
 const owned=source.indexOf("'ORIGIN_ASSIGNMENT_NOT_TEST_S'");
 const different=source.indexOf("'DESTINATION_EQUALS_ORIGIN'");
 const negative=source.indexOf('const denied=await rpc(');
 const positive=source.indexOf('const success=await rpc(');
 assert.ok(fixture>0 && owned>fixture && different>owned && negative>different && positive>negative);
 assert.doesNotMatch(source,/DESTINATION_TEAM_NOT_TEST_S/);
});
test('R4 chooses active compatible catalog team from same season and category',()=>{
 assert.match(pick,/e\.temporada_id=i\.temporada_id/);
 assert.match(pick,/e\.categoria_id=i\.categoria_id/);
 assert.match(pick,/e\.activo IS TRUE/);
 assert.match(pick,/e\.id<>a\.old_team/);
});

// R5 contract: economic reconciliation is independent and payment ledger immutable.
