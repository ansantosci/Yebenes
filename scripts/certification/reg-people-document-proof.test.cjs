'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const read=p=>fs.readFileSync(path.resolve(__dirname,'../..',p),'utf8');
const migration=read('supabase/migrations/127_reg_people_acreditacion_documental_persona_v1.sql');
const contract=read('supabase/tests/contracts/127_reg_people_acreditacion_documental_persona_contract.sql');
const html=read('index.html'),app=read('app.js'),css=read('styles.css');
test('REG172: additive Person evidence in existing private bucket and documented ledger',()=>{
 for(const field of ['public.documentos(',"tipo='identidad_persona'", "id='documentacion-federativa'",'storage.objects'])assert.ok(migration.includes(field),field);
 assert.doesNotMatch(migration,/INSERT INTO storage\.buckets|CREATE TABLE public\.documentos\b/i);
 assert.match(migration,/DEFAULT false;\s*ALTER TABLE public\.personas ALTER COLUMN identidad_verificacion_requerida SET DEFAULT true;/);
 assert.match(migration,/REG_PEOPLE_VERIFICATION_FLAG_IMMUTABLE/);
});
test('REG172: storage and ledger cannot be read or changed by coaches or club role',()=>{
 for(const p of ['reg_people_identity_storage_read_restrict','reg_people_identity_storage_insert_restrict','reg_people_identity_storage_update_restrict','reg_people_identity_storage_delete_restrict', 'reg_people_person_identity_document_read_restrict','reg_people_person_identity_document_write_restrict'])assert.ok(migration.includes(p),p);
 assert.match(migration,/reg_people_identity_storage_read_restrict ON storage\.objects\s+AS RESTRICTIVE FOR SELECT TO authenticated/);
 assert.match(migration,/public\.documentos\s+AS RESTRICTIVE FOR SELECT TO authenticated\s+USING \(tipo IS DISTINCT FROM 'identidad_persona' OR private\.has_role\('administrador'\)\)/);
 assert.match(migration,/reg_people_identity_orphan_delete_allowed_v1/);
});
test('REG172: personal roles are blocked for newly created Persons until approved',()=>{
 assert.match(migration,/CREATE OR REPLACE FUNCTION private\.reg_people_guard_role_self_v1/);
 assert.match(migration,/REG_PEOPLE_IDENTITY_PROOF_PENDING/);
 assert.match(migration,/estado='aceptado'/);
 assert.match(migration,/REG_PEOPLE_EMAIL_NOT_VERIFIED/);
 assert.match(migration,/NEW\.activo IS TRUE/);
 assert.match(migration,/v_code='tutor' OR v_persona\.fecha_nacimiento <= \(CURRENT_DATE - interval '18 years'\)::date/);
});
test('REG172: private upload, admin review, no new modal framework or localStorage PII',()=>{
 for(const id of ['regPeopleIdentityProof','regPeopleProofUploadForm','regPeopleProofStatus','personAdminProofPanel','personAdminProofState'])assert.ok(html.includes('id="'+id+'"'),id);
 for(const fn of ['regPeopleRefreshAccreditation','reg_people_registrar_acreditacion_v1','reg_people_estado_acreditacion_v1','reg_people_revisar_acreditacion_admin_v1','openFederationDocument'])assert.ok(app.includes(fn),fn);
 assert.match(app,/crypto\.randomUUID\(\)/);
 assert.match(app,/file\.size>5242880/);
 assert.match(app,/regPeopleGuardianChoice','regPeoplePlayerChoice'/);
 assert.match(css,/reg-people-proof/);
 assert.doesNotMatch(app,/localStorage\.setItem\([^\n]*[Dd][Nn][Ii]/);
});
test('REG172: verified identity changes require explicit admin revocation and role suspension',()=>{
 assert.match(migration,/reg_people_verified_person_identity_lock/);
 assert.match(migration,/reg_people_verified_document_identity_lock/);
 assert.match(migration,/REG_PEOPLE_REVOKE_PROOF_BEFORE_DOCUMENT_CHANGE/);
 assert.match(migration,/reg_people_revocar_acreditacion_admin_v1/);
 assert.match(migration,/UPDATE public\.persona_roles pr SET activo=false/);
 assert.match(app,/regPeopleAdminRevokeProof/);
 // The frontend must validate a verified identity BEFORE invoking the email Edge Function:
 // otherwise a rejected identity edit could leave a partial email change behind.
 const save=app.slice(app.indexOf('async function savePersonAdminIdentity('),app.indexOf('async function savePersonAdminRoles('));
 assert.ok(save.indexOf("proofState==='aceptado'")>=0,'proof guard missing');
 assert.ok(save.indexOf("proofState==='aceptado'")<save.indexOf("action:'change_person_email'"),'email changed before proof validation');
 assert.match(save,/form\.dataset\.originalDocumentNumber/);
 assert.match(contract,/REG_PEOPLE_127_REVOKE_AND_ROLE_SUSPENSION_MISSING/);
});
test('REG172: read-only contract covers immutable flag, RPCs and restrictive policies',()=>{
 assert.match(contract,/BEGIN TRANSACTION READ ONLY;/);
 assert.match(contract,/ROLLBACK;/);
 assert.match(contract,/REG_PEOPLE_127_RPC_ACL_INVALID/);
 assert.match(contract,/REG_PEOPLE_127_PRIVACY_POLICY_MISSING/);
 assert.match(contract,/REG_PEOPLE_127_ROLE_GUARD_MISSING/);
});
test('REG172: privacy notice includes scanned identity files and versioned reacceptance',()=>{
 assert.match(html,/copia del DNI\/NIE/);
 assert.match(html,/REG-2026-12-31-v2/);
 assert.match(app,/const REG_PEOPLE_LEGAL_VERSION='REG-2026-12-31-v2'/);
});
