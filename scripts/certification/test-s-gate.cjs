'use strict';
// Reusable fail-closed authorization and evidence contracts for TEST-S suites.
const assert = require('node:assert/strict');
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const CONFIRMATION = 'CERTIFY_TEST_S_TRANSACTIONS';
function parseCoachFixture(raw) {
  const fields=String(raw||'').trim().split('\t');
  assert.equal(fields.length,3,'Expected exactly player, team, season from TEST-S SQL');
  for(const field of fields)assert.match(field,UUID,'Invalid TEST-S fixture UUID');
  return {player:fields[0],team:fields[1],season:fields[2]};
}
function validateRequest({confirmation, target, sha, fixture}) {
  assert.equal(confirmation, CONFIRMATION, 'Explicit TEST-S confirmation missing');
  assert.equal(target, 'TEST', 'Only Supabase TEST permitted');
  assert.match(sha || '', /^[0-9a-f]{40}$/i, 'Full commit SHA required');
  if(fixture!==undefined)assert.match(fixture, UUID, 'TEST-S fixture UUID required');
  return {commit:sha,target:'TEST'};
}
function validateEvidence({before, run, after, residue}) {
  for(const [name,value] of Object.entries({before,run,after}))assert.equal(value, 'success', name+' stage must succeed');
  assert.equal(residue,0,'TEST-S data residue after RESET');
  return {status:'CERTIFIED',stages:['RESET_BEFORE','TESTS','RESET_AFTER','RESIDUE_VERIFIED']};
}
module.exports={CONFIRMATION,validateRequest,validateEvidence,parseCoachFixture};
