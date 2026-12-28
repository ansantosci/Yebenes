'use strict';
// Reuses the existing manual TEST-S certification: RESET -> JWT/Storage -> RESET -> residue.
// This runner never receives a service-role key. All writes are REAL scoped-user JWTs.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {dbRead,apiConfig,request,objectUrl,CASES,safeName}=require('./fch3d3-utils.cjs');
const OUT=path.resolve(__dirname,'../../e2e/transactional-report/FCH3D3_JWT_TEST_S.json');
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC','base64');
function fixture(){
 const sql=`select coalesce(jsonb_agg(jsonb_build_object(
 'case',split_part(r.nombre,' ',3),
 'req',r.id,'insc',r.inscripcion_id,'state',r.estado,'requires_file',r.requiere_archivo
 ) order by r.nombre),'[]'::jsonb)::text
 from public.requisitos_federativos_inscripcion r
 join private.test_dataset_entities own on own.dataset_id='TEST-S'
   and own.table_name='requisitos_federativos_inscripcion' and own.entity_id=r.id
 join private.test_dataset_entities ins on ins.dataset_id='TEST-S'
   and ins.table_name='inscripciones' and ins.entity_id=r.inscripcion_id
 where r.nombre like 'FCH3D3 TEST-S %'`;
 const rows=JSON.parse(dbRead(sql));
 assert.equal(rows.length,CASES.length,'Synthetic federation fixture incomplete');
 assert.deepEqual(rows.map(x=>x.case).sort(),[...CASES].sort());
 for(const row of rows){
   assert.match(row.req,/^[a-f0-9-]{36}$/i);
   assert.match(row.insc,/^[a-f0-9-]{36}$/i);
 }
 assert.notEqual(rows.find(x=>x.case==='family1_file').insc,rows.find(x=>x.case==='family2_file').insc);
 return Object.fromEntries(rows.map(x=>[x.case,x]));
}
function snapshot(f){
 const ids=CASES.map(c=>`'${f[c].req}'::uuid`).join(','); // validated SQL UUIDs from trusted admin query
 const sql=`select jsonb_build_object(
 'requirements',(select count(*) from public.requisitos_federativos_inscripcion where id in (${ids})),
 'documents',(select count(*) from public.documentos_federativos where requisito_id in (${ids})),
 'history',(select count(*) from public.historial_requisitos_federativos where requisito_id in (${ids})),
 'dangling',(select count(*) from public.requisitos_federativos_inscripcion r
 where r.id in (${ids}) and r.current_documento_id is not null
 and not exists(select 1 from public.documentos_federativos d where d.id=r.current_documento_id))
 )::text`;
 return JSON.parse(dbRead(sql));
}
function ownedFile(insc,label){
 assert.match(insc,/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i);
 return safeName(`${insc}/fch3d3/${label}-${crypto.randomUUID()}.png`);
}
const allowedDenial=r=>!r.ok&&[400,401,403,404].includes(r.status) &&
 (r.status===404 || /row.level.security|not authorized|unauthorized|permission|access.denied|forbidden/i.test(JSON.stringify(r.data)));
// Supabase Storage may conceal an RLS-denied object as NoSuchKey (HTTP 400).
// Accept this ONLY for a confirmed existing object readable byte-for-byte by its owner.
const storageReadDenied=(r,ownerConfirmed)=>!r.ok &&
 (allowedDenial(r) || (ownerConfirmed && r.status===400 && r.data?.code==='NoSuchKey'));
const rpcDenied=r=>!r.ok&&r.data?.code==='P0001'&&
 /No autorizado|Solo el club puede revisar/i.test(String(r.data?.message||''));
const rpcRuleRejected=(r,fragment)=>!r.ok&&r.data?.code==='P0001'&&
 String(r.data?.message||'').includes(fragment);
async function main(){
 const report={revision:'FCH-3D.3-CI',mode:'PERSIST_TEST_S_RESET_MANDATORY',jwt_real:false,
   database:'TEST',writes:true,certified:false,checks:[],diagnostics:[]};
 const pass=(name)=>report.checks.push({name,status:'PASS'});
 const diagnostic=(name,detail)=>report.diagnostics.push({name,detail});
 try{
   assert.equal(process.env.FCH3D3_RUN_CONFIRM,'CERTIFY_TEST_S_TRANSACTIONS','Explicit TEST-S opt-in required');
   assert.ok(process.env.TEST_APP_USER_PASSWORD,'TEST-ACCESS password missing in GitHub Secrets');
   const cfg=apiConfig();const f=fixture();
   assert.equal(snapshot(f).requirements,6);
   pass('synthetic_ownership_and_cases');
   async function login(email){
     assert.match(email,/^[a-z0-9-]+\.test@yebenes\.test$/);
     const r=await request(cfg,'/auth/v1/token?grant_type=password',{
       method:'POST',contentType:'application/json',body:JSON.stringify({email,password:process.env.TEST_APP_USER_PASSWORD})});
     assert.ok(r.ok&&r.data?.access_token,`TEST_ACCESS_LOGIN_${email.split('.')[0]}_FAILED`);
     return r.data.access_token;
   }
   const [club,tutor1,tutor2,coach,adult,multi]=await Promise.all([
     login('club.test@yebenes.test'),login('tutor-family-1.test@yebenes.test'),
     login('tutor-family-2.test@yebenes.test'),login('coach.test@yebenes.test'),
     login('player-adult.test@yebenes.test'),login('multiprofile.test@yebenes.test')]);
   report.jwt_real=true;pass('real_test_access_jwts');
   async function rpc(jwt,method,payload){
     return request(cfg,`/rest/v1/rpc/${method}`,{jwt,method:'POST',contentType:'application/json',body:JSON.stringify(payload)});
   }
   async function upload(jwt,name){
     return request(cfg,objectUrl(name),{jwt,method:'POST',contentType:'image/png',body:PNG});
   }
   async function download(jwt,name){
     return request(cfg,objectUrl(name,'object/authenticated'),{jwt,binary:true});
   }
   function register(req,name,subtype=null){return {
     p_requisito_id:req,p_storage_path:name,p_nombre_original:'FCH3D3 synthetic.png',p_mime_type:'image/png',p_subtipo:subtype};}
   const target=f.family1_file;
   // Establish the negative-test precondition using the same scoped JWTs.
   // A different inscription UUID does NOT establish a different ACL boundary.
   async function visibleRequirement(jwt){
     const endpoint=`/rest/v1/requisitos_federativos_inscripcion?select=id&id=eq.${encodeURIComponent(target.req)}&limit=1`;
     return request(cfg,endpoint,{jwt});
   }
   const [ownerView,otherView,adultView]=await Promise.all([
     visibleRequirement(tutor1),visibleRequirement(tutor2),visibleRequirement(adult)]);
   assert.ok(ownerView.ok&&Array.isArray(ownerView.data)&&ownerView.data.length===1,
     'FIXTURE_OWNER_REQUIREMENT_NOT_VISIBLE');
   assert.ok(otherView.ok&&Array.isArray(otherView.data),
     `FIXTURE_OTHER_REQUIREMENT_PREFLIGHT_HTTP_${otherView.status}`);
   assert.ok(adultView.ok&&Array.isArray(adultView.data),
     `FIXTURE_ADULT_REQUIREMENT_PREFLIGHT_HTTP_${adultView.status}`);
   assert.equal(otherView.data.length,0,'FIXTURE_CROSS_FAMILY_ACL_NOT_ISOLATED');
   assert.equal(adultView.data.length,0,'FIXTURE_ADULT_ACL_NOT_ISOLATED');
   pass('cross_family_acl_precondition');
   const positivePath=ownedFile(target.insc,'family1-positive');
   const uploaded=await upload(tutor1,positivePath);
   assert.ok(uploaded.ok,`TUTOR_STORAGE_UPLOAD_FAILED_${uploaded.status}`);
   pass('tutor_owned_storage_upload');
   const readable=await download(tutor1,positivePath);
   assert.ok(readable.ok,`TUTOR_STORAGE_READ_FAILED_${readable.status}`);
   assert.ok(Buffer.isBuffer(readable.raw)&&readable.raw.equals(PNG),
     'OWNER_STORAGE_CONTENT_MISMATCH');
   const ownerConfirmed=true;
   pass('owner_storage_exact_content_verified');
   const unrelatedRead=await download(tutor2,positivePath);
   diagnostic('cross_family_storage_http',`HTTP_${unrelatedRead.status}; error_code_${String(unrelatedRead.data?.code||'none').replace(/[^a-z0-9_-]/gi,'').slice(0,40)}`);
   assert.ok(storageReadDenied(unrelatedRead,ownerConfirmed),
     'CROSS_FAMILY_STORAGE_READ_ALLOWED_AFTER_ACL_PREFLIGHT');
   const adultRead=await download(adult,positivePath);
   assert.ok(storageReadDenied(adultRead,ownerConfirmed),'UNRELATED_ADULT_STORAGE_READ_ALLOWED');
   const multiRead=await download(multi,positivePath);
   assert.ok(multiRead.ok,`CLUB_MULTIPROFILE_STORAGE_READ_FAILED_${multiRead.status}`);
   pass('cross_family_and_multiprofile_storage_isolation');
   const forbiddenUpload=await upload(coach,ownedFile(target.insc,'coach-denied'));
   assert.ok(allowedDenial(forbiddenUpload),'COACH_FOREIGN_STORAGE_UPLOAD_ALLOWED');
   pass('coach_storage_upload_denied');
   const before=snapshot(f);
   const foreignRegister=await rpc(tutor2,'registrar_documento_federativo',
     register(target.req,ownedFile(target.insc,'foreign-denied')));
   assert.ok(rpcDenied(foreignRegister),'CROSS_FAMILY_RPC_REGISTER_NOT_DENIED_BY_ACL');
   const coachRegister=await rpc(coach,'registrar_documento_federativo',
     register(target.req,ownedFile(target.insc,'coach-rpc-denied')));
   assert.ok(rpcDenied(coachRegister),'COACH_REGISTER_NOT_DENIED_BY_ACL');
   const foreignReview=await rpc(tutor2,'revisar_requisito_federativo',
     {p_requisito_id:target.req,p_estado:'validado',p_motivo:null});
   assert.ok(rpcDenied(foreignReview),'TUTOR_REVIEW_NOT_DENIED_BY_ACL');
   assert.deepEqual(snapshot(f),before,'Negative operations mutated synthetic state');
   pass('rpc_negative_roles_and_no_effects');
   const registered=await rpc(tutor1,'registrar_documento_federativo',register(target.req,positivePath));
   assert.ok(registered.ok,`TUTOR_REGISTER_FAILED_${registered.status}`);
   pass('tutor_registered_document');
   const reviewed=await rpc(club,'revisar_requisito_federativo',
     {p_requisito_id:target.req,p_estado:'validado',p_motivo:null});
   assert.ok(reviewed.ok,`CLUB_REVIEW_FAILED_${reviewed.status}`);
   const blocked=await rpc(tutor1,'registrar_documento_federativo',
     register(target.req,ownedFile(target.insc,'validated-blocked')));
   assert.ok(rpcRuleRejected(blocked,'validado y bloqueado'),'VALIDATED_DOCUMENT_REPLACE_ALLOWED');
   pass('club_review_and_validated_lock');
   const nonFile=await rpc(tutor1,'registrar_documento_federativo',
     register(f.family1_step.req,ownedFile(target.insc,'no-file-denied')));
   assert.ok(rpcRuleRejected(nonFile,'no admite archivo'),'NON_FILE_REQUIREMENT_ACCEPTED_FILE');
   const badSubtype=await rpc(tutor1,'registrar_documento_federativo',
     register(f.family1_identity.req,ownedFile(target.insc,'bad-subtype-denied'),'INVALID'));
   assert.ok(rpcRuleRejected(badSubtype,'tipo de documento'),'INVALID_IDENTITY_SUBTYPE_ACCEPTED');
   pass('type_and_subtype_validation');
   const after=snapshot(f);
   assert.equal(after.dangling,0,'Current document reference is dangling');
   assert.equal(after.documents,before.documents+1);
   assert.ok(after.history>=before.history+2,'Expected document and review history');
   pass('document_history_and_current_reference');

   // Existing backend gap: no Storage existence check. Record the observed result,
   // without turning an expected diagnosis into a bogus PASS of integrity.
   const missingPath=ownedFile(target.insc,'missing-object');
   const missing=await rpc(tutor1,'registrar_documento_federativo',
     register(f.family1_missing.req,missingPath));
   diagnostic('unbacked_storage_reference',missing.ok?'ACCEPTED_REQUIRES_BACKEND_DECISION':'REJECTED');
   if(missing.ok){
     const countBefore=snapshot(f).documents;
     const replay=await rpc(tutor1,'registrar_documento_federativo',
       register(f.family1_missing.req,missingPath));
     const retryState=snapshot(f);
     const countAfter=retryState.documents;
     // A repeated registration currently creates another version. This is a
     // diagnosed backend gap, NOT a certification gate until a CAS/idempotent
     // RPC contract is implemented. Genuine partial writes still fail closed.
     assert.ok(countAfter>=countBefore,'Retry removed existing document records');
     assert.ok(replay.ok || countAfter===countBefore,'Rejected replay changed the document count');
     assert.equal(retryState.dangling,0,'Retry produced a dangling current-document reference');
     diagnostic('identical_registration_replay',
       replay.ok?(countAfter===countBefore?'ACCEPTED_WITHOUT_NEW_ROW':'ACCEPTED_WITH_EXTRA_ROW_NOT_IDEMPOTENT'):'REJECTED_WITHOUT_WRITE');
   }
   const paths=[ownedFile(f.family1_race.insc,'race-a'),ownedFile(f.family1_race.insc,'race-b')];
   for(const name of paths){const up=await upload(club,name);assert.ok(up.ok,`CLUB_RACE_UPLOAD_FAILED_${up.status}`)}
   const race=await Promise.all(paths.map(name=>rpc(club,'registrar_documento_federativo',
     register(f.family1_race.req,name))));
   const concurrentSuccess=race.filter(x=>x.ok).length;
   const raceAfter=snapshot(f);
   assert.equal(raceAfter.dangling,0,'Concurrent registration produced dangling current pointer');
   diagnostic('concurrent_registrations',`${concurrentSuccess}/2 accepted; ${raceAfter.documents-after.documents} total new document rows since primary review`);
   pass('concurrency_integrity_observed');
   report.certified=true;
 }catch(err){
   // Do not leak HTTP response payloads, tokens, UUIDs or credentials in logs.
   report.error=String(err.message||'UNKNOWN').replace(/https?:\/\/[^\s]+/g,'[URL]');
   process.exitCode=1;
 }finally{
   fs.mkdirSync(path.dirname(OUT),{recursive:true});
   fs.writeFileSync(OUT,JSON.stringify(report,null,2)+'\n');
   console.log(JSON.stringify({revision:report.revision,certified:report.certified,
     jwt_real:report.jwt_real,checks:report.checks,diagnostics:report.diagnostics,error:report.error||null,
     reset:'REQUIRED_IN_WORKFLOW_ALWAYS'}));
 }
}
if(require.main===module)main();
module.exports={ownedFile,allowedDenial,storageReadDenied,rpcDenied,rpcRuleRejected};
