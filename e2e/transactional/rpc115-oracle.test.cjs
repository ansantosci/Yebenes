'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validateTransition,validateReplay,validateRejection}=require('./rpc115-oracle.cjs');
test('successful transition checks persisted effects',()=>{
 assert.equal(validateTransition({before:{revision:2},after:{revision:3,equipo_id:'team-b'},response:{cambiado:true},historyBefore:0,historyAfter:1,idempotencyBefore:0,idempotencyAfter:1,economyBefore:{due:50},economyAfter:{due:50},expectedTeam:'team-b'}).status,'PASS');
});
test('reject unexpected economic effect',()=>{
 assert.throws(()=>validateTransition({before:{revision:2},after:{revision:3,equipo_id:'team-b'},response:{cambiado:true},historyBefore:0,historyAfter:1,idempotencyBefore:0,idempotencyAfter:1,economyBefore:{due:50},economyAfter:{due:60},expectedTeam:'team-b'}));
});
test('idempotent replay must not add effects',()=>{
 assert.equal(validateReplay({firstResponse:{cambiado:true},replayResponse:{cambiado:true},beforeReplay:{audits:1},afterReplay:{audits:1}}).status,'PASS');
 assert.throws(()=>validateReplay({firstResponse:{cambiado:true},replayResponse:{cambiado:true},beforeReplay:{audits:1},afterReplay:{audits:2}}));
});
test('CAS and ACL rejections preserve state',()=>{
 for(const code of ['PERF01A_REVISION_CONFLICT','PERF01A_PROFILE_UNAUTHORIZED']){
 assert.equal(validateRejection({error:code,before:{revision:2},after:{revision:2},expectedCode:code}).status,'PASS');
 assert.throws(()=>validateRejection({error:code,before:{revision:2},after:{revision:3},expectedCode:code}));
 }
});
