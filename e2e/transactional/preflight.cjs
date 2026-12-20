'use strict';
// V291.107: fail-closed readiness check. Does not connect to a database or execute business RPCs.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const checks=[];
function check(id,ok,detail){checks.push({id,status:ok?'PASS':'BLOCKED',detail});}
const sql=fs.readFileSync(path.join(root,'supabase/migrations/115_perf01a_cambio_equipo_fachada_autorizada.sql'),'utf8');
const v1=fs.readFileSync(path.join(root,'supabase/migrations/112_perf01a_transacciones_y_temporalidad.sql'),'utf8');
const runner=fs.readFileSync(path.join(root,'e2e/automation/run.mjs'),'utf8');
check('RPC115-FACADE',/auth\.uid\(\)/.test(sql)&&/REVOKE ALL ON FUNCTION/.test(sql)&&/TO authenticated/.test(sql),'Fachada JWT y ACL en fuente versionada; no certifica comportamiento remoto');
check('RPC115-CAS',/PERF01A_REVISION_CONFLICT/.test(v1),'Rama CAS localizada en código SQL');
check('RPC115-IDEMPOTENCY',/PERF01A_IDEMPOTENCY_KEY_REUSED/.test(v1)&&/PERF01A_IDEMPOTENCY_IN_PROGRESS/.test(v1),'Ramas de idempotencia localizadas');
check('READONLY-UNCHANGED',/BEGIN READ ONLY/.test(runner)&&/yebenes_audit_reader/.test(runner),'El workflow existente mantiene conexión read-only');
check('FIXTURE-APPROVED',false,'Pendiente: fixture sintética aislada, IDs y rol con privilegios mínimos, comprobados en TEST');
check('ROLLBACK-VERIFIED',false,'Pendiente: prueba de fallo a mitad de operación y comprobación independiente de ausencia de residuos');
check('JWT-AUTHENTICITY',false,'Pendiente: identidad autenticada real y perfil autorizado; no falsificar claims JWT en SQL');
check('ECONOMY-ORACLE',false,'Pendiente: expectativas explícitas de efectos económicos y tablas de observación');
check('DAILY-EFFECT-ORACLE',false,'Pendiente: casos sintéticos para ambas transiciones de mayoría de edad y resultado esperado');
const report={schema:'yebenes.transactional-readiness.v1',revision:'V291.107',source:'git archive HEAD',execution:'PREFLIGHT_ONLY',writes:false,certified:false,checks};
const out=process.env.YEB_V107_REPORT_DIR||path.join(root,'e2e','transactional-report');
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'readiness.json'),JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(out,'READINESS.md'),'# V291.107 - preparación transaccional (sin escrituras)\n\n'+checks.map(c=>`- **${c.status}** ${c.id}: ${c.detail}`).join('\n')+'\n\n**No certifica RPC 115 ni mantenimiento diario.**\n');
console.log(`V291.107: ${checks.filter(c=>c.status==='PASS').length} controles de fuente PASS; ${checks.filter(c=>c.status==='BLOCKED').length} requisitos de ejecución BLOCKED. Sin escrituras.`);
if(process.argv.includes('--require-certified')&&checks.some(c=>c.status!=='PASS'))process.exitCode=2;
