'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const migration=fs.readFileSync(path.join(root,'supabase/migrations/124_reg_people_identidad_verificada_v1.sql'),'utf8');
const contract=fs.readFileSync(path.join(root,'supabase/tests/contracts/124_reg_people_identidad_verificada_contract.sql'),'utf8');
const baseline=fs.readFileSync(path.join(root,'supabase/baseline/000_pre_044_schema.sql'),'utf8');
test('REG-I1: only additive versioned RPC, leaving installed legacy source untouched',()=>{
 assert.match(migration,/CREATE OR REPLACE FUNCTION public\.reg_people_crear_identidad_v1\(/);
 assert.doesNotMatch(migration,/CREATE OR REPLACE FUNCTION public\.registrar_mi_perfil\(/);
 assert.match(baseline,/CREATE OR REPLACE FUNCTION "public"\."registrar_mi_perfil"/);
});
test('REG-I1: verified Auth email, age, idempotency and no automatic linkage',()=>{
 for(const token of ['auth.uid()','email_confirmed_at IS NOT NULL','pg_advisory_xact_lock','FOR UPDATE','REG_PEOPLE_IDENTITY_REVIEW_REQUIRED','REG_PEOPLE_INVALID_IDENTITY']) assert.ok(migration.includes(token),token);
 assert.match(migration,/RETURN v_persona_id;/);
 assert.doesNotMatch(migration,/UPDATE public\.personas SET auth_user_id/);
});
test('REG-I1: no automatic player/role creation or unexpected privileged API',()=>{
 assert.doesNotMatch(migration,/INSERT INTO public\.(persona_roles|jugadores|inscripciones)/i);
 assert.match(migration,/REVOKE ALL ON FUNCTION[\s\S]*FROM PUBLIC,anon,authenticated,service_role;/);
 assert.match(migration,/GRANT EXECUTE[\s\S]*TO authenticated;/);
 assert.match(migration,/INSERT INTO public\.auditoria/);
});
test('REG-I1: permanent SQL contract remains read-only',()=>{
 assert.match(contract,/BEGIN TRANSACTION READ ONLY;/);
 assert.match(contract,/ROLLBACK;/);
 assert.match(contract,/has_function_privilege\('anon'/);
 assert.match(contract,/email_confirmed_at IS NOT NULL/);
});
