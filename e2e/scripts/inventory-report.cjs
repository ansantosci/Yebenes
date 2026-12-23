'use strict';
// Genera evidencias a partir de resultados de ejecución; no reescribe el inventario maestro.
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const read=rel=>{
 const p=path.join(root,rel);return fs.existsSync(p)?JSON.parse(fs.readFileSync(p,'utf8')):null;
};
function evidenceForFunction(entry,byId,run){
 const ids=entry.test_ids||[];
 const cases=ids.map(id=>({id,record:byId.get(id)}));
 const ran=cases.filter(x=>['CORRECTO','FALLO'].includes(x.record?.status));
 const failures=ran.filter(x=>x.record.status==='FALLO');
 let status='NO_EJECUTADO';
 if(!ids.length)status='SIN_PRUEBA_FUNCIONAL';
 else if(failures.length)status='FALLA_DIAGNOSTICA';
 else if(ran.length===ids.length)status='PASS_DIAGNOSTICO';
 else if(ran.length)status='PARCIAL_DIAGNOSTICO';
 else if(cases.every(x=>x.record?.status==='NO_IMPLEMENTADO'))status='SIN_IMPLEMENTAR';
 // Historical successes are never upgraded from this read-only report.
 if(entry.level==='certificada_en_ejecucion_previa'&&ran.length===0)status='HISTORICO_SIN_REVALIDAR';
 return {...entry,execution:{status,case_ids:ids,passed:ran.length-failures.length,failed:failures.length,
  unexecuted:cases.length-ran.length,at:ran.length?run:null,
  evidence:ran.length?'e2e/audit-report/matriz-resultados.json':null,
  certified_now:false}};
}
function createReport({inventory,playwright,regression,backlog,sha}){
 if(!inventory?.functions||!Array.isArray(inventory.functions))throw Error('Inventario funcional no valido');
 const byId=new Map((playwright?.records||[]).map(r=>[r.id,r]));
 const run=playwright?.generated||null;
 const functions=inventory.functions.map(f=>evidenceForFunction(f,byId,run));
 const backlogRows=(backlog?.backlog||[]).map(b=>({id:b.id,priority:b.priority,
  diagnostic_status:b.status,evidence_ids:b.evidence_ids||[],
  last_run:regression?.date||null,source:'e2e/regression-report/backlog-cobertura.json',
  // No automated promotion of historical or static assertions to E2E.
  certified_now:false}));
 return {schema_version:2,generated_at:new Date().toISOString(),commit:sha||null,
  test_environment:'Supabase TEST',certified_gate:regression?.gate?.status||'NO_EJECUTADO',
  disclaimer:'PASS_DIAGNOSTICO y PASS ESTATICO no certifican flujos funcionales; certificaciones previas requieren procedencia.',
  functions,backlog:backlogRows,backlog_count:backlogRows.length};
}
function main(){
 let sha=process.env.GITHUB_SHA||null;
 if(!sha)try{sha=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim()}catch{}
 const report=createReport({inventory:read('e2e/functional-inventory.json'),
  playwright:read('e2e/audit-report/matriz-resultados.json'),
  regression:read('e2e/regression-report/reporte.json'),
  backlog:read('e2e/regression-report/backlog-cobertura.json'),sha});
 const folder=path.join(root,'e2e/regression-report');fs.mkdirSync(folder,{recursive:true});
 fs.writeFileSync(path.join(folder,'inventario-funcional-ejecucion.json'),JSON.stringify(report,null,2)+'\n');
 const rows=report.functions.map(f=>`| ${f.id} | ${f.execution.status} | ${f.execution.case_ids.join(', ')||'Sin caso'} | ${f.execution.at||'Sin ejecución'} | ${f.execution.evidence||'Sin evidencia actual'} |`);
 fs.writeFileSync(path.join(folder,'INVENTARIO_FUNCIONAL.md'),[
  '# Yébenes · Inventario funcional y evidencia de ejecución','',
  `Commit: ${report.commit||'desconocido'} · Entorno: TEST · Gate certificado: ${report.certified_gate}`,'',
  '> La matriz no eleva automáticamente una prueba diagnóstica a certificación funcional.','',
  '| ID estable | Estado de ejecución | Casos automatizados | Última ejecución | Evidencia |',
  '|---|---|---|---|---|',...rows,'',
  `Backlog: ${report.backlog_count} IDs; correlación y alcance en backlog-cobertura.json.`,
  'REL-115: evidencia funcional histórica independiente; la regresión READ_ONLY no equivale a repetirla.',''
 ].join('\n'));
 console.log('Inventario de ejecución:',report.functions.length,'funcionalidades,',report.backlog_count,'IDs backlog');
}
if(require.main===module)main();
module.exports={evidenceForFunction,createReport};
