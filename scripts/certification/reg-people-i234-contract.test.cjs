'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const sql=read('supabase/migrations/125_reg_people_perfiles_y_guardas_v1.sql');
const contract=read('supabase/tests/contracts/125_reg_people_perfiles_y_guardas_contract.sql');
const app=read('app.js'),index=read('index.html');
const edge=read('supabase/functions/gestionar-acceso/index.ts');
const wf=read('.github/workflows/certify-test-s-transactional.yml');
const runner=read('scripts/certification/reg-people-test-s.cjs');
test('REG-I234: additive migration plus read-only post-migration contract',()=>{
 assert.match(sql,/CREATE FUNCTION public\.reg_people_activar_perfil_v1/);
 assert.match(sql,/CREATE FUNCTION public\.reg_people_documento_tutor_v1/);
 assert.match(sql,/CREATE FUNCTION public\.reg_people_sincronizar_email_verificado_v1/);
 assert.match(contract,/BEGIN TRANSACTION READ ONLY;/);
 assert.match(contract,/ROLLBACK;/);
 assert.doesNotMatch(sql,/CREATE OR REPLACE FUNCTION public\.(registrar_mi_perfil|registrar_menor)/);
});
test('REG-I234: security-definer contract accepts PostgreSQL quoted empty search_path',()=>{
 // PostgreSQL serializes SET search_path='' as search_path="" in pg_proc.proconfig.
 // This must agree with the previously certified contract 124.
 const contract124=read('supabase/tests/contracts/124_reg_people_identidad_verificada_contract.sql');
 assert.match(contract124,/replace\(cfg,'"',''\)='search_path='/);
 assert.match(contract,/replace\(cfg,'"',''\)='search_path='/);
 assert.doesNotMatch(contract,/\bWHERE\s+cfg='search_path='/);
 for(const name of ['reg_people_activar_perfil_v1','reg_people_documento_tutor_v1','reg_people_sincronizar_email_verificado_v1']){
  assert.ok(sql.includes('CREATE FUNCTION public.'+name),'expected SECURITY DEFINER function '+name);
 }
});
test('REG-I234: SQL Auth email guards apply to legacy self-provisioning',()=>{
 for(const name of ['reg_people_auth_guard_insert','reg_people_auth_guard_link','reg_people_personal_role_guard'])
  assert.ok(sql.includes('CREATE TRIGGER '+name));
 assert.match(sql,/email_confirmed_at IS NOT NULL/);
 assert.match(sql,/REG_PEOPLE_IDENTITY_REVIEW_REQUIRED/);
 assert.match(sql,/NEW\.auth_user_id IS DISTINCT FROM v_uid/);
 assert.match(sql,/REVOKE ALL ON FUNCTION private\.reg_people_guard_persona_auth_v1/);
});
test('REG-I234: public account grants only personal roles, no athletic auto-enrollment',()=>{
 assert.match(sql,/p_perfil NOT IN \('tutor','jugador'\)/);
 assert.match(sql,/REG_PEOPLE_PERSONAL_ROLE_ONLY/);
 assert.match(sql,/REG_PEOPLE_TUTOR_DOCUMENT_REQUIRED/);
 assert.match(sql,/pg_advisory_xact_lock/);
 const roles=sql.split('CREATE FUNCTION public.reg_people_activar_perfil_v1')[1].split('CREATE FUNCTION public.reg_people_documento_tutor_v1')[0];
 assert.doesNotMatch(roles,/INSERT INTO public\.(jugadores|inscripciones|entrenadores)/);
 assert.match(app,/sb\.rpc\('crear_inscripcion_jugador_adulto'\)/);
});
test('REG-I234: signup universal with declared DOB, verifies Auth, no local PII pending state',()=>{
 const form=index.split('<form id="familySignupForm"')[1].split('</form>')[0];
 for(const token of ['name="email"','name="emailConfirm"','name="signupBirth"','name="password"','name="password2"','name="termsAccepted"'])assert.ok(form.includes(token),token);
 for(const token of ['name="signupMode"','name="tutorDni"','name="birth"','name="firstName"'])assert.ok(!form.includes(token),token);
 assert.match(app,/sb\.auth\.getUser\(\)/);
 assert.match(app,/email_confirmed_at/);
 assert.match(app,/reg_people_crear_identidad_con_documento_v2/);
 assert.match(app,/if\(data\?\.session\)/);
 assert.match(app,/club_signup_birth_date:signupBirth/);
 assert.match(app,/regPeoplePublicSignupBirthError\(signupBirth\)/);
 assert.doesNotMatch(app,/localStorage\.setItem\(PENDING_SIGNUP_KEY/);
 assert.match(index,/id="regPeopleAccountOnly"/);
});
test('REG-I234: exact paging and role-free user cannot be treated as family',()=>{
 assert.match(app,/function regPeopleReadAll/);
 assert.match(app,/all\.length!==total/);
 assert.match(app,/\.in\('persona_id',ids\)/);
 assert.match(app,/u\.source==='supabase'\?/);
 assert.match(app,/identityPending\|\|!roles\.length/);
});
test('REG-I234: one Persons board and existing admin services, no Users prototype navigation',()=>{
 assert.match(index,/id="regPeopleMetrics"/);
 assert.match(index,/id="regPeopleRoleMatrix"/);
 assert.match(index,/id="regPeopleTaskList"/);
 assert.match(app,/ControlBoardUI\.metric/);
 assert.match(app,/openPersonAdmin/);
 assert.match(app,/actualizar_perfiles_persona_admin/);
 assert.match(app,/reg_people_guardar_persona_documento_admin_v1/);
 assert.doesNotMatch(index,/id="usersNavButton"/);
});
test('REG-I234: coach minor stays on existing Person and requires tutor, different mailbox',()=>{
 assert.match(edge,/solicitar_autorizacion_entrenador_menor/);
 assert.match(edge,/representaciones_jugador/);
 assert.match(edge,/correo propio distinto al del representante/);
 assert.match(edge,/personaId/);
 assert.doesNotMatch(edge,/email_confirm: true/);
});
test('REG-I234: workflow 03 is additive, retains both RESETs and verdict',()=>{
 assert.match(wf,/REG-PEOPLE additive verified-identity guard certification \(TEST-S\)/);
 assert.match(wf,/REG_PEOPLE_RUN_CONFIRM: CERTIFY_TEST_S_TRANSACTIONS/);
 assert.match(wf,/reset_before:/);
 assert.match(wf,/reset_after:/);
 assert.match(wf,/verdict:/);
 assert.match(wf,/REG_PEOPLE_TEST_S\.json/);
 assert.doesNotMatch(wf,/inputs\.suite|env\.SUITE/);
 assert.match(runner,/validateTarget/);
 assert.match(runner,/await db\.query\('ROLLBACK'\)/);
 assert.match(runner,/sql_claim_simulated_positive:false/);
 assert.match(runner,/real_signup_cross_device_not_certified:true/);
});

test('REG-I234: profile owns identity/functions; postponing never unlocks restricted shell',()=>{
 assert.doesNotMatch(index,/id="regPeopleManageFunctions"/);
 assert.match(index,/id="accountManageIdentityFunctions"/);
 assert.match(index,/id="regPeoplePostponeTop"/);
 assert.match(index,/id="regPeoplePostpone"/);
 assert.match(index,/id="regPeopleDeferred"/);
 assert.match(app,/function regPeoplePostpone\(\)/);
 assert.match(app,/if\(roles\.length\)\{regPeopleEnterApp\(\)/);
 assert.match(app,/\$\('#regPeopleDeferred'\)\.hidden=false/);
 assert.match(app,/\$\('#regPeopleResume'\)\.onclick/);
 assert.match(app,/\$\('#accountManageIdentityFunctions'\)\.onclick/);
 assert.doesNotMatch(app,/\$\('#regPeopleManageFunctions'\)\.onclick/);
 const ignore=read('.gitignore');assert.match(ignore,/supabase\/\.temp\//);
 const workflow=read('.github/workflows/certify-test-s-transactional.yml');
 assert.match(workflow,/reg-people-i234-contract\.test\.cjs/);
});
