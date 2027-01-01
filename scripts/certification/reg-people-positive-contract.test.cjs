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
  assert.match(source,/await deleteOwnedStorage\(cfg,key,row\.name\)/);
  assert.match(source,/uploadedPaths\.push\(proofPath\)/);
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

test('REG-POS-CLEAN: proof removal reuses certified batch API with exactly one owned key',async()=>{
  const original=global.fetch;
  const person='10000000-0000-4000-8000-000000000001';
  const object=`identidades/${person}/10000000-0000-4000-8000-000000000003.png`;
  let calls=0;
  try{
    global.fetch=async(url,request)=>{
      calls++;
      assert.equal(url,'https://eenzhtnwnimpqurjpaok.supabase.co/storage/v1/object/documentacion-federativa');
      assert.equal(request.method,'DELETE');
      assert.deepEqual(JSON.parse(request.body),{prefixes:[object]});
      assert.equal(request.headers.Authorization,'Bearer synthetic-service-key');
      return {ok:true,status:200,text:async()=>JSON.stringify([{name:object}])};
    };
    await runner.deleteOwnedStorage({url:'https://eenzhtnwnimpqurjpaok.supabase.co'},
      'synthetic-service-key',object);
    assert.equal(calls,1);
  }finally{global.fetch=original;}
});

test('REG-POS-CLEAN: invalid proof path is rejected before any Storage request',async()=>{
  const original=global.fetch;let calls=0;
  try{
    global.fetch=async()=>{calls++;throw Error('must never perform fetch');};
    const cfg={url:'https://eenzhtnwnimpqurjpaok.supabase.co'};
    for(const bad of ['other/file.png','identidades/../../../other.png',
      'identidades/10000000-0000-4000-8000-000000000001/wildcard%2A.png']){
      await assert.rejects(runner.deleteOwnedStorage(cfg,'synthetic',bad),
        /REG_PEOPLE_CLEANUP_UNKNOWN_UPLOAD_PATH/);
    }
    assert.equal(calls,0);
  }finally{global.fetch=original;}
});

test('REG-POS-CLEAN: Storage HTTP failures are sanitized but never treated as success',async()=>{
  const original=global.fetch;
  const object='identidades/10000000-0000-4000-8000-000000000001/10000000-0000-4000-8000-000000000003.png';
  try{
    global.fetch=async()=>({ok:false,status:409,text:async()=>JSON.stringify({error:'secret payload'})});
    await assert.rejects(runner.deleteOwnedStorage({url:'https://eenzhtnwnimpqurjpaok.supabase.co'},
      'synthetic',object),/REG_PEOPLE_CLEANUP_STORAGE_FAILED_HTTP_409/);
  }finally{global.fetch=original;}
});

test('REG-POS-CLEAN: previous-run recovery refuses multiple or unowned accounts, no deletes',async()=>{
  const original=global.fetch;let calls=0;
  try{
    global.fetch=async()=>{calls++;throw Error('must not fetch');};
    const cfg={url:'https://eenzhtnwnimpqurjpaok.supabase.co'};
    const many={query:async()=>({rowCount:2,rows:[{},{}]})};
    await assert.rejects(runner.recoverPreviousEphemeral(many,cfg,'synthetic'),
      /REG_PEOPLE_EXISTING_MULTIPLE_EPHEMERAL_USERS_MANUAL_REVIEW/);
    const unowned={query:async()=>({rowCount:1,rows:[{
      id:'10000000-0000-4000-8000-000000000001',email:'coach.test@yebenes.test',
      raw_app_meta_data:{account_origin:'reg-people-ci-ephemeral'}
    }]})};
    await assert.rejects(runner.recoverPreviousEphemeral(unowned,cfg,'synthetic'),
      /REG_PEOPLE_PREVIOUS_EPHEMERAL_OWNERSHIP_DENIED/);
    assert.equal(calls,0);
  }finally{global.fetch=original;}
});

test('REG-POS-CLEAN: owner-only previous-run recovery retains six jobs and both RESETs',()=>{
  const source=read('scripts/certification/reg-people-positive-test-s.cjs');
  const baseline=read('scripts/certification/fch3d3-storage-clean.cjs');
  const workflow=read('.github/workflows/certify-test-s-transactional.yml');
  assert.match(source,/const recovered=await recoverPreviousEphemeral/);
  assert.match(source,/\^regpeople-ci-\[0-9a-f\]\{32\}/);
  assert.match(source,/if\(stale\.rowCount>1\)throw Error/);
  assert.match(source,/await cleanOwnedAccount\(db,cfg,key,user,old\.email\)/);
  assert.match(source,/\{prefixes:\[pathValue\]\}/);
  assert.match(baseline,/\{prefixes:names\}/);
  assert.match(source,/REG_PEOPLE_CLEANUP_MULTIPLE_STORAGE_OBJECTS_DENIED/);
  for(const name of ['authorize','reset_before','certify','reset_after','verify','verdict'])
    assert.match(workflow,new RegExp('^  '+name+':','m'));
  assert.equal((workflow.match(/action: RESET/g)||[]).length,2);
});

test('REG-POS-CLEAN: one verified stale synthetic proof is deleted with bytes first, then ledger and Auth',async()=>{
  const original=global.fetch;
  const person='10000000-0000-4000-8000-000000000001';
  const user='20000000-0000-4000-8000-000000000002';
  const object=`identidades/${person}/30000000-0000-4000-8000-000000000003.png`;
  const email='regpeople-ci-1234567890abcdef1234567890abcdef.test@yebenes.test';
  const origin='reg-people-ci-ephemeral';
  const queries=[];const network=[];
  const db={query:async(sql,params)=>{
    queries.push(sql);
    if(sql.includes('SELECT id,email,raw_app_meta_data FROM auth.users'))
      return {rowCount:1,rows:[{id:user,email,raw_app_meta_data:{account_origin:origin}}]};
    if(sql.includes('SELECT id,email,raw_app_meta_data FROM auth.users WHERE id=$1'))
      return {rowCount:1,rows:[{id:user,email,raw_app_meta_data:{account_origin:origin}}]};
    if(sql.includes('SELECT id FROM public.personas WHERE auth_user_id='))
      return {rowCount:1,rows:[{id:person}]};
    if(sql.includes('SELECT id,storage_bucket,storage_path,tipo,estado'))
      return {rowCount:1,rows:[{id:'40000000-0000-4000-8000-000000000004',storage_bucket:'documentacion-federativa',storage_path:object,tipo:'identidad_persona',estado:'en_revision'}]};
    if(sql.includes('SELECT name FROM storage.objects'))
      return {rowCount:1,rows:[{name:object}]};
    if(sql.includes('SELECT count(*)::int AS n FROM storage.objects'))
      return {rowCount:1,rows:[{n:0}]};
    if(sql.includes('AS unexpected_roles'))
      return {rowCount:1,rows:[{unexpected_roles:0,files:0,players:0,coaches:0}]};
    if(sql.includes('SELECT pr.id,r.codigo FROM public.persona_roles'))
      return {rowCount:0,rows:[]};
    if(sql.includes('DELETE FROM public.documentos WHERE persona_id='))
      return {rowCount:1,rows:[{id:'40000000-0000-4000-8000-000000000004'}]};
    if(sql.includes('SELECT id,accion FROM public.auditoria'))
      return {rowCount:0,rows:[]};
    if(sql.includes('DELETE FROM public.personas WHERE id='))
      return {rowCount:1,rows:[{id:person}]};
    if(sql.includes('(SELECT count(*)::int FROM auth.users WHERE id=$1)'))
      return {rowCount:1,rows:[{auth:0,person:0,documents:0,proof_documents:0,roles:0,audit:0}]};
    if(sql.includes('SELECT count(*)::int AS n FROM auth.users'))
      return {rowCount:1,rows:[{n:0}]};
    if(['BEGIN','COMMIT'].includes(sql)||sql.startsWith('SET LOCAL')||sql.startsWith('DELETE FROM')||sql.startsWith('UPDATE public.documentos SET estado='))
      return {rowCount:1,rows:[]};
    throw Error('Unexpected mocked SQL');
  }};
  // Count the pre-recovery owned-user inventory; the postcheck uses a COUNT query.
  const actualQuery=db.query;
  let inventory=0;
  db.query=(sql,params)=>{
    if(sql.includes('SELECT id,email,raw_app_meta_data FROM auth.users') && !sql.includes('WHERE id=$1')){
      inventory++;
      if(inventory>1)return {rowCount:1,rows:[{n:0}]};
    }
    return actualQuery(sql,params);
  };
  try{
    global.fetch=async(url,request)=>{
      network.push({url,request});
      if(url.endsWith('/storage/v1/object/documentacion-federativa')){
        assert.deepEqual(JSON.parse(request.body),{prefixes:[object]});
        return {ok:true,status:200,text:async()=>JSON.stringify([{name:object}])};
      }
      if(url.endsWith(`/auth/v1/admin/users/${user}`))
        return {ok:true,status:200,text:async()=>JSON.stringify({})};
      throw Error('Unapproved mocked network target');
    };
    assert.equal(await runner.recoverPreviousEphemeral(db,
      {url:'https://eenzhtnwnimpqurjpaok.supabase.co'},'synthetic-service'),true);
    assert.equal(network.length,2);
    assert.match(queries.join('\n'),/DELETE FROM public\.personas/);
    assert.equal(inventory,1);
  }finally{global.fetch=original;}
});

// Regression #27: asynchronous RPC status is not synchronous with visibility
// of #regPeopleIdentityProof. Mock the DOM polling without network, credentials
// or modifying Action 03, and refuse non-pending terminal states.
test('REG-POS-BROWSER: wait for real accreditation RPC result, never infer from visible proof panel', async()=>{
  const vm=require('node:vm');
  const {waitForProofStatus}=require('./reg-people-browser-test-s.cjs');
  const pending='Consultando estado...';
  const loaded='Documento recibido. Pendiente de comprobación por Administración; puedes conservar tu cuenta mientras tanto.';
  let polls=0, last='';
  const page={
    waitForFunction:async(fn,_arg,options)=>{
      assert.equal(options.timeout,30000);
      for(const value of [pending,loaded]){
        polls++;last=value;
        const document={getElementById:id=>id==='regPeopleIdentityProof'?{hidden:false}:
          id==='regPeopleProofStatus'?{textContent:value}:null};
        if(vm.runInNewContext('('+fn.toString()+')()', {document}))return;
      }
      throw Error('mock timed out');
    },
    locator:selector=>{assert.equal(selector,'#regPeopleProofStatus');return {innerText:async()=>last};}
  };
  assert.equal(await waitForProofStatus(page),loaded);
  assert.equal(polls,2,'Initial loading placeholder must not be certified');
});

test('REG-POS-BROWSER: backend error or wrong proof state never certifies pending review',async()=>{
  const {waitForProofStatus}=require('./reg-people-browser-test-s.cjs');
  for(const unexpected of [
    'No se ha podido comprobar la acreditación: permiso denegado',
    'Pendiente de acreditación. Adjunta tu DNI/NIE',
    'Documento rechazado: falta documentación',
  ]){
    const page={
      waitForFunction:async()=>{},
      locator:()=>({innerText:async()=>unexpected})
    };
    await assert.rejects(waitForProofStatus(page),/REG_PEOPLE_BROWSER_PROOF_STATUS_MISSING/);
  }
  await assert.rejects(waitForProofStatus({waitForFunction:async()=>{throw Error('timeout')}}),
    /REG_PEOPLE_BROWSER_PROOF_STATUS_NOT_SETTLED/);
});

// REG-PEOPLE administrative and roles closure tests. No network or DB here;
// the real-JWT scenarios only run in the existing explicit Action 03 gate.
test('REG-POS-ADMIN: approval, rejection, resubmission, revocation and personal roles require real JWT',()=>{
  const source=read('scripts/certification/reg-people-positive-test-s.cjs');
  for(const name of [
    'admin_is_existing_test_s_temporary_grant',
    'admin_reads_existing_coach_account_without_modification',
    'admin_rejection_requires_reason',
    'admin_rejects_person_identity_proof',
    'rejected_proof_visible_to_owner',
    'rejected_proof_cannot_activate_tutor',
    'rejected_proof_resubmitted_as_new_file',
    'admin_approves_resubmitted_identity_proof',
    'approved_document_unblocks_verified_identity',
    'verified_adult_activates_tutor_role',
    'verified_adult_activates_player_role',
    'two_personal_roles_one_person_without_auto_enrollment',
    'adult_personal_role_cannot_self_escalate',
    'admin_revocation_removes_verification',
    'revoked_proof_suspends_personal_roles',
    'revoked_proof_blocks_role_reactivation'
  ])assert.ok(source.includes(name),name);
  assert.match(source,/const adminFixtureId=await assertExistingTemporaryAdmin\(db\)/);
  assert.match(source,/adminSub===adminId/);
  assert.match(source,/private\.test_uuid\('fch3e:jwt:admin-grant'\)/);
  assert.match(source,/JOIN private\.test_dataset_entities owned ON owned\.dataset_id='TEST-S'/);
  assert.match(source,/admin_document_review_certified:true|admin_document_review_certified=false|report\.admin_document_review_certified=true/);
  assert.match(source,/report\.positive_personal_roles_certified=true/);
  assert.match(source,/full_reg_people_certified:false/);
  assert.match(source,/email_delivery_or_link_certified:false/);
});
test('REG-POS-ADMIN: invitation never delivers to reserved synthetic mailbox',()=>{
  const source=read('scripts/certification/reg-people-positive-test-s.cjs');
  const edge=read('supabase/functions/gestionar-acceso/index.ts');
  assert.match(source,/action:'invite_internal_user'/);
  assert.match(source,/invite\.status===422 && invite\.data\?\.code==='REG_PEOPLE_SYNTHETIC_EMAIL'/);
  assert.match(edge,/REG_PEOPLE_SYNTHETIC_EMAIL/);
  assert.match(edge,/inviteUserByEmail/); // Existing real invitation path is unchanged.
  assert.doesNotMatch(source,/inviteUserByEmail\(/);
});
test('REG-POS-ADMIN: cleanup is limited to 2 UUID-owned synthetic proofs and 2 personal roles',()=>{
  const source=read('scripts/certification/reg-people-positive-test-s.cjs');
  assert.match(source,/const MAX_OWNED_PROOFS = 2/);
  assert.match(source,/if\(stored\.rowCount>MAX_OWNED_PROOFS\)/);
  assert.match(source,/if\(proofs\.rowCount>MAX_OWNED_PROOFS\)/);
  assert.match(source,/new Set\(knownPaths\)\.size!==knownPaths\.length/);
  assert.match(source,/new Set\(grantRows\.rows\.map\(r=>r\.codigo\)\)/);
  assert.match(source,/DELETE FROM public\.persona_roles WHERE persona_id=\$1 AND rol_id IN/);
  assert.match(source,/expectedProofPath\(personId,p\)/);
  assert.match(source,/await deleteOwnedStorage\(cfg,key,row\.name\)/);
  assert.match(source,/REG_PEOPLE_CLEANUP_UNEXPECTED_AUDIT/);
  assert.doesNotMatch(source,/DELETE FROM storage\.objects|DELETE FROM auth\.users|DELETE FROM private\.test_dataset_entities/);
});
test('REG-POS-MINOR: one existing TEST-S minor and representative are used only inside rollback',()=>{
  const source=read('scripts/certification/reg-people-positive-test-s.cjs');
  assert.match(source,/async function certifyMinorCoachConsent/);
  assert.match(source,/private\.test_uuid\('fch3e:jwt:renewal:person'\)/);
  assert.match(source,/a\.key='tutor_family_1'/);
  assert.match(source,/own\.dataset_id='TEST-S'/);
  assert.match(source,/public\.solicitar_autorizacion_entrenador_menor\(\$1\)/);
  assert.match(source,/public\.responder_autorizacion_entrenador_menor\(\$1,\$2\)/);
  assert.match(source,/SAVEPOINT reg_people_minor_wrong_actor/);
  assert.match(source,/ROLLBACK TO SAVEPOINT reg_people_minor_wrong_actor/);
  assert.match(source,/minor_coach_non_guardian_cannot_consent_rolled_back/);
  assert.match(source,/finally \{await db\.query\('ROLLBACK'\);\}/);
  assert.match(source,/minor_coach_consent_contract_certified:false/);
  assert.match(source,/full_reg_people_certified:false/);
});

test('REG-POS-ADMIN: two owned proof uploads and only two personal roles are fully cleaned',async()=>{
  const original=global.fetch;
  const person='10000000-0000-4000-8000-000000000001';
  const user='20000000-0000-4000-8000-000000000002';
  const objects=[
    `identidades/${person}/30000000-0000-4000-8000-000000000003.png`,
    `identidades/${person}/30000000-0000-4000-8000-000000000004.png`
  ];
  const email='regpeople-ci-1234567890abcdef1234567890abcdef.test@yebenes.test';
  const deleted=[]; const statements=[];
  const db={query:async(sql,params)=>{
    statements.push(sql);
    if(sql.startsWith('SELECT id,email,raw_app_meta_data FROM auth.users'))
      return {rowCount:1,rows:[{id:user,email,raw_app_meta_data:{account_origin:'reg-people-ci-ephemeral'}}]};
    if(sql.startsWith('SELECT id FROM public.personas WHERE auth_user_id='))
      return {rowCount:1,rows:[{id:person}]};
    if(sql.includes('SELECT id,storage_bucket,storage_path,tipo,estado'))
      return {rowCount:2,rows:objects.map((storage_path,i)=>({
        id:'40000000-0000-4000-8000-00000000000'+i,storage_bucket:'documentacion-federativa',
        storage_path,tipo:'identidad_persona',estado:i===0?'caducado':'rechazado'}))};
    if(sql.includes('SELECT name FROM storage.objects'))
      return {rowCount:2,rows:objects.map(name=>({name}))};
    if(sql.includes('SELECT count(*)::int AS n FROM storage.objects'))
      return {rowCount:1,rows:[{n:0}]};
    if(sql.includes('AS unexpected_roles'))
      return {rowCount:1,rows:[{unexpected_roles:0,files:0,players:0,coaches:0}]};
    if(sql.includes('SELECT pr.id,r.codigo FROM public.persona_roles'))
      return {rowCount:2,rows:[{id:'50000000-0000-4000-8000-000000000001',codigo:'tutor'},
        {id:'50000000-0000-4000-8000-000000000002',codigo:'jugador'}]};
    if(sql.startsWith('DELETE FROM public.documentos WHERE persona_id='))
      return {rowCount:2,rows:[{id:'40000000-0000-4000-8000-000000000000'},
        {id:'40000000-0000-4000-8000-000000000001'}]};
    if(sql.includes('SELECT id,accion FROM public.auditoria'))
      return {rowCount:2,rows:[{id:'6',accion:'reg_people_perfil_personal'},
        {id:'7',accion:'reg_people_acreditacion_revisada'}]};
    if(sql.startsWith('DELETE FROM public.personas WHERE id='))
      return {rowCount:1,rows:[{id:person}]};
    if(sql.includes('(SELECT count(*)::int FROM auth.users WHERE id=$1)'))
      return {rowCount:1,rows:[{auth:0,person:0,documents:0,proof_documents:0,roles:0,audit:0}]};
    if(['BEGIN','COMMIT','ROLLBACK'].includes(sql)||sql.startsWith('SET LOCAL')||
        sql.startsWith('DELETE FROM')||sql.startsWith('UPDATE public.documentos SET estado='))
      return {rowCount:1,rows:[]};
    throw Error('UNEXPECTED_TEST_SQL');
  }};
  try {
    global.fetch=async(url,request)=>{
      if(url.endsWith('/storage/v1/object/documentacion-federativa')){
        const body=JSON.parse(request.body);
        assert.equal(body.prefixes.length,1);
        assert.ok(objects.includes(body.prefixes[0]));
        deleted.push(body.prefixes[0]);
        return {ok:true,status:200,text:async()=>JSON.stringify([])};
      }
      if(url.endsWith(`/auth/v1/admin/users/${user}`))
        return {ok:true,status:200,text:async()=>JSON.stringify({})};
      throw Error('UNAPPROVED_NETWORK_PATH');
    };
    await runner.cleanOwnedAccount(db,{url:'https://eenzhtnwnimpqurjpaok.supabase.co'},
      'synthetic-service', {id:user,email,app_metadata:{account_origin:'reg-people-ci-ephemeral'}},
      email,objects);
    assert.deepEqual(deleted.sort(),objects.sort());
    assert.ok(statements.some(s=>s.startsWith('DELETE FROM public.persona_roles')));
    assert.ok(statements.some(s=>s.startsWith('UPDATE public.documentos SET estado=')));
  }finally{global.fetch=original;}
});


test('REG-POS-FINAL: public signup browser verifies UI, adult date and consent without SMTP or Auth writes',()=>{
 const browser=read('scripts/certification/reg-people-browser-test-s.cjs');
 for (const fragment of ['async function publicSignupUiWithoutDelivery()',
  "route.fallback()", "page.route('**/auth/v1/signup**'",
  "req.method(),'POST'", "body.data?.club_signup_birth_date",
  "REG_PEOPLE_MINOR_SIGNUP_SENT_AUTH_REQUEST",
  "REG_PEOPLE_SIGNUP_UNEXPECTED_NETWORK_MUTATION",
  "REG_PEOPLE_SIGNUP_REQUEST_COUNT_WRONG",
  "session:null", "page.locator('#openRegPeopleLegal')"]) {
   assert.ok(browser.includes(fragment),fragment);
 }
 assert.doesNotMatch(browser,/page\.route\(['"]\*\*\/auth\/v1\/signup\*\*['"][\s\S]*?route\.continue\(/);
 const source=read('scripts/certification/reg-people-positive-test-s.cjs');
 assert.match(source,/await publicSignupUiWithoutDelivery\(\)/);
 assert.match(source,/public_signup_ui_mock_certified=true/);
 assert.match(source,/email_delivery_or_link_certified:false/);
 assert.match(source,/full_reg_people_certified:false/);
 assert.match(source,/ready_for_demo=false/);
 assert.match(source,/delivered_confirmation_email_and_clicked_link:false/);
});

test('REG-POS-FINAL: invitation transport and minors own mailbox remain explicitly uncertified',()=>{
 const source=read('scripts/certification/reg-people-positive-test-s.cjs');
 for(const marker of ['real_email_delivery_and_signup_confirmation_link',
   'real_admin_invitation_delivery_and_acceptance',
   'minor_coach_own_auth_invitation_and_acceptance',
   'invite_delivery_certified:false',
   'minor_own_auth_invitation_certified:false'])assert.ok(source.includes(marker),marker);
 assert.doesNotMatch(source,/process\.env\.SMTP_PASSWORD|process\.env\.MAIL_PASSWORD/);
 const workflow=read('.github/workflows/certify-test-s-transactional.yml');
 assert.equal((workflow.match(/action: RESET/g)||[]).length,2);
 for(const job of ['authorize','reset_before','certify','reset_after','verify','verdict'])
   assert.match(workflow,new RegExp('^  '+job+':','m'));
});


test('REG-POS-FINAL: anonymous boot telemetry is mocked locally and never sent to Supabase',()=>{
  const {isMockableBootTelemetry}=require('./reg-people-browser-test-s.cjs');
  const testOrigin='https://eenzhtnwnimpqurjpaok.supabase.co';
  const exact=testOrigin+'/rest/v1/rpc/registrar_telemetria_sesion';
  assert.equal(isMockableBootTelemetry('POST',exact),true);
  for(const [method,url] of [
    ['GET',exact],['PUT',exact],['DELETE',exact],
    ['POST',exact+'?mode=unsafe'],
    ['POST',testOrigin+'/rest/v1/rpc/activar_perfil'],
    ['POST',testOrigin+'/rest/v1/rpc/registrar_telemetria_sesion2'],
    ['POST','https://ypyzochuqtetddffohpv.supabase.co/rest/v1/rpc/registrar_telemetria_sesion'],
    ['POST','https://eenzhtnwnimpqurjpaok.supabase.co.evil.example/rest/v1/rpc/registrar_telemetria_sesion'],
    ['POST','invalid url']]){
    assert.equal(isMockableBootTelemetry(method,url),false,`${method} ${url}`);
  }
  const browser=read('scripts/certification/reg-people-browser-test-s.cjs');
  const app=read('app.js');
  assert.match(app,/REMOTE_TELEMETRY_EVENTS=new Set\(\[/);
  assert.match(app,/DIAGNOSTIC_BOOT_STORAGE/);
  assert.match(app,/sb\.rpc\('registrar_telemetria_sesion'/);
  assert.ok(browser.includes("page.route('**/rest/v1/rpc/registrar_telemetria_sesion**'"));
  assert.match(browser,/isMockableBootTelemetry\(req\.method\(\),req\.url\(\)\)/);
  assert.match(browser,/return route\.fulfill\(\{status:200,contentType:'application\/json'/);
  assert.match(browser,/unexpectedWrites\.push\(\`\$\{method\} \$\{safeTarget\}\`\)/);
  // In the public signup test no unapproved write is allowed to be forwarded.
  const publicSignup=browser.slice(browser.indexOf('async function publicSignupUiWithoutDelivery()'));
  assert.doesNotMatch(publicSignup,/route\.continue\(/);
});
