'use strict';
// V291.111 R2: TEST-only administrative discovery. No DML, no RPC execution.
const fs=require('node:fs');
const path=require('node:path');
const tls=require('node:tls');
// pg loaded only during remote execution
const {TEST_PROJECT_REF}=require('../automation/db-guard.cjs');
const out=path.resolve(__dirname,'../transactional-report/V111_ADMIN_DISCOVERY.json');
function validateTarget(raw,expectedRef){
 if(!raw||!expectedRef||expectedRef!==TEST_PROJECT_REF)throw Error('TEST_PROJECT_REF_MISMATCH');
 const u=new URL(raw);
 if(!['postgresql:','postgres:'].includes(u.protocol)||!u.password||u.searchParams.has('options'))throw Error('INVALID_DB_URL');
 const direct=u.hostname.toLowerCase()===`db.${expectedRef}.supabase.co`;
 const pooler=u.hostname.toLowerCase().endsWith('.pooler.supabase.com')&&decodeURIComponent(u.username).toLowerCase().endsWith(`.${expectedRef}`);
 if(!direct&&!pooler)throw Error('NON_TEST_DATABASE');
 return u;
}
async function discover(){
 const report={version:'V291.111-R2',mode:'ADMIN_READ_ONLY',certified:false,checks:[],schema:[],dataset:[],candidates:[],rpc:[]};
 let client,transaction=false;
 try{
  const u=validateTarget(process.env.SUPABASE_TEST_DB_URL,process.env.SUPABASE_TEST_PROJECT_REF);
  u.searchParams.delete('sslmode');
  const ca=fs.readFileSync(path.resolve(__dirname,'../automation/certs/prod-ca-2021.crt'),'utf8');
  const {Client}=require('pg');
  client=new Client({connectionString:u.toString(),ssl:{rejectUnauthorized:true,servername:u.hostname,ca:[...tls.rootCertificates,ca]},connectionTimeoutMillis:15000,query_timeout:15000});
  await client.connect();
  await client.query('BEGIN READ ONLY');transaction=true;
  await client.query("SET LOCAL statement_timeout = '10s'");
  const check=(await client.query("select current_database() db,current_setting('transaction_read_only') ro, current_user actor")).rows[0];
  if(check.db!=='postgres'||check.ro!=='on')throw Error('READ_ONLY_GUARD_FAILED');
  report.checks.push({name:'admin_read_only',status:'PASS',actor:check.actor});
  report.schema=(await client.query(`select n.nspname schema,c.relname table_name,a.attname column_name,format_type(a.atttypid,a.atttypmod) data_type
   from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
   join pg_catalog.pg_attribute a on a.attrelid=c.oid
   where n.nspname in ('public','private') and c.relkind in ('r','p','v') and a.attnum>0 and not a.attisdropped
   and c.relname in ('inscripciones','equipos','asignaciones_jugador_equipo','test_dataset_entities','auditoria','jugadores','personas','perf01a_rpc_idempotencia','perf01a_final_state_queue')
   order by n.nspname,c.relname,a.attnum`)).rows;
  report.rpc=(await client.query("select n.nspname schema,p.proname name,pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('perf01a_cambiar_equipo_autorizado_v2','perf01a_cambiar_equipo_v1') order by p.proname")).rows;
  const registry=report.schema.filter(x=>x.schema==='private'&&x.table_name==='test_dataset_entities').map(x=>x.column_name);
  if(['dataset_id','table_name','entity_id'].every(x=>registry.includes(x))){
   report.dataset=(await client.query("select table_name,count(*)::int total from private.test_dataset_entities where dataset_id=$1 group by table_name order by table_name",['TEST-S'])).rows;
   report.checks.push({name:'dataset_registry',status:report.dataset.length?'PASS':'BLOCKED'});
  }else report.checks.push({name:'dataset_registry',status:'BLOCKED',reason:'registry_not_found'});
  // Deliberately do not emit personal identifiers or select mutable rows until ownership mapping is independently reviewed.
  report.checks.push({name:'fixture_ownership',status:'BLOCKED',reason:'No fixture selected or modified'});
  report.checks.push({name:'authenticated_rpc',status:'BLOCKED',reason:'No JWT RPC executed'});
  await client.query('ROLLBACK');transaction=false;
 }catch(e){report.error=e.message;process.exitCode=1; if(transaction)try{await client.query('ROLLBACK')}catch{}}
 finally{if(client)await client.end().catch(()=>{});fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({version:report.version,mode:report.mode,checks:report.checks,error:report.error||null,schema_count:report.schema.length,dataset_count:report.dataset.length}));}
}
if(require.main===module)discover();
module.exports={validateTarget};
