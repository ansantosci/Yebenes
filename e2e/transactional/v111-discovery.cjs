// V291.111: discovery-only. No SQL writes, no RPC execution.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const tls=require('node:tls');
const {assertDbTarget}=require('../automation/db-guard.cjs');
const {Client}=require('pg');
const output=path.join(process.cwd(),'e2e','transactional-report');
const save=(name,data)=>{fs.mkdirSync(output,{recursive:true});fs.writeFileSync(path.join(output,name),JSON.stringify(data,null,2)+'\n')};
async function main(){
 const url=process.env.YEB_TEST_READONLY_DATABASE_URL;
 if(!url)throw Error('READONLY_DATABASE_URL_MISSING');
 assertDbTarget(url);
 const dbUrl=new URL(url);dbUrl.searchParams.delete('sslmode');
 const supabaseCa=fs.readFileSync(path.resolve(__dirname,'../automation/certs/prod-ca-2021.crt'),'utf8');
 const client=new Client({connectionString:dbUrl.toString(),ssl:{rejectUnauthorized:true,servername:dbUrl.hostname,ca:[...tls.rootCertificates,supabaseCa]},connectionTimeoutMillis:15000,query_timeout:15000});
 const report={version:'V291.111',mode:'READ_ONLY',certified:false,checks:[],candidates:[]};
 try{
  await client.connect();await client.query('BEGIN READ ONLY');
  const env=await client.query("select current_database() db,current_user actor,current_setting('transaction_read_only') ro");
  const e=env.rows[0];if(e.db!=='postgres'||e.ro!=='on'||!e.actor.includes('audit_reader'))throw Error('UNSAFE_DATABASE_IDENTITY');
  report.checks.push({name:'readonly_auditor',status:'PASS',actor:e.actor});
  const catalog=await client.query(`select table_schema,table_name,column_name from information_schema.columns where (table_schema='public' and table_name in ('inscripciones','equipos','asignaciones_jugador_equipo','persona_roles','personas','jugadores','auditoria')) or (table_schema='private' and table_name='test_dataset_entities') order by table_schema,table_name,ordinal_position`);
  report.columns=catalog.rows;
  const funcs=await client.query("select n.nspname schema,p.proname name,pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('perf01a_cambiar_equipo_autorizado_v2','perf01a_cambiar_equipo_v1') order by p.proname");
  report.functions=funcs.rows;
  // No candidate selection until dataset ownership can be proven by catalog + explicit registry relationship.
  report.checks.push({name:'fixture_ownership',status:'BLOCKED',reason:'Requires explicit TEST-S registry mapping and independent review before any write'});
  report.checks.push({name:'jwt_authenticated',status:'BLOCKED',reason:'No authenticated RPC executed'});
  report.checks.push({name:'rollback_and_external_effects',status:'BLOCKED',reason:'No write attempted; transaction rollback not proof for HTTP/SMTP'});
  await client.query('ROLLBACK');
 }catch(err){try{await client.query('ROLLBACK')}catch{};report.error=err.message;process.exitCode=1}finally{await client.end().catch(()=>{});save('V111_DISCOVERY.json',report);console.log(JSON.stringify({version:report.version,mode:report.mode,certified:report.certified,checks:report.checks,error:report.error||null}))}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
