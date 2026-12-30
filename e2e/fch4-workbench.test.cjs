'use strict';
// FCH-4/I3: permanent read-only tests of the real task adapter/presentation.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const css=fs.readFileSync(path.join(root,'styles.css'),'utf8');
const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const start=app.indexOf('function fichasOperationalTasks(');
const end=app.indexOf('// END FCH-4/I2 shared control board.',start);
assert.ok(start>0&&end>start,'FCH-4 shared domain and rendering modules exist');
const scope={Set,Array,Map,
  ageOn:()=>17,
  fichasSeasonIncludes:()=>true,
  fichasHistoricalSeason:()=>false,
  operationalTeamMatches:(v,team)=>team==='all'||(team==='unassigned'?!v.assignment:v.assignment?.equipo_id===team),
  fichasPhaseMatches:(v,phase)=>phase==='all'||v.inscription.estado===phase,
  remotePlayerStateLabel:v=>v.inscription.estado,
  economicState:v=>({ok:v.paymentOk!==false}),
  remoteFederationReadiness:v=>({isReady:v.ready===true}),
  esc:s=>String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))
};
vm.createContext(scope);vm.runInContext(app.slice(start,end),scope);
const rows=(players,options)=>scope.fichasControlTaskRows(players,options);
const ui=vm.runInContext('ControlBoardUI',scope);
const req=(id,estado,nombre='Fotografía')=>({id,estado,nombre,obligatorio:true,requiere_archivo:true});
function p(id,state='datos_validados',team='eq1',extra={}){
 return {id,name:'Jugador '+id,birth:'2016-01-03',representation:{id:'r'},
  inscription:{id:'i'+id,estado:state,categoria_id:'cat1'},
  assignment:team?{equipo_id:team}:null,teamName:team==='eq1'?'Benjamín A':'Alevín B',
  categoryName:'Benjamín',requirements:[],ready:false,
  economicConfig:{importe_inscripcion:0,requiere_pago_ficha:false},...extra};
}
test('FCH4-I3-01: documents are distinct actions and keep exact requirement destinations',()=>{
 const result=rows([p('1','datos_validados','eq1',{requirements:[req('r1','aportado','Fotografía'),req('r2','aportado','DNI')]})]);
 assert.equal(result.length,2);
 assert.equal(new Set(result.map(t=>t.key)).size,2);
 assert.equal(result.find(t=>t.requirementName==='DNI').destination.requirementId,'r2');
 assert.equal(result[0].destinationLabel,'Documentación federativa');
});
test('FCH4-I3-02: returned requirements are family waiting; newly submitted document is club work',()=>{
 const result=rows([p('1','devuelta_familia','eq1',{requirements:[req('r1','rechazado'),req('r2','aportado')]})]);
 assert.equal(result.find(t=>t.type==='correct_requirement').actor,'familia');
 assert.equal(result.find(t=>t.type==='review_docs').actor,'club');
 assert.equal(result.find(t=>t.type==='correct_data').actor,'familia');
});
test('FCH4-I3-03: stage, team, category and search are intersected, not applied independently',()=>{
 const people=[p('1'),p('2','datos_validados','eq2'),p('3','lista_para_federar','eq1',{ready:true})];
 const result=rows(people,{team:'eq1',category:'cat1',stage:'lista_para_federar',query:'Jugador 3'});
 assert.equal(result.length,1);assert.equal(result[0].type,'ready_to_process');
 assert.equal(rows(people,{stage:'ficha_tramitada'}).length,0);
});
test('FCH4-I3-04: owner filters are exact and do not assign family work to club',()=>{
 const people=[p('1','datos_validados','eq1',{requirements:[req('r1','rechazado')]}),p('2','lista_para_federar','eq1',{ready:false})];
 assert.ok(rows(people,{owner:'club'}).every(t=>t.actor==='club'&&t.status==='actionable'));
 assert.ok(rows(people,{owner:'waiting_any_family'}).every(t=>t.actor==='familia'&&t.status==='waiting'));
 assert.ok(rows(people,{owner:'blocked'}).every(t=>t.status==='blocked'));
});
test('FCH4-I3-05: configured team economy issue is one grouped work item',()=>{
 const people=[p('1','datos_validados','eq1',{economicConfig:null}),p('2','datos_validados','eq1',{economicConfig:null})];
 const result=rows(people);assert.equal(result.length,1);
 assert.equal(result[0].groupCount,2);assert.equal(result[0].type,'configure_economy');
 assert.equal(result[0].subject,'Equipo: Benjamín A');
 assert.equal(result[0].capability,'economy.config.manage');
});
test('FCH4-I3-06: completed, cancelled and historical have no operational tasks',()=>{
 const people=[p('1','ficha_tramitada'),p('2','cancelada')];
 assert.equal(rows(people).length,0);
 assert.equal(rows([p('3')],{historical:true}).length,0);
});
test('FCH4-I3-07: stable selection remains meaningful after list recompute',()=>{
 const one=rows([p('1','datos_validados','eq1',{requirements:[req('r1','aportado')]})]);
 const two=rows([p('1','datos_validados','eq1',{requirements:[req('r1','aportado')]}),p('2')]);
 assert.equal(one[0].key,two.find(t=>t.key===one[0].key).key);
 const html=ui.worklist(two,one[0].key,{canInspect:true});
 assert.match(html,/data-ops-open-task=/);assert.match(html,/aria-pressed="true"/);
});
test('FCH4-I3-08: server-provided names and text are escaped in both list and panel',()=>{
 const attack='<img src=x onerror=alert(1)>';
 const result=rows([p('1','datos_validados','eq1',{name:attack,requirements:[req('r1','aportado',attack)]})]);
 const html=ui.worklist(result,result[0].key,{canInspect:true});
 assert.doesNotMatch(html,/<img/i);assert.match(html,/&lt;img/);
});
test('FCH4-I3-09: permission boundary disables the context action',()=>{
 const result=rows([p('1','datos_validados','eq1',{requirements:[req('r1','aportado')]})]);const html=ui.worklist(result,result[0].key,{canInspect:false});
 assert.match(html,/data-ops-open-task="[^"]+" disabled/);
});
test('FCH4-I3-10: context maintains one set of official tabs, no parallel form',()=>{
 const assignStart=app.indexOf('// FCH-4/I5: one player at a time;');
 const assignEnd=app.indexOf('async function openFch4OperationalTask(',assignStart);
 const js=app.slice(start,assignStart)+app.slice(assignEnd,end);
 assert.match(js,/activeAdminPlayerTab=task\.destination\?\.tab\|\|'summary'/);
 assert.match(js,/openFastFichasDetail\(playerId\)/);
 assert.match(js,/openRemoteAdminPlayer\(playerId\)/);
 assert.match(js,/openEconomicConfig\(task\.teamId\)/);
 assert.doesNotMatch(js,/sb\.rpc\(|\.insert\(|\.update\(|\.delete\(/);
});
test('FCH4-I3-11: exact requirement deep link uses the installed document-manager cards',()=>{
 assert.match(app,/data-document-requirement="\$\{esc\(req\.id\)\}" tabindex="-1"/);
 assert.match(app,/fch4FocusRequirementInModal\(task\)/);
 assert.match(css,/\.ops-target-requirement\{/);
});
test('FCH4-I3-12: desktop two-column layout and stacked mobile panel, no new horizontal table',()=>{
 assert.match(css,/\.ops-task-workbench\{display:grid;grid-template-columns:minmax\(0,1\.05fr\) minmax\(0,\.95fr\)/);
 assert.match(css,/@media\(max-width:900px\)\{\.ops-task-workbench\{grid-template-columns:1fr\}/);
 assert.match(index,/id="fch4ControlBoard"/);
});
test('FCH4-I3-13: no fake age or SLA and task order is deterministic',()=>{
 const people=[p('2','lista_para_federar','eq1',{ready:true}),p('1','datos_validados','eq1',{requirements:[req('r1','aportado')]})];
 const before=JSON.stringify(people);const a=rows(people),b=rows(people);
 assert.equal(JSON.stringify(a),JSON.stringify(b));assert.equal(JSON.stringify(people),before);
 assert.equal(a[0].type,'ready_to_process');assert.doesNotMatch(JSON.stringify(a),/\bSLA\b|daysOverdue/);
});
test('FCH4-I3-14: cache version synchronized and no new service worker release mode',()=>{
 assert.match(app,/APP_VERSION='96\.6\.96'/);
 assert.match(index,/app\.js\?v=96\.6\.96/);
 assert.match(index,/styles\.css\?v=96\.6\.96/);
 assert.match(fs.readFileSync(path.join(root,'sw.js'),'utf8'),/96\.6\.96/);
});
