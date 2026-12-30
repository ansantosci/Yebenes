'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const vm=require('node:vm');
const root=resolve(__dirname,'..');
const app=readFileSync(resolve(root,'app.js'),'utf8');
const sql=readFileSync(resolve(root,'supabase/migrations/120_fch3e_coach_alignment_and_photo.sql'),'utf8');
const html=readFileSync(resolve(root,'index.html'),'utf8');
const css=readFileSync(resolve(root,'styles.css'),'utf8');
const fixtures=readFileSync(resolve(root,'e2e/config/fixtures.js'),'utf8');
const browser=readFileSync(resolve(root,'e2e/tests/21-yeb-coach-player.spec.js'),'utf8');

const helpers=app.slice(app.indexOf('function coachAlignmentState(v)'),app.indexOf('async function coachRosterWithPortraits('));
function view(v){
  const ctx={esc:s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))};
  vm.runInNewContext(helpers+'\nthis.getState=coachAlignmentState;this.html=coachAlignmentHtml',ctx);
  return {state:{...ctx.getState(v)},html:ctx.html(v)};
}
test('FCH3E I2: exact independent 2x2 truth table, unknown never apt',()=>{
 for(const [f,m,eligible] of [[false,false,false],[true,false,false],[false,true,false],[true,true,true]]){
   const {state,html}=view({name:'Jugador',fichaTramitada:f,reconocimientoVigente:m});
   assert.deepEqual(state,{ficha:f,rrmm:m,alineable:eligible});
   assert.ok(html.includes(eligible?'Alineable</span>':'No alineable</span>'));
   assert.match(html,/Ficha (?:tramitada|sin tramitar)/);
   assert.match(html,/RRMM (?:apto y vigente|no apto o no vigente)/);
 }
 assert.equal(view({name:'Test'}).state.alineable,false);
});
test('FCH3E I2: no medical details or inscription status in coach indicators',()=>{
 const rendered=view({name:'<script>alert(1)</script>',fichaTramitada:true,reconocimientoVigente:false}).html;
 assert.doesNotMatch(rendered,/<script>/);
 assert.match(rendered,/role="group"/);
 assert.match(rendered,/role="status"/);
 assert.match(rendered,/\u25a4|\u2665/);
 assert.doesNotMatch(rendered,/resultado|fecha_valido_hasta|importe|documento|storage_path/i);
});
test('FCH3E I2: coach client requests only a constrained RPC; no stored fiche projection',()=>{
 const roster=app.slice(app.indexOf('async function rosterAuthorizedPlayers()'),app.indexOf('function rosterStatus('));
 assert.match(roster,/coachScope\?'plantilla_alineabilidad_v1':'participacion_autorizada_v1'/);
 assert.match(roster,/inscription:coachScope\?null:/);
 assert.match(roster,/personId:coachScope\?null:/);
 assert.match(roster,/typeof p\.ficha_tramitada!=='boolean'/);
 assert.match(roster,/typeof p\.reconocimiento_vigente!=='boolean'/);
 assert.match(roster,/photoPath:typeof p\.foto_path==='string'/);
 assert.match(app,/coachRosterWithPortraits\(enriched,key,generation\)/);
 assert.match(app,/createSignedUrl\(v\.photoPath,900\)/);
 assert.match(app,/if\(currentRole==='coach'\|\|!can\('players\.manage'\)\)return/);
});
test('FCH3E I2: admin Fichas, RRMM and ficha team tab are absent for coach',()=>{
 assert.match(html,/data-capability-any="players\.read_all" data-club-view="clubView"/);
 assert.match(html,/data-capability-any="medical\.read_all" data-club-view="medicalView"/);
 assert.match(app,/if\(currentRole==='coach'&&id!=='rostersView'\)id='rostersView'/);
 assert.match(app,/currentRole!=='coach'\|\|!el\.dataset\.clubView\|\|el\.dataset\.clubView==='rostersView'/);
 const coachArea=app.slice(app.indexOf('async function renderAssignedRosters()'),app.indexOf('let inactiveHistorySnapshot='));
 assert.doesNotMatch(coachArea,/\['ficha','Ficha'\]/);
 assert.doesNotMatch(coachArea,/Ficha del equipo/);
 assert.match(coachArea,/\['plantilla','Plantilla'\]/);
 assert.match(css,/\.roster-eligibility-signal\.is-ready/);
 assert.match(css,/\.roster-eligibility-signal\.is-blocked/);
});
test('FCH3E I2: DB enforces coach grant, capability, assigned team, Madrid medical, only validated photo',()=>{
 assert.match(sql,/CREATE FUNCTION public\.plantilla_alineabilidad_v1\(/);
 assert.match(sql,/rol\.codigo='entrenador'/);
 assert.match(sql,/coach\.auth_user_id=\(SELECT auth\.uid\(\)\)/);
 assert.match(sql,/private\.persona_role_is_active/);
 assert.match(sql,/teams\.roster\.read_assigned/);
 assert.match(sql,/players\.read_assigned/);
 assert.match(sql,/public\.participacion_autorizada_v1\(p_temporada_id,p_persona_rol_id\)/);
 assert.match(sql,/ent\.persona_id=c\.persona_id/);
 assert.match(sql,/aee\.equipo_id=p\.equipo_id/);
 assert.match(sql,/a\.inscripcion_estado='ficha_tramitada'/);
 assert.match(sql,/private\.perf01a_rrmm_estado_v1\(a\.persona_id,a\.jugador_id/);
 assert.match(sql,/Europe\/Madrid/);
 assert.match(sql,/r\.codigo='foto_jugador' AND r\.estado='validado'/);
 assert.match(sql,/d\.mime_type IN \('image\/jpeg','image\/png','image\/webp'\)/);
 assert.doesNotMatch(sql,/RETURNS TABLE \([\s\S]*?resultado|RETURNS TABLE \([\s\S]*?fecha_valido_hasta/);
});
test('FCH3E I2: storage does not grant coach any other federative documents',()=>{
 assert.match(sql,/CREATE POLICY fch3e_coach_validated_roster_portrait_read/);
 assert.match(sql,/bucket_id='documentacion-federativa'/);
 assert.match(sql,/public\.fch3e_foto_plantilla_autorizada_v1\(name\)/);
 assert.match(sql,/r\.current_documento_id=d\.id/);
 assert.match(sql,/d\.storage_path=p_path/);
 assert.match(sql,/equipo_actual\.equipo_id/);
 assert.match(sql,/a\.fecha_hasta > pg_catalog\.transaction_timestamp\(\)/);
 assert.match(sql,/a\.fecha_desde IS NULL OR a\.fecha_desde <= pg_catalog\.transaction_timestamp\(\)/);
 assert.match(sql,/coach\.auth_user_id=\(SELECT auth\.uid\(\)\)/);
 assert.match(sql,/REVOKE ALL ON FUNCTION public\.plantilla_alineabilidad_v1\(uuid,uuid\)/);
 assert.match(sql,/REVOKE ALL ON FUNCTION public\.fch3e_foto_plantilla_autorizada_v1\(text\)/);
 assert.doesNotMatch(sql,/GRANT (?:SELECT|ALL) ON (?:public\.documentos_federativos|public\.reconocimientos_medicos)/i);
 assert.match(sql,/FCH3E_120_NULL_GRANT_EXPOSED_ROWS/);
 assert.match(sql,/COMMIT;\s*$/);
});
test('FCH3E I2: test transport guard permits read-only signed player portraits',()=>{
 assert.match(fixtures,/'plantilla_alineabilidad_v1'/);
 assert.match(fixtures,/allowedPhotoSign/);
 assert.match(browser,/YEB-CP-07 @auth @coach/);
 assert.match(browser,/YEB-CP-08 @auth @coach/);
});
