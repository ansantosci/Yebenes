'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'../..',p),'utf8');
const index=read('index.html'),app=read('app.js'),css=read('styles.css');
const sql=read('supabase/migrations/126_reg_people_documento_adulto_y_admin_v1.sql');
const contract=read('supabase/tests/contracts/126_reg_people_documento_adulto_y_admin_contract.sql');
const edge=read('supabase/functions/gestionar-acceso/index.ts');
test('REG170 legal: full policy in canonical modal, no auto accept',()=>{
 for(const field of ['regPeopleLegalModal','regPeopleLegalTemplate','openRegPeopleLegal','termsAccepted','RGPD','autorización','losyebenessanbruno@hotmail.com'])assert.ok(index.includes(field),field);
 assert.match(index,/<input name="termsAccepted"[^>]+required disabled/);
 assert.match(app,/ModalUI\.mount\(regPeopleLegalModal/);
 assert.match(app,/scrollTop\+content\.clientHeight>=content\.scrollHeight-8/);
 assert.match(app,/REG_PEOPLE_LEGAL_VERSION/);
 assert.match(app,/club_legal_accepted_at/);
 assert.match(app,/dataset\.acceptedVersion!==REG_PEOPLE_LEGAL_VERSION/);
 assert.match(css,/#regPeopleLegalScroll/);
});
test('REG170 DNI: adult onboarding atomic and privileged administrator document RPC',()=>{
 for(const id of ['regPeopleIdentityForm','personAdminIdentityForm','personForm','regPeopleDocumentResumeForm']){
  const chunk=index.split('id="'+id+'"')[1];assert.ok(chunk&&chunk.slice(0,2000).includes('name="documentNumber"'),id);
 }
 assert.match(app,/reg_people_crear_identidad_con_documento_v2/);
 assert.match(app,/reg_people_guardar_persona_documento_admin_v1/);
 assert.match(app,/validateSpanishIdentity\(docType,docNumber,\{required:true\}\)/);
 assert.match(sql,/CREATE FUNCTION public\.reg_people_crear_identidad_con_documento_v2/);
 assert.match(sql,/CREATE FUNCTION public\.reg_people_guardar_persona_documento_admin_v1/);
 assert.match(sql,/PERFORM public\.reg_people_documento_tutor_v1/);
 assert.match(sql,/private\.has_role\('administrador'\)/);
 assert.match(sql,/REG_PEOPLE_ADULT_DOCUMENT_REQUIRED/);
 assert.match(sql,/REG_PEOPLE_IDENTITY_REVIEW_REQUIRED/);
});
test('REG170 SQL contract is read only, privileged paths fail closed and legacy migration not rewritten',()=>{
 assert.match(contract,/BEGIN TRANSACTION READ ONLY;/);
 assert.match(contract,/ROLLBACK;/);
 assert.match(contract,/has_function_privilege\('anon'/);
 assert.match(contract,/REG_PEOPLE_126_PRIVATE_RPC_EXPOSED/);
 assert.match(sql,/REVOKE ALL ON FUNCTION private\.reg_people_guardar_documento_admin_v1/);
 assert.doesNotMatch(sql,/CREATE OR REPLACE FUNCTION public\.(registrar_mi_perfil|registrar_menor)/);
});
test('REG170 invite: reserved TEST-S email domains never trigger real email delivery',()=>{
 assert.match(edge,/REG_PEOPLE_SYNTHETIC_EMAIL/);
 assert.match(edge,/testOnlyMailbox/);
 assert.match(edge,/status: 422/);
 assert.match(app,/REG_PEOPLE_EDGE_ACCESS_ERROR/);
 assert.match(app,/context\.clone\(\)\.json\(\)/);
});
test('REG170 login: network error yields diagnostic rather than invalid-password claim',()=>{
 assert.match(app,/REG_PEOPLE_LOGIN_NETWORK_FAILURE/);
 assert.match(app,/No se pudo conectar con Supabase Auth/);
 assert.match(app,/openAuthDiagnostic/);
});

test('REG170 admin: validate ID document before initiating Auth mailbox change',()=>{
 const handler=app.split('async function savePersonAdminIdentity(form)')[1].split('async function savePersonAdminRoles()')[0];
 assert.ok(handler.indexOf('regPeopleValidateAdminDocument(fd)') < handler.indexOf("action:'change_person_email'"));
});

test('REG171 public signup: DOB collected and age guard before Auth signup; DNI after email verification',()=>{
 const signup=index.split('<form id="familySignupForm"')[1].split('</form>')[0];
 assert.match(signup,/name="signupBirth"[^>]+type="date"/);
 assert.doesNotMatch(signup,/name="documentNumber"/);
 assert.match(app,/regPeoplePublicSignupBirthError\(signupBirth\)/);
 assert.match(app,/club_signup_birth_date:signupBirth/);
 assert.match(app,/club_signup_adult_declared:true/);
 assert.match(app,/birthInput\.readOnly=Boolean\(declaredBirth\)/);
 assert.doesNotMatch(app,/localStorage\.setItem\(PENDING_SIGNUP_KEY/);
});
test('REG171 signup birth: reject minors and invalid dates, admit 18th birthday',()=>{
 const vm=require('node:vm');
 const extract=name=>{const start=app.indexOf('function '+name+'(');assert.ok(start>=0,name);const begin=app.indexOf('{',start);let level=0,end=-1;for(let i=begin;i<app.length;i++){if(app[i]==='{')level++;if(app[i]==='}'&&!--level){end=i+1;break;}}assert.ok(end>begin,name);return app.slice(start,end)};
 const source=[extract('ageOn'),extract('regPeoplePublicSignupBirthError')].join('\n');
 const ctx={parseDate:v=>{if(!v)return null;const p=String(v).split('-').map(Number);return new Date(p[0],p[1]-1,p[2]);},isoToday:()=> '2026-12-31',Date};
 vm.runInNewContext(source,ctx);
 const check=vm.runInNewContext('regPeoplePublicSignupBirthError',ctx);
 assert.equal(check('2008-12-31','2026-12-31'),'');
 assert.match(check('2009-01-01','2026-12-31'),/mayores de 18/);
 assert.match(check('2008-02-30','2026-12-31'),/no es válida/);
 assert.match(check('1899-12-31','2026-12-31'),/no es válida/);
 assert.match(check('', '2026-12-31'),/Indica/);
});
test('REG171 backend: immutable migrations 124/125, 126 DOB trigger works on insert/update, read-only contract',()=>{
 assert.match(sql,/CREATE FUNCTION private\.reg_people_guard_signup_birth_v1/);
 assert.match(sql,/BEFORE INSERT OR UPDATE OF fecha_nacimiento,auth_user_id ON public\.personas/);
 assert.match(sql,/REG_PEOPLE_SIGNUP_BIRTH_MISMATCH/);
 assert.match(sql,/raw_user_meta_data->>'club_signup_birth_date'/);
 assert.match(sql,/REVOKE ALL ON FUNCTION private\.reg_people_guard_signup_birth_v1/);
 assert.match(contract,/REG_PEOPLE_126_SIGNUP_BIRTH_GUARD_MISSING/);
 assert.match(contract,/REG_PEOPLE_126_SIGNUP_BIRTH_CHECK_MISSING/);
 assert.match(contract,/BEGIN TRANSACTION READ ONLY/);
});
