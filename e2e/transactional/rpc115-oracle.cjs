'use strict';
// Pure result oracle: does not connect to a database or mutate TEST.
const assert = require('node:assert/strict');
function validateTransition({before, after, response, historyBefore, historyAfter, idempotencyBefore, idempotencyAfter, economyBefore, economyAfter, expectedTeam}) {
  assert.ok(before && after && response, 'Snapshots and RPC response required');
  assert.equal(response.cambiado, true, 'Expected a real team change');
  assert.equal(String(after.equipo_id), String(expectedTeam));
  assert.equal(Number(after.revision), Number(before.revision) + 1);
  assert.equal(Number(historyAfter) - Number(historyBefore), 1, 'Exactly one audit record');
  assert.equal(Number(idempotencyAfter) - Number(idempotencyBefore), 1, 'Exactly one idempotency record');
  assert.deepEqual(economyAfter, economyBefore, 'No unintended economic changes');
  return {status:'PASS', checks:['team','CAS revision','audit','idempotency','economy']};
}
function validateReplay({firstResponse, replayResponse, beforeReplay, afterReplay}) {
  assert.deepEqual(replayResponse, firstResponse, 'Replay response must match');
  assert.deepEqual(afterReplay, beforeReplay, 'Replay must not mutate persisted state');
  return {status:'PASS', checks:['response','no duplicate effects']};
}
function validateRejection({error, before, after, expectedCode}) {
  assert.ok(String(error || '').includes(expectedCode), `Expected rejection ${expectedCode}`);
  assert.deepEqual(after, before, 'Rejected operation must have no effects');
  return {status:'PASS', checks:['error code','no effects']};
}
module.exports={validateTransition,validateReplay,validateRejection};
