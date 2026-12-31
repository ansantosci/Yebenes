'use strict';
// FCH-4/I4: permanent contracts for the shared control/advanced views.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const css=fs.readFileSync(path.join(root,'styles.css'),'utf8');
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const version=JSON.parse(fs.readFileSync(path.join(root,'version.json'),'utf8'));
const viewStart=app.indexOf('function setFch4ViewMode(');
const viewEnd=app.indexOf('// END FCH-4/I2 shared control board.',viewStart);
assert.ok(viewStart>0&&viewEnd>viewStart,'Reusable I4 view switch must remain present');
const switchSource=app.slice(viewStart,viewEnd);
const clubMarkup=html.slice(html.indexOf('id="clubView"'),html.indexOf('id="equipmentView"'));
function makeFixture(){
 const make=(key)=>({key,hidden:false,textContent:'',value:'all',focusCount:0,scrollCount:0,
  dataset:{fch4Mode:key},attributes:{},classes:new Set(),
  classList:{toggle(name,selected){if(selected)this.owner.add(name);else this.owner.delete(name);}},
  setAttribute(name,value){this.attributes[name]=value;},hasAttribute(name){return name==='tabindex'&&key==='heading';},
  scrollIntoView(){this.scrollCount++;},focus(){this.focusCount++;}});
 const board=make('board'),list=make('list'),heading=make('heading'),hint=make('hint'),payment=make('payment'),medical=make('medical'),root=make('root');
 const control=make('control'),advanced=make('list');
 for(const b of [control,advanced])b.classList.owner=b.classes;
 const selectors={'#clubView':root,'#fch4ControlBoard':board,'#fch4AdvancedArea':list,'#fch4ListHeading':heading,'#fch4ModeHint':hint,
  '#clubPaymentFilter':payment,'#clubMedicalFilter':medical};
 const scope={
  '$':s=>selectors[s]||null,
  '$$':s=>s==='#clubView [data-fch4-mode]'?[control,advanced]:[],
  updateQuickFilterUI:()=>{scope.uiCalls++;},uiCalls:0
 };
 vm.createContext(scope);
 vm.runInContext("let fch4ViewMode='control';let clubQuickFilter='review';"+switchSource+
  ";this.read=()=>({mode:fch4ViewMode,quick:clubQuickFilter});this.switchMode=setFch4ViewMode;",scope);
 return {scope,board,list,heading,hint,payment,medical,control,advanced,root};
}
test('FCH4-I4-01: default control view and optional advanced list are both explicitly accessible',()=>{
 assert.match(clubMarkup,/data-fch4-mode="control" aria-pressed="true"/);
 assert.match(clubMarkup,/data-fch4-mode="list" aria-pressed="false"/);
 assert.match(clubMarkup,/id="fch4AdvancedArea" hidden/);
 assert.match(clubMarkup,/aria-controls="fch4ControlBoard"/);
 assert.match(clubMarkup,/aria-controls="fch4AdvancedArea"/);
});
test('FCH4-I4-02: source of truth is one filter bar outside the advanced list',()=>{
 const filter=clubMarkup.indexOf('class="filters fichas-filters"');
 assert.ok(filter>=0&&filter<clubMarkup.indexOf('id="fch4ControlBoard"'));
 assert.ok(filter<clubMarkup.indexOf('id="fch4AdvancedArea"'));
 for(const id of ['searchInput','clubCategoryFilter','clubTeamFilter','statusFilter','clubPendingActorFilter'])
  assert.equal(clubMarkup.split('id="'+id+'"').length-1,1,id+' must never be duplicated');
});
test('FCH4-I4-03: advanced list contains original KPI, table and pagination without replacing them',()=>{
 const area=clubMarkup.indexOf('id="fch4AdvancedArea"');
 for(const id of ['statPlayers','statDocs','statReview','clubQuickFilterChip','adminTable','clubPagination','clubPaginationTop'])
  assert.ok(clubMarkup.indexOf('id="'+id+'"')>area,id+' retained in advanced list');
});
test('FCH4-I4-04: mode change exposes list and hides board without server access',()=>{
 const {scope,board,list,advanced,control,root}=makeFixture();
 scope.switchMode('list');
 assert.equal(board.hidden,true);assert.equal(list.hidden,false);
 assert.equal(advanced.attributes['aria-pressed'],'true');
 assert.equal(control.attributes['aria-pressed'],'false');
 assert.equal(scope.read().mode,'list');assert.equal(root.dataset.fch4Mode,'list');
 assert.doesNotMatch(switchSource,/sb\.rpc\(|sb\.from\(|\bfetch\(|\bawait\b|new XMLHttpRequest/);
});
test('FCH4-I4-05: board switch preserves shared scope and clears hidden legacy-only quick filters',()=>{
 const {scope,board,list,payment,medical}=makeFixture();
 payment.value='pending';medical.value='alert';
 scope.switchMode('list');scope.switchMode('control');
 assert.equal(board.hidden,false);assert.equal(list.hidden,true);
 assert.equal(payment.value,'all');assert.equal(medical.value,'all');
 assert.equal(scope.read().quick,'all');assert.equal(scope.uiCalls,1);
});
test('FCH4-I4-06: invalid view is ignored and cannot leave both panels invisible',()=>{
 const {scope,board,list}=makeFixture();scope.switchMode('control');
 const previous=[board.hidden,list.hidden];scope.switchMode('__invalid');
 assert.deepEqual([board.hidden,list.hidden],previous);
});
test('FCH4-I4-07: explicit user navigation scrolls and focuses the selected view safely',()=>{
 const {scope,heading,board,hint}=makeFixture();
 scope.switchMode('list',{moveFocus:true});assert.equal(heading.scrollCount,1);assert.equal(heading.focusCount,1);
 assert.match(hint.textContent,/Consulta detallada/);
 scope.switchMode('control',{moveFocus:true});assert.equal(board.scrollCount,1);
 assert.match(hint.textContent,/Vista de trabajo/);
});
test('FCH4-I4-08: session identity change resets board and selected task',()=>{
 assert.match(app,/fch4FocusedTaskKey=null;fch4VisibleTasks=\[\];fch4ContextTasksByScope=new Map\(\);setFch4ViewMode\('control'\)/);
 assert.match(app,/resetSensitiveContextForIdentityChange/);
});
test('FCH4-I4-09: local non-Supabase view still offers its original prototype list',()=>{
 assert.match(app,/function renderLocalClub\(\)\{\s*if\(fch4ViewMode!=='list'\)setFch4ViewMode\('list'\)/);
});
test('FCH4-I4-10: mobile and tablet preserve readable visual representations',()=>{
 assert.match(css,/@media \(min-width:721px\) and \(max-width:840px\)/);
 assert.match(css,/\.ops-matrix-mobile\{display:grid;grid-template-columns:repeat\(2/);
 assert.match(css,/@media \(max-width:720px\)/);
 assert.match(css,/\.ops-view-switch__buttons\{width:100%;display:grid/);
 assert.match(css,/\.ops-view-switch__button\{[^}]*min-width:0/);
});
test('FCH4-I4-11: hidden view content and native controls avoid duplicate visible tables',()=>{
 assert.match(css,/#fch4ControlBoard\[hidden\],#fch4AdvancedArea\[hidden\]\{display:none!important\}/);
 assert.match(clubMarkup,/id="fch4ModeHint"[^>]+aria-live="polite"/);
 assert.match(app,/aria-label="Pendientes de la ficha" aria-live="polite"/);
 assert.match(app,/window\.matchMedia\?\.\('\(max-width:900px\)'\)/);
});
test('FCH4-I4-12: originals remain scoped to Club; no new backend or expanded coach access',()=>{
 assert.match(app,/if\(currentRole==='coach'\|\|!can\('players\.read_all'\)\)return/);
 assert.match(app,/function openFch4OperationalTask\(key\)/);
 assert.match(app,/!can\('players\.manage'\)\|\|fichasHistoricalSeason\(\)/);
 assert.doesNotMatch(switchSource,/\.showModal\(|grant|service_role|auth\.uid/);
});
test('FCH4-I4-13: advanced-only payment and medical filters are hidden in the board view',()=>{
 assert.match(css,/#clubView\[data-fch4-mode="control"\] \.fichas-filters>#clubPaymentFilter/);
 assert.match(css,/#clubView\[data-fch4-mode="control"\] \.fichas-filters>#clubMedicalFilter/);
 assert.match(app,/root\.dataset\.fch4Mode=mode/);
});
test('FCH4-I4-14: application and cache all move together to version 96.6.97',()=>{
 assert.equal(version.version,'96.6.97');
 assert.match(app,/APP_VERSION='96\.6\.97'/);
 for(const asset of ['app.js','styles.css'])assert.ok(html.includes(asset+'?v=96.6.97'));
 assert.match(sw,/los-yebenes-v96\.6\.97/);
});
