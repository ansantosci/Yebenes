'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {validateMode,argumentsFor}=require('./v115-jwt-functional.cjs');
test('write mode is explicit',()=>{assert.equal(validateMode('READ_ONLY'),'READ_ONLY');assert.equal(validateMode('PERSIST_TEST_S'),'PERSIST_TEST_S');assert.throws(()=>validateMode('DEMO'))});
test('RPC argument contract preserves six fields',()=>{const p=argumentsFor({inscripcion_id:'a',new_team:'b',revision:4},'role','key');assert.deepEqual(Object.keys(p),['p_inscripcion_id','p_equipo_nuevo_id','p_revision_esperada','p_persona_rol_id','p_idempotency_key','p_motivo'])});
