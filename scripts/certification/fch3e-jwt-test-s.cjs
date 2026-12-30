'use strict';
// ONE fail-closed FCH-3E 120-123 certification on TEST-S, with real signed JWTs.
// This must run exclusively inside workflow 03 between RESET COMPLETO and RESET.
// All test actors are permanent TEST-ACCESS, while all new test rows are TEST-S.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const tls = require('node:tls');
const {validateTarget} = require('../../e2e/transactional/v111-admin-discovery.cjs');
const {apiConfig,request,objectUrl,safeName} = require('./fch3d3-utils.cjs');
const OUTPUT = path.resolve(__dirname,'../../e2e/transactional-report/FCH3E_JWT_TEST_S.json');
const CONFIRM='CERTIFY_TEST_S_TRANSACTIONS';
const REASON_DOWN='FCH3E TEST-S CERT baja justificada';
const REASON_UP='FCH3E TEST-S CERT reactivacion justificada';
const REASON_TUTOR='FCH3E TEST-S CERT cambio de tutor';
const PNG=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC','base64');
const safeUUID=s=>{assert.match(String(s||''),/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i,'UUID_FIXTURE_INVALID');return s;};
const pass=(r,name)=>r.checks.push({name,status:'PASS'});
function assertDenial(response, code){
 assert.ok(!response.ok && response.data?.code==='P0001',`${code}_MUST_BE_P0001`);
 if(code)assert.equal(response.data.message,code,`EXPECTED_${code}`);
}
function strictArray(response,label){
 assert.ok(response.ok && Array.isArray(response.data),`${label}_BAD_HTTP_OR_SHAPE`);
 return response.data;
}
function assertNotAccessible(response,label){
 assert.ok((response.ok && Array.isArray(response.data) && response.data.length===0)
   || (!response.ok && [400,401,403,404].includes(response.status)),`${label}_LEAK`);
}
async function connectTestDb(){
 const url=validateTarget(process.env.SUPABASE_TEST_DB_URL,process.env.SUPABASE_TEST_PROJECT_REF);
 assert.equal(url.pathname,'/postgres','TEST_DB_NAME_MISMATCH');
 url.searchParams.delete('sslmode');
 const ca=fs.readFileSync(path.resolve(__dirname,'../../e2e/automation/certs/prod-ca-2021.crt'),'utf8');
 const {Client}=require('../../e2e/node_modules/pg');
 const db=new Client({connectionString:url.toString(),ssl:{rejectUnauthorized:true,servername:url.hostname,
   ca:[...tls.rootCertificates,ca]},connectionTimeoutMillis:15000,query_timeout:15000});
 await db.connect();
 const current=(await db.query('SELECT current_database() db,current_user who')).rows[0];
 assert.equal(current.db,'postgres');assert.equal(current.who,'postgres');
 return db;
}
async function one(db,query,params=[],label='FIXTURE_MISSING'){
 const result=await db.query(query,params);
 assert.equal(result.rows.length,1,label);
 return result.rows[0];
}
async function fixture(db){
 const season=(await one(db,"SELECT id FROM public.temporadas WHERE estado='activa'",[],'ONE_ACTIVE_SEASON_REQUIRED')).id;
 const role=async(key,code)=>one(db,`SELECT pr.id,p.auth_user_id FROM private.test_access_identities a
 JOIN public.personas p ON p.id=a.persona_id AND p.activo IS TRUE
 JOIN public.persona_roles pr ON pr.persona_id=p.id AND pr.activo IS TRUE
 JOIN public.roles rol ON rol.id=pr.rol_id AND rol.codigo=$2
 WHERE a.key=$1 AND p.auth_user_id IS NOT NULL AND pr.fecha_desde<=CURRENT_DATE
   AND (pr.fecha_hasta IS NULL OR pr.fecha_hasta>=CURRENT_DATE)`,[key,code],`ROLE_${key}_${code}_MISSING`);
 const club=await role('club','club');const admin=await role('club','administrador');
 const coach=await role('coach','entrenador');
 const newMinor=await one(db,`SELECT j.id,p.id persona_id,r.representante_persona_id
 FROM public.jugadores j JOIN public.personas p ON p.id=j.persona_id
 JOIN public.representaciones_jugador r ON r.jugador_id=j.id AND r.fecha_hasta IS NULL
 WHERE j.id=private.test_uuid('fch3e:jwt:renewal:minor')`,[],'RENEWAL_MINOR_NOT_SEEDED');
 const adult=await one(db,`SELECT j.id, d.metadata->>'fch3e_adult_renewal_armed' armed
 FROM private.test_access_identities a JOIN public.jugadores j ON j.persona_id=a.persona_id
 JOIN private.test_datasets d ON d.id='TEST-S' AND d.scenario='COMPLETO'
 WHERE a.key='adult_player'`,[],'TEST_ACCESS_ADULT_MISSING');
 const change=await one(db,`SELECT j.id player,r.id old_id,r.representante_persona_id old_tutor,
 (SELECT persona_id FROM private.test_access_identities WHERE key='tutor_family_2') new_tutor
 FROM public.representaciones_jugador r
 JOIN private.test_access_identities a ON a.persona_id=r.representante_persona_id AND a.key='tutor_family_1'
 JOIN public.jugadores j ON j.id=r.jugador_id AND j.activo
 JOIN public.personas p ON p.id=j.persona_id AND p.activo
 JOIN private.test_dataset_entities own ON own.dataset_id='TEST-S'
   AND own.table_name='jugadores' AND own.entity_id=j.id
 WHERE r.fecha_hasta IS NULL AND r.fecha_desde<CURRENT_DATE
   AND (p.fecha_nacimiento+INTERVAL '18 years')::date>CURRENT_DATE
   AND j.id<>private.test_uuid('fch3e:jwt:renewal:minor')
 ORDER BY j.id LIMIT 1`,[],'TUTOR_CHANGE_OWNED_MINOR_REQUIRED');
 const activity=await one(db,`SELECT j.id,j.perf01a_revision revision,j.activo
 FROM public.jugadores j JOIN public.inscripciones i ON i.jugador_id=j.id AND i.temporada_id=$1
 JOIN private.test_dataset_entities own ON own.dataset_id='TEST-S' AND own.table_name='jugadores' AND own.entity_id=j.id
 WHERE j.activo IS TRUE AND j.id<>$2 AND j.id<>$3
 ORDER BY j.id LIMIT 1`,[season,newMinor.id,change.player],'ACTIVITY_SYNTHETIC_PLAYER_REQUIRED');
 const photo=await one(db,`SELECT r.id req,r.inscripcion_id,i.jugador_id
 FROM public.requisitos_federativos_inscripcion r
 JOIN public.inscripciones i ON i.id=r.inscripcion_id
 JOIN private.test_datasets dataset ON dataset.id='TEST-S'
 WHERE r.id=(dataset.metadata->>'fch3e_photo_req_id')::uuid`,[],'PHOTO_OWNED_REQUIREMENT_REQUIRED');
 for(const id of [season,club.id,admin.id,coach.id,newMinor.id,adult.id,change.player,activity.id,photo.req,photo.inscripcion_id])safeUUID(id);
 assert.equal(activity.activo,true);
 assert.ok(photo.jugador_id!==newMinor.id);
 return {season,club,admin,coach,newMinor,adult,change,activity,photo};
}
async function main(){
 const report={version:'FCH3E-JWT-ALL-120-123',scope:'REAL_JWT_POSITIVE_NEGATIVE_TEST_S',
  jwt_real:false,positive_mutations_certified:false,photo_storage_positive:false,
  reset_after_required:true,certified:false,checks:[]};
 let db;
 try{
  assert.equal(process.env.FCH3E_RUN_CONFIRM,CONFIRM,'FCH3E_TEST_S_CONFIRM_REQUIRED');
  assert.ok(process.env.TEST_APP_USER_PASSWORD,'TEST_PASSWORD_REQUIRED');
  const cfg=apiConfig();db=await connectTestDb();
  const f=await fixture(db);pass(report,'controlled_test_s_fixture_and_temporary_admin_grant');
  async function login(email){
   assert.match(email,/^[a-z0-9-]+\.test@yebenes\.test$/);
   const result=await request(cfg,'/auth/v1/token?grant_type=password',{method:'POST',contentType:'application/json',
      body:JSON.stringify({email,password:process.env.TEST_APP_USER_PASSWORD})});
   assert.ok(result.ok&&result.data?.access_token,`LOGIN_FAILED_${email.split('.')[0]}`);
   return result.data.access_token;
  }
  const [club,coach,coachOther,tutor1,tutor2,adult]=await Promise.all([
   'club.test@yebenes.test','coach.test@yebenes.test','coach-player.test@yebenes.test',
   'tutor-family-1.test@yebenes.test','tutor-family-2.test@yebenes.test',
   'player-adult.test@yebenes.test'].map(login));
  report.jwt_real=true;pass(report,'six_signed_test_access_jwts');
  const rpc=(jwt,name,payload)=>request(cfg,`/rest/v1/rpc/${name}`,{
   jwt,method:'POST',contentType:'application/json',body:JSON.stringify(payload)});
  const table=(jwt,path)=>request(cfg,`/rest/v1/${path}`,{jwt});

  // 120: same-team coach has real rows with two independently evaluated signals.
  const args={p_temporada_id:f.season,p_persona_rol_id:f.coach.id};
  const roster=strictArray(await rpc(coach,'plantilla_alineabilidad_v1',args),'COACH_OWN_ROSTER');
  assert.ok(roster.length>0,'COACH_OWN_ROSTER_MUST_HAVE_PLAYERS');
  const allowedFields=new Set(['jugador_id','nombre','primer_apellido','segundo_apellido','categoria_id',
    'categoria_nombre','jugador_activo','equipo_id','equipo_nombre','asignacion_id',
    'ficha_tramitada','reconocimiento_vigente','foto_path']);
  for(const row of roster){
   assert.ok(Object.keys(row).every(k=>allowedFields.has(k)),'COACH_SENSITIVE_FIELD_LEAK');
   assert.equal(typeof row.ficha_tramitada,'boolean');
   assert.equal(typeof row.reconocimiento_vigente,'boolean');
   const expected=await one(db,`SELECT (i.estado='ficha_tramitada') ficha,
    (private.perf01a_rrmm_estado_v1(j.persona_id,j.id,
     (pg_catalog.transaction_timestamp() AT TIME ZONE 'Europe/Madrid')::date)='apto') rrmm,
    EXISTS(SELECT 1 FROM private.test_dataset_entities own WHERE own.dataset_id='TEST-S'
      AND own.table_name='jugadores' AND own.entity_id=j.id) owned
    FROM public.jugadores j JOIN public.inscripciones i ON i.jugador_id=j.id AND i.temporada_id=$2
    WHERE j.id=$1`,[row.jugador_id,f.season],'ROSTER_EXPECTED_PLAYER_MISSING');
   assert.equal(expected.owned,true,'COACH_ROSTER_CONTAINS_NON_SYNTHETIC_PLAYER');
   assert.equal(row.ficha_tramitada,expected.ficha,'FEDERATION_SIGNAL_INCONSISTENT');
   assert.equal(row.reconocimiento_vigente,expected.rrmm,'MEDICAL_SIGNAL_INCONSISTENT');
  }
  assert.ok(roster.some(x=>x.ficha_tramitada)&&roster.some(x=>!x.ficha_tramitada),
    'ROSTER_FEDERATIVE_VARIATION_REQUIRED');
  assert.ok(roster.some(x=>x.reconocimiento_vigente)&&roster.some(x=>!x.reconocimiento_vigente),
    'ROSTER_MEDICAL_VARIATION_REQUIRED');
  pass(report,'120_authorized_coach_roster_both_signals_and_no_private_fields');
  for(const [name,jwt] of [['tutor',tutor1],['adult',adult],['other_coach',coachOther]]){
   const other=strictArray(await rpc(jwt,'plantilla_alineabilidad_v1',args),`COACH_FOREIGN_${name}`);
   assert.equal(other.length,0,`COACH_CROSS_ACTOR_${name}_LEAK`);
   pass(report,`120_cross_actor_${name}_empty`);
  }
  const fakePhoto=await rpc(coach,'fch3e_foto_plantilla_autorizada_v1',{p_path:`${f.photo.inscripcion_id}/fch3d3/never-uploaded.png`});
  assert.ok(fakePhoto.ok&&fakePhoto.data===false,'120_UNVALIDATED_PHOTO_PATH_ALLOWED');
  pass(report,'120_unvalidated_portrait_path_denied');

  // 120 photo: exercise the actual Storage bytes, validated document, policy and coach scope.
  const photoPath=safeName(`${f.photo.inscripcion_id}/fch3d3/fch3e-portrait-${crypto.randomUUID()}.png`);
  const upload=await request(cfg,objectUrl(photoPath),{jwt:club,method:'POST',contentType:'image/png',body:PNG});
  assert.ok(upload.ok,'120_CONTROLLED_PHOTO_UPLOAD_FAILED');
  const registered=await rpc(club,'registrar_documento_federativo',{
    p_requisito_id:f.photo.req,p_storage_path:photoPath,
    p_nombre_original:'FCH3E TEST-S photo.png',p_mime_type:'image/png',p_subtipo:null});
  assert.ok(registered.ok,'120_PHOTO_REGISTER_FAILED');
  const reviewed=await rpc(club,'revisar_requisito_federativo',{
    p_requisito_id:f.photo.req,p_estado:'validado',p_motivo:null});
  assert.ok(reviewed.ok,'120_PHOTO_REVIEW_FAILED');
  const updated=strictArray(await rpc(coach,'plantilla_alineabilidad_v1',args),'120_ROSTER_AFTER_PHOTO');
  assert.ok(updated.some(x=>x.jugador_id===f.photo.jugador_id&&x.foto_path===photoPath),
    '120_VALIDATED_PHOTO_NOT_IN_COACH_ROSTER');
  const photoAllowed=await rpc(coach,'fch3e_foto_plantilla_autorizada_v1',{p_path:photoPath});
  assert.ok(photoAllowed.ok&&photoAllowed.data===true,'120_COACH_PHOTO_SCOPE_DENIED');
  const photoForeign=await rpc(coachOther,'fch3e_foto_plantilla_autorizada_v1',{p_path:photoPath});
  assert.ok(photoForeign.ok&&photoForeign.data===false,'120_FOREIGN_COACH_PHOTO_SCOPE_LEAK');
  const photoRead=await request(cfg,objectUrl(photoPath,'object/authenticated'),{jwt:coach,binary:true});
  assert.ok(photoRead.ok&&Buffer.isBuffer(photoRead.raw)&&photoRead.raw.equals(PNG),
    '120_COACH_STORAGE_BYTES_NOT_AUTHORIZED');
  const photoForeignRead=await request(cfg,objectUrl(photoPath,'object/authenticated'),{jwt:coachOther});
  assertNotAccessible(photoForeignRead,'120_FOREIGN_COACH_STORAGE');
  report.photo_storage_positive=true;
  pass(report,'120_validated_current_photo_real_storage_and_cross_coach_isolation');

  // 121: positive creation for a new TEST-S minor; repeated call must not create history.
  const renewedArgs={p_jugador_id:f.newMinor.id,p_temporada_id:f.season};
  const foreign=await rpc(tutor2,'renovar_inscripcion_jugador_v1',renewedArgs);
  assertDenial(foreign,'FCH3E_RENEWAL_TUTOR_UNAUTHORIZED');
  const coachDenied=await rpc(coach,'renovar_inscripcion_jugador_v1',renewedArgs);
  assertDenial(coachDenied,'FCH3E_RENEWAL_TUTOR_UNAUTHORIZED');
  pass(report,'121_unrelated_tutor_and_coach_cannot_renew_minor');
  const minorNew=strictArray(await rpc(tutor1,'renovar_inscripcion_jugador_v1',renewedArgs),'121_MINOR_CREATE');
  assert.equal(minorNew.length,1);assert.equal(minorNew[0].creada,true);
  safeUUID(minorNew[0].inscripcion_id);
  const minorRepeat=strictArray(await rpc(tutor1,'renovar_inscripcion_jugador_v1',renewedArgs),'121_MINOR_REPLAY');
  assert.equal(minorRepeat.length,1);assert.equal(minorRepeat[0].creada,false);
  assert.equal(minorRepeat[0].inscripcion_id,minorNew[0].inscripcion_id);
  const minorAudit=await one(db,`SELECT
    (SELECT count(*)::int FROM public.inscripciones i WHERE i.jugador_id=$1 AND i.temporada_id=$2) ins,
    (SELECT count(*)::int FROM public.historico_estados_inscripcion h WHERE h.inscripcion_id=$3) hist,
    (SELECT count(*)::int FROM public.auditoria a WHERE a.entidad_id=$3 AND a.accion='renovacion_temporada') audit`,
    [f.newMinor.id,f.season,minorNew[0].inscripcion_id]);
  assert.equal(minorAudit.ins,1);assert.equal(minorAudit.hist,1);assert.equal(minorAudit.audit,1);
  pass(report,'121_minor_positive_created_once_idempotent_audited');
  // Adult TEST-ACCESS player may already have an enrollment: both new and existing
  // paths are legitimate. The seed arms tightly scoped TEST-S recovery if new.
  const adultArgs={p_jugador_id:f.adult.id,p_temporada_id:f.season};
  const adultBefore=await one(db,'SELECT count(*)::int n FROM public.inscripciones WHERE jugador_id=$1 AND temporada_id=$2',
    [f.adult.id,f.season]);
  assert.ok(adultBefore.n===0||adultBefore.n===1);
  assert.equal(f.adult.armed==='true',adultBefore.n===0,'ADULT_CLEANUP_ARMING_MISMATCH');
  const adultNew=strictArray(await rpc(adult,'renovar_inscripcion_jugador_v1',adultArgs),'121_ADULT_AUTH');
  assert.equal(adultNew.length,1);assert.equal(adultNew[0].creada,adultBefore.n===0);
  safeUUID(adultNew[0].inscripcion_id);
  const adultRepeat=strictArray(await rpc(adult,'renovar_inscripcion_jugador_v1',adultArgs),'121_ADULT_REPLAY');
  assert.equal(adultRepeat.length,1);assert.equal(adultRepeat[0].creada,false);
  assert.equal(adultRepeat[0].inscripcion_id,adultNew[0].inscripcion_id);
  const wrongAdult=await rpc(coach,'renovar_inscripcion_jugador_v1',adultArgs);
  assertDenial(wrongAdult,'FCH3E_RENEWAL_ADULT_SELF_REQUIRED');
  const adultCount=await one(db,'SELECT count(*)::int n FROM public.inscripciones WHERE jugador_id=$1 AND temporada_id=$2',
    [f.adult.id,f.season]);
  assert.equal(adultCount.n,1);
  pass(report,'121_adult_real_jwt_positive_idempotent_and_foreign_denied');

  // 122: reject non-admin, then signed temporary TEST-S administrator changes
  // existing TEST-S representation. Old tutor must lose access, new gains it.
  const changeArgs={p_jugador_id:f.change.player,p_nuevo_tutor_persona_id:f.change.new_tutor,
    p_motivo:REASON_TUTOR,p_representacion_actual_id:f.change.old_id};
  const tutorWrong=await rpc(tutor1,'cambiar_tutor_jugador_v1',changeArgs);
  assertDenial(tutorWrong,'FCH3E_TUTOR_UNAUTHORIZED');
  const changed=strictArray(await rpc(club,'cambiar_tutor_jugador_v1',changeArgs),'122_ADMIN_TRANSFER');
  assert.equal(changed.length,1);
  assert.equal(changed[0].representacion_anterior_id,f.change.old_id);
  safeUUID(changed[0].representacion_id);
  const changeRows=await one(db,`SELECT
    (SELECT fecha_hasta FROM public.representaciones_jugador WHERE id=$1) old_until,
    (SELECT fecha_desde FROM public.representaciones_jugador WHERE id=$2) new_from,
    (SELECT representante_persona_id FROM public.representaciones_jugador WHERE id=$2) new_tutor,
    (SELECT count(*)::int FROM public.auditoria
       WHERE entidad_id=$3 AND accion='fch3e_cambio_tutor') audit,
    (SELECT count(*)::int FROM public.notificaciones_salida
       WHERE jugador_id=$3 AND tipo IN ('fch3e_tutor_finalizado','fch3e_tutor_asignado')) notifications`,
    [f.change.old_id,changed[0].representacion_id,f.change.player]);
  assert.ok(changeRows.old_until&&changeRows.new_from,'122_REPRESENTATION_DATES_MISSING');
  assert.equal(changeRows.new_tutor,f.change.new_tutor);
  assert.equal(changeRows.audit,1);assert.ok(changeRows.notifications>=1);
  const oldPlayers=await table(tutor1,`jugadores?select=id&id=eq.${f.change.player}`);
  const newPlayers=await table(tutor2,`jugadores?select=id&id=eq.${f.change.player}`);
  assertNotAccessible(oldPlayers,'122_OLD_TUTOR_PLAYER_AFTER_REVOCATION');
  assert.equal(strictArray(newPlayers,'122_NEW_TUTOR_PLAYER_ACCESS').length,1,
    '122_NEW_TUTOR_NO_ACCESS');
  const staleChange=await rpc(club,'cambiar_tutor_jugador_v1',changeArgs);
  assertDenial(staleChange,'FCH3E_TUTOR_STALE');
  const oldRenew=await rpc(tutor1,'renovar_inscripcion_jugador_v1',{
    p_jugador_id:f.change.player,p_temporada_id:f.season});
  assertDenial(oldRenew,'FCH3E_RENEWAL_TUTOR_UNAUTHORIZED');
  pass(report,'122_admin_real_jwt_transfer_old_revoked_new_authorized_CAS_audited');

  // 123: authorization, server-enforced reason, CAS and replay under signed Club JWT.
  const activityRpc='perf01a_cambiar_actividad_jugador_autorizado_v2';
  const activityBase={p_jugador_id:f.activity.id,p_revision_esperada:f.activity.revision,
    p_persona_rol_id:f.club.id,p_idempotency_key:crypto.randomUUID()};
  const noReason=await rpc(club,activityRpc,{...activityBase,p_activo_nuevo:false,p_motivo:'corto'});
  assertDenial(noReason,'FCH3E_ACTIVITY_REASON_REQUIRED');
  const wrongCoach=await rpc(coach,activityRpc,{...activityBase,p_idempotency_key:crypto.randomUUID(),
    p_activo_nuevo:false,p_motivo:REASON_DOWN});
  assertDenial(wrongCoach,null);
  pass(report,'123_invalid_reason_and_foreign_coach_denied');
  const downArgs={...activityBase,p_activo_nuevo:false,p_motivo:REASON_DOWN};
  const down=await rpc(club,activityRpc,downArgs);
  assert.ok(down.ok&&down.data?.cambiado===true&&down.data.activo===false,'123_DEACTIVATE_FAILED');
  const downState=await one(db,`SELECT activo,fecha_baja,motivo_baja,perf01a_revision FROM public.jugadores WHERE id=$1`,
    [f.activity.id]);
  assert.equal(downState.activo,false);assert.ok(downState.fecha_baja);
  assert.equal(downState.motivo_baja,REASON_DOWN);
  assert.ok(BigInt(downState.perf01a_revision)>BigInt(f.activity.revision));
  const downReplay=await rpc(club,activityRpc,downArgs);
  assert.ok(downReplay.ok);assert.deepEqual(downReplay.data,down.data,'123_REPLAY_DIFFERENT');
  const staleUp=await rpc(club,activityRpc,{...downArgs,p_idempotency_key:crypto.randomUUID(),
    p_revision_esperada:f.activity.revision,p_activo_nuevo:true,p_motivo:REASON_UP});
  assertDenial(staleUp,'PERF01A_REVISION_CONFLICT');
  const upArgs={p_jugador_id:f.activity.id,p_activo_nuevo:true,
    p_revision_esperada:downState.perf01a_revision,p_persona_rol_id:f.club.id,
    p_idempotency_key:crypto.randomUUID(),p_motivo:REASON_UP};
  const up=await rpc(club,activityRpc,upArgs);
  assert.ok(up.ok&&up.data?.cambiado===true&&up.data.activo===true,'123_REACTIVATE_FAILED');
  const upState=await one(db,`SELECT activo,fecha_baja,motivo_baja,perf01a_revision FROM public.jugadores WHERE id=$1`,
    [f.activity.id]);
  assert.equal(upState.activo,true);assert.equal(upState.fecha_baja,null);
  const activityAudit=await one(db,`SELECT count(*)::int n FROM public.auditoria
    WHERE entidad_id=$1 AND accion='perf01a_cambiar_actividad_jugador'
      AND metadata->>'motivo' LIKE 'FCH3E TEST-S CERT%'`,[f.activity.id]);
  assert.equal(activityAudit.n,2,'123_ACTIVITY_TWO_AUDIT_EVENTS_REQUIRED');
  pass(report,'123_jwt_positive_off_on_reason_CAS_replay_and_audit');
  report.positive_mutations_certified=true;
  report.certified=true;
 }catch(err){
  report.error=(String(err?.message||'FCH3E_FAILED').match(/(?:FCH3E|PERF01A|TEST_S|COACH|ROSTER|ACTIVITY|TUTOR|PHOTO|JWT|EXPECTED|FIXTURE|AUDIT|RENEWAL|ADULT|REPLAY|LEAK|MISSING|LOGIN|ROLE|DENIED|FAILED|INVALID|REQUIRED|SCOPE|CROSS|STORAGE|NOT_AUTHORIZED|UNAUTHORIZED|REVISION|READ)[A-Z0-9_ ]*/)?.[0]||'FCH3E_INTEGRATION_FAILED').trim().slice(0,120);
  process.exitCode=1;
 }finally{
  if(db)await db.end().catch(()=>{});
  fs.mkdirSync(path.dirname(OUTPUT),{recursive:true});
  fs.writeFileSync(OUTPUT,JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({version:report.version,certified:report.certified,
    positive_mutations_certified:report.positive_mutations_certified,
    photo_storage_positive:report.photo_storage_positive,checks:report.checks.length,error:report.error||null}));
 }
}
if(require.main===module)main();
module.exports={assertDenial,strictArray,assertNotAccessible,safeUUID};
