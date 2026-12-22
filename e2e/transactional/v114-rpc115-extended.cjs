'use strict';
// V291.114: opt-in, single-connection SQL transaction, always rollback.
// This verifies SQL behavior only. It does NOT certify real HTTP/JWT authentication.
const fs=require('node:fs');
const path=require('node:path');
const tls=require('node:tls');
const crypto=require('node:crypto');
const {validateTarget}=require('./v111-admin-discovery.cjs');
const output=path.resolve(__dirname,'../transactional-report/V114_RPC115_EXTENDED.json');
const pick=`WITH s AS (SELECT entity_id FROM private.test_dataset_entities WHERE dataset_id='TEST-S' AND table_name='inscripciones'), a AS (SELECT inscripcion_id,count(*) n,min(equipo_id::text)::uuid old_team FROM public.asignaciones_jugador_equipo WHERE fecha_hasta IS NULL GROUP BY inscripcion_id)
SELECT i.id inscripcion_id,i.perf01a_revision revision,a.old_team,e.id new_team
FROM public.inscripciones i JOIN s ON s.entity_id=i.id JOIN public.jugadores j ON j.id=i.jugador_id JOIN a ON a.inscripcion_id=i.id
JOIN LATERAL (SELECT e.id FROM public.equipos e WHERE e.temporada_id=i.temporada_id AND e.categoria_id=i.categoria_id AND e.activo IS TRUE AND e.id<>a.old_team ORDER BY e.id LIMIT 1) e ON true
WHERE j.activo IS TRUE AND a.n=1 AND i.estado NOT IN ('pendiente_revision_inicial','devuelta_familia','cancelada')
ORDER BY i.id LIMIT 1`;
const profile=`SELECT pr.id role_id,p.auth_user_id actor FROM public.persona_roles pr JOIN public.personas p ON p.id=pr.persona_id JOIN private.rol_capacidades rc ON rc.rol_id=pr.rol_id JOIN auth.users au ON au.id=p.auth_user_id AND au.email='club.test@yebenes.test' WHERE pr.activo IS TRUE AND p.activo IS TRUE AND p.auth_user_id IS NOT NULL AND rc.capacidad_codigo='players.manage' AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,(now() AT TIME ZONE 'Europe/Madrid')::date) ORDER BY pr.id LIMIT 1`;
function assert(x,m){if(!x)throw Error(m)}
async function main(){
 const r={version:'V291.114',mode:'SQL_ROLLBACK_SIMULATED_IDENTITY_EXTENDED',certified_http_jwt:false,committed:false,checks:[]};let db,tx=false;
 try{
  assert(process.env.V114_ENABLE_SQL_ROLLBACK==='I_UNDERSTAND_SQL_ONLY','EXPLICIT_OPT_IN_REQUIRED');
  const u=validateTarget(process.env.SUPABASE_TEST_DB_URL,process.env.SUPABASE_TEST_PROJECT_REF);u.searchParams.delete('sslmode');
  const ca=fs.readFileSync(path.resolve(__dirname,'../automation/certs/prod-ca-2021.crt'),'utf8');
  const {Client}=require('pg');db=new Client({connectionString:u.toString(),ssl:{rejectUnauthorized:true,servername:u.hostname,ca:[...tls.rootCertificates,ca]},connectionTimeoutMillis:15000,query_timeout:15000});await db.connect();
  await db.query('BEGIN');tx=true;
  await db.query("SET LOCAL statement_timeout='12s'");await db.query("SET LOCAL lock_timeout='2s'");
  const id=(await db.query("SELECT current_database() db,current_user actor,current_setting('transaction_read_only') ro")).rows[0];
  assert(id.db==='postgres'&&id.actor==='postgres'&&id.ro==='off','DATABASE_IDENTITY_GUARD');
  // Refuse to run if any non-internal trigger function calls external transports.
  const triggers=await db.query(`SELECT pg_get_functiondef(t.tgfoid) definition FROM pg_trigger t WHERE NOT t.tgisinternal AND t.tgrelid IN ('public.inscripciones'::regclass,'public.asignaciones_jugador_equipo'::regclass,'public.auditoria'::regclass)`);
  assert(triggers.rows.every(x=>!/(net\.|http_|https?:|dblink|pg_notify|lo_export|copy\s)/i.test(x.definition)),'POTENTIAL_EXTERNAL_TRIGGER_EFFECT');
  const f=(await db.query(pick)).rows[0],p=(await db.query(profile)).rows[0];assert(f&&p,'NO_SYNTHETIC_FIXTURE_OR_AUTHORIZED_PROFILE');
  // Simulated auth.uid via session claim, NOT an actual signed JWT.
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[p.actor]);
  const before=await db.query('SELECT perf01a_revision FROM public.inscripciones WHERE id=$1',[f.inscripcion_id]);
  const beforeAssignments=await db.query('SELECT count(*)::int n FROM public.asignaciones_jugador_equipo WHERE inscripcion_id=$1',[f.inscripcion_id]);
  const key=crypto.randomUUID();
  const params=[f.inscripcion_id,f.new_team,f.revision,p.role_id,key,'V113 SQL rollback verification'];
  const changed=(await db.query('SELECT public.perf01a_cambiar_equipo_autorizado_v2($1,$2,$3,$4,$5,$6) result',params)).rows[0].result;
  assert(changed.cambiado===true,'RPC_DID_NOT_CHANGE_TEAM');
  const revision=(await db.query('SELECT perf01a_revision FROM public.inscripciones WHERE id=$1',[f.inscripcion_id])).rows[0].perf01a_revision;
  assert(BigInt(revision)===BigInt(before.rows[0].perf01a_revision)+1n,'CAS_INCREMENT_NOT_ONE');r.checks.push({name:'cas_increment',status:'PASS'});
  const active=(await db.query('SELECT equipo_id FROM public.asignaciones_jugador_equipo WHERE inscripcion_id=$1 AND fecha_hasta IS NULL',[f.inscripcion_id])).rows;
  assert(active.length===1&&active[0].equipo_id===f.new_team,'ACTIVE_ASSIGNMENT_MISMATCH');r.checks.push({name:'assignment',status:'PASS'});
  const replay=(await db.query('SELECT public.perf01a_cambiar_equipo_autorizado_v2($1,$2,$3,$4,$5,$6) result',params)).rows[0].result;
  assert(JSON.stringify(replay)===JSON.stringify(changed),'IDEMPOTENCY_REPLAY_CHANGED');r.checks.push({name:'idempotency_replay',status:'PASS'});
  const afterAssignments=(await db.query('SELECT count(*)::int n FROM public.asignaciones_jugador_equipo WHERE inscripcion_id=$1',[f.inscripcion_id])).rows[0].n;
  assert(afterAssignments===beforeAssignments.rows[0].n+1,'DUPLICATE_ASSIGNMENTS');
  const audit=(await db.query("SELECT count(*)::int n FROM public.auditoria WHERE entidad_id=$1 AND accion='perf01a_cambiar_equipo' AND metadata->>'idempotency_key'=$2",[f.inscripcion_id,key])).rows[0].n;
  assert(audit===1,'AUDIT_NOT_EXACTLY_ONE');r.checks.push({name:'audit',status:'PASS'});
  // Negative CAS scenario: isolate expected rejection in a savepoint.
  // The rejection may be represented as an exception or as a non-changing result.
  await db.query('SAVEPOINT v114_stale');
  let staleError=null,staleResult=null;
  try {
    staleResult=(await db.query('SELECT public.perf01a_cambiar_equipo_autorizado_v2($1,$2,$3,$4,$5,$6) result',
      [f.inscripcion_id,f.old_team,f.revision,p.role_id,crypto.randomUUID(),'V114 stale CAS negative test'])).rows[0].result;
  } catch(e) { staleError=e.message; }
  await db.query('ROLLBACK TO SAVEPOINT v114_stale');
  await db.query('RELEASE SAVEPOINT v114_stale');
  const staleRev=(await db.query('SELECT perf01a_revision FROM public.inscripciones WHERE id=$1',[f.inscripcion_id])).rows[0].perf01a_revision;
  assert(String(staleRev)===String(revision),'STALE_CAS_CHANGED_REVISION');
  assert(staleError || staleResult?.cambiado!==true,'STALE_CAS_WAS_ACCEPTED');
  r.checks.push({name:'stale_cas_rejected',status:'PASS'});
  // Verify that the SQL transaction did not create an unexpected second active assignment.
  const activeAgain=(await db.query('SELECT equipo_id FROM public.asignaciones_jugador_equipo WHERE inscripcion_id=$1 AND fecha_hasta IS NULL',[f.inscripcion_id])).rows;
  assert(activeAgain.length===1 && activeAgain[0].equipo_id===f.new_team,'NEGATIVE_CASE_ASSIGNMENT_DRIFT');
  r.checks.push({name:'negative_case_no_assignment_drift',status:'PASS'});
  await db.query('ROLLBACK');tx=false;r.checks.push({name:'rollback_executed',status:'PASS'});
  const post=await db.query('SELECT perf01a_revision FROM public.inscripciones WHERE id=$1',[f.inscripcion_id]);
  assert(String(post.rows[0].perf01a_revision)===String(before.rows[0].perf01a_revision),'ROLLBACK_REVISION_PERSISTED');
  const residue=(await db.query('SELECT count(*)::int n FROM private.perf01a_rpc_idempotencia WHERE idempotency_key=$1',[key])).rows[0].n;
  assert(residue===0,'ROLLBACK_IDEMPOTENCY_RESIDUE');r.checks.push({name:'rollback_verified',status:'PASS'});r.sql_rollback_verified=true;
 }catch(e){r.error=e.message;process.exitCode=1;}finally{if(tx&&db)try{await db.query('ROLLBACK')}catch{};if(db)await db.end().catch(()=>{});fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify({version:r.version,checks:r.checks,error:r.error||null}));}
}
if(require.main===module)main();module.exports={pick,profile};
