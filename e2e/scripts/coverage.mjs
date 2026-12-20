import fs from 'node:fs';import path from 'node:path';
const base=path.resolve(import.meta.dirname,'..');
const suitesDir=path.join(base,'tests');
const out=path.join(base,'audit-report');fs.mkdirSync(out,{recursive:true});
const sourceNames=fs.readdirSync(suitesDir).filter(x=>x.endsWith('.spec.js'));
const cases=new Map();
const reg=/test\(\s*['"`]((YEB-[A-Z]+-\d+)\s+([^'"`]*))['"`]/g;
for(const name of sourceNames){const s=fs.readFileSync(path.join(suitesDir,name),'utf8');for(const m of s.matchAll(reg))cases.set(m[2],{id:m[2],title:m[3],source:name,status:'NO_EJECUTADO',projects:[],detail:''});}
const pending=[
 ['YEB-PEN-01','Alta real de menor, documento tutor, persistencia y limpieza'],
 ['YEB-PEN-02','Corrección solicitada por club y respuesta de la familia'],
 ['YEB-PEN-03','Validación federativa, cambios de estado e histórico persistido'],
 ['YEB-PEN-04','Cambio de equipo, permisos y conservación de asignación anterior'],
 ['YEB-PEN-05','Alta, actualización y baja lógica de Personas'],
 ['YEB-PEN-06','Alta de equipos y temporadas, con cierre y apertura del ciclo'],
 ['YEB-PEN-07','RRMM con resultado superado/no superado y vencimientos'],
 ['YEB-PEN-08','Citas RRMM: programar, confirmar y cierre atómico'],
 ['YEB-PEN-09','Asistencia/disponibilidad del entrenador y su actualización silenciosa'],
 ['YEB-PEN-10','Equipación: tallas, packs, demanda y confirmación'],
 ['YEB-PEN-11','Equipación: pedido, recepción, lote, stock disponible y FIFO'],
 ['YEB-PEN-12','Equipación: preparación y entrega múltiple atómica'],
 ['YEB-PEN-13','Economía: cuotas hermanos, pago manual, impagos y validación'],
 ['YEB-PEN-14','RFFM: scraping/actualización real y persistencia de clasificación'],
 ['YEB-PEN-15','RFFM: exportación PDF con escudos y saltos de categoría'],
 ['YEB-PEN-16','Notificaciones: cola, reintentos, envío Mailtrap y cron real'],
 ['YEB-PEN-17','Cambios de roles entre sesiones A/B y revocación en caliente'],
 ['YEB-PEN-18','RBAC/RLS: denegación real en backend con JWT de cada rol'],
 ['YEB-PEN-19','Integridad aislamiento histórico entre temporadas'],
 ['YEB-PEN-20','Compatibilidad accesibilidad visual y casos Android/iOS reales']
];
let result=null;const resultsFile=path.join(base,'test-results','results.json');
if(fs.existsSync(resultsFile)){try{result=JSON.parse(fs.readFileSync(resultsFile,'utf8'));}catch(e){console.error('No se pudo leer results.json:',e.message)}}
const all=[];
function walk(s){for(const spec of s.specs||[]){const match=spec.title.match(/^(YEB-[A-Z]+-\d+)/);if(!match)continue;for(const t of spec.tests||[])all.push({id:match[1],project:t.projectName,status:t.status,results:t.results||[]});}for(const child of s.suites||[])walk(child)}
for(const s of result?.suites||[])walk(s);
for(const attempt of all){const v=cases.get(attempt.id);if(!v)continue;
 const status=attempt.status==='expected'?'CORRECTO':attempt.status==='skipped'?'NO_EJECUTADO':'FALLO';
 v.projects.push({name:attempt.project,status:status});
 const bad=attempt.results.flatMap(r=>(r.errors||[]).map(e=>String(e.message||'').replace(/\x1b\[[0-9;]*m/g,'').slice(0,200))).filter(Boolean);
 if(bad.length)v.detail=bad.join(' ; ').slice(0,500);
}
for(const v of cases.values()){
 if(v.projects.some(p=>p.status==='FALLO'))v.status='FALLO';
 else if(v.projects.some(p=>p.status==='CORRECTO'))v.status='CORRECTO';
}
const records=[...cases.values(),...pending.map(([id,title])=>({id,title,status:'NO_IMPLEMENTADO',source:'pendiente',projects:[],detail:''}))];
const counts={CORRECTO:0,FALLO:0,NO_EJECUTADO:0,NO_IMPLEMENTADO:0};for(const r of records)counts[r.status]++;
const sanitize=s=>String(s||'').replaceAll('|','/').replace(/\r?\n/g,' ');
const md=[
 '# Yébenes · Informe de cobertura verificable',
 '',
 `Generado: ${new Date().toISOString()} · Estado: ${result?'Se procesó Playwright':'NO EXISTE EJECUCIÓN PLAYWRIGHT'}`,
 '',
 '> CORRECTO significa que una aserción concreta pasó, NO que el módulo esté certificado completamente. Los casos omitidos o no desarrollados nunca se cuentan como correctos.',
 '',
 `**${counts.CORRECTO} correctos · ${counts.FALLO} fallidos · ${counts.NO_EJECUTADO} no ejecutados · ${counts.NO_IMPLEMENTADO} no implementados**`,
 '',
 '| ID | Alcance / verificación | Resultado | Fuente | Evidencia / detalle |',
 '|---|---|---|---|---|',
 ...records.map(r=>`| ${r.id} | ${sanitize(r.title)} | **${r.status}** | ${r.source} | ${sanitize(r.detail)} |`),
 '',
 '## Alcance no cubierto',
 'Los contratos `@source` prueban la presencia de código, no el comportamiento en Supabase. Los `@public` son flujos sin sesión. Los `@auth` solo son pruebas reales si las cuentas TEST-ACCESS se han autenticado. `@write` exige autorización explícita y restauración.',
 '',
 '## Evidencias detalladas',
 'Consultar `playwright-report/index.html` y `test-results/results.json` (ambos generados por Playwright) para fallos, capturas, vídeos y trazas. No compartirlos sin revisar que no contengan datos/sesiones.',
];
fs.writeFileSync(path.join(out,'MATRIZ_RESULTADOS.md'),md.join('\n')+'\n');
fs.writeFileSync(path.join(out,'matriz-resultados.json'),JSON.stringify({generated:new Date().toISOString(),counts,records},null,2));
console.log(`Matriz: ${counts.CORRECTO} correcto(s); ${counts.FALLO} fallido(s); ${counts.NO_EJECUTADO} sin ejecutar; ${counts.NO_IMPLEMENTADO} pendientes.`);
console.log('Informe: audit-report/MATRIZ_RESULTADOS.md');
