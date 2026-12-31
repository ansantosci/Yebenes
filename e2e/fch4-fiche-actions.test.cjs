'use strict';
// FCH-4/I6: one fiche in the queue, all pending tasks in the action panel.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const css=fs.readFileSync(path.join(root,'styles.css'),'utf8');
const start=app.indexOf('function fichasOperationalTasks(');
const end=app.indexOf('// END FCH-4/I2 shared control board.',start);
assert.ok(start>0&&end>start);
const scope={Set,Array,Map,
 ageOn:()=>17,fichasSeasonIncludes:()=>true,
 operationalTeamMatches:(v,team)=>team==='all'||(team==='unassigned'?!v.assignment:v.assignment?.equipo_id===team),
 fichasPhaseMatches:(v,stage)=>stage==='all'||v.inscription.estado===stage,
 remotePlayerStateLabel:p=>p.inscription.estado,
 economicState:p=>({ok:p.paymentOk!==false}),
 remoteFederationReadiness:p=>({isReady:p.ready===true}),
 esc:s=>String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))
};
vm.createContext(scope);vm.runInContext(app.slice(start,end),scope);
const rows=(players,options)=>scope.fichasControlTaskRows(players,options);
const board=vm.runInContext('ControlBoardUI',scope);
const groups=vm.runInContext('opsWorkGroups',scope);
const mk=(id,requirements=[],state='datos_validados')=>({id,name:'Jugador '+id,birth:'2016-01-03',representation:{id:'r'},
 inscription:{id:'ins'+id,estado:state,categoria_id:'cat1'},assignment:{equipo_id:'team1'},
 teamName:'Alevin A',categoryName:'Alevin',requirements,ready:false,
 economicConfig:{importe_inscripcion:0,requiere_pago_ficha:false}});
const req=(id,estado,nombre)=>({id,estado,nombre,obligatorio:true,requiere_archivo:true});
const multiple=()=>mk('1',[req('photo','aportado','Fotografia'),req('dni','rechazado','DNI')]);

test('FCH4-I6-01: KPIs count distinct inscriptions and retain separate task counts',()=>{
 const p=multiple();const model=scope.fichasControlBoardModel([p],[{id:'team1',name:'Alevin A'}]);
 assert.equal(model.actors.club,1);assert.equal(model.actorTasks.club,1);
 assert.equal(model.actors.familia,1);assert.equal(model.actorTasks.familia,1);
 const duplicate=mk('2',[req('photo2','rechazado','Fotografia'),req('dni2','rechazado','DNI')]);
 const result=scope.fichasControlBoardModel([p,duplicate],[{id:'team1',name:'Alevin A'}]);
 assert.equal(result.actors.familia,2);assert.equal(result.actorTasks.familia,3);
 const metric=board.metric({id:'waiting_any_family',label:'Familias',count:2,taskCount:3,description:'Fichas'});
 assert.match(metric,/2 fichas afectadas, 3 actuaciones/);
});
test('FCH4-I6-02: grouped economy issue counts all affected fichas but is one task',()=>{
 const a=mk('1'),b=mk('2');a.economicConfig=null;b.economicConfig=null;
 const result=scope.fichasControlBoardModel([a,b],[{id:'team1',name:'Alevin A'}]);
 assert.equal(result.actors.club,2);assert.equal(result.actorTasks.club,1);
});
test('FCH4-I6-03: queue groups different requirements of same inscription once',()=>{
 const all=rows([multiple()]);assert.equal(all.length,2);
 const group=groups(all);assert.equal(group.length,1);assert.equal(group[0].items.length,2);
 const html=board.worklist(all,all[0].key,{canInspect:true});
 assert.equal((html.match(/data-ops-task="/g)||[]).length,1);
 assert.match(html,/1 ficha o incidencia compartida/);
});
test('FCH4-I6-04: panel shows ALL fiche pending items despite owner-filtered queue',()=>{
 const p=multiple();const filtered=rows([p],{owner:'club'}),all=rows([p]);
 filtered[0].available=true;all.forEach(t=>{t.available=true});
 const html=board.worklist(filtered,filtered[0].key,{canInspect:true,contextByScope:new Map([['ins1',all]])});
 assert.match(html,/Pendientes de esta ficha/);
 assert.match(html,/Revisar documento aportado/);
 assert.match(html,/Subsanar requisito federativo/);
 assert.match(html,/Esperando aportaci/);
 assert.match(html,/Fotografia/);assert.match(html,/DNI/);
 assert.equal((html.match(/data-ops-open-task=/g)||[]).length,1);
});
test('FCH4-I6-05: initial data review directs to actual summary workflow control',()=>{
 const initial=rows([mk('1',[],'pendiente_revision_inicial')]);
 assert.equal(initial.length,1);assert.equal(initial[0].type,'review_data');
 assert.equal(initial[0].destination.tab,'summary');
 const html=board.worklist(initial,initial[0].key,{canInspect:true});
 assert.match(html,/Resumen/);assert.match(html,/Validar datos personales/);
 assert.match(app,/target=modal\.querySelector\('#playerWorkflowSection'\)/);
});
test('FCH4-I6-06: controls remain fail-closed when no management capability',()=>{
 const one=rows([mk('1',[req('photo','aportado','Fotografia')])]);
 one[0].available=true;
 const html=board.worklist(one,one[0].key,{canInspect:false});
 assert.match(html,/data-ops-open-task="[^"]+" disabled/);
});
test('FCH4-I6-07: shared team incidents are separate from individual fiche groups',()=>{
 const one=rows([mk('1',[],'pendiente_revision_inicial')]);
 const grouped=[{...one[0],key:'shared',groupKey:'team:team1:economy',scopeKey:'ins1',groupCount:3}];
 assert.equal(groups(grouped).length,1);
 assert.match(board.worklist(grouped,grouped[0].key,{canInspect:false}),/Incidencia compartida del equipo/);
});
test('FCH4-I6-08: server-controlled labels and instructions are escaped',()=>{
 const evil='<img src=x onerror=alert(1)>';
 const one=rows([mk('1',[req('photo','aportado',evil)])]);one[0].available=true;
 const html=board.worklist(one,one[0].key,{canInspect:true});
 assert.doesNotMatch(html,/<img/i);assert.match(html,/&lt;img/);
});
test('FCH4-I6-09: read-only projection and responsive panel do not add server write path',()=>{
 assert.match(app,/fch4ContextTasksByScope=new Map\(\)/);
 assert.match(app,/const groups=opsWorkGroups\(fch4VisibleTasks\)/);
 assert.match(app,/fch4ContextTasksByScope\.values\(\)/);
 assert.match(css,/\.ops-fiche-actions\{display:grid/);
 assert.match(css,/@media\(max-width:720px\)\{\.ops-kpi__tasks/);
 const block=app.slice(app.indexOf('// FCH-4/I6: group repeated'),app.indexOf('// Generic category-grouped assignment queue.'));
 assert.doesNotMatch(block,/sb\.rpc\(|\.insert\(|\.update\(|\.delete\(/);
});

// Release browser gate uses @mobile to exclude mobile-only tests from desktop
// and select them explicitly for mobile-chrome. Preserve the same common suite.
test('FCH4-I6-10: five FCH4 mobile browser cases are selected by release grep',()=>{
 const spec=fs.readFileSync(path.join(root,'e2e/tests/13-yeb-club.spec.js'),'utf8');
 for(const id of [30,33,35,39,41])
  assert.match(spec,new RegExp('YEB-FCH-'+id+' @auth @mobile @readonly:'));
});
test('FCH4-I6-11: browser review_data uses real Resumen workflow, legacy list unchanged',()=>{
 const spec=fs.readFileSync(path.join(root,'e2e/tests/13-yeb-club.spec.js'),'utf8');
 const start=spec.indexOf("test('YEB-FCH-32 ");
 const end=spec.indexOf("test('YEB-FCH-33 ",start);
 assert.ok(start>0&&end>start);
 const body=spec.slice(start,end);
 assert.match(body,/\.ops-fiche-action/);
 assert.match(body,/Revisar datos iniciales/);
 assert.match(body,/data-player-tab=\"summary\"/);
 assert.match(body,/#playerWorkflowSection/);
 assert.doesNotMatch(body,/data-player-tab=\"data\"/);
 assert.match(spec,/YEB-FCH-28 @auth @readonly: cola revisar datos abre Datos/);
});

// Cert #487: selectors must not be ambiguous when both the view root and
// its mode button carry data-fch4-mode, or stages repeat in matrix cells.
test('FCH4-I6-12: read-only YEB-FCH-29 stage locator targets flow, not matrix',()=>{
 const spec=fs.readFileSync(path.join(root,'e2e/tests/13-yeb-club.spec.js'),'utf8');
 const begin=spec.indexOf("test('YEB-FCH-29 ");
 const end=spec.indexOf("test('YEB-FCH-30 ",begin);
 assert.ok(begin>=0&&end>begin);
 const body=spec.slice(begin,end);
 assert.match(body,/board\.locator\('\.ops-flow \[data-ops-stage="datos_validados"\]'\)/);
 assert.doesNotMatch(body,/board\.locator\('\[data-ops-stage="datos_validados"\]'\)/);
 assert.match(app,/class="ops-flow"/);
 assert.match(app,/ops-matrix-desktop/);
});
test('FCH4-I6-13: read-only mode selector targets button, not view root',()=>{
 const spec=fs.readFileSync(path.join(root,'e2e/tests/13-yeb-club.spec.js'),'utf8');
 const control=spec.match(/page\.locator\('\#clubView \.ops-view-switch button\[data-fch4-mode="control"\]'\)/g)||[];
 assert.equal(control.length,4);
 assert.doesNotMatch(spec,/page\.locator\('\[data-fch4-mode="control"\]'\)/);
 assert.match(app,/root\.dataset\.fch4Mode=mode/);
});
