'use strict';
/**
 * REG-PEOPLE positive TEST integration, manually opted-in through Action 03.
 * Creates exactly one *new* disposable Auth user with an owned marker, never
 * reuses TEST-ACCESS or existing Auth identities. Fail-closed best-effort
 * cleanup is verified; any remaining residue requires manual intervention. SMTP delivery, real email-link activation,
 * and administrative proof review are OUTSIDE this certification.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const tls = require('node:tls');
const {validateTarget} = require('../../e2e/transactional/v111-admin-discovery.cjs');
const {apiConfig,request} = require('./fch3d3-utils.cjs');
const {beforeIdentity,afterIdentity} = require('./reg-people-browser-test-s.cjs');

const CONFIRM = 'CERTIFY_TEST_S_TRANSACTIONS';
const ORIGIN = 'reg-people-ci-ephemeral';
const OUTPUT = path.resolve(__dirname, '../../e2e/transactional-report/REG_PEOPLE_POSITIVE_TEST_S.json');
const DOB = '1990-05-04';
const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';
const UUID = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const AGE_SUBJECT = 'REG_PEOPLE_EMAIL_NOT_VERIFIED';
const PROOF_BUCKET = 'documentacion-federativa';
const OWNED_AUDIT_ACTIONS = Object.freeze([
  'reg_people_identidad_verificada','reg_people_documento_tutor',
  'reg_people_correo_auth_verificado','reg_people_acreditacion_aportada'
]);
const TEST_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL+nAAAAABJRU5ErkJggg==','base64');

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
function expectedProofPath(personId,pathValue) {
  return typeof pathValue==='string' &&
    new RegExp('^identidades/'+personId.replace(/-/g,'\\-')+'/[0-9a-f-]{36}\\.png$').test(pathValue);
}
async function deleteOwnedStorage(cfg,key,pathValue) {
  // Use the SAME Storage API batch-remove endpoint as the existing certified
  // FCH3D3 TEST-S reset, with precisely ONE ownership-verified object path.
  // Never delete Storage metadata directly: that would orphan the bytes.
  const personId=String(pathValue||'').split('/')[1];
  if(!UUID.test(personId)||!expectedProofPath(personId,pathValue))
    throw Error('REG_PEOPLE_CLEANUP_UNKNOWN_UPLOAD_PATH');
  const result=await adminRequest(cfg,key,`/storage/v1/object/${PROOF_BUCKET}`,
    'DELETE',{prefixes:[pathValue]});
  if(!result.ok)throw Error(`REG_PEOPLE_CLEANUP_STORAGE_FAILED_HTTP_${result.status}`);
}
async function cleanOwnedAccount(db,cfg,key,user,email,uploadedPath=null) {
  // Exact ownership in BOTH Supabase Auth and Postgres must be established.
  // Never delete by prefix, arbitrary user email or TEST-S dataset membership.
  if(!isOwned(user,email))throw Error('REG_PEOPLE_CLEANUP_OWNERSHIP_DENIED');
  assert.match(user.id, UUID);
  const auth=await db.query('SELECT id,email,raw_app_meta_data FROM auth.users WHERE id=$1',[user.id]);
  if(auth.rowCount!==1 || auth.rows[0].email?.toLowerCase()!==email ||
    auth.rows[0].raw_app_meta_data?.account_origin!==ORIGIN)
    throw Error('REG_PEOPLE_CLEANUP_REMOTE_OWNERSHIP_DENIED');
  const persons=await db.query('SELECT id FROM public.personas WHERE auth_user_id=$1',[user.id]);
  if(persons.rowCount>1)throw Error('REG_PEOPLE_CLEANUP_MULTIPLE_PERSONS_DENIED');
  const personId=persons.rows[0]?.id;
  if(personId) {
    // Remove only the one disposable proof belonging to this exact account.
    const proofs=await db.query(`SELECT id,storage_bucket,storage_path,tipo,estado
      FROM public.documentos WHERE persona_id=$1`,[personId]);
    if(proofs.rowCount>1)throw Error('REG_PEOPLE_CLEANUP_UNEXPECTED_DOCUMENTS');
    if(uploadedPath && !expectedProofPath(personId,uploadedPath))
      throw Error('REG_PEOPLE_CLEANUP_UNKNOWN_UPLOAD_PATH');
    if(proofs.rowCount===1) {
      const proof=proofs.rows[0];
      if(proof.tipo!=='identidad_persona'||proof.storage_bucket!==PROOF_BUCKET ||
        !expectedProofPath(personId,proof.storage_path) ||
        !['en_revision','rechazado','caducado'].includes(proof.estado))
        throw Error('REG_PEOPLE_CLEANUP_DOCUMENT_OWNERSHIP_DENIED');
      if(uploadedPath && uploadedPath!==proof.storage_path)
        throw Error('REG_PEOPLE_CLEANUP_PATH_MISMATCH');
    }
    // Also discover a single orphaned upload when a previous run uploaded
    // bytes but failed before writing the document ledger. The UUID-scoped
    // namespace is unique to this one disposable Person; never use a global
    // bucket prefix or delete more than one object.
    const stored=await db.query(`SELECT name FROM storage.objects
      WHERE bucket_id=$1 AND name LIKE $2`,
      [PROOF_BUCKET,`identidades/${personId}/%`]);
    if(stored.rowCount>1)throw Error('REG_PEOPLE_CLEANUP_MULTIPLE_STORAGE_OBJECTS_DENIED');
    const objectPath=proofs.rows[0]?.storage_path || uploadedPath || stored.rows[0]?.name;
    if(stored.rowCount===1) {
      if(stored.rows[0].name!==objectPath || !expectedProofPath(personId,objectPath))
        throw Error('REG_PEOPLE_CLEANUP_STORAGE_PATH_MISMATCH');
      await deleteOwnedStorage(cfg,key,objectPath);
    }
    if(objectPath) {
      if(!expectedProofPath(personId,objectPath))
        throw Error('REG_PEOPLE_CLEANUP_UNKNOWN_UPLOAD_PATH');
      const objects=await db.query(`SELECT count(*)::int AS n FROM storage.objects
          WHERE bucket_id=$1 AND name=$2`,[PROOF_BUCKET,objectPath]);
      assert.equal(objects.rows[0].n,0,'REG_PEOPLE_CLEANUP_STORAGE_RESIDUE');
    }
    await db.query('BEGIN');
    try {
      await db.query("SET LOCAL lock_timeout='3s'");
      const relations=await db.query(`SELECT
        (SELECT count(*)::int FROM public.persona_roles WHERE persona_id=$1) AS roles,
        (SELECT count(*)::int FROM public.documentos WHERE persona_id=$1 AND tipo<>'identidad_persona') AS files,
        (SELECT count(*)::int FROM public.jugadores WHERE persona_id=$1) AS players,
        (SELECT count(*)::int FROM public.entrenadores WHERE persona_id=$1) AS coaches`,[personId]);
      assert.deepEqual(relations.rows[0],{roles:0,files:0,players:0,coaches:0},
        'REG_PEOPLE_CLEANUP_UNEXPECTED_RELATIONS');
      const proofDelete=await db.query("DELETE FROM public.documentos WHERE persona_id=$1 AND tipo='identidad_persona' RETURNING id",[personId]);
      assert.ok(proofDelete.rowCount<=1,'REG_PEOPLE_CLEANUP_MULTIPLE_DOCUMENTS');
      await db.query('DELETE FROM public.documentos_identidad WHERE persona_id=$1',[personId]);
      const audit=await db.query(`SELECT id,accion FROM public.auditoria WHERE entidad='persona' AND entidad_id=$1`,[personId]);
      if(audit.rows.some(x=>!OWNED_AUDIT_ACTIONS.includes(x.accion)))
        throw Error('REG_PEOPLE_CLEANUP_UNEXPECTED_AUDIT');
      await db.query("DELETE FROM public.auditoria WHERE entidad='persona' AND entidad_id=$1 AND accion=ANY($2::text[])",[personId,OWNED_AUDIT_ACTIONS]);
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
    (SELECT count(*)::int FROM public.documentos WHERE persona_id=$2) AS proof_documents,
    (SELECT count(*)::int FROM public.auditoria WHERE entidad_id=$2 AND accion=ANY($3::text[])) AS audit`,
    [user.id,personId||'00000000-0000-0000-0000-000000000000',OWNED_AUDIT_ACTIONS]);
  assert.deepEqual(residue.rows[0],{auth:0,person:0,documents:0,proof_documents:0,audit:0},
    'REG_PEOPLE_CLEANUP_RESIDUE');
}
// Recovery of precisely ONE disposable account left behind by a failed
// earlier run (e.g. #26). The same explicit Action 03 confirmation and
// TEST-only service role apply. Never delete TEST-ACCESS or ordinary users.
async function recoverPreviousEphemeral(db,cfg,key) {
  const stale=await db.query(`SELECT id,email,raw_app_meta_data FROM auth.users
    WHERE raw_app_meta_data->>'account_origin'=$1`,[ORIGIN]);
  if(stale.rowCount>1)throw Error('REG_PEOPLE_EXISTING_MULTIPLE_EPHEMERAL_USERS_MANUAL_REVIEW');
  if(stale.rowCount===0)return false;
  const old=stale.rows[0];
  if(!UUID.test(String(old.id||'')) ||
    !/^regpeople-ci-[0-9a-f]{32}\.test@yebenes\.test$/.test(String(old.email||'')) ||
    old.raw_app_meta_data?.account_origin!==ORIGIN)
    throw Error('REG_PEOPLE_PREVIOUS_EPHEMERAL_OWNERSHIP_DENIED');
  const user={id:old.id,email:old.email,app_metadata:{account_origin:ORIGIN}};
  await cleanOwnedAccount(db,cfg,key,user,old.email);
  const after=await db.query(`SELECT count(*)::int AS n FROM auth.users
    WHERE raw_app_meta_data->>'account_origin'=$1`,[ORIGIN]);
  assert.equal(after.rows[0].n,0,'REG_PEOPLE_PREVIOUS_EPHEMERAL_RESIDUE');
  return true;
}
async function main(){
  const report={revision:'REG-PEOPLE POSITIVE',environment:'TEST',mode:'ONE_EPHEMERAL_AUTH_USER',
    certified_scope:false,registered_via_public_signup:false,email_delivery_or_link_certified:false,
    admin_document_review_certified:false,full_reg_people_certified:false,
    checked_cleanup:false,browser_onboarding_two_contexts_certified:false,
    proof_upload_and_private_access_certified:false,
    checked_scoped_storage_cleanup:false,checks:[]};
  let db,createdUser=null,dbUrl,cfg,synthetic,hadFailure=false,uploadedPath=null;
  try {
    dbUrl=ensureTarget(process.env);cfg=apiConfig();
    assert.equal(cfg.url,`https://${process.env.SUPABASE_TEST_PROJECT_REF}.supabase.co`);
    // Opaque secret: checked and used only in this process, never written to report.
    synthetic=syntheticIdentity();db=clientFor(dbUrl);await db.connect();
    const who=(await db.query('SELECT current_user actor,current_database() db')).rows[0];
    assert.equal(who.actor,'postgres');assert.equal(who.db,'postgres');
    safeResult('test_only_target_guard',true,report.checks);
    const recovered=await recoverPreviousEphemeral(db,cfg,process.env.SUPABASE_TEST_SERVICE_ROLE_KEY);
    report.recovered_previous_ephemeral=recovered;
    if(recovered)report.checks.push({name:'prior_owned_ephemeral_residue_recovered',status:'PASS'});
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
    // Browser-level login of the newly verified, still-unprovisioned account.
    // Neither browser context inherits PII or localStorage from another.
    await beforeIdentity(synthetic.email,synthetic.password);
    safeResult('browser_unprovisioned_account_can_postpone_and_resume',true,report.checks);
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
    // Use a one-pixel synthetic PNG: NEVER upload real DNI scans to CI.
    const proofPath=`identidades/${identityId}/${crypto.randomUUID()}.png`;
    assert.ok(expectedProofPath(identityId,proofPath),'REG_PEOPLE_OWNED_PROOF_PATH_INVALID');
    uploadedPath=proofPath; // Cleanup even if the HTTP upload result is ambiguous.
    const upload=await request(cfg,`/storage/v1/object/${PROOF_BUCKET}/${proofPath}`,{
      jwt:jwtB,method:'POST',contentType:'image/png',body:TEST_PNG});
    safeResult('signed_jwt_private_proof_upload',upload.ok,report.checks);
    const posted=await rpc(jwtB,'reg_people_registrar_acreditacion_v1',{
      p_storage_path:proofPath,p_nombre_original:'CI-SINTETICO-NO-DNI.png',p_mime_type:'image/png'});
    safeResult('proof_registered_in_existing_person_ledger',posted.ok&&UUID.test(String(posted.data)),report.checks);
    const proofId=posted.data;
    const ledger=await db.query(`SELECT persona_id,estado,storage_path FROM public.documentos
      WHERE id=$1`,[proofId]);
    safeResult('proof_attached_to_exact_ephemeral_person',ledger.rowCount===1&&
      ledger.rows[0].persona_id===identityId&&ledger.rows[0].estado==='en_revision'&&
      ledger.rows[0].storage_path===proofPath,report.checks);
    const pending=await rpc(jwtB,'reg_people_estado_acreditacion_v1');
    safeResult('pending_document_visible_to_owner_in_second_session',pending.ok&&
      pending.data?.estado==='en_revision'&&pending.data?.validada===false,report.checks);
    // Fresh Chromium context reads the pending document from the remote account.
    await afterIdentity(synthetic.email,synthetic.password);
    safeResult('browser_second_context_resumes_without_shared_local_storage',true,report.checks);
    report.browser_onboarding_two_contexts_certified=true;
    const publicRead=await request(cfg,`/storage/v1/object/authenticated/${PROOF_BUCKET}/${proofPath}`);
    safeResult('anonymous_document_access_denied',!publicRead.ok,report.checks);
    const coachLogin=await request(cfg,'/auth/v1/token?grant_type=password',{
      method:'POST',contentType:'application/json',body:JSON.stringify({
        email:'coach.test@yebenes.test',password:process.env.TEST_APP_USER_PASSWORD})});
    assert.ok(coachLogin.ok&&coachLogin.data?.access_token,'REG_PEOPLE_TEST_ACCESS_COACH_REQUIRED');
    const coachJwt=coachLogin.data.access_token;
    const coachRead=await request(cfg,`/storage/v1/object/authenticated/${PROOF_BUCKET}/${proofPath}`,{jwt:coachJwt});
    safeResult('coach_cannot_read_private_person_document',!coachRead.ok,report.checks);
    const coachReview=await rpc(coachJwt,'reg_people_revisar_acreditacion_admin_v1',{
      p_documento_id:proofId,p_aprobar:true,p_motivo:null});
    safeResult('coach_cannot_approve_person_proof',!coachReview.ok&&
      coachReview.data?.message==='REG_PEOPLE_ADMIN_REQUIRED',report.checks);
    const stillBlocked=await rpc(jwtB,'reg_people_activar_perfil_v1',{p_perfil:'jugador'});
    safeResult('pending_proof_denies_adult_player_activation',!stillBlocked.ok&&
      stillBlocked.data?.message==='REG_PEOPLE_IDENTITY_PROOF_PENDING',report.checks);
    const snapshot4=await snapshot(db,createdUser.id);
    safeResult('proof_upload_does_not_grant_personal_roles',snapshot4.roles===0,report.checks);
    report.proof_upload_and_private_access_certified=true;
    report.certified_scope=true;
  }catch(e){hadFailure=true;report.error=safeError(e);}
  finally {
    if(createdUser) {
      try {
        if(!db)throw Error('REG_PEOPLE_CLEANUP_DB_UNAVAILABLE');
        await cleanOwnedAccount(db,cfg,process.env.SUPABASE_TEST_SERVICE_ROLE_KEY,createdUser,synthetic.email,uploadedPath);
        report.checked_cleanup=true;report.checked_scoped_storage_cleanup=true;
        report.checks.push({name:'ephemeral_auth_person_dni_proof_storage_audit_cleanup',status:'PASS'});
      }catch(e){report.checked_cleanup=false;report.cleanup_error=safeError(e);hadFailure=true;}
    }
    if(db)await db.end().catch(()=>{});
    if(!report.checked_cleanup)report.certified_scope=false;
    fs.mkdirSync(path.dirname(OUTPUT),{recursive:true});fs.writeFileSync(OUTPUT,JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({certified_scope:report.certified_scope,checked_cleanup:report.checked_cleanup,
      checked:report.checks.length,error:report.error||null,cleanup_error:report.cleanup_error||null,
      email_delivery_or_link_certified:false,full_reg_people_certified:false,
      browser_onboarding_two_contexts_certified:report.browser_onboarding_two_contexts_certified,
      proof_upload_and_private_access_certified:report.proof_upload_and_private_access_certified}));
    if(hadFailure)process.exitCode=1;
  }
}
if(require.main===module)main();
module.exports={ensureTarget,syntheticIdentity,isOwned,safeError,cleanOwnedAccount,
  expectedProofPath,deleteOwnedStorage,recoverPreviousEphemeral};
