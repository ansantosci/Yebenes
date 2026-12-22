'use strict';
// V291.115: real signed JWT, TEST-S only. Positive writes require explicit manual opt-in.
const fs=require('node:fs');
const path=require('node:path');
const tls=require('node:tls');
const crypto=require('node:crypto');
const {Client}=require('pg');
const {validateTarget}=require('./v111-admin-discovery.cjs');
const {pick,profile}=require('./v113-rpc115-rollback.cjs');
const reportFile=path.resolve(__dirname,'../transactional-report/V115_JWT_FUNCTIONAL.json');
// PostgreSQL uuid accepts canonical UUIDs regardless of version/variant bits.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function requireUuid(value,field){assert(typeof value==='string' && UUID.test(value),'INVALID_FIXTURE_'+field);return value;}
function assert(x,m){if(!x)throw Error(m)}
function validateMode(mode){assert(['READ_ONLY','PERSIST_TEST_S'].includes(mode),'INVALID_MODE');return mode}
function config(){
 const ref=process.env.SUPABASE_TEST_PROJECT_REF;
 const dbUrl=validateTarget(process.env.SUPABASE_TEST_DB_URL,ref);
 const source=fs.readFileSync(path.resolve(__dirname,'../../config.js'),'utf8');
 const block=source.match(/test:\s*Object\.freeze\(\{([\s\S]*?)\}\)/)?.[1]||'';
 const url=block.match(/supabaseUrl:\s*'([^']+)'/)?.[1];
 const key=block.match(/supabasePublishableKey:\s*'([^']+)'/)?.[1];
 assert(url===`https://${ref}.supabase.co` && /^sb_publishable_/.test(key||''),'TEST_API_CONFIG_MISMATCH');
 assert(process.env.TEST_APP_USER_PASSWORD,'TEST_PASSWORD_MISSING');
 dbUrl.searchParams.delete('sslmode');
 return {url,key,dbUrl};
}
async function request(url,options){
 const res=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(18000)});
 const text=await res.text();let body;try{body=JSON.parse(text)}catch{body={}};
 return {status:res.status,ok:res.ok,body};
}
async function login(cfg,email){
 const res=await request(`${cfg.url}/auth/v1/token?grant_type=password`,{method:'POST',headers:{apikey:cfg.key,'Content-Type':'application/json'},body:JSON.stringify({email,password:process.env.TEST_APP_USER_PASSWORD})});
 assert(res.ok&&res.body.access_token,'AUTH_FAILED_'+email.split('@')[0]);return res.body.access_token;
}
async function rpc(cfg,jwt,params){return request(`${cfg.url}/rest/v1/rpc/perf01a_cambiar_equipo_autorizado_v2`,{method:'POST',headers:{apikey:cfg.key,Authorization:`Bearer ${jwt}`,'Content-Type':'application/json'},body:JSON.stringify(params)})}
function isAuthorizationDenial(response){return [400,403].includes(response.status)&&response.body?.code==='P0001'&&response.body?.message==='PERF01A_PROFILE_UNAUTHORIZED'}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b)}
function argumentsFor(f,role,key){return {p_inscripcion_id:f.inscripcion_id,p_equipo_nuevo_id:f.new_team,p_revision_esperada:Number(f.revision),p_persona_rol_id:role,p_idempotency_key:key,p_motivo:'V291.115 TEST-S certification'}}
async function main(){
 const r={version:'V291.115',mode:process.env.V115_MODE||'READ_ONLY',certified:false,checks:[],committed:false,jwt_real:false,reset_required:false};let db;
 try{
  validateMode(r.mode);
  if(r.mode==='PERSIST_TEST_S')assert(process.env.V115_CONFIRM==='ALLOW_TEST_S_PERSISTENT_WRITES','EXPLICIT_WRITE_CONFIRMATION_REQUIRED');
  const cfg=config();const ca=fs.readFileSync(path.resolve(__dirname,'../automation/certs/prod-ca-2021.crt'),'utf8');
  db=new Client({connectionString:cfg.dbUrl.toString(),ssl:{rejectUnauthorized:true,servername:cfg.dbUrl.hostname,ca:[...tls.rootCertificates,ca]},connectionTimeoutMillis:15000,query_timeout:15000});await db.connect();
  await db.query('BEGIN READ ONLY');await db.query("SET LOCAL statement_timeout='10s'");
  const identity=(await db.query("SELECT current_database() db,current_user actor,current_setting('transaction_read_only') ro")).rows[0];
  assert(identity.db==='postgres'&&identity.actor==='postgres'&&identity.ro==='on','TEST_READ_ONLY_GUARD');
  const f=(await db.query(pick)).rows[0],p=(await db.query(profile)).rows[0];assert(f&&p,'NO_TEST_S_FIXTURE');
  // Both the inscription and its existing assignment must be owned by TEST-S.
  const owned=(await db.query("SELECT count(*)::int n FROM public.asignaciones_jugador_equipo a JOIN private.test_dataset_entities d ON d.dataset_id='TEST-S' AND d.table_name='asignaciones_jugador_equipo' AND d.entity_id=a.id WHERE a.inscripcion_id=$1 AND a.fecha_hasta IS NULL",[f.inscripcion_id])).rows[0].n;
  assert(owned===1,'ORIGIN_ASSIGNMENT_NOT_TEST_S');
  // Catalog teams are shared reference data; TEST-S owns the inscription and initial assignment.
  assert(String(f.new_team)!==String(f.old_team),'DESTINATION_EQUALS_ORIGIN');
  requireUuid(f.inscripcion_id,'INSCRIPCION_ID');requireUuid(f.new_team,'NEW_TEAM');requireUuid(p.role_id,'CLUB_ROLE_ID');
  const coach=(await db.query("SELECT pr.id role_id FROM public.persona_roles pr JOIN public.personas pe ON pe.id=pr.persona_id JOIN auth.users au ON au.id=pe.auth_user_id AND au.email='coach.test@yebenes.test' WHERE pr.activo IS TRUE AND pe.activo IS TRUE AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,(now() AT TIME ZONE 'Europe/Madrid')::date) ORDER BY pr.id LIMIT 1")).rows[0];
  assert(coach,'COACH_ROLE_NOT_FOUND');requireUuid(coach.role_id,'COACH_ROLE_ID');
  const perms=(await db.query("SELECT EXISTS(SELECT 1 FROM public.persona_roles pr JOIN public.personas pe ON pe.id=pr.persona_id JOIN auth.users au ON au.id=pe.auth_user_id AND au.email='coach.test@yebenes.test' JOIN private.rol_capacidades rc ON rc.rol_id=pr.rol_id WHERE rc.capacidad_codigo='players.manage' AND pr.activo AND pe.activo AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,(now() AT TIME ZONE 'Europe/Madrid')::date)) allowed")).rows[0];
  assert(perms.allowed===false,'COACH_HAS_MANAGE_CAPABILITY');
  const economicTables=['pagos_inscripcion','situacion_economica_inscripcion'];
  const economic={};for(const table of economicTables){const exists=(await db.query('SELECT to_regclass($1) IS NOT NULL yes',[`public.${table}`])).rows[0].yes;assert(exists,'ECON_TABLE_MISSING_'+table);economic[table]=(await db.query(`SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.id), '[]'::jsonb) snapshot FROM public.${table} x WHERE inscripcion_id=$1`,[f.inscripcion_id])).rows[0].snapshot;}
  await db.query('ROLLBACK');
  r.checks.push({name:'fixture_and_economy_baseline',status:'PASS'});
  const clubJwt=await login(cfg,'club.test@yebenes.test');const coachJwt=await login(cfg,'coach.test@yebenes.test');r.jwt_real=true;
  const key=crypto.randomUUID();const args=argumentsFor(f,coach.role_id,key);
  // Negative HTTP request is safe: unauthorized actor must not mutate anything.
  const denied=await rpc(cfg,coachJwt,args);
  assert(isAuthorizationDenial(denied),'COACH_DENIAL_NOT_AUTHORIZATION');
  r.checks.push({name:'coach_http_jwt_denied',status:'PASS',http_status:denied.status});
  const verifyNegative=(await db.query('SELECT perf01a_revision FROM public.inscripciones WHERE id=$1',[f.inscripcion_id])).rows[0];
  assert(String(verifyNegative.perf01a_revision)===String(f.revision),'DENIED_REQUEST_CHANGED_REVISION');
  r.checks.push({name:'denied_request_no_revision_change',status:'PASS'});
  if(r.mode==='READ_ONLY'){r.checks.push({name:'positive_http_write',status:'NOT_RUN',reason:'manual opt-in required'});return;}
  // A persistent HTTP request is not protected by a SQL rollback. Do not retry on ambiguity.
  r.reset_required=true;
  const success=await rpc(cfg,clubJwt,argumentsFor(f,p.role_id,key));
  assert(success.ok&&success.body?.cambiado===true,'CLUB_RPC_NOT_SUCCESSFUL_HTTP_'+success.status);
  r.committed=true;r.checks.push({name:'club_http_jwt_persistent_change',status:'PASS'});
  const after=(await db.query('SELECT perf01a_revision FROM public.inscripciones WHERE id=$1',[f.inscripcion_id])).rows[0];
  assert(BigInt(after.perf01a_revision)===BigInt(f.revision)+1n,'PERSISTENT_CAS_MISMATCH');
  const active=(await db.query('SELECT equipo_id FROM public.asignaciones_jugador_equipo WHERE inscripcion_id=$1 AND fecha_hasta IS NULL',[f.inscripcion_id])).rows;
  assert(active.length===1&&active[0].equipo_id===f.new_team,'PERSISTENT_ASSIGNMENT_MISMATCH');
  r.checks.push({name:'persistent_cas_and_assignment',status:'PASS'});
  const assignmentCountBeforeReplay=(await db.query('SELECT count(*)::int n FROM public.asignaciones_jugador_equipo WHERE inscripcion_id=$1',[f.inscripcion_id])).rows[0].n;
  const auditCountBeforeReplay=(await db.query("SELECT count(*)::int n FROM public.auditoria WHERE entidad_id=$1 AND accion='perf01a_cambiar_equipo'",[f.inscripcion_id])).rows[0].n;
  const replay=await rpc(cfg,clubJwt,argumentsFor(f,p.role_id,key));
  assert(replay.ok&&JSON.stringify(replay.body)===JSON.stringify(success.body),'HTTP_IDEMPOTENCY_REPLAY_FAILED');
  const assignmentCountAfterReplay=(await db.query('SELECT count(*)::int n FROM public.asignaciones_jugador_equipo WHERE inscripcion_id=$1',[f.inscripcion_id])).rows[0].n;
  const auditCountAfterReplay=(await db.query("SELECT count(*)::int n FROM public.auditoria WHERE entidad_id=$1 AND accion='perf01a_cambiar_equipo'",[f.inscripcion_id])).rows[0].n;
  const revisionAfterReplay=(await db.query('SELECT perf01a_revision FROM public.inscripciones WHERE id=$1',[f.inscripcion_id])).rows[0].perf01a_revision;
  assert(assignmentCountAfterReplay===assignmentCountBeforeReplay&&auditCountAfterReplay===auditCountBeforeReplay&&String(revisionAfterReplay)===String(after.perf01a_revision),'REPLAY_PERSISTED_SIDE_EFFECTS');
  r.checks.push({name:'http_idempotency_replay',status:'PASS'});
  const audit=(await db.query("SELECT count(*)::int n FROM public.auditoria WHERE entidad_id=$1 AND accion='perf01a_cambiar_equipo' AND metadata->>'idempotency_key'=$2",[f.inscripcion_id,key])).rows[0].n;
  assert(audit===1,'PERSISTENT_AUDIT_MISMATCH');r.checks.push({name:'persistent_audit',status:'PASS'});
  // Payment ledger must remain immutable; derived economic situation must be recalculated.
  const paymentsNow=(await db.query("SELECT COALESCE(jsonb_agg(to_jsonb(x) ORDER BY x.id), '[]'::jsonb) snapshot FROM public.pagos_inscripcion x WHERE inscripcion_id=$1",[f.inscripcion_id])).rows[0].snapshot;
  assert(same(paymentsNow,economic.pagos_inscripcion),'PAYMENT_LEDGER_CHANGED');
  r.checks.push({name:'payment_ledger_unchanged',status:'PASS'});
  // Independent read-only oracle based on migration 112: configuration, confirmed payments and fractionation.
  // Do not call recalcular_situacion_economica to verify itself.
  const econ=(await db.query(`
    WITH base AS (
      SELECT s.*, i.temporada_id,
             (SELECT COALESCE(sum(p.importe),0)::numeric(10,2) FROM public.pagos_inscripcion p
              WHERE p.inscripcion_id=i.id AND p.estado='confirmado') AS paid
      FROM public.inscripciones i
      JOIN public.situacion_economica_inscripcion s ON s.inscripcion_id=i.id
      WHERE i.id=$1
    ), expected AS (
      SELECT b.*, c.id AS expected_config_id, c.importe_inscripcion AS expected_total,
             CASE WHEN c.id IS NULL THEN CASE WHEN b.paid>0 THEN 'parcial' ELSE 'pendiente' END
                  WHEN c.requiere_pago_ficha=false THEN
                    CASE WHEN c.importe_inscripcion IS NOT NULL AND c.importe_inscripcion>0 AND b.paid>=c.importe_inscripcion THEN 'pagado'
                         WHEN b.paid>0 THEN 'parcial' ELSE 'pendiente' END
                  WHEN c.importe_inscripcion IS NULL OR c.importe_inscripcion<=0 THEN
                    CASE WHEN b.paid>0 THEN 'parcial' ELSE 'pendiente' END
                  ELSE CASE WHEN b.paid>=c.importe_inscripcion THEN 'pagado'
                            WHEN b.paid>0 THEN 'parcial' ELSE 'pendiente' END END AS expected_status,
             CASE WHEN c.id IS NULL THEN false
                  WHEN c.requiere_pago_ficha=false THEN true
                  WHEN c.importe_inscripcion IS NULL OR c.importe_inscripcion<=0 THEN false
                  ELSE b.paid>=c.importe_inscripcion OR
                       (COALESCE(b.fraccionamiento_clubber_validado,false) AND c.admite_fraccionamiento)
             END AS expected_fit
      FROM base b LEFT JOIN public.configuracion_economica_equipo c
        ON c.temporada_id=b.temporada_id AND c.equipo_id=$2
    )
    SELECT count(*)::int AS n,
           bool_and(equipo_id=$2 AND configuracion_id IS NOT DISTINCT FROM expected_config_id
             AND importe_total IS NOT DISTINCT FROM expected_total
             AND importe_pagado IS NOT DISTINCT FROM paid
             AND estado_economico=expected_status
             AND apto_para_ficha IS NOT DISTINCT FROM expected_fit) AS consistent
    FROM expected`,[f.inscripcion_id,f.new_team])).rows[0];
  assert(econ.n===1,'ECONOMIC_CONFIGURATION_AMBIGUOUS_OR_MISSING');
  assert(econ.consistent===true,'ECONOMIC_RECALCULATION_INCONSISTENT');
  r.checks.push({name:'economic_recalculation_consistent',status:'PASS'});
  r.certified=true;
 }catch(e){r.error=e.message;process.exitCode=1}
 finally{if(db)await db.end().catch(()=>{});fs.mkdirSync(path.dirname(reportFile),{recursive:true});fs.writeFileSync(reportFile,JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify({version:r.version,mode:r.mode,checks:r.checks,error:r.error||null,reset_required:r.reset_required}));}
}
if(require.main===module)main();module.exports={validateMode,argumentsFor,requireUuid,isAuthorizationDenial};
