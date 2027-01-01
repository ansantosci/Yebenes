'use strict';
// Offline, fail-closed safety contracts. Network/DB effects only via the
// existing manually triggered Action 03 and explicit two-factor opt-in.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const runner=require('./reg-people-positive-test-s.cjs');
const root=path.resolve(__dirname,'../..');
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');

test('REG-POS: exact TEST DB project and two explicit confirmations are required',()=>{
  assert.throws(()=>runner.ensureTarget({}),/REG_PEOPLE_POSITIVE_CONFIRM_REQUIRED/);
  assert.throws(()=>runner.ensureTarget({REG_PEOPLE_POSITIVE_CONFIRM:'CERTIFY_TEST_S_TRANSACTIONS'}),/REG_PEOPLE_RUN_CONFIRM_REQUIRED/);
  assert.throws(()=>runner.ensureTarget({REG_PEOPLE_POSITIVE_CONFIRM:'CERTIFY_TEST_S_TRANSACTIONS',REG_PEOPLE_RUN_CONFIRM:'CERTIFY_TEST_S_TRANSACTIONS'}),/TEST_SERVICE_KEY_REQUIRED/);
  const source=read('scripts/certification/reg-people-positive-test-s.cjs');
  assert.match(source,/validateTarget\(env\.SUPABASE_TEST_DB_URL, env\.SUPABASE_TEST_PROJECT_REF\)/);
  assert.match(source,/account_origin:ORIGIN/);
  assert.match(source,/email_confirm:false/);
  assert.match(source,/email_confirm:true/);
});
test('REG-POS: disposable account identifiers are unique and under reserved domain',()=>{
  const a=runner.syntheticIdentity(),b=runner.syntheticIdentity();
  assert.match(a.email,/^regpeople-ci-[a-f\d]{32}\.test@yebenes\.test$/);
  assert.notEqual(a.email,b.email);
  assert.match(a.dni,/^\d{8}[A-Z]$/);
  assert.notEqual(a.password,b.password);
  assert.equal(runner.isOwned({id:'10000000-0000-4000-8000-000000000001',email:a.email,app_metadata:{account_origin:'reg-people-ci-ephemeral'}},a.email),true);
  assert.equal(runner.isOwned({id:'10000000-0000-4000-8000-000000000001',email:a.email,app_metadata:{account_origin:'test-access'}},a.email),false);
  assert.equal(runner.isOwned({id:'10000000-0000-4000-8000-000000000001',email:'other.test@yebenes.test',app_metadata:{account_origin:'reg-people-ci-ephemeral'}},a.email),false);
});
test('REG-POS: REAL Auth + JWT positive coverage and exceptional paths retain exact scope flags',()=>{
  const source=read('scripts/certification/reg-people-positive-test-s.cjs');
  for(const name of ['unconfirmed_auth_login_denied','email_confirmation_effective','account_without_person_cannot_read_proof',
    'signup_birth_mismatch_denied','mismatch_atomic_rollback','signed_jwt_identity_and_dni_created',
    'account_only_has_no_personal_roles','identity_persists_into_independent_authenticated_session',
    'onboarding_idempotent_no_duplicate_person_or_dni','tutor_role_requires_approved_identity_proof',
    'pending_proof_created_no_roles','ephemeral_auth_person_dni_audit_cleanup']){
    assert.ok(source.includes(name),name);
  }
  assert.match(source,/registered_via_public_signup:false/);
  assert.match(source,/email_delivery_or_link_certified:false/);
  assert.match(source,/admin_document_review_certified:false/);
  assert.match(source,/full_reg_people_certified:false/);
  assert.match(source,/if\(!report\.checked_cleanup\)report\.certified_scope=false/);
});
test('REG-POS: cleanup only of freshly-created owned Account, no broad Auth or TEST-S wipe',()=>{
  const source=read('scripts/certification/reg-people-positive-test-s.cjs');
  assert.match(source,/if\(!isOwned\(user,email\)\)/);
  assert.match(source,/raw_app_meta_data\?\.account_origin!==ORIGIN/);
  assert.match(source,/DELETE FROM public\.personas WHERE id=\$1 AND auth_user_id=\$2 RETURNING id/);
  assert.match(source,/DELETE FROM public\.documentos_identidad WHERE persona_id=\$1/);
  assert.match(source,/\/auth\/v1\/admin\/users\/\$\{user\.id\}/);
  assert.doesNotMatch(source,/DELETE FROM auth\.users|DELETE FROM private\.test_dataset_entities/);
});
test('REG-POS: Action 03 retains opt-in, both resets, completion gate and adds residue check',()=>{
  const workflow=read('.github/workflows/certify-test-s-transactional.yml');
  for(const fragment of ['workflow_dispatch:','validateRequest({confirmation:process.env.CONFIRMATION',
    '  reset_before:','  reset_after:','  verify:','  verdict:','cancel-in-progress: false',
    'REG_PEOPLE_POSITIVE_TEST_S.json','reg-people-positive-contract.test.cjs','reg-people-positive-test-s.cjs',
    "raw_app_meta_data->>'account_origin'='reg-people-ci-ephemeral'",'REG_PEOPLE_EPHEMERAL_AUTH_RESIDUE'])
    assert.ok(workflow.includes(fragment),fragment);
  assert.equal((workflow.match(/action: RESET/g)||[]).length,2);
  assert.match(workflow,/REG_PEOPLE_POSITIVE_CONFIRM: CERTIFY_TEST_S_TRANSACTIONS/);
  assert.doesNotMatch(workflow,/\bon:\s*\[\s*push\s*\]/);
});
