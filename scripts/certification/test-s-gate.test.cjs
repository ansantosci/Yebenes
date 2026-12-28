'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {validateRequest,validateEvidence,parseCoachFixture}=require('./test-s-gate.cjs');
const good={suite:'coach_player',confirmation:'CERTIFY_COACH_PLAYER_TEST_S',target:'TEST',sha:'a'.repeat(40),fixture:'00000000-0000-4000-8000-000000000123'};
test('registered TEST-only scenario permitted with explicit authorization',()=>assert.equal(validateRequest(good).target,'TEST'));
for(const change of [{target:'DEMO'},{suite:'other'},{confirmation:'yes'},{sha:'main'},{fixture:'abc'}])
 test('fail closed request '+JSON.stringify(change),()=>assert.throws(()=>validateRequest({...good,...change})));
test('only successful reset + run + verified zero residue certifies',()=>assert.equal(validateEvidence({suite:'coach_player',before:'success',run:'success',after:'success',residue:0}).status,'CERTIFIED'));
for(const change of [{before:'skipped'},{run:'failure'},{after:'failure'},{residue:1}])
 test('never certify incomplete cycle '+JSON.stringify(change),()=>assert.throws(()=>validateEvidence({suite:'coach_player',before:'success',run:'success',after:'success',residue:0,...change})));

test('fixture triple parses exact UUIDs',()=>assert.deepEqual(parseCoachFixture([good.fixture,'1'.repeat(8)+'-1111-1111-1111-111111111111','2'.repeat(8)+'-2222-2222-2222-222222222222'].join('\t')).player,good.fixture));
test('fixture rejects incomplete or ambiguous SQL result',()=>{for(const raw of ['',good.fixture,good.fixture+'\t'+good.fixture,good.fixture+'\t'+good.fixture+'\t'+good.fixture+'\n'+good.fixture])assert.throws(()=>parseCoachFixture(raw));});

test('FCH3D3 is allowlisted only with its own explicit confirmation',()=>{
 const approved={suite:'fch3d3',confirmation:'CERTIFY_FCH3D3_TEST_S',target:'TEST',sha:'a'.repeat(40)};
 assert.equal(validateRequest(approved).suite,'fch3d3');
 assert.throws(()=>validateRequest({...approved,confirmation:'CERTIFY_COACH_PLAYER_TEST_S'}));
 assert.equal(validateEvidence({suite:'fch3d3',before:'success',run:'success',after:'success',residue:0}).status,'CERTIFIED');
 assert.throws(()=>validateEvidence({suite:'fch3d3',before:'success',run:'failure',after:'success',residue:0}));
});
