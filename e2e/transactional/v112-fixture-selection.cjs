'use strict';
// V291.112: selection-only; no DML, no RPC, no credentials in artifacts.
const fs=require('node:fs');
const path=require('node:path');
const tls=require('node:tls');
const {validateTarget}=require('./v111-admin-discovery.cjs');
const {TEST_PROJECT_REF}=require('../automation/db-guard.cjs');
const out=path.resolve(__dirname,'../transactional-report/V112_FIXTURE_SELECTION.json');
const sql=`WITH synthetic AS (
 SELECT entity_id FROM private.test_dataset_entities
 WHERE dataset_id=$1 AND table_name='inscripciones'
), active_assignments AS (
 SELECT inscripcion_id,count(*)::int AS active_count,min(equipo_id::text)::uuid AS current_team
 FROM public.asignaciones_jugador_equipo WHERE fecha_hasta IS NULL GROUP BY inscripcion_id
), candidates AS (
 SELECT i.id,i.perf01a_revision,i.estado,i.temporada_id,i.categoria_id,
 a.current_team,a.active_count,j.activo AS player_active,
 (SELECT count(*)::int FROM public.equipos e WHERE e.temporada_id=i.temporada_id
 AND e.categoria_id=i.categoria_id AND e.activo IS TRUE AND e.id<>a.current_team) AS destination_count
 FROM public.inscripciones i JOIN synthetic s ON s.entity_id=i.id
 JOIN public.jugadores j ON j.id=i.jugador_id
 JOIN active_assignments a ON a.inscripcion_id=i.id
 WHERE a.active_count=1 AND j.activo IS TRUE
 AND i.estado NOT IN ('pendiente_revision_inicial','devuelta_familia','cancelada')
)
SELECT count(*)::int AS eligible_count,
 count(*) FILTER (WHERE destination_count>0)::int AS with_destination,
 count(*) FILTER (WHERE destination_count=0)::int AS without_destination
FROM candidates`;
async function main(){
 const report={version:'V291.112',mode:'ADMIN_READ_ONLY',certified:false,checks:[],summary:null,selected_fixture:null};
 let client,started=false;
 try{
  const u=validateTarget(process.env.SUPABASE_TEST_DB_URL,process.env.SUPABASE_TEST_PROJECT_REF);
  u.searchParams.delete('sslmode');
  const ca=fs.readFileSync(path.resolve(__dirname,'../automation/certs/prod-ca-2021.crt'),'utf8');
  const {Client}=require('pg');
  client=new Client({connectionString:u.toString(),ssl:{rejectUnauthorized:true,servername:u.hostname,ca:[...tls.rootCertificates,ca]},connectionTimeoutMillis:15000,query_timeout:15000});
  await client.connect();await client.query('BEGIN READ ONLY');started=true;
  await client.query("SET LOCAL statement_timeout='10s'");
  const identity=(await client.query("select current_database() db,current_setting('transaction_read_only') ro,current_user actor")).rows[0];
  if(identity.db!=='postgres'||identity.ro!=='on')throw Error('READ_ONLY_GUARD_FAILED');
  report.checks.push({name:'read_only_test',status:'PASS'});
  const registry=(await client.query("select count(*)::int n from private.test_dataset_entities where dataset_id=$1 and table_name='inscripciones'",['TEST-S'])).rows[0].n;
  report.checks.push({name:'synthetic_inscription_registry',status:registry>0?'PASS':'BLOCKED',count:registry});
  if(registry>0){report.summary=(await client.query(sql,['TEST-S'])).rows[0];report.checks.push({name:'eligible_fixture_candidates',status:report.summary.with_destination>0?'PASS':'BLOCKED'});}
  // Deliberately do not select or publish individual identifiers: eligibility alone does not establish isolation.
  report.checks.push({name:'exclusive_fixture_and_rollback',status:'BLOCKED',reason:'No dedicated fixture or rollback proof'});
  report.checks.push({name:'authenticated_rpc115',status:'BLOCKED',reason:'No authenticated write executed'});
  await client.query('ROLLBACK');started=false;
 }catch(e){report.error=e.message;process.exitCode=1;if(started)try{await client.query('ROLLBACK')}catch{}}
 finally{if(client)await client.end().catch(()=>{});fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({version:report.version,checks:report.checks,error:report.error||null}));}
}
if(require.main===module)main();
module.exports={sql};
