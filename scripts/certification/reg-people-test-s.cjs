'use strict';
// Additive to established workflow 03; TEST-S RESET handles ordinary fixtures.
// Signed JWT checks are NEGATIVE only. Successful RPCs use SQL-simulated JWT
// claims inside one transaction that is always rolled back (never HTTP success).
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const tls=require('node:tls');
const {validateTarget}=require('../../e2e/transactional/v111-admin-discovery.cjs');
const {apiConfig,request}=require('./fch3d3-utils.cjs');
const OUTPUT=path.resolve(__dirname,'../../e2e/transactional-report/REG_PEOPLE_TEST_S.json');
const CONFIRM='CERTIFY_TEST_S_TRANSACTIONS';
function pass(out,key){out.checks.push({name:key,status:'PASS'});}
async function expectedPg(db,stmt,params,message){
 await db.query('SAVEPOINT reg_people_expect');
 let err;try{await db.query(stmt,params);}catch(e){err=e;}
 await db.query('ROLLBACK TO SAVEPOINT reg_people_expect');
 await db.query('RELEASE SAVEPOINT reg_people_expect');
 assert.ok(err,'EXPECTED_SQL_REJECTION_MISSING');
 assert.equal(err.code,'P0001','UNEXPECTED_PG_SQLSTATE');
 assert.equal(err.message,message,'WRONG_SQL_REJECTION');
}
async function main(){
 const out={revision:'REG-PEOPLE I1-I4',environment:'TEST-S',signed_jwt_negative:false,
   sql_claim_simulated_positive:false,auth_unverified_positive_not_certified:true,
   real_signup_cross_device_not_certified:true,rollback_verified:false,certified_scope:false,full_reg_people_certified:false,checks:[]};
 let db,transaction=false;
 try{
  assert.equal(process.env.REG_PEOPLE_RUN_CONFIRM,CONFIRM,'REG_PEOPLE_CONFIRM_REQUIRED');
  assert.ok(process.env.TEST_APP_USER_PASSWORD,'TEST_PASSWORD_REQUIRED');
  const url=validateTarget(process.env.SUPABASE_TEST_DB_URL,process.env.SUPABASE_TEST_PROJECT_REF);
  assert.equal(url.pathname,'/postgres','REG_PEOPLE_DB_DENIED');
  const cfg=apiConfig();
  url.searchParams.delete('sslmode');
  const ca=fs.readFileSync(path.resolve(__dirname,'../../e2e/automation/certs/prod-ca-2021.crt'),'utf8');
  const {Client}=require('../../e2e/node_modules/pg');
  db=new Client({connectionString:url.toString(),ssl:{rejectUnauthorized:true,servername:url.hostname,
   ca:[...tls.rootCertificates,ca]},connectionTimeoutMillis:15000,query_timeout:15000});
  await db.connect();
  await db.query('BEGIN');transaction=true;
  await db.query("SET LOCAL statement_timeout='15s'");
  await db.query("SET LOCAL lock_timeout='3s'");
  const state=(await db.query('SELECT current_user who,current_database() db')).rows[0];
  assert.equal(state.who,'postgres');assert.equal(state.db,'postgres');
  const fixture=(await db.query(`SELECT p.auth_user_id AS uid,p.id AS person_id
    FROM private.test_access_identities a JOIN public.personas p ON p.id=a.persona_id
    JOIN auth.users u ON u.id=p.auth_user_id
    WHERE a.key='adult_player' AND p.activo IS TRUE AND u.email_confirmed_at IS NOT NULL
      AND p.fecha_nacimiento <= (CURRENT_DATE - interval '18 years')::date`)).rows;
  assert.equal(fixture.length,1,'REG_PEOPLE_VERIFIED_TEST_ACCESS_ADULT_MISSING');
  const user=fixture[0];pass(out,'verified_adult_test_access_owner');
  // The actual signed JWT comes from Auth (never a manually forged bearer).
  const login=await request(cfg,'/auth/v1/token?grant_type=password',{
   method:'POST',contentType:'application/json',body:JSON.stringify({
    email:'player-adult.test@yebenes.test',password:process.env.TEST_APP_USER_PASSWORD})});
  assert.ok(login.ok&&login.data?.access_token,'REG_PEOPLE_REAL_TEST_JWT_LOGIN_FAILED');
  const rpc=(name,payload)=>request(cfg,`/rest/v1/rpc/${name}`,{
   jwt:login.data.access_token,method:'POST',contentType:'application/json',body:JSON.stringify(payload)});
  const denial=async(name,payload,code)=>{
   const response=await rpc(name,payload);
   assert.ok(!response.ok,`REG_PEOPLE_MUTATION_UNEXPECTEDLY_SUCCEEDED_${name}`);
   assert.equal(response.data?.code,'P0001','REG_PEOPLE_INVALID_SQLSTATE');
   assert.equal(response.data?.message,code,'REG_PEOPLE_DENIAL_MISMATCH');
  };
  // All three calls abort *before any SQL write*, even on repeated execution.
  await denial('reg_people_activar_perfil_v1',{p_perfil:'administrador'},'REG_PEOPLE_PERSONAL_ROLE_ONLY');
  await denial('reg_people_documento_tutor_v1',{p_tipo:'pasaporte',p_numero:'123'},'REG_PEOPLE_INVALID_DOCUMENT');
  await denial('reg_people_crear_identidad_v1',{
   p_nombre:'',p_primer_apellido:'',p_segundo_apellido:null,p_fecha_nacimiento:'2001-01-01',p_telefono:null},
   'REG_PEOPLE_INVALID_IDENTITY');
  out.signed_jwt_negative=true;pass(out,'signed_jwt_invalid_role_document_and_identity_denied');
  const anon=await request(cfg,'/rest/v1/rpc/reg_people_activar_perfil_v1',{
   method:'POST',contentType:'application/json',body:JSON.stringify({p_perfil:'jugador'})});
  assert.ok(!anon.ok,'REG_PEOPLE_ANON_RPC_EXECUTION_ALLOWED');
  pass(out,'anonymous_profile_escalation_denied');
  // Claim simulation is not presented as positive signed JWT evidence.
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[user.uid]);
  await db.query('SET LOCAL ROLE authenticated');
  await expectedPg(db,'SELECT public.reg_people_activar_perfil_v1($1)',['administrador'],'REG_PEOPLE_PERSONAL_ROLE_ONLY');
  await expectedPg(db,'SELECT public.reg_people_documento_tutor_v1($1,$2)',['pasaporte','123'],'REG_PEOPLE_INVALID_DOCUMENT');
  const oldRole=(await db.query(`SELECT count(*)::int AS num FROM public.persona_roles pr
    JOIN public.roles r ON r.id=pr.rol_id WHERE pr.persona_id=$1 AND r.codigo='jugador'`,[user.person_id])).rows[0].num;
  assert.ok(oldRole>=1,'REG_PEOPLE_EXPECTED_ADULT_PLAYER_ROLE_MISSING');
  const result=await db.query("SELECT public.reg_people_activar_perfil_v1('jugador') AS role");
  assert.equal(result.rows[0].role,'jugador','REG_PEOPLE_ROLE_ACTIVATION_FAILED');
  const replay=await db.query("SELECT public.reg_people_activar_perfil_v1('jugador') AS role");
  assert.equal(replay.rows[0].role,'jugador','REG_PEOPLE_ROLE_REPLAY_FAILED');
  const newRole=(await db.query(`SELECT count(*)::int AS num FROM public.persona_roles pr
    JOIN public.roles r ON r.id=pr.rol_id WHERE pr.persona_id=$1 AND r.codigo='jugador'`,[user.person_id])).rows[0].num;
  assert.equal(newRole,oldRole,'REG_PEOPLE_REPLAY_DUPLICATED_PERSON_ROLE');
  out.sql_claim_simulated_positive=true;pass(out,'sql_claim_simulation_role_idempotency_rollback_only');
  await db.query('ROLLBACK');transaction=false;
  const after=(await db.query(`SELECT count(*)::int AS num FROM public.persona_roles pr
    JOIN public.roles r ON r.id=pr.rol_id WHERE pr.persona_id=$1 AND r.codigo='jugador'`,[user.person_id])).rows[0].num;
  assert.equal(after,oldRole,'REG_PEOPLE_ROLE_ROLLBACK_RESIDUE');
  out.rollback_verified=true;pass(out,'transaction_rollback_verified');
  out.certified_scope=true;
 }catch(err){out.error=String(err?.message||err).match(/REG_PEOPLE_[A-Z0-9_]+/)?.[0]||'REG_PEOPLE_TEST_FAILED';process.exitCode=1;}
 finally{
  if(db){if(transaction)try{await db.query('ROLLBACK')}catch{};await db.end().catch(()=>{});}
  fs.mkdirSync(path.dirname(OUTPUT),{recursive:true});fs.writeFileSync(OUTPUT,JSON.stringify(out,null,2)+'\n');
  console.log(JSON.stringify({certified_scope:out.certified_scope,full_reg_people_certified:false,signed_jwt_negative:out.signed_jwt_negative,
    sql_claim_simulated_positive:out.sql_claim_simulated_positive,rollback_verified:out.rollback_verified,
    checks:out.checks.length,error:out.error||null}));
 }
}
if(require.main===module)main();
module.exports={expectedPg};
