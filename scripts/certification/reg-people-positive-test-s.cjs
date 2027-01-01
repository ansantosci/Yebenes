'use strict';
/**
 * REG-PEOPLE positive TEST integration, manually opted-in through Action 03.
 * Creates exactly one *new* disposable Auth user with an owned marker, never
 * reuses TEST-ACCESS or existing Auth identities. Guaranteed best-effort
 * cleanup is verified separately. SMTP delivery, real email-link activation,
 * and administrative proof review are OUTSIDE this certification.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const tls = require('node:tls');
const {validateTarget} = require('../../e2e/transactional/v111-admin-discovery.cjs');
const {apiConfig,request} = require('./fch3d3-utils.cjs');

const CONFIRM = 'CERTIFY_TEST_S_TRANSACTIONS';
const ORIGIN = 'reg-people-ci-ephemeral';
const OUTPUT = path.resolve(__dirname, '../../e2e/transactional-report/REG_PEOPLE_POSITIVE_TEST_S.json');
const DOB = '1990-05-04';
const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';
const UUID = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const AGE_SUBJECT = 'REG_PEOPLE_EMAIL_NOT_VERIFIED';

function ensureTarget(env) {
  assert.equal(env.REG_PEOPLE_POSITIVE_CONFIRM, CONFIRM, 'REG_PEOPLE_POSITIVE_CONFIRM_REQUIRED');
  assert.equal(env.REG_PEOPLE_RUN_CONFIRM, CONFIRM, 'REG_PEOPLE_RUN_CONFIRM_REQUIRED');
  assert.ok(env.SUPABASE_TEST_SERVICE_ROLE_KEY, 'TEST_SERVICE_KEY_REQUIRED');
  assert.ok(env.SUPABASE_TEST_DB_URL && env.SUPABASE_TEST_PROJECT_REF, 'TEST_DB_REQUIRED');
  const url = validateTarget(env.SUPABASE_TEST_DB_URL, env.SUPABASE_TEST_PROJECT_REF);
  assert.equal(url.pathname, '/postgres', 'REG_PEOPLE_DB_DENIED');
  assert.ok(!url.searchParams.has('options'), 'REG_PEOPLE_DB_OPTIONS_DENIED');
  return url;
}
function syntheticIdentity() {
  const tag = crypto.randomUUID().replace(/-/g, '');
  const number = Number(BigInt('0x' + tag.slice(0, 12)) % 89999999n) + 10000000;
  return {
    email: `regpeople-ci-${tag}.test@yebenes.test`,
    password: crypto.randomBytes(30).toString('base64url') + 'A1!',
    dni: String(number) + DNI_LETTERS[number % 23],
    name: 'CI' + tag.slice(0, 20),
  };
}
function isOwned(user, email) {
  return Boolean(user && UUID.test(String(user.id || '')) &&
    user.email?.toLowerCase() === email && user.app_metadata?.account_origin === ORIGIN);
}
function safeError(e) {
  const str = String(e?.message || e);
  const marker = str.match(/REG_PEOPLE_[A-Z0-9_]+/)?.[0];
  return marker || 'REG_PEOPLE_POSITIVE_TEST_FAILED';
}
function safeResult(name, condition, checks) {
  assert.ok(condition, `REG_PEOPLE_${name}_FAILED`);
  checks.push({name, status:'PASS'});
}
async function adminRequest(cfg, key, endpoint, method='GET', payload) {
  const response = await fetch(cfg.url + endpoint, {
    method,
    headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},
    body:payload === undefined ? undefined : JSON.stringify(payload),
    redirect:'error',signal:AbortSignal.timeout(18000),
  });
  const body = await response.text();
  let data;try {data=JSON.parse(body)} catch {data={};}
  // Do not leak Auth credentials, JWTs, URLs, email or server internals to logs.
  return {ok:response.ok,status:response.status,data};
}
function clientFor(url) {
  const dbUrl = new URL(url.toString());dbUrl.searchParams.delete('sslmode');
  const cert = fs.readFileSync(path.resolve(__dirname, '../../e2e/automation/certs/prod-ca-2021.crt'),'utf8');
  const {Client} = require('../../e2e/node_modules/pg');
  return new Client({connectionString:dbUrl.toString(),
    ssl:{rejectUnauthorized:true,servername:dbUrl.hostname,ca:[...tls.rootCertificates,cert]},
    connectionTimeoutMillis:15000,query_timeout:15000});
}
async function snapshot(db, id) {
  const q = await db.query(`SELECT
    (SELECT count(*)::int FROM public.personas WHERE auth_user_id=$1) AS people,
    (SELECT count(*)::int FROM public.documentos_identidad d
       JOIN public.personas p ON p.id=d.persona_id WHERE p.auth_user_id=$1) AS documents,
    (SELECT count(*)::int FROM public.persona_roles r
       JOIN public.personas p ON p.id=r.persona_id WHERE p.auth_user_id=$1) AS roles`,[id]);
  return q.rows[0];
}
async function cleanOwnedAccount(db, cfg, key, user, email) {
  // NEVER delete by email, prefix or bulk query: exact freshly-created user ID only.
  if(!isOwned(user,email)) throw Error('REG_PEOPLE_CLEANUP_OWNERSHIP_DENIED');
  assert.match(user.id, UUID);
  const auth = await db.query('SELECT id,email,raw_app_meta_data FROM auth.users WHERE id=$1',[user.id]);
  if(auth.rowCount!==1 || auth.rows[0].email?.toLowerCase()!==email ||
    auth.rows[0].raw_app_meta_data?.account_origin!==ORIGIN)
    throw Error('REG_PEOPLE_CLEANUP_REMOTE_OWNERSHIP_DENIED');
  const persons = await db.query('SELECT id FROM public.personas WHERE auth_user_id=$1',[user.id]);
  if(persons.rowCount>1)throw Error('REG_PEOPLE_CLEANUP_MULTIPLE_PERSONS_DENIED');
  const personId = persons.rows[0]?.id;
  if(personId) {
    await db.query('BEGIN');
    try {
      await db.query("SET LOCAL lock_timeout='3s'");
      // Do not delete unknown sporting relations, photos, documents or roles.
      const relations=await db.query(`SELECT
        (SELECT count(*)::int FROM public.persona_roles WHERE persona_id=$1) AS roles,
        (SELECT count(*)::int FROM public.documentos WHERE persona_id=$1) AS files,
        (SELECT count(*)::int FROM public.jugadores WHERE persona_id=$1) AS players,
        (SELECT count(*)::int FROM public.entrenadores WHERE persona_id=$1) AS coaches`,[personId]);
      assert.deepEqual(relations.rows[0],{roles:0,files:0,players:0,coaches:0},
        'REG_PEOPLE_CLEANUP_UNEXPECTED_RELATIONS');
      await db.query('DELETE FROM public.documentos_identidad WHERE persona_id=$1',[personId]);
      await db.query("DELETE FROM public.auditoria WHERE entidad='persona' AND entidad_id=$1 AND actor_auth_user_id=$2 AND accion LIKE 'reg_people_%'",[personId,user.id]);
      const result=await db.query('DELETE FROM public.personas WHERE id=$1 AND auth_user_id=$2 RETURNING id',[personId,user.id]);
      assert.equal(result.rowCount,1,'REG_PEOPLE_CLEANUP_PERSON_CHANGED');
      await db.query('COMMIT');
    } catch (e) {await db.query('ROLLBACK').catch(()=>{});throw e;}
  }
  const removed=await adminRequest(cfg,key,`/auth/v1/admin/users/${user.id}`,'DELETE');
  if(!removed.ok)throw Error('REG_PEOPLE_CLEANUP_AUTH_USER_FAILED');
  const residue=await db.query(`SELECT
    (SELECT count(*)::int FROM auth.users WHERE id=$1) AS auth,
    (SELECT count(*)::int FROM public.personas WHERE id=$2) AS person,
    (SELECT count(*)::int FROM public.documentos_identidad WHERE persona_id=$2) AS documents,
    (SELECT count(*)::int FROM public.auditoria WHERE entidad_id=$2 AND accion LIKE 'reg_people_%') AS audit`,
    [user.id,personId||'00000000-0000-0000-0000-000000000000']);
  assert.deepEqual(residue.rows[0],{auth:0,person:0,documents:0,audit:0},
    'REG_PEOPLE_CLEANUP_RESIDUE');
}
async function main(){
  const report={revision:'REG-PEOPLE POSITIVE',environment:'TEST',mode:'ONE_EPHEMERAL_AUTH_USER',
    certified_scope:false,registered_via_public_signup:false,email_delivery_or_link_certified:false,
    admin_document_review_certified:false,full_reg_people_certified:false,
    checked_cleanup:false,checks:[]};
  let db,createdUser=null,dbUrl,cfg,synthetic,hadFailure=false;
  try {
    dbUrl=ensureTarget(process.env);cfg=apiConfig();
    assert.equal(cfg.url,`https://${process.env.SUPABASE_TEST_PROJECT_REF}.supabase.co`);
    // Opaque secret: checked and used only in this process, never written to report.
    synthetic=syntheticIdentity();db=clientFor(dbUrl);await db.connect();
    const who=(await db.query('SELECT current_user actor,current_database() db')).rows[0];
    assert.equal(who.actor,'postgres');assert.equal(who.db,'postgres');
    safeResult('test_only_target_guard',true,report.checks);
    const stale=await db.query("SELECT count(*)::int AS n FROM auth.users WHERE raw_app_meta_data->>'account_origin'=$1",[ORIGIN]);
    assert.equal(stale.rows[0].n,0,'REG_PEOPLE_EXISTING_EPHEMERAL_USER_REQUIRES_MANUAL_REVIEW');
    const created=await adminRequest(cfg,process.env.SUPABASE_TEST_SERVICE_ROLE_KEY,
      '/auth/v1/admin/users','POST',{
        email:synthetic.email,password:synthetic.password,email_confirm:false,
        user_metadata:{club_signup_birth_date:DOB,club_signup_adult_declared:true},
        app_metadata:{account_origin:ORIGIN}
      });
    assert.equal(created.ok,true,'REG_PEOPLE_SYNTHETIC_USER_CREATE_FAILED');
    // Fail closed on metadata mismatch: do not touch anyone else's account.
    assert.ok(isOwned(created.data,synthetic.email),'REG_PEOPLE_SYNTHETIC_OWNERSHIP_INVALID');
    createdUser=created.data;
    const unverified=(await db.query('SELECT email_confirmed_at FROM auth.users WHERE id=$1',[createdUser.id])).rows[0];
    assert.ok(unverified && !unverified.email_confirmed_at,'REG_PEOPLE_SYNTHETIC_UNVERIFIED_EXPECTED');
    const beforeLogin=await request(cfg,'/auth/v1/token?grant_type=password',{
      method:'POST',contentType:'application/json',body:JSON.stringify({email:synthetic.email,password:synthetic.password})});
    safeResult('unconfirmed_auth_login_denied',!beforeLogin.ok&&!beforeLogin.data?.access_token,report.checks);
    const before=await snapshot(db,createdUser.id);
    safeResult('unverified_cannot_auto_provision_person',before.people===0,report.checks);
    const confirmed=await adminRequest(cfg,process.env.SUPABASE_TEST_SERVICE_ROLE_KEY,
      `/auth/v1/admin/users/${createdUser.id}`,'PUT',{email_confirm:true});
    assert.ok(confirmed.ok && isOwned(confirmed.data,synthetic.email),'REG_PEOPLE_ADMIN_CONFIRM_FAILED');
    const confirmedDb=(await db.query('SELECT email_confirmed_at FROM auth.users WHERE id=$1',[createdUser.id])).rows[0];
    safeResult('email_confirmation_effective',Boolean(confirmedDb?.email_confirmed_at),report.checks);
    async function login(){
      const r=await request(cfg,'/auth/v1/token?grant_type=password',{
        method:'POST',contentType:'application/json',body:JSON.stringify({email:synthetic.email,password:synthetic.password})});
      assert.ok(r.ok&&r.data?.access_token,'REG_PEOPLE_CONFIRMED_LOGIN_FAILED');
      return r.data.access_token;
    }
    const jwtA=await login();
    async function rpc(jwt,method,payload={}){
      return request(cfg,`/rest/v1/rpc/${method}`,{jwt,method:'POST',contentType:'application/json',body:JSON.stringify(payload)});
    }
    const initial=await rpc(jwtA,'reg_people_estado_acreditacion_v1');
    safeResult('account_without_person_cannot_read_proof',!initial.ok&&initial.data?.message==='REG_PEOPLE_PERSON_REQUIRED',report.checks);
    const details={p_nombre:synthetic.name,p_primer_apellido:'Sintetico',p_segundo_apellido:null,
      p_fecha_nacimiento:DOB,p_telefono:null,p_tipo:'dni',p_numero:synthetic.dni};
    const mismatch=await rpc(jwtA,'reg_people_crear_identidad_con_documento_v2',
      {...details,p_fecha_nacimiento:'1991-05-04'});
    safeResult('signup_birth_mismatch_denied',!mismatch.ok&&mismatch.data?.message==='REG_PEOPLE_SIGNUP_BIRTH_MISMATCH',report.checks);
    const noPerson=await snapshot(db,createdUser.id);
    safeResult('mismatch_atomic_rollback',noPerson.people===0&&noPerson.documents===0,report.checks);
    const createdIdentity=await rpc(jwtA,'reg_people_crear_identidad_con_documento_v2',details);
    safeResult('signed_jwt_identity_and_dni_created',createdIdentity.ok&&UUID.test(String(createdIdentity.data)),report.checks);
    const identityId=createdIdentity.data;
    const snapshot1=await snapshot(db,createdUser.id);
    safeResult('account_only_has_no_personal_roles',snapshot1.people===1&&snapshot1.documents===1&&snapshot1.roles===0,report.checks);
    const jwtB=await login(); // Distinct Auth session; no browser storage inherited.
    const accreditation=await rpc(jwtB,'reg_people_estado_acreditacion_v1');
    safeResult('identity_persists_into_independent_authenticated_session',
      accreditation.ok&&accreditation.data?.requerida===true&&accreditation.data?.estado==='sin_documento',report.checks);
    const replay=await rpc(jwtB,'reg_people_crear_identidad_con_documento_v2',details);
    const snapshot2=await snapshot(db,createdUser.id);
    safeResult('onboarding_idempotent_no_duplicate_person_or_dni',
      replay.ok&&replay.data===identityId&&snapshot2.people===1&&snapshot2.documents===1,report.checks);
    const premature=await rpc(jwtB,'reg_people_activar_perfil_v1',{p_perfil:'tutor'});
    safeResult('tutor_role_requires_approved_identity_proof',
      !premature.ok&&premature.data?.message==='REG_PEOPLE_IDENTITY_PROOF_PENDING',report.checks);
    const snapshot3=await snapshot(db,createdUser.id);
    safeResult('pending_proof_created_no_roles',snapshot3.roles===0,report.checks);
    report.certified_scope=true;
  }catch(e){hadFailure=true;report.error=safeError(e);}
  finally {
    if(createdUser) {
      try {
        if(!db)throw Error('REG_PEOPLE_CLEANUP_DB_UNAVAILABLE');
        await cleanOwnedAccount(db,cfg,process.env.SUPABASE_TEST_SERVICE_ROLE_KEY,createdUser,synthetic.email);
        report.checked_cleanup=true;report.checks.push({name:'ephemeral_auth_person_dni_audit_cleanup',status:'PASS'});
      }catch(e){report.checked_cleanup=false;report.cleanup_error=safeError(e);hadFailure=true;}
    }
    if(db)await db.end().catch(()=>{});
    if(!report.checked_cleanup)report.certified_scope=false;
    fs.mkdirSync(path.dirname(OUTPUT),{recursive:true});fs.writeFileSync(OUTPUT,JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({certified_scope:report.certified_scope,checked_cleanup:report.checked_cleanup,
      checked:report.checks.length,error:report.error||null,cleanup_error:report.cleanup_error||null,
      email_delivery_or_link_certified:false,full_reg_people_certified:false}));
    if(hadFailure)process.exitCode=1;
  }
}
if(require.main===module)main();
module.exports={ensureTarget,syntheticIdentity,isOwned,safeError,cleanOwnedAccount};
