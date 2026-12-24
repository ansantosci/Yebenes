'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {validateRequest,validateEvidence}=require('./test-s-gate.cjs');
const good={suite:'coach_player',confirmation:'CERTIFY_COACH_PLAYER_TEST_S',target:'TEST',sha:'a'.repeat(40),fixture:'00000000-0000-4000-8000-000000000123'};
test('registered TEST-only scenario permitted with explicit authorization',()=>assert.equal(validateRequest(good).target,'TEST'));
for(const change of [{target:'DEMO'},{suite:'other'},{confirmation:'yes'},{sha:'main'},{fixture:'abc'}])
 test('fail closed request '+JSON.stringify(change),()=>assert.throws(()=>validateRequest({...good,...change})));
test('only successful reset + run + verified zero residue certifies',()=>assert.equal(validateEvidence({suite:'coach_player',before:'success',run:'success',after:'success',residue:0}).status,'CERTIFIED'));
for(const change of [{before:'skipped'},{run:'failure'},{after:'failure'},{residue:1}])
 test('never certify incomplete cycle '+JSON.stringify(change),()=>assert.throws(()=>validateEvidence({suite:'coach_player',before:'success',run:'success',after:'success',residue:0,...change})));
