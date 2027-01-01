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
    'pending_proof_created_no_roles','ephemeral_auth_person_dni_proof_storage_audit_cleanup']){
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

test('REG-POS-EXT: browser checks require exact loopback TEST frontend, use isolated contexts',()=>{
  const {guardLocalFrontend}=require('./reg-people-browser-test-s.cjs');
  assert.equal(guardLocalFrontend(), 'http://127.0.0.1:8787/');
  assert.throws(()=>guardLocalFrontend('https://ansantosci.github.io/Yebenes/develop/'),/REG_PEOPLE_BROWSER_PROTOCOL_DENIED/);
  assert.throws(()=>guardLocalFrontend('http://127.0.0.1:8788/'),/REG_PEOPLE_BROWSER_PORT_DENIED/);
  assert.throws(()=>guardLocalFrontend('http://127.0.0.1:8787/demo'),/REG_PEOPLE_BROWSER_PATH_DENIED/);
  assert.throws(()=>guardLocalFrontend('http://someone@127.0.0.1:8787/'),/REG_PEOPLE_BROWSER_CREDENTIALS_DENIED/);
  const browser=read('scripts/certification/reg-people-browser-test-s.cjs');
  assert.match(browser,/browser\.newContext\(\{serviceWorkers:'block'\}\)/);
  assert.match(browser,/await context\.close\(\)/);
  assert.match(browser,/await browser\.close\(\)/);
  assert.match(browser,/window\.YEBENES_ENVIRONMENT/);
  assert.match(browser,/#regPeoplePostponeTop/);
  assert.match(browser,/#regPeopleResume/);
  assert.match(browser,/#regPeopleIdentityProof/);
  assert.doesNotMatch(browser,/storageState\(|screenshot\(|tracing\.start/);
});

test('REG-POS-EXT: real JWT proof uses synthetic pixel, existing private bucket and scoped cleanup',()=>{
  const source=read('scripts/certification/reg-people-positive-test-s.cjs');
  for(const name of [
    'signed_jwt_private_proof_upload',
    'proof_registered_in_existing_person_ledger',
    'pending_document_visible_to_owner_in_second_session',
    'anonymous_document_access_denied',
    'coach_cannot_read_private_person_document',
    'coach_cannot_approve_person_proof',
    'pending_proof_denies_adult_player_activation',
    'proof_upload_does_not_grant_personal_roles',
    'browser_unprovisioned_account_can_postpone_and_resume',
    'browser_second_context_resumes_without_shared_local_storage',
    'ephemeral_auth_person_dni_proof_storage_audit_cleanup'
  ])assert.ok(source.includes(name),name);
  assert.match(source,/const TEST_PNG = Buffer\.from\(/);
  assert.match(source,/CI-SINTETICO-NO-DNI\.png/);
  assert.match(source,/await deleteOwnedStorage\(cfg,key,objectPath\)/);
  assert.match(source,/uploadedPath=proofPath/);
  assert.match(source,/SELECT count\(\*\)::int AS n FROM storage\.objects/);
  assert.match(source,/DELETE FROM public\.documentos WHERE persona_id=\$1 AND tipo='identidad_persona'/);
  assert.doesNotMatch(source,/DELETE FROM storage\.objects|DELETE FROM auth\.users|DELETE FROM private\.test_dataset_entities/);
  assert.match(source,/admin_document_review_certified:false/);
  assert.match(source,/email_delivery_or_link_certified:false/);
  assert.match(source,/full_reg_people_certified:false/);
  assert.equal(runner.expectedProofPath('10000000-0000-4000-8000-000000000001',
    'identidades/10000000-0000-4000-8000-000000000001/10000000-0000-4000-8000-000000000003.png'),true);
  assert.equal(runner.expectedProofPath('10000000-0000-4000-8000-000000000001',
    'identidades/10000000-0000-4000-8000-000000000002/10000000-0000-4000-8000-000000000003.png'),false);
});

test('REG-POS-EXT: Action 03 still has same six jobs, two RESETs and unchanged guard',()=>{
 const workflow=read('.github/workflows/certify-test-s-transactional.yml');
 for (const job of ['authorize','reset_before','certify','reset_after','verify','verdict'])
   assert.match(workflow,new RegExp('^  '+job+':','m'));
 assert.equal((workflow.match(/action: RESET/g)||[]).length,2);
 assert.match(workflow,/REG_PEOPLE_POSITIVE_CONFIRM: CERTIFY_TEST_S_TRANSACTIONS/);
 assert.match(workflow,/REG-PEOPLE positive isolated Auth\/onboarding certification[\s\S]*?TEST_APP_USER_PASSWORD: \$\{\{ secrets\.TEST_APP_USER_PASSWORD \}\}/);
 assert.doesNotMatch(workflow,/schedule:|push:\s*\[/);
});


test('REG-POS-EXT: deferred account and logout live outside hidden role choices',()=>{
  const html=read('index.html');
  const begin=html.indexOf('<div id="regPeopleChoices"');
  const deferred=html.indexOf('<section id="regPeopleDeferred"');
  const afterChoices=html.lastIndexOf('      </div>',deferred);
  assert.ok(begin>=0 && deferred>begin && afterChoices>begin);
  const roles=html.slice(begin,afterChoices);
  assert.doesNotMatch(roles,/id="regPeopleDeferred"|id="regPeopleLogout"/);
  const next=html.slice(afterChoices,deferred);
  assert.doesNotMatch(next,/id="regPeopleChoices"/);
  const browser=read('scripts/certification/reg-people-browser-test-s.cjs');
  assert.match(browser,/#regPeopleDeferred/);
  assert.match(browser,/#regPeopleResume/);
});

test('REG-POS-EXT: TEST is injected before local index.html selects backend; DEMO remains fallback without injection', async()=>{
  const vm=require('node:vm');
  const {configureIsolatedTestContext}=require('./reg-people-browser-test-s.cjs');
  let initScript,networkGuard;
  const context={
    addInitScript:async script=>{initScript=script},
    route:async(pattern,fn)=>{assert.equal(pattern,'**/*');networkGuard=fn},
  };
  await configureIsolatedTestContext(context);
  assert.equal(typeof initScript,'function');
  assert.equal(typeof networkGuard,'function');
  const html=read('index.html');
  const marker=html.indexOf('const loopbackTest =');
  assert.ok(marker>=0,'Existing index environment selector must be present');
  const start=html.lastIndexOf('<script>',marker);
  const end=html.indexOf('</script>',marker);
  assert.ok(start>=0&&end>marker);
  const inline=html.slice(start+'<script>'.length,end);
  const window={location:{hostname:'127.0.0.1',pathname:'/'}};
  vm.runInNewContext(`(${initScript.toString()})()`,{window});
  assert.equal(window.YEBENES_ENVIRONMENT,'test');
  vm.runInNewContext(inline,{window});
  assert.equal(window.YEBENES_ENVIRONMENT,'test');
  const withoutInit={location:{hostname:'127.0.0.1',pathname:'/'}};
  vm.runInNewContext(inline,{window:withoutInit});
  assert.equal(withoutInit.YEBENES_ENVIRONMENT,'demo','The default must remain fail-closed, not a global TEST override');
  const develop={location:{hostname:'ansantosci.github.io',pathname:'/Yebenes/develop/'}};
  vm.runInNewContext(inline,{window:develop});
  assert.equal(develop.YEBENES_ENVIRONMENT,'develop','Hosted DEVELOP routing remains unchanged');
});

test('REG-POS-EXT: isolated browser permits only pinned TEST Supabase requests',async()=>{
  const {configureIsolatedTestContext}=require('./reg-people-browser-test-s.cjs');
  const {TEST_SUPABASE_ORIGIN}=require('../../e2e/config/target');
  let check,handler;
  const context={addInitScript:async()=>{},route:async(_,fn)=>{handler=fn}};
  check=await configureIsolatedTestContext(context);
  async function simulate(url){
    let action='';
    await handler({request:()=>({url:()=>url}),continue:async()=>{action='continue'},abort:async()=>{action='abort'}});
    return action;
  }
  assert.equal(await simulate('http://127.0.0.1:8787/index.html'),'continue');
  assert.equal(await simulate(TEST_SUPABASE_ORIGIN+'/auth/v1/token'),'continue');
  assert.equal(await simulate('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'),'continue');
  assert.doesNotThrow(check);
  assert.equal(await simulate('https://ypyzochuqtetddffohpv.supabase.co/auth/v1/token'),'abort');
  assert.throws(check,/REG_PEOPLE_BROWSER_CROSS_PROJECT_REQUEST_DENIED/);
});

test('REG-POS-EXT: browser target preselection is isolated; workflow, RESET and no-secret reports remain untouched',()=>{
  const script=read('scripts/certification/reg-people-browser-test-s.cjs');
  const workflow=read('.github/workflows/certify-test-s-transactional.yml');
  assert.match(script,/configureIsolatedTestContext\(context\)/);
  assert.match(script,/await context\.addInitScript/);
  assert.match(script,/serviceWorkers:'block'/);
  assert.match(script,/await context\.route\('\*\*\/\*'/);
  assert.match(script,/TEST_SUPABASE_ORIGIN/);
  assert.match(script,/assertNoCrossProjectRequests\(\)/);
  assert.doesNotMatch(script,/screenshot\(|storageState\(|tracing\.start/);
  for(const name of ['authorize','reset_before','certify','reset_after','verify','verdict'])
    assert.match(workflow,new RegExp('^  '+name+':','m'));
  assert.equal((workflow.match(/action: RESET/g)||[]).length,2);
});
