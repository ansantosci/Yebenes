'use strict';
// V291.108: remote readiness evidence only. No RPC invocation, no writes, no JWT simulation.
const fs=require('node:fs');
const path=require('node:path');
const tls=require('node:tls');
const {assertDbTarget}=require('../automation/db-guard.cjs');
const reportDir=process.env.YEB_TRANSACTIONAL_REPORT_DIR||path.resolve(__dirname,'../transactional-report');
const url=process.env.YEB_TEST_READONLY_DATABASE_URL;
const result={schema:'yebenes.transactional-live-readiness.v1',revision:'V291.109',mode:'READ_ONLY',certified:false,writes:false,checks:[]};
function add(id,status,detail){result.checks.push({id,status,detail});}
async function main(){
 if(!url){add('TEST-DB-CONNECTION','BLOCKED','YEB_TEST_READONLY_DATABASE_URL no configurada');return;}
 assertDbTarget(url);
 const {Client}=require('pg');
 const dbUrl=new URL(url);dbUrl.searchParams.delete('sslmode');
 const supabaseCa=fs.readFileSync(path.resolve(__dirname,'../automation/certs/prod-ca-2021.crt'),'utf8');
 const client=new Client({connectionString:dbUrl.toString(),ssl:{rejectUnauthorized:true,servername:dbUrl.hostname,ca:[...tls.rootCertificates,supabaseCa]},connectionTimeoutMillis:15000,query_timeout:15000});
 let started=false;
 try{
  await client.connect();
  await client.query('BEGIN READ ONLY');started=true;
  const ctx=await client.query("SELECT current_database() AS database, current_user AS role, current_setting('transaction_read_only') AS read_only");
  const c=ctx.rows[0];
  if(c.read_only!=='on'||c.role!=='yebenes_audit_reader'||c.database!=='postgres')throw Error('Contexto de auditoria inesperado');
  add('TEST-READONLY-CONTEXT','PASS','Rol lector y transaccion READ ONLY verificados');
  // Enumerate visible signatures and schemas before evaluating expected names.
  const defs=await client.query(`SELECT n.nspname AS schema, p.proname AS name,
    pg_get_function_identity_arguments(p.oid) AS arguments,
    p.prosecdef AS security_definer, p.provolatile AS volatility
    FROM pg_catalog.pg_proc p JOIN pg_catalog.pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname NOT IN ('pg_catalog','information_schema')
      AND (p.proname LIKE '%mayoria%' OR p.proname LIKE '%mayor%edad%'
           OR p.proname IN ('perf01a_cambiar_equipo_autorizado_v2','perf01a_cambiar_equipo_v1'))
    ORDER BY n.nspname,p.proname`);
  result.catalog=defs.rows;
  const expected=['perf01a_cambiar_equipo_autorizado_v2','perf01a_cambiar_equipo_v1',
    'procesar_preparacion_mayoria_edad','procesar_mayorias_edad'];
  for(const name of expected){
   const matches=defs.rows.filter(r=>r.name===name);
   const inPublic=matches.filter(r=>r.schema==='public');
   const alternatives=defs.rows.filter(r=>r.name!==name && /mayor/i.test(r.name)).map(r=>`${r.schema}.${r.name}(${r.arguments})`);
   const detail=inPublic.length?`Presente en public: ${inPublic.map(r=>r.arguments).join(' | ')}`:
     matches.length?`Existe fuera de public: ${matches.map(r=>r.schema).join(', ')}`:
     `No visible con nombre esperado; alternativas visibles: ${alternatives.join('; ')||'ninguna'}`;
   add(`RPC-${name}`,inPublic.length?'PASS':'BLOCKED',detail);
  }
  // cron.job is not necessarily visible to the audit reader, even if the job exists.
  const cronAccess=await client.query(`SELECT to_regclass('cron.job')::text AS relation,
    CASE WHEN to_regnamespace('cron') IS NULL THEN false ELSE has_schema_privilege(current_user,to_regnamespace('cron'),'USAGE') END AS schema_usage,
    CASE WHEN to_regclass('cron.job') IS NULL THEN false ELSE has_table_privilege(current_user,to_regclass('cron.job'),'SELECT') END AS can_select`);
  result.cron_visibility=cronAccess.rows[0];
  if(!result.cron_visibility.relation || !result.cron_visibility.can_select){
   add('DAILY-CRON-CONFIG','BLOCKED','Cron no visible para el rol auditor; no implica que el job no exista');
  }else{
   const cron=await client.query("SELECT jobid,jobname,schedule,active FROM cron.job WHERE jobname='mantenimiento-diario-club'");
   result.cron_matches=cron.rows;
   if(cron.rows.length!==1){
    const visible=await client.query("SELECT jobid,jobname,schedule,active FROM cron.job WHERE jobname ILIKE '%mantenimiento%' ORDER BY jobid LIMIT 20");
    result.cron_candidates=visible.rows;
    add('DAILY-CRON-CONFIG','INCONCLUSIVE',`Sin jobs visibles para auditor (SELECT=${result.cron_visibility.can_select}); no demuestra ausencia del Cron. Coincidencias exactas: ${cron.rows.length}; candidatos visibles: ${visible.rows.map(r=>r.jobname).join(', ')||'ninguno'}. Contrastar con auditoria Cron independiente.`);
   }else{
    const job=cron.rows[0];
    add('DAILY-CRON-CONFIG',job.active&&job.schedule==='0 5 * * *'?'PASS':'BLOCKED',`jobid=${job.jobid}; schedule=${job.schedule}; active=${job.active}`);
    const historyAccess=await client.query("SELECT to_regclass('cron.job_run_details')::text AS relation, CASE WHEN to_regclass('cron.job_run_details') IS NULL THEN false ELSE has_table_privilege(current_user,to_regclass('cron.job_run_details'),'SELECT') END AS can_select");
    if(historyAccess.rows[0].relation&&historyAccess.rows[0].can_select){
     const runs=await client.query('SELECT runid,status,start_time,end_time FROM cron.job_run_details WHERE jobid=$1 ORDER BY start_time DESC LIMIT 8',[job.jobid]);
     result.daily_runs=runs.rows;
     add('DAILY-CRON-HISTORY',runs.rows.length?'PASS':'BLOCKED',`${runs.rows.length} ejecuciones individuales; succeeded no acredita efectos funcionales`);
    }else add('DAILY-CRON-HISTORY','BLOCKED','Historial Cron no visible para rol auditor');
   }
  }
  await client.query('ROLLBACK');started=false;
 }finally{if(started)await client.query('ROLLBACK').catch(()=>{});await client.end().catch(()=>{});}
}
(async()=>{try{await main()}catch(e){add('LIVE-READINESS-ERROR','BLOCKED',String(e.message).replace(/postgres(?:ql)?:\/\/[^\s]+/g,'[REDACTED]'));process.exitCode=1}finally{fs.mkdirSync(reportDir,{recursive:true});fs.writeFileSync(path.join(reportDir,'live-readiness.json'),JSON.stringify(result,null,2)+'\n');fs.writeFileSync(path.join(reportDir,'LIVE_READINESS.md'),'# V291.109 - Contrato real y limites de visibilidad Cron\n\n'+result.checks.map(x=>`- **${x.status}** ${x.id}: ${x.detail}`).join('\n')+'\n\nNo certifica efectos de negocio ni autoriza escrituras.\n');console.log(`V291.108 live readiness: ${result.checks.length} controles, sin escrituras.`)}})();
