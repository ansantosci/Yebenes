'use strict';
// FCH-4/I2: deterministic tests of the real adapter/renderers without a
// database, browser authentication, or business writes.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const css=fs.readFileSync(path.join(root,'styles.css'),'utf8');
const i1Start=app.indexOf('function fichasOperationalTasks(');
const i1End=app.indexOf('// FCH-4/I2: shared presentational primitives.',i1Start);
const i2Start=app.indexOf('// FCH-4/I2: shared presentational primitives.');
const i2End=app.indexOf('// END FCH-4/I2 shared control board.',i2Start);
assert.ok(i1Start>0&&i1End>i1Start&&i2Start===i1End&&i2End>i2Start,'Both permanent read-only models are available');
const scope={Set,Array,Map,
  ageOn:()=>17,
  fichasHistoricalSeason:()=>false,
  fichasSeasonIncludes:()=>true,
  operationalTeamMatches:(v,team)=>team==='all'||(team==='unassigned'?!v.assignment:v.assignment?.equipo_id===team),
  economicState:v=>({ok:v.paymentOk!==false}),
  remoteFederationReadiness:v=>({isReady:v.ready===true}),
  esc:s=>String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))
};
vm.createContext(scope);
vm.runInContext(app.slice(i1Start,i1End)+app.slice(i2Start,i2End),scope);
const read=(expr)=>vm.runInContext(expr,scope);
const stage=read('FCH4_CONTROL_STAGES');
const board=read('ControlBoardUI');
const req=(id,estado)=>({id,estado,obligatorio:true,requiere_archivo:true});
function player(id,state,team='team-1',overrides={}){
  return {id,name:'Jugador '+id,birth:'2016-01-03',active:true,representation:{id:'rep'},
    inscription:{id:'ins-'+id,estado:state,categoria_id:'cat-1'},
    assignment:team?{equipo_id:team}:null,teamName:team||'Sin equipo',
    requirements:[],economicConfig:{importe_inscripcion:0,requiere_pago_ficha:false},ready:false,...overrides};
}
const teams=[{id:'team-1',name:'Benjamín A'},{id:'team-2',name:'Alevín B'}];
const make=(rows,options={})=>scope.fichasControlBoardModel(rows,teams,options);

test('FCH4-I2-01: six real administrative states, exactly one per inscription',()=>{
  assert.deepEqual(Array.from(stage.map(x=>x.id)),['pendiente_revision_inicial','datos_validados','documentacion_validada','lista_para_federar','ficha_tramitada','devuelta_familia']);
  const rows=stage.map((s,i)=>player(i+1,s.id));
  const model=make(rows);
  assert.equal(model.total,6);
  for(const s of stage)assert.equal(model.counts[s.id],1);
  assert.equal(Object.values(model.counts).reduce((a,b)=>a+b),model.total);
});
test('FCH4-I2-02: correction is a return branch, not a fictional linear stage',()=>{
  const html=board.stage({id:'devuelta_familia',label:'Correcciones solicitadas',count:3,tone:'warning'});
  assert.match(html,/data-ops-stage="devuelta_familia"/);
  assert.match(app.slice(i2Start,i2End),/ops-return/);
  assert.match(app.slice(i2Start,i2End),/filter\(s=>s\.id!=='devuelta_familia'\)/);
});
test('FCH4-I2-03: category and team selections filter the header, matrix retains team-wide counts',()=>{
  const rows=[player(1,'datos_validados','team-1'),player(2,'ficha_tramitada','team-2'),
    player(3,'lista_para_federar','team-1',{inscription:{id:'ins-3',estado:'lista_para_federar',categoria_id:'cat-2'}})];
  const model=make(rows,{category:'cat-1',team:'team-1'});
  assert.equal(model.total,1);
  assert.equal(model.teams.length,2);
  assert.equal(model.teams.find(t=>t.id==='team-2').counts.ficha_tramitada,1);
  assert.equal(model.counts.ficha_tramitada,0);
});
test('FCH4-I2-04: cancelled inscriptions do not appear in active operations',()=>{
  const model=make([player(1,'cancelada'),player(2,'ficha_tramitada')]);
  assert.equal(model.total,1);
  assert.equal(model.counts.ficha_tramitada,1);
});
test('FCH4-I2-05: no team is an explicit matrix row and zero stage counts remain defined',()=>{
  const model=make([player(1,'datos_validados',null)]);
  assert.equal(model.teams[0].id,'unassigned');
  assert.equal(model.teams[0].counts.ficha_tramitada,0);
  assert.equal(model.teams[0].name,'Sin equipo');
});
test('FCH4-I2-06: one shared economy configuration issue is one Club action for a team',()=>{
  const rows=[player(1,'datos_validados','team-1',{economicConfig:null}),player(2,'datos_validados','team-1',{economicConfig:null})];
  const model=make(rows);
  assert.equal(model.actors.club,2);
  assert.equal(model.actorTasks.club,1);
  assert.equal(model.totalTasks,1);
});
test('FCH4-I2-07: uploaded documents are Club work; rejected documents are family waiting',()=>{
  const model=make([
    player(1,'datos_validados','team-1',{requirements:[req('r1','aportado')]}),
    player(2,'devuelta_familia','team-1',{requirements:[req('r2','rechazado')]})
  ]);
  assert.equal(model.actors.club,1);
  assert.equal(model.actors.familia,1); // one affected fiche
  assert.equal(model.actorTasks.familia,2); // two distinct requirements
  assert.equal(model.actors.blocked,0);
});
test('FCH4-I2-08: explicit blocker is not reported as Club actionable or waiting family',()=>{
  const model=make([player(1,'lista_para_federar','team-1',{ready:false})]);
  assert.equal(model.actors.blocked,1);
  assert.equal(model.actors.club,0);
  assert.equal(model.actors.familia,0);
});
test('FCH4-I2-09: historical context shows stages but cannot show operative tasks',()=>{
  const model=make([player(1,'datos_validados','team-2',{requirements:[req('r1','aportado')]})],{historical:true});
  assert.equal(model.total,1);assert.equal(model.totalTasks,0);
  assert.equal(model.actors.club,0);assert.equal(model.actors.familia,0);
});
test('FCH4-I2-10: projection remains pure, deterministic, and exposes no medical attributes',()=>{
  const row=player(1,'datos_validados','team-2',{medical:{resultado:'no_apto',observaciones:'CONFIDENCIAL'}});
  const before=JSON.stringify(row),m1=make([row]),m2=make([row]);
  assert.equal(JSON.stringify(m1),JSON.stringify(m2));
  assert.equal(JSON.stringify(row),before);
  assert.doesNotMatch(JSON.stringify(m1),/CONFIDENCIAL|no_apto/);
});
test('FCH4-I2-11: shared stage and matrix renderers escape labels and use native accessible buttons',()=>{
  const x=board.stage({id:'ficha_tramitada',label:'<svg onload=alert(1)>',count:2});
  assert.doesNotMatch(x,/<svg/);assert.match(x,/aria-pressed=/);
  const model=make([player(1,'lista_para_federar')]);
  const markup=board.matrix(model,{team:'all',stage:'all'});
  assert.match(markup,/ops-matrix-table/);assert.match(markup,/ops-matrix-mobile/);
  assert.match(markup,/data-ops-team="team-1" data-ops-stage="lista_para_federar"/);
  assert.match(markup,/aria-label=/);
});
test('FCH4-I2-12: board is before legacy stats and table; existing filters remain intact',()=>{
  const i=index.indexOf('id="fch4ControlBoard"');
  assert.ok(i>index.indexOf('id="clubView"')&&i<index.indexOf('id="statPlayers"'));
  for(const id of ['clubCategoryFilter','clubTeamFilter','statusFilter','clubPendingActorFilter','clubPagination','adminTable'])assert.match(index,new RegExp('id="'+id+'"'));
  assert.match(index,/<option value="waiting_any_family">/);
  assert.match(index,/<option value="blocked">/);
});
test('FCH4-I2-13: board actions route through the existing Club filters and local render; no new RPC',()=>{
  const src=app.slice(i2Start,i2End);
  assert.match(src,/function applyFichasBoardFilter\(/);
  assert.match(src,/resetListPage\('club'\);renderClub\(\)/);
  assert.doesNotMatch(src,/sb\.rpc\(|sb\.from\(|\bfetch\(|\bshowModal\(/);
  assert.match(app,/renderFichasControlBoard\(listPlayers,season\)/);
});
test('FCH4-I2-14: responsive layout hides desktop matrix in mobile without horizontal scrolling',()=>{
  assert.match(css,/@media \(max-width:720px\)/);
  assert.match(css,/\.ops-matrix-desktop\{display:none\}/);
  assert.match(css,/\.ops-matrix-mobile\{display:grid/);
  assert.match(css,/\.ops-flow\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});
test('FCH4-I2-15: version, styles, and cache remain synchronized after I3',()=>{
  assert.match(app,/APP_VERSION='96\.6\.97'/);
  assert.match(index,/styles\.css\?v=96\.6\.97/);
  assert.match(index,/app\.js\?v=96\.6\.97/);
  assert.match(fs.readFileSync(path.join(root,'sw.js'),'utf8'),/96\.6\.97/);
});

test('FCH4-I2-16: searching filters both flow and matrix, preserving consistent counts',()=>{
 const model=make([player(1,'datos_validados'),player(2,'ficha_tramitada','team-2')],{query:'Jugador 1'});
 assert.equal(model.total,1);assert.equal(model.teams.length,1);
 assert.equal(model.counts.datos_validados,1);assert.equal(model.counts.ficha_tramitada,0);
});
