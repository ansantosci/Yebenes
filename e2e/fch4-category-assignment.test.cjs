'use strict';
// FCH-4/I5: permanent tests for unassigned, category-first assignment. Never
// performs backend writes; authenticated positive mutations remain in TEST-S.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const css=fs.readFileSync(path.join(root,'styles.css'),'utf8');
const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
const start=app.indexOf('// FCH-4/I5: category-first, unassigned enrollment work queue.');
const end=app.indexOf('// FCH-4/I5 END',start);
const uiStart=app.indexOf('const ControlBoardUI={');
const uiEnd=app.indexOf('// One current administrative state per inscription',uiStart);
assert.ok(start>0&&end>start&&uiStart>0&&uiEnd>uiStart);
const scope={Map,Set,Array,
  fichasSeasonIncludes:()=>true,
  dbCategoryName:id=>id==='c1'?'Benjamín':id==='c2'?'Alevín':'Sin categoría',
  categoryAgeOrder:id=>id==='c1'?4:id==='c2'?5:9999,
  remotePlayerStateLabel:p=>p.inscription.estado,
  esc:s=>String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))
};
vm.createContext(scope);
vm.runInContext(app.slice(start,end)+app.slice(uiStart,uiEnd),scope);
const model=(players,teams,opts)=>scope.fichasCategoryAssignmentModel(players,teams,opts);
const ui=vm.runInContext('ControlBoardUI',scope);
const teams=[{id:'e1',name:'Benjamín A',categoryId:'c1',active:true,modality:'F7'},
  {id:'e2',name:'Benjamín B',categoryId:'c1',active:true},
  {id:'e3',name:'Alevín A',categoryId:'c2',active:true},
  {id:'e4',name:'Benjamín cerrado',categoryId:'c1',active:false}];
function person(id,category='c1',state='datos_validados',overrides={}){
  return {id,name:'Jugador '+id,active:true,categoryName:category==='c1'?'Benjamín':'Alevín',
    inscription:{id:'ins'+id,categoria_id:category,estado:state},assignment:null,...overrides};
}
test('FCH4-I5-01: groups unassigned players by inscription category (not age)',()=>{
 const m=model([person('2','c2'),person('1','c1')],teams);
 assert.equal(m.total,2);assert.equal(m.groups[0].name,'Benjamín');assert.equal(m.groups[1].name,'Alevín');
});
test('FCH4-I5-02: only active, matching-category season teams can be selected',()=>{
 const g=model([person('1')],teams).groups[0];
 assert.deepEqual(Array.from(g.teams,t=>t.id),['e1','e2']);assert.equal(g.ready,1);
});
test('FCH4-I5-03: initial and returned enrollment visible but never assignable',()=>{
 const m=model([person('a','c1','pendiente_revision_inicial'),person('b','c1','devuelta_familia')],teams);
 assert.equal(m.total,2);assert.equal(m.ready,0);
 assert.match(m.groups[0].players[0].reason,/validar datos/i);
 assert.match(m.groups[0].players[1].reason,/correcciones/i);
});
test('FCH4-I5-04: validated enrollment enabled before documents or economic clearance',()=>{
 const m=model([person('a','c1','datos_validados'),person('b','c1','documentacion_validada')],teams);
 assert.equal(m.ready,2);
});
test('FCH4-I5-05: existing assignment and cancellations excluded',()=>{
 const m=model([person('a','c1','datos_validados',{assignment:{equipo_id:'e1'}}),
   person('b','c1','cancelada'),person('c','c1','datos_validados')],teams);
 assert.equal(m.total,1);assert.equal(m.groups[0].players[0].id,'c');
});
test('FCH4-I5-06: historical is read-only and inactive players cannot assign',()=>{
 assert.equal(model([person('a')],teams,{historical:true}).ready,0);
 assert.equal(model([person('a','c1','datos_validados',{active:false})],teams).ready,0);
});
test('FCH4-I5-07: unknown category and missing compatible teams are blocked',()=>{
 const m=model([person('x',null),person('y','c3')],teams);
 assert.equal(m.ready,0);assert.ok(m.groups.every(g=>g.teams.length===0));
});
test('FCH4-I5-08: season, category and search constraints are effective',()=>{
 const m=model([person('a','c1'),person('b','c2')],teams,{category:'c1',query:'Jugador a'});
 assert.equal(m.total,1);assert.equal(m.groups[0].players[0].id,'a');
});
test('FCH4-I5-09: same group renderer escapes player/team/category labels',()=>{
 const dangerous='<img src=x onerror=alert(1)>';
 const m=model([person('x','c1','datos_validados',{name:dangerous})],
  [{id:'e1',name:dangerous,categoryId:'c1',active:true}]);
 const html=ui.groupedAssignments(m,{canManage:true});
 assert.doesNotMatch(html,/<img/i);assert.match(html,/&lt;img/);
});
test('FCH4-I5-10: no assignment without explicit team selection and actor permission',()=>{
 const m=model([person('1')],teams);
 const writable=ui.groupedAssignments(m,{canManage:true});
 assert.match(writable,/data-ops-assign-save="1" disabled/);
 assert.match(writable,/<option value="">Selecciona equipo<\/option>/);
 const readOnly=ui.groupedAssignments(m,{canManage:false});
 assert.match(readOnly,/data-ops-assign-select="1"[^>]*disabled/);
 assert.match(readOnly,/data-ops-assign-open="1" disabled/);
});
test('FCH4-I5-11: history and blocked state disable all assignment selectors',()=>{
 const m=model([person('1','c1','pendiente_revision_inicial')],teams);
 assert.match(ui.groupedAssignments(m,{canManage:true}),/data-ops-assign-select="1"[^>]*disabled/);
});
test('FCH4-I5-12: no new write endpoint, existing CAS facade only',()=>{
 const part=app.slice(app.indexOf('// FCH-4/I5: one player at a time;'),app.indexOf('async function openFch4OperationalTask('));
 assert.match(part,/perf01aChangeTeamForInscription\(/);
 assert.match(part,/showAppConfirm\(/);
 assert.match(part,/fch4AssignmentBusy/);
 assert.match(part,/fichasListContextKey\(/);
 assert.match(part,/renderRemoteClub\(\{refresh:true,requireFresh:true\}\)/);
 assert.doesNotMatch(part,/sb\.rpc\(|sb\.from\(/);
});
test('FCH4-I5-13: backend rejects incompatible teams and authorization is enforced',()=>{
 const facade=fs.readFileSync(path.join(root,'supabase/migrations/115_perf01a_cambio_equipo_fachada_autorizada.sql'),'utf8');
 const migration=fs.readFileSync(path.join(root,'supabase/migrations/112_perf01a_transacciones_y_temporalidad.sql'),'utf8');
 assert.match(facade,/perf01a_cambiar_equipo_v1\(/);
 assert.match(migration,/PERF01A_TEAM_INCOMPATIBLE/);
 assert.match(migration,/PERF01A_REVISION_CONFLICT/);
});
test('FCH4-I5-14: category queue fits in responsive board and is not coach-facing',()=>{
 assert.match(app,/renderFichasControlBoard\(listPlayers,season\)/);
 assert.match(app,/currentUser\?\.source==='supabase'&&can\('players.manage'\)/);
 assert.match(css,/\.ops-assignment-board__head\{display:block\}/);assert.match(css,/@media\(max-width:560px\)/);
 assert.match(index,/id="fch4ControlBoard"/);
});
test('FCH4-I5-15: app assets and cache version remain synchronized',()=>{
 assert.match(app,/APP_VERSION='96\.6\.96'/);
 assert.match(index,/styles\.css\?v=96\.6\.96/);
 assert.match(index,/app\.js\?v=96\.6\.96/);
 assert.match(fs.readFileSync(path.join(root,'sw.js'),'utf8'),/96\.6\.96/);
});
