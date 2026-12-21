'use strict';
// Fail-closed certification readiness report. Never invokes RPCs or performs writes.
const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const sql=fs.readFileSync(path.join(root,'supabase/migrations/112_perf01a_transacciones_y_temporalidad.sql'),'utf8');
const gates={
 'RPC115-SQL-PRESENT':/CREATE OR REPLACE FUNCTION public\.perf01a_cambiar_equipo_v1\(/.test(sql),
 'RPC115-CAS-ORACLE':/PERF01A_REVISION_CONFLICT/.test(sql),
 'RPC115-IDEMPOTENCY-ORACLE':/PERF01A_IDEMPOTENCY_KEY_REUSED/.test(sql),
 'RPC115-ACL-ORACLE':/PERF01A_PROFILE_UNAUTHORIZED/.test(sql),
 'FIXTURE-APPROVED':false,
 'AUTHENTICATED-TEST-IDENTITIES':false,
 'ECONOMY-EXPECTED-EFFECTS-APPROVED':false,
 'DAILY-EXPECTED-EFFECTS-APPROVED':false,
 'RESTORATION-FAILURE-RECOVERY-VERIFIED':false,
 'LIVE-TRANSACTIONAL-CERTIFICATION':false
};
const result={revision:'V291.110',mode:'NO_WRITES',certified:false,source:'repository contracts + explicit activation gates',gates};
const dir=path.join(root,'e2e/transactional-report');fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'V110_CERTIFICATION.json'),JSON.stringify(result,null,2)+'\n');
fs.writeFileSync(path.join(dir,'V110_CERTIFICATION.md'),'# V291.110 — Estado de certificacion\n\n**NO CERTIFICADA; NO SE HAN EJECUTADO ESCRITURAS.**\n\n'+Object.entries(gates).map(([k,v])=>`- ${v?'PASS':'BLOCKED'}: ${k}`).join('\n')+'\n');
console.log(`V291.110: ${Object.values(gates).filter(Boolean).length}/${Object.keys(gates).length} gates; LIVE CERTIFICATION BLOCKED`);
