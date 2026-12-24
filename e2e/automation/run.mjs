#!/usr/bin/env node
// Yebenes audit runner. Read-only against remote TEST, no Edge triggers and no DB writes.
// Node 22+, npm dependencies in e2e/package.json.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn,execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {assertDbTarget}=require('./db-guard.cjs');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const e2e=path.join(root,'e2e');
const reportDir=path.join(e2e,'regression-report');
const sourceRef='eenzhtnwnimpqurjpaok';
const sourceOrigin=`https://${sourceRef}.supabase.co`;
const flags=new Set(process.argv.slice(2));
if(flags.has('--help')) {console.log('node e2e/automation/run.mjs [--no-browser] [--no-network] [--strict]');process.exit(0)}
fs.mkdirSync(reportDir,{recursive:true});
const results=[];
function sourceVersion(){
 let version='desconocida',sha='desconocido';
 try{version=JSON.parse(fs.readFileSync(path.join(root,'version.json'),'utf8')).version||version}catch{}
 try{sha=execFileSync('git',['rev-parse','--short','HEAD'],{cwd:root,encoding:'utf8'}).trim()}catch{}
 return {version,sha};
}
const source=sourceVersion();
const iso=new Date().toISOString();
const start=Date.now();
const env={...process.env,E2E_SOURCE_DIR:'..',E2E_BASE_URL:'http://127.0.0.1:8787',E2E_ALLOWED_HOSTS:'127.0.0.1,localhost',E2E_ENABLE_WRITES:'NO',E2E_WRITE_CONFIRM:'NO',E2E_ALLOW_HOSTED_TEST:'NO',CI:'true'};
const statuses=new Set(['PASS REAL','PASS ESTATICO','DIAGNOSTICO','FALLA','NO EJECUTADO','NO IMPLEMENTADO']);
const childEnv={...env};delete childEnv.YEB_TEST_READONLY_DATABASE_URL;delete childEnv.SONAR_TOKEN;
// The scheduled regression can NEVER inherit a transactional coach opt-in.
delete childEnv.YEB_COACH_PLAYER_PERSISTENT;delete childEnv.YEB_CP_TEST_S_PLAYER_ID;
const dbEnabled=Boolean(env.YEB_TEST_READONLY_DATABASE_URL);
const sonarEnabled=Boolean(env.SONAR_TOKEN);
function add(id,domain,status,summary,evidence='',backlog=''){
 if(!statuses.has(status))throw Error('Estado desconocido: '+status);
 results.push({id,domain,status,summary:String(summary),evidence:String(evidence),backlog});
}
function redact(raw){
 return String(raw??'').replace(/postgres(?:ql)?:\/\/[^\s]+/gi,'[DB_URL_OCULTA]')
   .replace(/Bearer\s+[A-Za-z0-9._-]+/gi,'Bearer [TOKEN_OCULTO]')
   .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,'[JWT_OCULTO]')
   .replace(/sb_secret_[A-Za-z0-9_-]+/g,'[SECRETO_OCULTO]')
   .replace(/(password|token|apikey|secret)=\S+/gi,'$1=[OCULTO]')
   .slice(-2400);
}
function run(cmd,args,{cwd=root,timeout=120000}={}){
 return new Promise(resolve=>{
  const child=spawn(cmd,args,{cwd,env:childEnv,stdio:['ignore','pipe','pipe'],shell:false});
  let std='';let timer;let killed=false;
  child.stdout.on('data',d=>{std+=d.toString().slice(0,20000)});
  child.stderr.on('data',d=>{std+=d.toString().slice(0,20000)});
  timer=setTimeout(()=>{killed=true;child.kill('SIGTERM')},timeout);
  child.on('error',err=>{clearTimeout(timer);resolve({code:127,out:redact(err.message)})});
  child.on('close',code=>{clearTimeout(timer);resolve({code:killed?124:(code??127),out:redact(std)})});
 });
}
async function staticStep(id,description,cmd,args,backlog){
 const r=await run(cmd,args);
 add(id,'Código y contratos',r.code===0?'PASS ESTATICO':'FALLA',description,r.code===0?'Comando terminado correctamente':`exit=${r.code} ${r.out}`,backlog);
 console.log(`${id}: ${r.code===0?'PASS ESTATICO':'FALLA'}`);
}
async function staticSuite(){
 await staticStep('SRC-01','Sintaxis JavaScript de app.js','node',['--check','app.js'],'CI-ORCH');
 await staticStep('SRC-02','Sintaxis JavaScript de config.js','node',['--check','config.js'],'CI-ORCH');
 await staticStep('RPC-STATIC','Contrato local de RPC 115 y bloqueo de escrituras v1','node',['--test','e2e/regression/contracts.test.cjs','e2e/automation/db-guard.test.cjs'],'REL-115,ACL-ASSIGN');
 await staticStep('DAILY-STATIC','Simulación de cron diario: 5 escenarios, sin SMTP directo','node',['scripts/quality/check_sec_notif_daily.cjs'],'SEC-NOTIF-DAILY,RELEASE-OPS');
 await staticStep('NOTIF-STATIC','Guardas estáticas del procesador de notificaciones','python3',['scripts/quality/check_sec_notif_a.py'],'SEC-NOTIF-A');
 await staticStep('ARCH-STATIC','Architecture Guardrails existentes de Yébenes','python3',['scripts/validate-architecture.py'],'CI-ORCH');
 await staticStep('BACKLOG-STATIC','Integridad de los 37 IDs del backlog','node',['--test','e2e/automation/backlog-report.test.cjs'],'DOC-CONT,CI-ORCH');
 await staticStep('PERF-STATIC','FAST Fichas y fallback legacy','node',['scripts/quality/check_perf01a_fast_default.cjs'],'PERF-01A');
 await staticStep('RRMM-STATIC','RRMM lectura completa, detalle y guardas DEMO','node',['--test','e2e/rrmm-fast-contract.test.cjs','e2e/rrmm-fast-paging.test.cjs','e2e/rrmm-fast-write-ux.test.cjs'],'PERF-RRMM');
 await staticStep('COACH-PLAYER-STATIC','Contrato backend y grupos de seguimiento deportivo','node',['--test','e2e/coach-player-contract.test.cjs'],'COACH-PLAYER-01,DORSAL-POS');
}
// All database reads run inside an explicit READ ONLY transaction using a TEST-only connection.
async function dbSuite(){
 if(flags.has('--no-network')||!dbEnabled){
  for(const [id,title,backlog] of [
   ['DB-RPC','ACL de seis RPC reales','REL-115,ACL-ASSIGN'],['DB-JOBS','Programación actual de dos Cron en TEST','RELEASE-OPS'],
   ['DB-DAILY','Historial reciente de ejecución diaria','SEC-NOTIF-DAILY,RELEASE-OPS'],
   ['DB-MINUTE','Historial reciente de procesamiento cada minuto','SEC-NOTIF-A'],
   ['DB-HTTP','Cuerpos HTTP y efectos RPC del Cron diario','RELEASE-OPS']])
    add(id,'Supabase TEST','NO EJECUTADO',title,'Falta YEB_TEST_READONLY_DATABASE_URL de una cuenta de solo lectura (o --no-network)',backlog);
  for(const [id,b] of [['RPC115-READ-EVIDENCE','REL-115'],['DAILY-RPC-READ-EVIDENCE','SEC-NOTIF-DAILY'],['DAILY-RUN-READ-EVIDENCE','SEC-NOTIF-DAILY']]) add(id,'Supabase TEST','NO EJECUTADO','Diagnóstico de evidencia remota','Sin conexión de auditoría de solo lectura',b);
  return;
 }
 let client;
 try{
  assertDbTarget(env.YEB_TEST_READONLY_DATABASE_URL);
  const pg=await import('pg');const Client=pg.Client||pg.default?.Client;
  const dbUrl=new URL(env.YEB_TEST_READONLY_DATABASE_URL);
  dbUrl.searchParams.delete('sslmode');
  // Trust both the OS/Node public roots (pooler) and the official Supabase CA
  // downloaded from TEST Database > SSL configuration (direct PostgreSQL).
  // Keep full certificate and hostname verification enabled.
  const tls=await import('node:tls');
  const supabaseCa=fs.readFileSync(path.join(e2e,'automation','certs','prod-ca-2021.crt'),'utf8');
  const tlsOptions={rejectUnauthorized:true,servername:dbUrl.hostname,ca:[...tls.rootCertificates,supabaseCa]};
  client=new Client({connectionString:dbUrl.toString(),ssl:tlsOptions,options:'-c default_transaction_read_only=on -c statement_timeout=12000',connectionTimeoutMillis:15000,application_name:'yebenes_regresion_readonly'});
  await client.connect();
  await client.query('BEGIN READ ONLY');
  const identity=await client.query(`SELECT current_user AS role_name, current_setting('transaction_read_only') AS read_only`);
  if(identity.rows[0]?.role_name!=='yebenes_audit_reader'||identity.rows[0]?.read_only!=='on')
    throw Error('Auditoria bloqueada: rol o transaccion no son los esperados');

  const rpcSql=`SELECT p.proname, p.oid::regprocedure::text AS signature,
    has_function_privilege('authenticated',p.oid,'EXECUTE') AS auth_exec,
    has_function_privilege('anon',p.oid,'EXECUTE') AS anon_exec
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname=ANY($1::text[])`;
  const rpcExpected=new Map([
   ['perf01a_cambiar_equipo_autorizado_v2',['perf01a_cambiar_equipo_autorizado_v2(uuid,uuid,bigint,uuid,uuid,text)',true]],
   ['perf01a_cambiar_equipo_v1',['perf01a_cambiar_equipo_v1(uuid,uuid,bigint,uuid,uuid,text)',false]],
   ['perf01a_cambiar_actividad_jugador_v1',['perf01a_cambiar_actividad_jugador_v1(uuid,boolean,bigint,uuid,uuid,text)',false]],
   ['perf01a_cambiar_estado_inscripcion_v1',['perf01a_cambiar_estado_inscripcion_v1(uuid,text,bigint,uuid,uuid,text)',false]],
   ['procesar_mayorias_edad',['procesar_mayorias_edad()',false]],
   ['procesar_preparacion_mayoria_edad',['procesar_preparacion_mayoria_edad()',false]]
  ]);
  const rp=await client.query(rpcSql,[[...rpcExpected.keys()]]);
  const rpProblems=rp.rows.filter(x=>!rpcExpected.has(x.proname)||x.anon_exec!==false||x.auth_exec!==rpcExpected.get(x.proname)?.[1]||x.signature!==rpcExpected.get(x.proname)?.[0]).map(x=>x.proname);
  const missing=[...rpcExpected.keys()].filter(k=>!rp.rows.some(x=>x.proname===k));
  add('DB-RPC','Supabase TEST',rp.rows.length===6&&rpProblems.length===0&&missing.length===0?'PASS REAL':'FALLA',
   'ACL de seis RPC efectivas, v2 accesible y v1/cron bloqueadas',
   `Catálogo remoto: ${rp.rows.length}/6; discrepancias: ${[...rpProblems,...missing].join(', ')||'ninguna'}. No se ejecutan RPC de escritura.`,
   'REL-115,ACL-ASSIGN');
  // pg_cron filters job visibility by job owner. A zero-row result from a
  // restricted reader is NOT evidence that a job was deleted.
  const cronSnapshot=await client.query('SELECT public.yebenes_audit_cron_snapshot_v1() AS snapshot');
  const snapshot=cronSnapshot.rows[0]?.snapshot;
  if(!snapshot || !Array.isArray(snapshot.jobs) || !Array.isArray(snapshot.runs))
    throw Error('Cron snapshot returned an invalid shape');
  const jobs={rows:snapshot.jobs};
  const jobMap=new Map(jobs.rows.map(x=>[x.jobname,x]));
  const good=jobs.rows.length===2&&jobMap.get('mantenimiento-diario-club')?.schedule==='0 5 * * *'&&jobMap.get('mantenimiento-diario-club')?.active===true&&jobMap.get('notificaciones-operativas-cada-minuto')?.schedule==='* * * * *'&&jobMap.get('notificaciones-operativas-cada-minuto')?.active===true;
  add('DB-JOBS','Supabase TEST',good?'PASS REAL':'FALLA','Los dos trabajos Cron declarados y activos',
      `Vista privilegiada limitada: ${jobs.rows.length}/2 jobs. Diario: ${jobMap.get('mantenimiento-diario-club')?.schedule||'ausente'}; minuto: ${jobMap.get('notificaciones-operativas-cada-minuto')?.schedule||'ausente'}.`,
      'RELEASE-OPS,SEC-NOTIF-DAILY');
  const hist={rows:snapshot.runs};
  for(const [name,id,title,backlog] of [
    ['mantenimiento-diario-club','DB-DAILY','Cron diario ejecutado en las últimas 36 horas','SEC-NOTIF-DAILY,RELEASE-OPS'],
    ['notificaciones-operativas-cada-minuto','DB-MINUTE','Cron de notificaciones ejecutado en la última hora','SEC-NOTIF-A']]){
   const rows=hist.rows.filter(r=>r.jobname===name&&(Date.now()-new Date(r.start_time).getTime()<=72*3600000));
   const latest=rows[0];
   const maxAge=name==='mantenimiento-diario-club'?36:1;
   const recent=latest && Date.now()-new Date(latest.start_time).getTime()<=maxAge*3600000;
   const windowRows=rows.filter(r=>Date.now()-new Date(r.start_time).getTime()<=maxAge*3600000);
   const bad=windowRows.some(x=>x.status!=='succeeded');
   let s;if(!latest)s='DIAGNOSTICO';else if(!recent||bad)s='FALLA';else s='DIAGNOSTICO';
   add(id,'Supabase TEST',s,title,
    `Ejecuciones recuperadas en 72h para este trabajo: ${rows.length}; última ${latest?new Date(latest.start_time).toISOString():'ninguna'}; estado ${latest?.status||'sin datos'}; fallos en ventana ${windowRows.filter(x=>x.status!=='succeeded').length}. Si no hay filas, revisar retención y correlación con Edge; succeeded NO acredita RPC/SMTP.`,backlog);
  }
  // V291.106: evidence-only checks. Never execute business RPCs from the reader.
  const assignNames=['perf01a_cambiar_equipo_autorizado_v2','perf01a_cambiar_equipo_v1'];
  const definitions=await client.query(`SELECT p.proname, pg_get_functiondef(p.oid) AS definition
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname=ANY($1::text[])`,[assignNames]);
  const defMap=new Map(definitions.rows.map(r=>[r.proname,String(r.definition||'')]));
  const v2=defMap.get(assignNames[0])||'';
  const v1=defMap.get(assignNames[1])||'';
  const checks={jwt:/auth\.uid\s*\(/i.test(v2+v1),cas:/version|expected|esperad|compare|concurren/i.test(v1),
    idempotency:/idempoten|request_id|solicitud_id|operacion_id/i.test(v1),
    history:/histor|audit|bitacora/i.test(v1),economy:/cuota|econom|pago|cargo|importe/i.test(v1)};
  add('RPC115-READ-EVIDENCE','Supabase TEST','DIAGNOSTICO',
    'RPC 115: inventario de señales en definiciones SQL vigentes',
    `Definiciones ${definitions.rows.length}/2; señales textuales (no pruebas de comportamiento): ${Object.entries(checks).map(([k,v])=>k+'='+v).join(', ')}. CAS/idempotencia/permisos/histórico/economía requieren transacción reversible y verificación independiente.`,
    'REL-115,ACL-ASSIGN');
  const dailyNames=['procesar_preparacion_mayoria_edad','procesar_mayorias_edad'];
  const dailyDefs=await client.query(`SELECT p.proname, pg_get_functiondef(p.oid) AS definition
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname=ANY($1::text[])`,[dailyNames]);
  const dailyFound=new Set(dailyDefs.rows.map(r=>r.proname));
  add('DAILY-RPC-READ-EVIDENCE','Supabase TEST','DIAGNOSTICO',
    'Mayoría de edad: presencia y definición legible de ambas RPC en TEST',
    `Definiciones ${dailyDefs.rows.length}/2; faltantes: ${dailyNames.filter(n=>!dailyFound.has(n)).join(', ')||'ninguna'}. No se ejecutan RPC ni se infieren cambios de roles/representaciones.`,
    'SEC-NOTIF-DAILY,RELEASE-OPS');
  const dailyRuns=hist.rows.filter(r=>r.jobname==='mantenimiento-diario-club');
  const latestDaily=dailyRuns[0];
  add('DAILY-RUN-READ-EVIDENCE','Supabase TEST',latestDaily?'DIAGNOSTICO':'NO EJECUTADO',
    'Mantenimiento: última ejecución individual y límite de evidencia',
    `Última ejecución ${latestDaily?.start_time||'sin registro'}; estado ${latestDaily?.status||'desconocido'}; runid ${latestDaily?.runid||'no disponible'}. Cron succeeded no acredita efectos ni HTTP por RPC.`,
    'SEC-NOTIF-DAILY,RELEASE-OPS');
  add('DB-HTTP','Supabase TEST','NO IMPLEMENTADO','Correlación fuerte cuerpo HTTP diario y ambas RPC',
   'cron.job_run_details no expone el cuerpo de las dos RPC y pg_net no vincula de modo inequívoco cada respuesta al job diario. Se requieren trazas Edge correlacionables; no certificar con HTTP 200 genérico.','RELEASE-OPS');
  await client.query('ROLLBACK');
 }catch(err){
  try{await client?.query('ROLLBACK')}catch{}
  const ex=redact(err.message);
  for(const id of ['RPC115-READ-EVIDENCE','DAILY-RPC-READ-EVIDENCE','DAILY-RUN-READ-EVIDENCE']) if(!results.some(x=>x.id===id)) add(id,'Supabase TEST','NO EJECUTADO','Diagnóstico de evidencia no completado',ex,'REL-115,SEC-NOTIF-DAILY');
  for(const id of ['DB-RPC','DB-JOBS','DB-DAILY','DB-MINUTE','DB-HTTP']) if(!results.some(x=>x.id===id))
   add(id,'Supabase TEST','NO EJECUTADO','Consulta protegida de catálogo y Cron no completada',`Error de acceso o permiso: ${ex}`,'REL-115,RELEASE-OPS');
 }finally{try{await client?.end()}catch{}}
}
// GoTrue / PostgREST: authenticated read-only access with TEST-S identities, no service_role.
async function apiSuite(){
 if(flags.has('--no-network')||!env.E2E_TEST_PASSWORD){
  add('JWT-TEST','Supabase TEST','NO EJECUTADO','JWT firmado real de usuario sintético y lectura de capacidades','Falta E2E_TEST_PASSWORD o modo sin red. No se fabrican JWT.', 'REL-115,AUTH-PROFILES');return;
 }
 try{
  const config=fs.readFileSync(path.join(root,'config.js'),'utf8');
  const testBlock=config.match(/test:\s*Object\.freeze\(\{([\s\S]*?)\}\)/)?.[1];
  if(!testBlock||!testBlock.includes(`supabaseUrl: '${sourceOrigin}'`))throw Error('config.js TEST no coincide con entorno esperado');
  const key=testBlock.match(/supabasePublishableKey:\s*'([^']+)'/)?.[1];
  if(!key||!key.startsWith('sb_publishable_'))throw Error('No se encuentra clave pública de TEST');
  const response=await fetch(`${sourceOrigin}/auth/v1/token?grant_type=password`,{
   method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
   body:JSON.stringify({email:'club.test@yebenes.test',password:env.E2E_TEST_PASSWORD}),signal:AbortSignal.timeout(18000),redirect:'error'
  });
  if(!response.ok)throw Error(`GoTrue TEST devuelve HTTP ${response.status} para identidad sintética Club`);
  const auth=await response.json();
  if(!auth.access_token||auth.token_type?.toLowerCase()!=='bearer')throw Error('GoTrue no ha emitido token Bearer');
  const cap=await fetch(`${sourceOrigin}/rest/v1/rpc/mis_capacidades`,{
   method:'POST',headers:{apikey:key,Authorization:`Bearer ${auth.access_token}`,'Content-Type':'application/json'},body:'{}',
   signal:AbortSignal.timeout(18000),redirect:'error'
  });
  if(!cap.ok)throw Error(`RPC lectura mis_capacidades HTTP ${cap.status}`);
  const caps=await cap.json();
  if(!Array.isArray(caps))throw Error('Respuesta mis_capacidades no es un array');
  const codes=new Set(caps.map(x=>x.capacidad_codigo));
  if(!codes.has('players.manage'))throw Error('Club TEST no dispone de players.manage');
  add('JWT-TEST','Supabase TEST','PASS REAL','Login sintético Club TEST y mis_capacidades con JWT firmado',
   `GoTrue 2xx, RPC HTTP ${cap.status}, capacidades ${caps.length}, players.manage presente. No se almacena JWT ni datos.`,
   'REL-115,AUTH-PROFILES');
 }catch(e){add('JWT-TEST','Supabase TEST','FALLA','Login y capacidades sintéticas TEST',redact(e.message),'REL-115,AUTH-PROFILES')}
}
async function sonarSuite(){
 if(flags.has('--no-network')||!sonarEnabled){
  add('SONAR-MAIN','SonarCloud','NO EJECUTADO','Fotografía remota de Quality Gate MAIN',
   'Sin SONAR_TOKEN o --no-network. No se ejecuta scanner ni se modifican incidencias.', 'QUAL-03A,QUAL-02A');return;
 }
 const key=env.SONAR_PROJECT_KEY||'ansantosci_Yebenes';
 if(!/^[A-Za-z0-9_.:-]{3,110}$/.test(key)){add('SONAR-MAIN','SonarCloud','FALLA','Clave Sonar no válida','Formato inesperado','QUAL-03A');return}
 try{
  const auth='Basic '+Buffer.from(`${env.SONAR_TOKEN}:`).toString('base64');
  const u=new URL('https://sonarcloud.io/api/qualitygates/project_status');u.searchParams.set('projectKey',key);
  const r=await fetch(u,{headers:{Authorization:auth},signal:AbortSignal.timeout(16000),redirect:'error'});
  if(!r.ok)throw Error(`SonarCloud HTTP ${r.status}`);
  const data=await r.json();const state=data.projectStatus?.status;
  if(!['OK','ERROR','WARN','NONE'].includes(state))throw Error('Quality Gate de Sonar sin estado interpretable');
  const issues=(data.projectStatus?.conditions||[]).filter(x=>x.status!=='OK').map(x=>`${x.metricKey}:${x.status}`);
  // Sonar is informative for this project: do not reopen a cleanup campaign.
  add('SONAR-MAIN','SonarCloud','DIAGNOSTICO',`Quality Gate de MAIN: ${state}`,
   `Condiciones no OK: ${issues.join(', ')||'ninguna'}. Baseline 19/12/2026, sólo lectura; no implica regresión sin análisis comparable.`,
   'QUAL-03A,QUAL-02A');
 }catch(err){add('SONAR-MAIN','SonarCloud','NO EJECUTADO','No se obtuvo el Quality Gate remoto',redact(err.message),'QUAL-03A')}
}
async function browserSuite(){
 if(flags.has('--no-browser')){
  add('PLAYWRIGHT','Navegador','NO EJECUTADO','Pruebas públicas, autenticadas y responsive','--no-browser; el navegador no se ha ejecutado.','BIGBANG-FICHAS,FUNC-INSCR-E2E,AUTH-PROFILES');return;
 }
 const r=await run('node',['scripts/audit.mjs','--project=desktop','--project=mobile-chrome'],{cwd:e2e,timeout:480000});
 let matrix;
 try{matrix=JSON.parse(fs.readFileSync(path.join(e2e,'audit-report/matriz-resultados.json'),'utf8'))}catch{}
 const c=matrix?.counts||{CORRECTO:0,FALLO:0,NO_EJECUTADO:0,NO_IMPLEMENTADO:0};
 const total=c.CORRECTO+c.FALLO+c.NO_EJECUTADO;
 const status=r.code!==0||c.FALLO>0?'FALLA':c.CORRECTO>0?'DIAGNOSTICO':'NO EJECUTADO';
 add('PLAYWRIGHT','Navegador',status,'Batería Playwright TEST (escritorio y móvil Chromium) e informe individual',
  `Casos: ${c.CORRECTO} correctos, ${c.FALLO} fallidos, ${c.NO_EJECUTADO} omitidos, ${c.NO_IMPLEMENTADO} no desarrollados. Código de salida ${r.code}. ${total===0?redact(r.out):'Consultar informe Playwright y matriz.'}`,
  'BIGBANG-FICHAS,FUNC-INSCR-E2E,BIGBANG-COACH,AUTH-PROFILES');
 // Highlight the most important gap as explicit NO IMPLEMENTADO, not silent PASS.
}
const pending=[
 ['RPC-ASSIGN-E2E','REL-115,ACL-ASSIGN','Cambio de equipo con JWT, CAS, idempotencia, cuota e histórico, restauración supervisada'],
 ['DAILY-EFFECT-E2E','SEC-NOTIF-DAILY,RELEASE-OPS','Efectos de las dos RPC en representaciones, roles y notificaciones con fixture aislada'],
 ['NOTIF-CONC-E2E','SEC-NOTIF-B','Dos consumidores concurrentes y exactamente un correo, reintentos SMTP'],
 ['FUNC-01-E2E','FUNC-INSCR-E2E,FUNC-DOC-FED,BIGBANG-FICHAS,BIGBANG-EST,BIGBANG-COACH','Corrección → validación → documentación → equipo → plantilla entrenador, escritura y persistencia'],
 ['SONAR-DELTA','QUAL-03A','Atribución de nuevo código, nuevas issues y deltas de calidad con misma baseline']
];
function esc(s){return String(s??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));}
function report(){
 for(const [id,backlog,title] of pending)add(id,'Cobertura pendiente','NO IMPLEMENTADO',title,
  'Requiere fixture aislada, autorización explícita y evidencia DB postflight. No convertir presencia de botones ni pruebas estáticas en PASS.',backlog);
 const count={};for(const r of results)count[r.status]=(count[r.status]||0)+1;
 // The certified gate is deliberately narrower than total functional coverage.
 // Playwright and Cron run-history checks are diagnostic until their evidence semantics are certified.
 // DB-DAILY and DB-MINUTE status DIAGNOSTICO must not fail the certified gate.
 const certifiedIds=new Set(['SRC-01','SRC-02','RPC-STATIC','DAILY-STATIC','NOTIF-STATIC','ARCH-STATIC','PERF-STATIC','RRMM-STATIC','DB-RPC','DB-JOBS','JWT-TEST']);
 const certified=results.filter(x=>certifiedIds.has(x.id));
 const certifiedProblems=certified.filter(x=>!['PASS REAL','PASS ESTATICO'].includes(x.status));
 const runnerProblems=results.filter(x=>x.id==='RUNNER'&&x.status==='FALLA');
 const diagnostics=results.filter(x=>!certifiedIds.has(x.id)&&x.id!=='RUNNER');
 const diagnosticFailures=diagnostics.filter(x=>x.status==='FALLA');
 const incomplete=results.filter(x=>['NO EJECUTADO','NO IMPLEMENTADO'].includes(x.status));
 const gatePassed=certifiedProblems.length===0&&runnerProblems.length===0;
 const overall=gatePassed?'CERTIFICADAS PASS':'CERTIFICADAS FALLA';
 const gate={status:gatePassed?'PASS':'FAIL',certified_ids:[...certifiedIds],certified_executed:certified.length,certified_problems:certifiedProblems.map(x=>({id:x.id,status:x.status})),diagnostic_failures:diagnosticFailures.map(x=>x.id),diagnostic_pending:incomplete.map(x=>x.id)};
 const data={date:iso,duration_seconds:Math.round((Date.now()-start)/1000),source_snapshot:`Versión ${source.version} / HEAD local ${source.sha}; referencia documental V291.101 (20/12/2026)`,
  environment:'TEST exclusivamente',overall,gate,counts:count,execution_mode:{browser:!flags.has('--no-browser'),network:!flags.has('--no-network'),db_secret:dbEnabled,sonar_token:sonarEnabled,app_password:Boolean(env.E2E_TEST_PASSWORD)},cases:results};
 const md=[`# YÉBENES · Informe automático de regresión`,``,`**Resultado global: ${overall}**  ·  ${iso}`,``,
  `Entorno remoto: **Supabase TEST**, nunca DEMO.  ·  ${data.source_snapshot}`,``,
  `**Gate certificado: ${gate.status}.** Fallos diagnósticos: ${diagnosticFailures.length}; pendientes/no ejecutados: ${incomplete.length}. Un PASS certificado NO certifica los E2E pendientes.`, '',
  'Este documento distingue **PASS REAL** (prueba ejecutada sobre TEST en alcance limitado), **PASS ESTATICO**, **DIAGNOSTICO**, **FALLA**, **NO EJECUTADO** y **NO IMPLEMENTADO**. Un cron succeeded no prueba efectos RPC ni envío SMTP.','',
  `**${Object.entries(count).map(([k,v])=>`${k}: ${v}`).join(' · ')}**`,'',
  '| ID | Área | Estado | Comprobación | Backlog | Evidencia / límite |','|---|---|---|---|---|---|',
  ...results.map(r=>`| ${r.id} | ${r.domain} | **${r.status}** | ${r.summary.replaceAll('|','/')} | ${r.backlog} | ${r.evidence.replaceAll('|','/').replace(/\r?\n/g,' ').slice(0,360)} |`),'',
  '## Limitaciones estructurales','- Ninguna prueba mutante, RPC de administración o job Cron se invoca desde este workflow.',
  '- El catálogo y el historial de cron se leen mediante conexión TEST de **solo lectura**; sin secreto PostgreSQL quedan NO EJECUTADO.',
  '- Las pruebas Playwright disponibles incluyen recorridos parciales: no certifican el ciclo completo FUNC-01.',
  '- Sonar se consulta como información de MAIN; un Quality Gate FAILED ya documentado no implica por sí mismo regresión nueva.','',
  '## Evidencia técnica','Los fallos Playwright incluyen trazas/capturas en los artefactos de GitHub Actions. Revisar antes de compartir fuera del equipo. No se almacenan contraseñas ni JWT en el informe.',''
 ];
 fs.writeFileSync(path.join(reportDir,'reporte.json'),JSON.stringify(data,null,2));
 fs.writeFileSync(path.join(reportDir,'INFORME.md'),md.join('\n'));
 const badges=Object.entries(count).map(([k,v])=>`<div class="metric"><b>${v}</b><small>${esc(k)}</small></div>`).join('');
 const html=`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Yébenes - Regresión automática</title><style>
 body{margin:0;background:#f3f6fa;color:#182a47;font:15px/1.48 system-ui,Arial,sans-serif}.top{background:#122c58;color:white;padding:28px 5vw;border-bottom:5px solid #e8ba33}.top h1{font-size:clamp(23px,3vw,34px);margin:0}.top p{margin:6px 0}.container{max-width:1450px;margin:26px auto;padding:0 25px}.counts{display:flex;flex-wrap:wrap;gap:12px;margin:20px 0}.metric{border:1px solid #dfe5ec;background:white;padding:16px;min-width:132px;border-radius:12px}.metric b{display:block;font-size:27px}.metric small{font-weight:600} .notice{background:#fff8e4;border-left:5px solid #d9a41c;padding:15px 20px;margin:22px 0}table{border-collapse:collapse;width:100%;background:white;box-shadow:0 2px 8px #0000000d}td,th{padding:10px 12px;border-bottom:1px solid #e8edf2;text-align:left;vertical-align:top}th{background:#e2ebf7;position:sticky;top:0}td:nth-child(3){font-weight:800;white-space:nowrap}tr:hover{background:#f8fafc}footer{margin:30px 0;color:#586376}code{white-space:nowrap}.scroll{overflow-x:auto;border-radius:10px}</style></head><body><header class="top"><h1>C.D. Los Yébenes - Regresión automática</h1><p>${esc(iso)} · ${esc(data.environment)} · ${esc(overall)}</p><p>Vinculación a continuidad V291.101 · Sin operaciones de negocio mutantes</p></header><main class="container"><section class="counts">${badges}</section><p class="notice"><strong>Gate certificado: ${esc(gate.status)}.</strong> Fallos diagnósticos: ${diagnosticFailures.length}. Pendientes/no ejecutados: ${incomplete.length}. <br><strong>Alcance:</strong> PASS ESTATICO, lectura de catálogo y diagnóstico Cron son niveles distintos. No afirmar certificación E2E de cambios de equipo, mayorías de edad ni notificaciones sin pruebas funcionales con efectos verificados.</p><div class="scroll"><table><thead><tr><th>Prueba</th><th>Área</th><th>Estado</th><th>Objeto</th><th>ID backlog</th><th>Evidencia y límite</th></tr></thead><tbody>${results.map(r=>`<tr><td><code>${esc(r.id)}</code></td><td>${esc(r.domain)}</td><td>${esc(r.status)}</td><td>${esc(r.summary)}</td><td>${esc(r.backlog)}</td><td>${esc(r.evidence)}</td></tr>`).join('')}</tbody></table></div><footer>Informe local generado por e2e/automation/run.mjs. Ver Playwright report y matriz para casos individuales. No incluye credenciales.</footer></main></body></html>`;
 fs.writeFileSync(path.join(reportDir,'index.html'),html);
 try{execFileSync('node',['e2e/automation/backlog-report.mjs'],{cwd:root,stdio:'inherit',timeout:15000})}catch(err){console.error('Backlog report failed:',redact(err.message));process.exitCode=1;}
 try{execFileSync('node',['e2e/scripts/inventory-report.cjs'],{cwd:root,stdio:'inherit',timeout:15000})}catch(err){console.error('Inventory report failed:',redact(err.message));process.exitCode=1;}

 if(env.GITHUB_STEP_SUMMARY){fs.appendFileSync(env.GITHUB_STEP_SUMMARY,`\n## Yébenes · ${overall}\n\n${Object.entries(count).map(([k,v])=>`- ${k}: ${v}`).join('\n')}\n\nArtefacto: yebenes-regresion-informe.\n`)}
 console.log('\n'+'INFORME: '+path.join(reportDir,'index.html'));
 console.log('ESTADO: '+overall+'; '+JSON.stringify(count));
 if(!gatePassed){
   console.error('GATE CERTIFICADO FALLIDO: '+[...certifiedProblems.map(x=>x.id+':'+x.status),...runnerProblems.map(x=>x.id)].join(', '));
   process.exitCode=1;
 } else if(flags.has('--strict')&&incomplete.length){
   process.exitCode=2;
 } else {
   console.log('GATE CERTIFICADO PASS. Fallos diagnosticos: '+diagnosticFailures.length+'. Pendientes: '+incomplete.length);
 }

}
try{await staticSuite();await dbSuite();await apiSuite();await sonarSuite();await browserSuite();}catch(e){add('RUNNER','Automatización','FALLA','Error no controlado',redact(e.stack));}finally{report()}
