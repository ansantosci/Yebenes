'use strict';
// FCH-3E incremental, fail-closed real JWT read-only/denial certification.
// NO positive persistent mutations: those remain NOT CERTIFIED until synthetic fixtures exist.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {apiConfig,request,dbRead}=require('./fch3d3-utils.cjs');
const OUT=path.resolve(__dirname,'../../e2e/transactional-report/FCH3E_JWT_TEST_S.json');
async function main(){
 const report={version:'FCH3E-JWT-1',scope:'REAL_JWT_NEGATIVE_AND_READ_ONLY',jwt_real:false,
   positive_mutations_certified:false,certified:false,checks:[]};
 const pass=name=>report.checks.push({name,status:'PASS'});
 try{
  assert.equal(process.env.FCH3E_RUN_CONFIRM,'CERTIFY_TEST_S_TRANSACTIONS');
  assert.ok(process.env.TEST_APP_USER_PASSWORD);
  const cfg=apiConfig();
  const fixture=JSON.parse(dbRead(`SELECT coalesce(jsonb_agg(jsonb_build_object('id',j.id)),'[]'::jsonb)::text
    FROM public.jugadores j JOIN private.test_dataset_entities e ON e.dataset_id='TEST-S' AND e.table_name='jugadores' AND e.entity_id=j.id
`));
  assert.ok(fixture.length>0,'TEST_S_PLAYER_FIXTURE_REQUIRED');
  const player=fixture[0].id;
  assert.match(player,/^[0-9a-f-]{36}$/i);
  async function login(email){
   const r=await request(cfg,'/auth/v1/token?grant_type=password',{method:'POST',contentType:'application/json',body:JSON.stringify({email,password:process.env.TEST_APP_USER_PASSWORD})});
   assert.ok(r.ok&&r.data?.access_token,`LOGIN_FAILED_${email.split('@')[0]}`);
   return r.data.access_token;
  }
  const [coach,tutor,adult]=await Promise.all(['coach.test@yebenes.test','tutor-family-2.test@yebenes.test','player-adult.test@yebenes.test'].map(login));
  report.jwt_real=true;pass('real_test_access_jwts');
  const rpc=(jwt,name,payload)=>request(cfg,`/rest/v1/rpc/${name}`,{jwt,method:'POST',contentType:'application/json',body:JSON.stringify(payload)});
  // An unrelated family/adult may never read coach roster through the new SECURITY DEFINER RPC.
  const season=JSON.parse(dbRead(`SELECT coalesce((SELECT to_jsonb(t.id)::text FROM public.temporadas t WHERE t.estado='activa' ORDER BY t.id LIMIT 1),'null')`));
  assert.ok(season,'ACTIVE_SEASON_REQUIRED');
  const foreignRole='00000000-0000-4000-8000-000000000001';
  for(const [name,jwt] of [['tutor',tutor],['adult',adult]]){
   const r=await rpc(jwt,'plantilla_alineabilidad_v1',{p_temporada_id:season,p_persona_rol_id:foreignRole});
   assert.ok(r.ok&&Array.isArray(r.data)&&r.data.length===0,`COACH_ROSTER_FOREIGN_${name}_NOT_EMPTY`);
   pass(`coach_roster_foreign_${name}_empty`);
  }
  // This invalid UUID must never create a new enrolment, including for a logged-in adult.
  const invalidPlayer='00000000-0000-4000-8000-000000000002';
  for(const [name,jwt] of [['tutor',tutor],['adult',adult],['coach',coach]]){
   const r=await rpc(jwt,'renovar_inscripcion_jugador_v1',{p_jugador_id:invalidPlayer,p_temporada_id:season});
   assert.ok(!r.ok&&r.data?.code==='P0001',`RENEWAL_INVALID_${name}_NOT_REJECTED`);
   pass(`renewal_invalid_${name}_denied`);
  }
  // No positive JWT mutation is claimed by this runner.
  report.certified=true;
 }catch(e){report.error=String(e.message||'FAILED').replace(/https?:\/\/\S+/g,'[redacted]').slice(0,160);process.exitCode=1;}
 finally{fs.mkdirSync(path.dirname(OUT),{recursive:true});fs.writeFileSync(OUT,JSON.stringify(report,null,2));console.log(JSON.stringify({certified:report.certified,checks:report.checks.length,error:report.error||null}));}
}
if(require.main===module)main();
