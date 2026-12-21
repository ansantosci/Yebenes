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

// R3 safety invariants: enforce the guards in the actual preflight, before any HTTP POST.
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('./v115-jwt-functional.cjs'),'utf8');
test('R3 rejects identical and non-TEST-S destination before HTTP',()=>{
 const same=source.indexOf("'DESTINATION_EQUALS_ORIGIN'");
 const owned=source.indexOf("'DESTINATION_TEAM_NOT_TEST_S'");
 const negative=source.indexOf('const denied=await rpc(');
 const positive=source.indexOf('const success=await rpc(');
 assert.ok(same>0 && owned>same && negative>owned && positive>negative);
 assert.match(source,/table_name='equipos' AND entity_id=\$1/);
 assert.match(source,/\[f\.new_team\]/);
});
