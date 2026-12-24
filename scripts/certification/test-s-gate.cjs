'use strict';
// Reusable fail-closed authorization and evidence contracts for TEST-S suites.
const assert = require('node:assert/strict');
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const ALLOWED = Object.freeze({coach_player: Object.freeze({testIds: ['YEB-CP-03','YEB-CP-04'], confirmation: 'CERTIFY_COACH_PLAYER_TEST_S'})});
function validateRequest({suite, confirmation, target, sha, fixture}) {
  assert.ok(Object.hasOwn(ALLOWED,suite), 'Certification suite is not allowlisted');
  assert.equal(confirmation, ALLOWED[suite].confirmation, 'Explicit suite confirmation missing');
  assert.equal(target, 'TEST', 'Only Supabase TEST permitted');
  assert.match(sha || '', /^[0-9a-f]{40}$/i, 'Full commit SHA required');
  if(fixture!==undefined)assert.match(fixture, UUID, 'TEST-S fixture UUID required');
  return {suite, commit:sha, target:'TEST', tests:ALLOWED[suite].testIds};
}
function validateEvidence({suite, before, run, after, residue}) {
  assert.ok(Object.hasOwn(ALLOWED,suite), 'Unknown certification suite');
  for(const [name,value] of Object.entries({before,run,after}))assert.equal(value, 'success', name+' stage must succeed');
  assert.equal(residue,0,'TEST-S data residue after RESET');
  return {suite,status:'CERTIFIED',stages:['RESET_BEFORE','TESTS','RESET_AFTER','RESIDUE_VERIFIED']};
}
module.exports={ALLOWED,validateRequest,validateEvidence};
