'use strict';
// FCH-4/I1: deterministic read-only contracts for the existing Fichas queue.
// This executes the actual functions from app.js, without mocks of Supabase
// requests and without any access to TEST/DEMO or business writes.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const app=fs.readFileSync(path.resolve(__dirname,'../app.js'),'utf8');
const a=app.indexOf('function fichasOperationalTasks(');
const b=app.indexOf('// FCH-3C: navigation hint only;',a);
assert.ok(a>0&&b>a,'Operational projection must be defined in app.js');
const source=app.slice(a,b);
const scope={Set,Array,ageOn:()=>17,fichasHistoricalSeason:()=>false,
  economicState:v=>({ok:v.paymentOk!==false}),
  remoteFederationReadiness:v=>({isReady:v.ready===true})};
vm.createContext(scope);
vm.runInContext(source,scope);
const req=(id,estado,extras={})=>({id,estado,obligatorio:true,requiere_archivo:true,...extras});
function p(state,options={}){
  return {id:'player-1',birth:'2017-05-01',representation:{id:'representative'},
    inscription:{id:'registration-1',estado:state},assignment:{equipo_id:'team-1'},
    economicConfig:{importe_inscripcion:0,requiere_pago_ficha:false},
    requirements:[],ready:false,...options};
}
const tasks=v=>scope.fichasOperationalTasks(v);
const work=v=>scope.fichasWorkItems(v);
const has=(v,t)=>tasks(v).some(x=>x.type===t);
const codes=v=>tasks(v).map(x=>x.type);

test('FCH4-I1-01: initial inspection belongs to Club, not to the family merely because a document is pending',()=>{
  const v=p('pendiente_revision_inicial',{requirements:[req('r1','pendiente')]});
  assert.equal(JSON.stringify(codes(v)),JSON.stringify(['review_data']));
  assert.equal(work(v).has('club'),true);
  assert.equal(work(v).has('familia'),false);
  assert.equal(work(v).has('docs_incomplete'),true);
  assert.equal(work(v).has('no_assigned_action'),false);
});
test('FCH4-I1-02: rejected and new-version documents are assigned to family, never review_docs for those same requirements',()=>{
  for(const status of ['rechazado','nueva_version_solicitada']){
    const v=p('datos_validados',{requirements:[req('r1',status)]});
    assert.equal(work(v).has('familia'),true);
    assert.equal(work(v).has('review_docs'),false);
    assert.equal(work(v).has('club'),false);
    assert.equal(has(v,'correct_requirement'),true);
    assert.equal(work(v).has('no_assigned_action'),false);
  }
});
test('FCH4-I1-03: a re-upload turns the requirement from family waiting into Club review, only once',()=>{
  const v=p('datos_validados',{requirements:[req('r1','rechazado')]});
  const before=tasks(v);assert.equal(before.filter(x=>x.destination.requirementId==='r1').length,1);
  v.requirements[0].estado='aportado';
  const after=tasks(v);assert.equal(after.filter(x=>x.destination.requirementId==='r1').length,1);
  assert.equal(after.find(x=>x.destination.requirementId==='r1').actor,'club');
  assert.equal(work(v).has('review_docs'),true);
  assert.equal(work(v).has('familia'),false);
});
test('FCH4-I1-04: a declared non-file RFFM action is pending verification by Club',()=>{
  const v=p('datos_validados',{requirements:[req('r1','declarado_realizado',{requiere_archivo:false})]});
  const task=tasks(v).find(x=>x.destination.requirementId==='r1');
  assert.equal(task.actor,'club');assert.equal(task.destination.tab,'docs');
  assert.equal(work(v).has('review_docs'),true);
});
test('FCH4-I1-05: unprovided documentation in a validated stage is waiting on family, never on Club review',()=>{
  const v=p('datos_validados',{requirements:[req('r1','pendiente')]});
  assert.equal(tasks(v).find(x=>x.destination.requirementId==='r1').actor,'familia');
  assert.equal(work(v).has('review_docs'),false);
  assert.equal(work(v).has('familia'),false); // legacy correction-only filter
});
test('FCH4-I1-06: sent-back data can coexist with a different newly provided document, each with its own owner',()=>{
  const v=p('devuelta_familia',{requirements:[req('r1','rechazado'),req('r2','aportado')]});
  const t=tasks(v);
  assert.equal(t.filter(x=>x.type==='correct_data').length,1);
  assert.equal(t.filter(x=>x.destination.requirementId==='r1')[0].actor,'familia');
  assert.equal(t.filter(x=>x.destination.requirementId==='r2')[0].actor,'club');
  assert.equal(work(v).has('familia'),true);assert.equal(work(v).has('club'),true);
});
test('FCH4-I1-07: ready to federate is actionable Club work, never no_assigned_action',()=>{
  const v=p('lista_para_federar',{ready:true,requirements:[req('r1','validado')]});
  assert.equal(has(v,'ready_to_process'),true);
  assert.equal(work(v).has('club'),true);
  assert.equal(work(v).has('ready_to_process'),true);
  assert.equal(work(v).has('no_assigned_action'),false);
});
test('FCH4-I1-08: ready-to-federate state without actual readiness becomes a blocker, not a false completion',()=>{
  const v=p('lista_para_federar',{ready:false,requirements:[req('r1','validado')]});
  assert.equal(has(v,'readiness_inconsistent'),true);
  assert.equal(work(v).has('blocked'),true);
  assert.equal(work(v).has('ready_to_process'),false);
  assert.equal(work(v).has('no_assigned_action'),false);
});
test('FCH4-I1-09: assigned workflow can have a team assignment task and family doc task, never same requirement twice',()=>{
  const v=p('datos_validados',{assignment:null,requirements:[req('r1','pendiente')]});
  assert.equal(has(v,'assign_team'),true);
  assert.equal(work(v).has('assign_team'),true);
  assert.equal(work(v).has('familia'),false); // pending upload != explicit correction
  assert.equal(new Set(tasks(v).map(t=>t.key)).size,tasks(v).length);
});
test('FCH4-I1-10: economy configuration is grouped by team, independent of payment and without artificial Cluber work',()=>{
  const v=p('documentacion_validada',{economicConfig:null,requirements:[req('r1','validado')]});
  const t=tasks(v).find(x=>x.type==='configure_economy');
  assert.equal(t.groupKey,'team:team-1:economy');
  assert.equal(t.capability,'economy.config.manage');
  assert.equal(has(v,'regularize_payment'),false);
});
test('FCH4-I1-11: historical and cancelled inscriptions yield no operational work',()=>{
  const v=p('cancelada',{requirements:[req('r1','aportado')]});
  assert.equal(tasks(v).length,0);assert.equal(work(v).size,0);
  const h=p('datos_validados',{requirements:[req('r1','aportado')]});
  assert.equal(scope.fichasOperationalTasks(h,{historical:true}).length,0);
  scope.fichasHistoricalSeason=()=>true;
  assert.equal(work(h).size,0);
  scope.fichasHistoricalSeason=()=>false;
});
test('FCH4-I1-12: completed records have no tasks; no-action label is mutually exclusive with any action',()=>{
  const done=p('ficha_tramitada',{ready:true,requirements:[req('r1','validado')]});
  assert.equal(tasks(done).length,0);
  assert.equal(work(done).has('no_assigned_action'),true);
  const returned=p('devuelta_familia',{requirements:[req('r1','rechazado')]});
  assert.equal(work(returned).has('no_assigned_action'),false);
});
test('FCH4-I1-13: missing legal representation is a blocker, not a fake family request',()=>{
  const v=p('devuelta_familia',{representation:null,requirements:[req('r1','rechazado')]});
  assert.equal(has(v,'missing_representation'),true);
  assert.equal(work(v).has('blocked'),true);
  assert.equal(work(v).has('familia'),false);
});
test('FCH4-I1-14: projection is deterministic and does not modify its source or leak medical fields',()=>{
  const v=p('datos_validados',{requirements:[req('r1','aportado')],medical:{resultado:'no_superado'}});
  const before=JSON.stringify(v),one=tasks(v),two=tasks(v);
  assert.equal(JSON.stringify(one),JSON.stringify(two));assert.equal(JSON.stringify(v),before);
  assert.equal(JSON.stringify(one).includes('no_superado'),false);
  assert.ok(one.every(t=>t.key&&t.actor&&t.destination?.tab));
});
test('FCH4-I1-15: existing Club filters and common read adapters consume one projection, not parallel rules',()=>{
  assert.match(source,/const tasks=fichasOperationalTasks\(v\)/);
  assert.match(app,/fichasPendingActors\(v\)\.has\(actorFilter\)/);
  assert.match(app,/fichasNeedsReview\(v\)/);
  assert.match(app,/renderListPagination\('club'/);
  assert.doesNotMatch(source,/sb\.rpc\(|sb\.from\(|fetch\(/);
});
