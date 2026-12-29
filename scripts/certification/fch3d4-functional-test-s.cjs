'use strict';
// FCH-3D.4 functional integration on the *existing* isolated TEST-S job.
// Real TEST-ACCESS JWTs prove negative permissions over HTTP. Positive facade
// behaviour is exercised against deployed PostgreSQL functions in SAVEPOINTs
// within ONE transaction, and is ALWAYS ROLLED BACK (simulated auth claim).
// Never confuse SQL claim simulation with a signed HTTP JWT positive test.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const tls = require('node:tls');
const {validateTarget} = require('../../e2e/transactional/v111-admin-discovery.cjs');
const {apiConfig,request} = require('./fch3d3-utils.cjs');
const OUT = path.resolve(__dirname, '../../e2e/transactional-report/FCH3D4_TEST_S.json');
const CONFIRM = 'CERTIFY_TEST_S_TRANSACTIONS';
const STATE_RPC = 'perf01a_cambiar_estado_inscripcion_autorizado_v2';
const ACTIVITY_RPC = 'perf01a_cambiar_actividad_jugador_autorizado_v2';
const MODES = [
  'pendiente_revision_inicial', 'devuelta_familia', 'datos_validados',
  'documentacion_validada', 'lista_para_federar', 'ficha_tramitada'
];
const f=(name)=>({name,status:'PASS'});
function safeError(e){
  const known = /\b(PERF01A_[A-Z0-9_]+|CONTRACT_118_[A-Z0-9_]+|FCH3D4_[A-Z0-9_]+)\b/.exec(String(e?.message||''));
  return known?.[1] || 'INTEGRATION_TEST_FAILED';
}
function assertSqlError(e,code){
  assert.equal(e.code,'P0001','UNEXPECTED_PG_SQLSTATE');
  assert.equal(e.message,code,`EXPECTED_${code}`);
}
async function profileAndFixture(db){
  const q = await db.query(`
WITH admin AS (
  SELECT pr.id role_id,p.auth_user_id actor
  FROM public.persona_roles pr
  JOIN public.personas p ON p.id=pr.persona_id
  JOIN private.rol_capacidades cap ON cap.rol_id=pr.rol_id
  JOIN private.test_access_identities t ON t.persona_id=p.id AND t.key='club'
  WHERE pr.activo IS TRUE AND p.activo IS TRUE AND p.auth_user_id IS NOT NULL
    AND cap.capacidad_codigo='players.manage'
    AND private.persona_role_is_active(pr.fecha_desde,pr.fecha_hasta,
      (now() AT TIME ZONE 'Europe/Madrid')::date)
  ORDER BY pr.id LIMIT 1
), owned AS (
  SELECT i.id insc,i.jugador_id player,i.estado,i.perf01a_revision revision,
         j.perf01a_revision player_revision,j.activo
  FROM public.inscripciones i
  JOIN public.jugadores j ON j.id=i.jugador_id
  JOIN public.personas p ON p.id=j.persona_id
  JOIN private.test_dataset_entities oi ON oi.dataset_id='TEST-S'
    AND oi.table_name='inscripciones' AND oi.entity_id=i.id
  JOIN private.test_dataset_entities oj ON oj.dataset_id='TEST-S'
    AND oj.table_name='jugadores' AND oj.entity_id=j.id
  WHERE i.estado='pendiente_revision_inicial' AND j.activo IS TRUE
    AND p.activo IS TRUE AND j.fecha_alta <= (now() AT TIME ZONE 'Europe/Madrid')::date
    AND EXISTS(SELECT 1 FROM public.representaciones_jugador r
       WHERE r.jugador_id=i.jugador_id AND r.fecha_hasta IS NULL)
    AND NOT EXISTS(SELECT 1 FROM public.requisitos_federativos_inscripcion r
       WHERE r.inscripcion_id=i.id AND r.nombre LIKE 'FCH3D3 TEST-S %')
  ORDER BY i.id LIMIT 1
)
SELECT a.role_id,a.actor,o.* FROM admin a CROSS JOIN owned o`);
  assert.equal(q.rows.length,1,'FCH3D4_SYNTHETIC_OWNED_FIXTURE_REQUIRED');
  const row=q.rows[0];
  assert.equal(row.estado,'pendiente_revision_inicial');
  assert.equal(row.activo,true);
  return row;
}
async function snapshot(db,insc,player){
  const q=await db.query(`
SELECT i.estado,i.observaciones,i.perf01a_revision AS inscription_revision,
       j.activo,j.fecha_baja,j.motivo_baja,j.perf01a_revision AS player_revision,
       (SELECT count(*)::int FROM public.historico_estados_inscripcion h WHERE h.inscripcion_id=i.id) AS history_count,
       (SELECT count(*)::int FROM public.auditoria a WHERE a.entidad_id=i.id OR a.entidad_id=j.id) AS audit_count
FROM public.inscripciones i JOIN public.jugadores j ON j.id=i.jugador_id
WHERE i.id=$1 AND j.id=$2`,[insc,player]);
  assert.equal(q.rows.length,1,'FCH3D4_SYNTHETIC_FIXTURE_DISAPPEARED');
  return q.rows[0];
}
function statePayload(t,estado,key,observaciones=null,comentario='FCH3D4 TEST-S regression'){
  return [t.insc,estado,t.revision,t.role_id,key,observaciones,comentario];
}
function activityPayload(t,activo,key,revision=t.player_revision){
  return [t.player,activo,revision,t.role_id,key,'FCH3D4 TEST-S regression'];
}
async function callState(db,args){
  const r=await db.query(`SELECT public.${STATE_RPC}($1,$2,$3,$4,$5,$6,$7) AS result`,args);
  return r.rows[0].result;
}
async function callActivity(db,args){
  const r=await db.query(`SELECT public.${ACTIVITY_RPC}($1,$2,$3,$4,$5,$6) AS result`,args);
  return r.rows[0].result;
}
async function readUnifiedHistory(db,inscriptionId,grantId){
  const r=await db.query('SELECT public.obtener_historial_administrativo_jugador_v1($1,$2) AS events',
    [inscriptionId,grantId]);
  assert.ok(Array.isArray(r.rows[0]?.events),'FCH3D4_HISTORY_RESPONSE_INVALID');
  return r.rows[0].events;
}
async function expectedError(db,fn,code){
  await db.query('SAVEPOINT fch34_expected');
  let caught;
  try {await fn();} catch(e){caught=e;}
  await db.query('ROLLBACK TO SAVEPOINT fch34_expected');
  await db.query('RELEASE SAVEPOINT fch34_expected');
  assert.ok(caught,`EXPECTED_DENIAL_${code}`);
  assertSqlError(caught,code);
}
async function isolatedCase(db,label,fn,pass){
  await db.query('SAVEPOINT fch34_case');
  try {await fn();pass(label);}
  finally {
    await db.query('ROLLBACK TO SAVEPOINT fch34_case');
    await db.query('RELEASE SAVEPOINT fch34_case');
  }
}
async function realJwtNegative(cfg,t,passed){
  assert.ok(process.env.TEST_APP_USER_PASSWORD,'TEST_APP_USER_PASSWORD_MISSING');
  const login=async email=>{
    const r=await request(cfg,'/auth/v1/token?grant_type=password',{
      method:'POST',contentType:'application/json',body:JSON.stringify({email,password:process.env.TEST_APP_USER_PASSWORD})});
    assert.ok(r.ok && r.data?.access_token,'TEST_ACCESS_AUTH_FAILED');
    return r.data.access_token;
  };
  const [tutor,coach]=await Promise.all([
    login('tutor-family-2.test@yebenes.test'),login('coach.test@yebenes.test')]);
  const call=async(jwt,name,payload)=>request(cfg,`/rest/v1/rpc/${name}`,{
    jwt,method:'POST',contentType:'application/json',body:JSON.stringify(payload)});
  // Deliberately wrong CAS ensures that even a faulty role-check cannot commit.
  const stale='999999999';
  const denial=async(jwt,name,payload)=>{
    const r=await call(jwt,name,payload);
    assert.equal(r.ok,false,'FCH3D4_UNAUTHORIZED_RPC_SUCCEEDED');
    assert.equal(r.data?.code,'P0001','FCH3D4_UNEXPECTED_DENIAL_STATUS');
    assert.equal(r.data?.message,'PERF01A_PROFILE_UNAUTHORIZED','FCH3D4_UNAUTHORIZED_ROLE_NOT_REJECTED');
  };
  await denial(tutor,STATE_RPC,{
    p_inscripcion_id:t.insc,p_estado_nuevo:'datos_validados',p_revision_esperada:stale,
    p_persona_rol_id:t.role_id,p_idempotency_key:crypto.randomUUID(),
    p_observaciones:null,p_comentario:'TEST-S unauthorized'});
  await denial(coach,ACTIVITY_RPC,{
    p_jugador_id:t.player,p_activo_nuevo:false,p_revision_esperada:stale,
    p_persona_rol_id:t.role_id,p_idempotency_key:crypto.randomUUID(),p_motivo:'TEST-S unauthorized'});
  passed('real_jwt_negative_role_authentication');
}
async function main(){
  const report={revision:'FCH-3D.4',mode:'REAL_TEST_DB_SQL_ROLLBACK_AND_JWT_NEGATIVE',
    jwt_negative_real:false,positive_sql_claim_simulated:true,rollback_verified:false,
    certified:false,checks:[],coverage:{selectable_states:MODES,calculated_positive_not_certified:true}};
  let db,active=false,t;
  const passed=n=>report.checks.push(f(n));
  const keys=[];
  try{
    assert.equal(process.env.FCH3D4_RUN_CONFIRM,CONFIRM,'FCH3D4_CONFIRMATION_REQUIRED');
    const url=validateTarget(process.env.SUPABASE_TEST_DB_URL,process.env.SUPABASE_TEST_PROJECT_REF);
    assert.equal(url.pathname,'/postgres','FCH3D4_DATABASE_NAME_DENIED');
    const cfg=apiConfig();
    url.searchParams.delete('sslmode');
    const ca=fs.readFileSync(path.resolve(__dirname,'../../e2e/automation/certs/prod-ca-2021.crt'),'utf8');
    const {Client}=require('../../e2e/node_modules/pg');
    db=new Client({connectionString:url.toString(),ssl:{rejectUnauthorized:true,servername:url.hostname,
      ca:[...tls.rootCertificates,ca]},connectionTimeoutMillis:15000,query_timeout:15000});
    await db.connect();
    await db.query('BEGIN');active=true;
    await db.query("SET LOCAL statement_timeout='18s'");
    await db.query("SET LOCAL lock_timeout='3s'");
    const identity=(await db.query("SELECT current_database() db,current_user actor,current_setting('transaction_read_only') ro")).rows[0];
    assert.equal(identity.db,'postgres');assert.equal(identity.actor,'postgres');assert.equal(identity.ro,'off');
    const funcs=(await db.query("SELECT to_regprocedure('public.perf01a_cambiar_estado_inscripcion_autorizado_v2(uuid,text,bigint,uuid,uuid,text,text)') IS NOT NULL AS s, to_regprocedure('public.perf01a_cambiar_actividad_jugador_autorizado_v2(uuid,boolean,bigint,uuid,uuid,text)') IS NOT NULL AS a")).rows[0];
    assert.ok(funcs.s && funcs.a,'CONTRACT_118_FACADE_ABSENT');
    t=await profileAndFixture(db);
    passed('deployed_facades_club_profile_and_owned_test_s_fixture');
    await realJwtNegative(cfg,t,passed);
    report.jwt_negative_real=true;
    const before=await snapshot(db,t.insc,t.player);
    // SQL simulation only, within ROLLBACK; not a claim of signed JWT success.
    await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[t.actor]);
    for(const state of MODES){
      await isolatedCase(db,`state_${state}`,async()=>{
        const key=crypto.randomUUID();keys.push(key);
        const obs=state==='pendiente_revision_inicial'?'FCH3D4 TEST-S CAS and observation':
                  state==='devuelta_familia'?'FCH3D4 TEST-S correction reason':null;
        const args=statePayload(t,state,key,obs);
        if(state==='pendiente_revision_inicial'){
          const first=await callState(db,args);
          assert.equal(first.cambiado,true,'OBSERVATIONS_NOT_SAVED');
          const view=await snapshot(db,t.insc,t.player);
          assert.equal(view.observaciones,obs);
          assert.ok(BigInt(view.inscription_revision)>BigInt(t.revision),'REVISION_NOT_INCREMENTED');
          const replay=await callState(db,args);
          assert.deepEqual(replay,first,'IDEMPOTENT_REPLAY_DIFFERED');
          const second=await snapshot(db,t.insc,t.player);
          assert.equal(second.audit_count,view.audit_count,'REPLAY_DUPLICATED_AUDIT');
          assert.equal(second.inscription_revision,view.inscription_revision,'REPLAY_CHANGED_REVISION');
        }else if(state==='devuelta_familia' || state==='datos_validados'){
          const result=await callState(db,args);
          assert.equal(result.cambiado,true,'VALID_STATE_DID_NOT_CHANGE');
          assert.equal(result.estado_solicitado,state);
          const view=await snapshot(db,t.insc,t.player);
          assert.equal(result.estado_final,view.estado);
          assert.equal(String(result.revision),String(view.inscription_revision),'FINAL_REVISION_INCOHERENT');
          assert.ok(view.history_count>before.history_count,'STATE_CHANGE_MISSING_HISTORY');
        }else{
          const denial=state==='ficha_tramitada'?'PERF01A_STATE_TRANSITION_DENIED':'PERF01A_VALIDATE_DATA_FIRST';
          await expectedError(db,()=>callState(db,args),denial);
        }
      },passed);
    }
    await isolatedCase(db,'rejected_cancelada_not_selectable',async()=>{
      const args=statePayload(t,'cancelada',crypto.randomUUID());
      await expectedError(db,()=>callState(db,args),'PERF01A_STATE_NOT_SELECTABLE');
    },passed);
    await isolatedCase(db,'stale_state_cas_rejected',async()=>{
      const args=statePayload(t,'pendiente_revision_inicial',crypto.randomUUID(),'TEST-S CAS stale');
      args[2]=String(BigInt(t.revision)+25n);
      await expectedError(db,()=>callState(db,args),'PERF01A_REVISION_CONFLICT');
    },passed);
    await isolatedCase(db,'activity_off_on_replay_and_audit',async()=>{
      const downKey=crypto.randomUUID();keys.push(downKey);
      const downArgs=activityPayload(t,false,downKey);
      const down=await callActivity(db,downArgs);
      assert.equal(down.cambiado,true,'ACTIVITY_DEACTIVATION_NOOP');
      const b=await snapshot(db,t.insc,t.player);
      assert.equal(b.activo,false);
      assert.ok(b.fecha_baja,'ACTIVITY_MISSING_END_DATE');
      assert.ok(b.motivo_baja,'ACTIVITY_MISSING_REASON');
      assert.ok(BigInt(b.player_revision)>BigInt(t.player_revision),'PLAYER_REVISION_NOT_INCREMENTED');
      assert.deepEqual(await callActivity(db,downArgs),down,'ACTIVITY_REPLAY_NOT_IDEMPOTENT');
      const check=await snapshot(db,t.insc,t.player);
      assert.equal(check.audit_count,b.audit_count,'ACTIVITY_REPLAY_DUPLICATED_AUDIT');
      await expectedError(db,()=>callActivity(db,activityPayload(t,true,crypto.randomUUID(),t.player_revision)),
        'PERF01A_REVISION_CONFLICT');
      const upKey=crypto.randomUUID();keys.push(upKey);
      const up=await callActivity(db,activityPayload(t,true,upKey,b.player_revision));
      assert.equal(up.cambiado,true,'ACTIVITY_REACTIVATION_NOOP');
      const restored=await snapshot(db,t.insc,t.player);
      assert.equal(restored.activo,true);
      assert.equal(restored.fecha_baja,null);
      assert.equal(restored.motivo_baja,null);
      assert.ok(restored.audit_count>=before.audit_count+2,'ACTIVITY_AUDIT_MISSING');
      const history=await readUnifiedHistory(db,t.insc,t.role_id);
      assert.ok(history.some(e=>e.tipo==='actividad'&&e.nuevo==='Inactivo'),
        'INACTIVE_NOT_VISIBLE_IN_UNIFIED_HISTORY');
      assert.ok(history.some(e=>e.tipo==='actividad'&&e.nuevo==='Activo'),
        'REACTIVATION_NOT_VISIBLE_IN_UNIFIED_HISTORY');
    },passed);
    await isolatedCase(db,'team_audit_visible_in_unified_history',async()=>{
      // Proyecta el contrato de auditoria 112/115 en una transaccion sintética.
      // No simula aqui una transicion de asignacion real ni concede permisos nuevos.
      const q=await db.query('SELECT id FROM public.equipos ORDER BY id LIMIT 1');
      const team=q.rows[0]?.id||null;
      await db.query(`INSERT INTO public.auditoria
        (entidad,entidad_id,accion,actor_auth_user_id,datos_anteriores,datos_nuevos,metadata)
        VALUES ('asignaciones_jugador_equipo',$1,'perf01a_cambiar_equipo',$2,
          jsonb_build_object('equipo_id',NULL),jsonb_build_object('equipo_id',$3::uuid),
          jsonb_build_object('motivo','FCH3D4 TEST-S history projector'))`,
        [t.insc,t.actor,team]);
      const rows=await readUnifiedHistory(db,t.insc,t.role_id);
      assert.ok(rows.some(e=>e.tipo==='equipo'&&e.motivo==='FCH3D4 TEST-S history projector'),
        'TEAM_AUDIT_NOT_VISIBLE_IN_UNIFIED_HISTORY');
    },passed);
    const inTx=await snapshot(db,t.insc,t.player);
    assert.deepEqual(inTx,before,'FCH3D4_SAVEPOINT_LEFT_DATA_CHANGED');
    passed('all_scenarios_savepoint_restored');
    await db.query('ROLLBACK');active=false;
    const post=await snapshot(db,t.insc,t.player);
    assert.deepEqual(post,before,'FCH3D4_POST_ROLLBACK_STATE_RESIDUE');
    const count=(await db.query('SELECT count(*)::int n FROM private.perf01a_rpc_idempotencia WHERE idempotency_key = ANY($1::uuid[])',[keys])).rows[0].n;
    assert.equal(count,0,'FCH3D4_POST_ROLLBACK_IDEMPOTENCY_RESIDUE');
    report.rollback_verified=true;passed('full_rollback_and_zero_idempotency_residue');
    report.certified=true;
  }catch(e){report.error=safeError(e);process.exitCode=1;}
  finally{
    if(active && db)try{await db.query('ROLLBACK')}catch{};
    if(db)await db.end().catch(()=>{});
    fs.mkdirSync(path.dirname(OUT),{recursive:true});fs.writeFileSync(OUT,JSON.stringify(report,null,2)+'\n');
    console.log(JSON.stringify({revision:report.revision,certified:report.certified,
      jwt_negative_real:report.jwt_negative_real,sql_rollback_verified:report.rollback_verified,
      checks:report.checks,error:report.error||null}));
  }
}
if(require.main===module)main();
module.exports={MODES,safeError,assertSqlError,profileAndFixture,isolatedCase,expectedError,statePayload,activityPayload};
