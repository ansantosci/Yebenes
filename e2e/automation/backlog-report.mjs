import fs from 'node:fs';
import path from 'node:path';
const dir=path.resolve('e2e/regression-report');
const report=JSON.parse(fs.readFileSync(path.join(dir,'reporte.json'),'utf8'));
const catalog=JSON.parse(fs.readFileSync('e2e/automation/backlog-coverage.json','utf8'));
const byId=new Map(report.cases.map(x=>[x.id,x]));
const statuses=['CERTIFICADO','DIAGNOSTICO','PENDIENTE','NO IMPLEMENTADO'];
const matrix=catalog.map(x=>{
 const evidence=report.cases.filter(c=>String(c.backlog||'').split(',').map(s=>s.trim()).includes(x.id));
 const anchor=byId.get(x.anchor);
 const real=evidence.filter(c=>c.status==='PASS REAL');
 const failing=evidence.filter(c=>c.status==='FALLA');
 const unimplemented=evidence.filter(c=>c.status==='NO IMPLEMENTADO');
 // A read-only catalog or static test cannot certify a functional backlog item.
 const functional=/E2E|ASSIGN|FICHAS|EST|COACH|SELF|DAILY|PROFILES|NOTIF-B|RRMM|PERF-01B|PERF-1000/.test(x.id);
 const status=failing.length?'DIAGNOSTICO':unimplemented.length?'NO IMPLEMENTADO':real.length&&!functional?'DIAGNOSTICO':'PENDIENTE';
 return {...x,status,anchor_status:anchor?.status||'NO EJECUTADO',evidence_ids:evidence.map(c=>c.id),blocking_gaps:unimplemented.map(c=>c.id),next_action:unimplemented.length?'Diseñar prueba reversible y postflight independiente':failing.length?'Clasificar fallo y reproducir antes de cambiar código':'Ampliar prueba funcional con criterio de aceptación'};
});
const totals=Object.fromEntries(statuses.map(s=>[s,matrix.filter(x=>x.status===s).length]));
const output={schema_version:1,source_sha:report.source_snapshot,generated_at:report.date,gate:report.gate,statuses:totals,backlog:matrix};
fs.writeFileSync(path.join(dir,'backlog-cobertura.json'),JSON.stringify(output,null,2));
const lines=['# Seguimiento de backlog desde la regresión TEST','','**Gate certificado:** '+report.gate.status+' (no equivale a certificación funcional).','',`Cobertura: ${catalog.length} IDs estables; no se cierran tareas automáticamente.`, '', '| Prioridad | ID | Estado | Evidencias | Próximo paso |','|---|---|---|---|---|',...matrix.map(x=>`| ${x.priority} | ${x.id} | ${x.status} | ${x.evidence_ids.join(', ')||'Sin prueba'} | ${x.next_action} |`)];
fs.writeFileSync(path.join(dir,'BACKLOG_COBERTURA.md'),lines.join('\n'));
console.log('Backlog correlacionado:',catalog.length,'IDs;',JSON.stringify(totals));
