'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const migration112=fs.readFileSync(path.join(root,'supabase/migrations/112_perf01a_transacciones_y_temporalidad.sql'),'utf8');
const migration113=fs.readFileSync(path.join(root,'supabase/migrations/113_perf01a_rrmm_resultado_y_ficha_independiente.sql'),'utf8');
const funcs=(begin,end)=>app.slice(app.indexOf(begin),app.indexOf(end,app.indexOf(begin)));
const calendar=funcs('function fichasManagementSeason(){','function dbCategoryName(');
const paging=funcs('const FICHAS_READ_PAGE_SIZE=400;','function fichasRejectLimitedLists(');
const workflow=funcs('function fichasOperationalTasks(v,{historical=false}={}){','function operationPendingLabels(');
function context(script,extra={}){
 const globals={Date,Intl,Math,Set,Map,Promise,...extra};vm.createContext(globals);vm.runInContext(script,globals);return globals;
}
const active={id:'season-a',status:'activa',startDate:'2026-08-01',endDate:'2027-07-31'};
const historic={id:'season-h',status:'cerrada',startDate:'2025-08-01',endDate:'2026-07-31'};
const time=context(calendar,{currentRole:'club',can:name=>name==='structure.manage',dbContextSeason:()=>historic,dbActiveSeason:()=>active,isoToday:()=> '2026-12-26'});
test('FCH-01: Club reads selected season but active season remains independent',()=>{
 assert.equal(time.fichasManagementSeason().id,historic.id);
 const other=context(calendar,{currentRole:'coach',can:()=>false,dbContextSeason:()=>historic,dbActiveSeason:()=>active,isoToday:()=> '2026-12-26'});
 assert.equal(other.fichasManagementSeason().id,active.id);
 assert.match(app,/function clubDataSeason\(\).*fichasManagementSeason\(\)/);
 assert.match(app,/function fichasListContextKey\([\s\S]*?fichasManagementSeason\(\)\?\.id/);
 assert.match(app,/function rosterListContextKey\([\s\S]*?dbActiveSeason\(\)\?\.id/);
 assert.match(app,/if\(activeClubViewId\(\)==='clubView'\)\{resetListPage\('club'\);invalidateFichasRead\(\);await renderRemoteClub\(\{refresh:true\}\)\}/);
});
test('FCH-02: selected-season enrollment keeps now-inactive players regardless of current activity, excludes cancellations',()=>{
 assert.equal(time.fichasSeasonIncludes({active:false,inscription:{estado:'ficha_tramitada'}},historic),true);
 assert.equal(time.fichasSeasonIncludes({active:false,inscription:{estado:'ficha_tramitada'}},active),true);
 assert.equal(time.fichasSeasonIncludes({active:true,inscription:{estado:'cancelada'}},historic),false);
 assert.equal(time.fichasSeasonIncludes({active:false,inscription:{estado:'cancelada'},hadEffectiveInscription:true},historic),true);
 assert.equal(time.fichasSeasonIncludes({active:true,inscription:{estado:'pendiente_revision_inicial'}},active),true);
 assert.equal(time.fichasSeasonIncludes({active:true},historic),false);
 assert.match(app,/const season=clubDataSeason\(\)/);
 assert.match(app,/const season=fichasManagementSeason\(\),grantId/);
});
test('FCH-03: Madrid time zone day boundaries preserve 23h/25h DST',()=>{
 const midnight=d=>time.fichasMadridMidnight(d);
 assert.equal(new Date(midnight('2026-03-29')).toISOString(),'2026-03-28T23:00:00.000Z');
 assert.equal(midnight('2026-03-30')-midnight('2026-03-29'),23*60*60*1000);
 assert.equal(new Date(midnight('2026-10-25')).toISOString(),'2026-10-24T22:00:00.000Z');
 assert.equal(midnight('2026-10-26')-midnight('2026-10-25'),25*60*60*1000);
});
test('FCH-04: TIMESTAMPTZ [start,end) same day is exact, old DATE end is inclusive',()=>{
 const row={fecha_desde:'2026-12-26T14:00:00+01:00',fecha_hasta:'2026-12-26T15:00:00+01:00',equipo_id:'T'};
 const at=x=>time.fichasAssignmentForSeason([row],active,Date.parse(x));
 assert.equal(at('2026-12-26T12:59:59Z'),null);
 assert.equal(at('2026-12-26T13:00:00Z').equipo_id,'T');
 assert.equal(at('2026-12-26T13:59:59Z').equipo_id,'T');
 assert.equal(at('2026-12-26T14:00:00Z'),null);
 const old={fecha_desde:'2026-12-25',fecha_hasta:'2026-12-26',equipo_id:'OLD'};
 assert.equal(time.fichasAssignmentForSeason([old],active,Date.parse('2026-12-26T22:30:00Z')).equipo_id,'OLD');
 assert.equal(time.fichasAssignmentForSeason([old],active,Date.parse('2026-12-27T00:00:00Z')),null);
});
test('FCH-05: closed-season historical team is last interval overlapping season',()=>{
 const rows=[
 {fecha_desde:'2025-08-15T12:00:00+02:00',fecha_hasta:'2025-12-01T12:00:00+01:00',equipo_id:'A'},
 {fecha_desde:'2026-01-08T10:00:00+01:00',fecha_hasta:'2026-05-01T10:00:00+02:00',equipo_id:'B'},
 {fecha_desde:'2026-08-01T10:00:00+02:00',fecha_hasta:null,equipo_id:'NEXT'}
 ];
 assert.equal(time.fichasAssignmentForSeason(rows,historic).equipo_id,'B');
 assert.equal(time.fichasAssignmentForSeason(rows,active,Date.parse('2026-12-26T12:00:00Z')).equipo_id,'NEXT');
});
function req(estado,obligatorio=true){return {estado,obligatorio};}
// The I1 model is the single source for the legacy filters and the workbench.
// Real authorized list rows always include inscription.id and player.id.
const states=context(workflow,{ageOn:()=>7,fichasHistoricalSeason:()=>false,
 economicState:v=>({ok:v.paymentOk!==false}),
 remoteFederationReadiness:v=>({isReady:v.ready===true})});
function workFixture(v,id='fixture'){
 return {id,birth:'2016-01-01',representation:{id:'tutor'},
   economicConfig:{importe_inscripcion:0,requiere_pago_ficha:false},
   ...v,inscription:{id:'ins-'+id,...(v.inscription||{})},
   requirements:(v.requirements||[]).map((r,i)=>({id:'req-'+id+'-'+i,requiere_archivo:true,...r}))};
}
function actorFlags(v,id='fixture'){return states.fichasPendingActors(workFixture(v,id))}
function workFlags(v,id='fixture'){return states.fichasWorkItems(workFixture(v,id))}

test('FCH-06: actual federation phases remain independent of readiness',()=>{
 const obj={inscription:{estado:'datos_validados'},ready:false};
 assert.equal(states.fichasPhaseMatches(obj,'datos_validados'),true);
 assert.equal(states.fichasPhaseMatches(obj,'ficha_tramitada'),false);
 assert.equal(states.fichasPhaseMatches(obj,'pending'),true);
 assert.equal(states.fichasPhaseMatches({...obj,ready:true},'complete'),true);
 assert.match(html,/value="datos_validados">Datos validados/);
 assert.match(html,/value="ficha_tramitada">Ficha tramitada/);
});
test('FCH-07: only explicit correction request delegates to family; submitted docs go to Club',()=>{
 const club={inscription:{estado:'pendiente_revision_inicial'},assignment:null,representation:{},requirements:[req('aportado')]};
 const family={inscription:{estado:'devuelta_familia'},assignment:{equipo_id:'a'},representation:{},requirements:[req('pendiente')]};
 assert.equal(actorFlags(club).has('club'),true);
 assert.equal(actorFlags(family).has('familia'),true);
 assert.equal(actorFlags(family).has('club'),false);
 assert.equal(actorFlags({inscription:{estado:'datos_validados'},assignment:{equipo_id:'a'},requirements:[req('pendiente')]}).has('familia'),false);
 assert.match(app,/updateRemoteInscriptionState\(v,'devuelta_familia',[^\n]+,msg\)/);
 assert.match(html,/id="clubPendingActorFilter"/);
});
async function pagedRunner(size,{truncateAt,changeCount,missingCount}={}){
 const page=context(paging);
 const records=Array.from({length:size},(_,i)=>({id:i}));let calls=0;
 const result=await page.readAllFichasPages('test',(first,last)=>{
  const data=records.slice(first,last+1);
  calls++;
  return {data:truncateAt===first?data.slice(0,-1):data,count:missingCount?null:changeCount&&calls>1?size+1:size,error:null};
 });
 return {result,calls};
}
test('FCH-08: exact-count read returns 1203 entries across four pages',async()=>{
 const {result,calls}=await pagedRunner(1203);
 assert.equal(calls,4);assert.equal(result.length,1203);
 assert.equal(new Set(result.map(x=>x.id)).size,1203);
});
test('FCH-09: exact-count read rejects truncation, changed counts and absent counts',async()=>{
 for(const options of [{truncateAt:400},{changeCount:true},{missingCount:true}]){
  await assert.rejects(pagedRunner(802,options),/Fichas:/);
 }
});
test('FCH-10: paged reader rejects stale session without publishing a partial snapshot',async()=>{
 const page=context(paging);let calls=0;
 const result=await page.readAllFichasPages('test',(first,last)=>{calls++;return {data:Array.from({length:400},(_,i)=>({id:first+i})),count:800,error:null}},()=>calls<2);
 assert.equal(result,null);assert.equal(calls,2);
 assert.match(app,/if\(!part\|\|!isCurrent\(\)\)return null/);
});
test('FCH-11: assignment RPC 112 overrides the day-based predicate from 111; no migration rewrite',()=>{
 const definition=migration112.slice(migration112.indexOf('CREATE OR REPLACE FUNCTION public.participacion_autorizada_v1('));
 assert.match(definition,/aje\.fecha_desde <= transaction_timestamp\(\)/);
 assert.match(definition,/aje\.fecha_hasta > transaction_timestamp\(\)/);
 assert.match(migration112,/ALTER COLUMN fecha_desde TYPE timestamptz/);
 assert.match(migration112,/tstzrange\(fecha_desde,fecha_hasta,'\[\)'\)/);
 assert.match(migration113,/separar la tramitacion federativa de la aptitud medica/i);
 // The historical private recalculation patch only changed locking and revision: its
 // temporal DATE predicate must be inspected on effective TEST/DEMO SQL, not presumed fixed.
 assert.match(migration112,/v256_recalc_src:=replace/);
});
test('FCH-12: team assignment invalidates FAST/legacy & rosters, preserving authorized RPC + CAS',()=>{
 assert.match(app,/sb\.rpc\('perf01a_cambiar_equipo_autorizado_v2'/);
 assert.match(app,/p_revision_esperada:ins\.perf01a_revision/);
 assert.match(app,/invalidateRosterRead\(\); \/\/ Assignment changed:[\s\S]{0,150}invalidateFichasRead\(\)/);
 assert.match(app,/await renderRemoteClub\(\{refresh:true,requireFresh:true\}\)/);
});

test('FCH-13: structure roster opens the active-season detail even when Fichas management selects a past season',()=>{
 assert.match(app,/if\(fichasDetail\?\.key===rosterListContextKey\(\)\&\&fichasDetail\.id===id\)/);
 assert.match(app,/inscriptions\[0\]\.temporada_id!==\(activeClubViewId\(\)==='clubView'\?fichasManagementSeason\(\):dbActiveSeason\(\)\)\?\.id/);
 assert.match(app,/if\(key!==clubLoadContextKey\(\)\|\|readKey!==rosterListContextKey\(\)\|\|/);
 assert.match(app,/const readKey=rosterListContextKey\(\),serial=/);
});
test('FCH-14: owner filter triggers actual rendering and resets after identity change',()=>{
 assert.match(app,/\['statusFilter','clubCategoryFilter','clubTeamFilter','clubPaymentFilter','clubMedicalFilter','clubActiveFilter','clubPendingActorFilter'\]\.forEach/);
 assert.match(app,/const owner=\$\('#clubPendingActorFilter'\);if\(owner\)owner.value='all'/);
});
test('FCH-15: sensitive legacy reader refuses a potentially truncated 1000-row inscription result',()=>{
 assert.match(app,/if\(\(insRows\|\|\[\]\)\.length>=1000\)throw new Error\('Fichas legado:/);
});

test('FCH-16: after team CAS write, FAST and Estructura must rehydrate the detail and never present stale rows',()=>{
 assert.match(app,/if\(canUseFastFichas\(\)\)await openFastFichasDetail\(v\.id\)/);
 assert.match(app,/const rows=await rosterAuthorizedPlayers\(\),base=rows\.find\(x=>x\.id===v\.id\)/);
 assert.match(app,/fichasDetail=\{key:rosterListContextKey\(\),id:v\.id,value:detail\}/);
 assert.doesNotMatch(app,/saveRemoteTeamAssignment[\s\S]{0,800}renderRemoteClub\(\{silent:true,refresh:false\}\)/);
});

test('FCH-17: formerly validated, subsequently cancelled inscription is only included with audited state evidence',()=>{
 const known=[{estado_anterior:'ficha_tramitada',estado_nuevo:'cancelada'}];
 const merelyCreated=[{estado_anterior:'pendiente_revision_inicial',estado_nuevo:'cancelada'}];
 assert.equal(time.fichasWasValidatedBeforeCancellation(known),true);
 assert.equal(time.fichasWasValidatedBeforeCancellation(merelyCreated),false);
 assert.equal(actorFlags({inscription:{estado:'cancelada'},requirements:[req('pendiente')]}).size,0);
 assert.match(app,/if\(v.inscription\?\.estado==='cancelada'\)return labels/);
 assert.match(app,/fichasReadBatched\('historico_estados_inscripcion','id,inscripcion_id,estado_anterior,estado_nuevo'/);
 assert.match(app,/hadEffectiveInscription:source\.validatedBeforeCancel\?\.has\(p\.inscripcion_id\)/);
});

test('FCH-18: relation reader fetches 1,755 records split into 75-ID batches and multiple exact-count pages',async()=>{
 const expected=Array.from({length:135},(_,i)=>Array.from({length:13},(_,j)=>({id:`row-${String(i).padStart(3,'0')}-${String(j).padStart(2,'0')}`,inscripcion_id:`ins-${String(i).padStart(3,'0')}`}))).flat();
 const calls=[];
 const fakeSB={from:table=>{
  assert.equal(table,'historico_estados_inscripcion');
  const query={ids:[],select(cols,opts){assert.equal(opts.count,'exact');return this;},in(key,ids){assert.equal(key,'inscripcion_id');this.ids=ids;return this;},order(){return this;},range(first,last){
   calls.push({batch:this.ids.length,first,last});
   const rows=expected.filter(r=>this.ids.includes(r.inscripcion_id));
   return Promise.resolve({data:rows.slice(first,last+1),count:rows.length,error:null});
  }};return query;
 }};
 const api=context(paging,{sb:fakeSB});
 const records=await api.fichasReadBatched('historico_estados_inscripcion','id,inscripcion_id','inscripcion_id',
   Array.from({length:135},(_,i)=>`ins-${String(i).padStart(3,'0')}`));
 assert.equal(records.length,1755);
 assert.equal(new Set(records.map(r=>r.id)).size,1755);
 assert.ok(calls.length>=5);
 assert.ok(calls.every(c=>c.batch<=75&&c.last-c.first+1<=400));
});
test('FCH-19: owner/phase and historical cancellations never forge backend permissions',()=>{
 assert.match(app,/function canUseFastFichas\(\)[\s\S]{0,320}can\('players.read_all'\)/);
 assert.match(app,/function perf01aChangeTeamForInscription\([\s\S]{0,850}sb\.rpc\('perf01a_cambiar_equipo_autorizado_v2'/);
 assert.match(app,/fichasHistoricalSeason\(\)\)throw new Error\('No autorizado para asignar equipo'\)/);
 assert.match(app,/const cancelledIds=activeClubViewId\(\)==='clubView'&&can\('players.read_all'\)/);
});
test('FCH-20: authorized state/activity facades replace direct writes; legacy RPCs remain non-executable',()=>{
 const migration118=fs.readFileSync(path.join(root,'supabase/migrations/118_fch3d4_admin_state_activity_facades.sql'),'utf8');
 assert.match(migration118,/has_function_privilege\('authenticated','public\.perf01a_cambiar_estado_inscripcion_v1/);
 assert.match(migration118,/has_function_privilege\('authenticated','public\.perf01a_cambiar_actividad_jugador_v1/);
 assert.match(migration118,/GRANT EXECUTE ON FUNCTION public\.perf01a_cambiar_estado_inscripcion_autorizado_v2/);
 assert.match(migration118,/GRANT EXECUTE ON FUNCTION public\.perf01a_cambiar_actividad_jugador_autorizado_v2/);
 assert.match(app,/sb\.rpc\('perf01a_cambiar_estado_inscripcion_autorizado_v2'/);
 assert.match(app,/sb\.rpc\('perf01a_cambiar_actividad_jugador_autorizado_v2'/);
 assert.doesNotMatch(app,/sb\.from\('inscripciones'\)\.update\(patch\)\.eq\('id',ins\.id\)/);
 assert.doesNotMatch(app,/sb\.from\('historico_estados_inscripcion'\)\.insert/);
 const migration112=fs.readFileSync(path.join(root,'supabase/migrations/112_perf01a_transacciones_y_temporalidad.sql'),'utf8');
 assert.match(migration112,/p_estado_nuevo NOT IN \('datos_validados','ficha_tramitada'\)/);
});
// FCH-2: isolated, executable business classification tests; no Supabase writes.
test('FCH-21: 386 TEST-like records with pending docs never become 386 family actions',()=>{
 const rows=[
  ...Array.from({length:233},()=>({inscription:{estado:'datos_validados'},assignment:{equipo_id:'a'},requirements:[req('pendiente')]})),
  ...Array.from({length:76},()=>({inscription:{estado:'ficha_tramitada'},assignment:{equipo_id:'a'},requirements:[req('pendiente')]})),
  ...Array.from({length:77},()=>({inscription:{estado:'pendiente_revision_inicial'},assignment:{equipo_id:'a'},requirements:[req('pendiente')]}))
 ];
 assert.equal(rows.filter(v=>actorFlags(v).has('familia')).length,0);
 assert.equal(rows.filter(v=>actorFlags(v).has('club')).length,77);
});
test('FCH-22: correction request, family reply and subsequent review follow installed RPC states',()=>{
 const returned={inscription:{estado:'devuelta_familia'},requirements:[req('pendiente')],assignment:{equipo_id:'a'}};
 assert.equal(actorFlags(returned).has('familia'),true);
 const replied={...returned,inscription:{estado:'pendiente_revision_inicial'}};
 assert.equal(actorFlags(replied).has('club'),true);
 assert.match(app,/sb\.rpc\('perf01a_cambiar_estado_inscripcion_autorizado_v2'/); assert.match(app,/p_observaciones:observaciones/);
});
test('FCH-23: missing documents, completed federation and cancelled enrollment do not imply family action',()=>{
 for(const state of ['datos_validados','ficha_tramitada','cancelada']){
  const actors=actorFlags({inscription:{estado:state},assignment:{equipo_id:'a'},requirements:[req('pendiente')],birth:'2018-01-01',representation:null});
  assert.equal(actors.has('familia'),false);
 }
 assert.equal(actorFlags({inscription:{estado:'ficha_tramitada'},assignment:null,requirements:[req('aportado')]}).has('club'),false);
});
test('FCH-24: uploaded/declared docs belong to Club, rejected/replaced ones to family, and unassigned players to Club',()=>{
 for(const state of ['aportado','declarado_realizado']){
  const actors=actorFlags({inscription:{estado:'datos_validados'},assignment:{equipo_id:'a'},requirements:[req(state)]});
  assert.equal(actors.has('club'),true);assert.equal(actors.has('familia'),false);
 }
 for(const state of ['rechazado','nueva_version_solicitada']){
  const actors=actorFlags({inscription:{estado:'datos_validados'},assignment:{equipo_id:'a'},requirements:[req(state)]});
  assert.equal(actors.has('club'),false);assert.equal(actors.has('familia'),true);
 }
 const unassigned=actorFlags({inscription:{estado:'datos_validados'},assignment:null,requirements:[]});
 assert.equal(unassigned.has('club'),true);
 assert.equal(actorFlags({inscription:{estado:'datos_validados'},assignment:{equipo_id:'a'},requirements:[req('aportado',false)]}).has('club'),false);
});

// FCH-3A static guard: responsive layout is scoped, breakpoints and Playwright coverage exist.
const fch3fs=require('node:fs');
const fch3css=fch3fs.readFileSync(require('node:path').join(__dirname,'../styles.css'),'utf8');
const fch3html=fch3fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const fch3browser=fch3fs.readFileSync(require('node:path').join(__dirname,'tests/13-yeb-club.spec.js'),'utf8');
require('node:test')('FCH-25: Fichas filter grid has bounded responsive widths and associated browser tests',()=>{
 const assert=require('node:assert/strict');
 assert.match(fch3html,/class="filters fichas-filters"/);
 assert.match(fch3css,/#clubView \.fichas-filters\{display:grid/);
 for(const w of [1050,720,420])assert.ok(fch3css.includes(`max-width:${w}px`));
 assert.match(fch3css,/grid-template-columns:minmax\(0,1fr\)/);
 assert.match(fch3browser,/YEB-FCH-26/);
});

// FCH-3B: all work queues use the same classification as quick-filter/KPI.
test('FCH-26: single review predicate is shared by KPI and quick filter',()=>{
 assert.match(app,/clubQuickFilter==='review'&&fichasNeedsReview\(v\)/);
 assert.match(app,/statReview'\)\.textContent=operational\.filter\(v=>fichasNeedsReview\(v\)\)\.length/);
 const a={inscription:{estado:'pendiente_revision_inicial'},requirements:[req('pendiente')]};
 assert.equal(states.fichasNeedsReview(workFixture(a)),true);
 assert.equal(states.fichasNeedsReview(workFixture({inscription:{estado:'ficha_tramitada'},requirements:[req('pendiente')]})),false);
});
test('FCH-27: generic pending requirement is not an explicit correction, but a workbench waiting task',()=>{
 const p={inscription:{estado:'datos_validados'},assignment:{equipo_id:'a'},requirements:[req('pendiente')]};
 const flags=workFlags(p);
 assert.equal(flags.has('docs_incomplete'),true);
 assert.equal(flags.has('familia'),false); // legacy explicit-correction queue unchanged
 assert.equal(flags.has('club'),false);
 assert.equal(flags.has('no_assigned_action'),false); // FCH-4 now tracks the missing document
 const projected=states.fichasOperationalTasks(workFixture(p));
 assert.equal(projected.filter(x=>x.type==='provide_requirement'&&x.actor==='familia').length,1);
});
test('FCH-28: submitted document and family reply are different work queues',()=>{
 const club={inscription:{estado:'datos_validados'},assignment:{equipo_id:'a'},requirements:[req('aportado')]};
 assert.equal(workFlags(club).has('review_docs'),true);
 assert.equal(workFlags(club).has('club'),true);
 const family={inscription:{estado:'devuelta_familia'},requirements:[req('pendiente')]};
 assert.equal(workFlags(family).has('waiting_family'),true);
 assert.equal(workFlags(family).has('review_docs'),false);
});
test('FCH-29: readiness never conflates a tramitada record with ready to process',()=>{
 const processed={inscription:{estado:'ficha_tramitada'},requirements:[req('pendiente')]};
 assert.equal(workFlags(processed).has('ready_to_process'),false);
 const eligible={inscription:{estado:'datos_validados'},assignment:{equipo_id:'a'},requirements:[req('validado')]};
 assert.equal(workFlags(eligible).has('ready_to_process'),false); // default readiness stub false
 assert.equal(workFlags({...eligible,ready:true}).has('blocked'),true); // server should auto-advance first
 assert.equal(workFlags({...eligible,ready:true}).has('ready_to_process'),false);
 const listed={...eligible,inscription:{estado:'lista_para_federar'},ready:true};
 assert.equal(workFlags(listed).has('ready_to_process'),true);
 assert.equal(workFlags(listed).has('no_assigned_action'),false);
});
test('FCH-30: all work options are present in existing responsive filter',()=>{
 for(const name of ['review_data','review_docs','docs_incomplete','assign_team','ready_to_process','no_assigned_action','familia'])
  assert.match(html,new RegExp('value="'+name+'"'));
 assert.match(fch3browser,/YEB-FCH-27/);
});

// FCH-3C contextual navigation is a UI hint; it does not change permissions.
const fch3cSource = require('node:fs').readFileSync(require('node:path').join(__dirname,'..','app.js'),'utf8');
require('node:test')('FCH-31: queue navigation maps data, docs and family to existing tabs',()=>{
 const assert=require('node:assert/strict');
 assert.match(fch3cSource,/function fichasTargetTab\(queue\)/);
 for(const tab of ['data','docs','history','summary'])assert.match(fch3cSource,new RegExp("return '"+tab+"'"));
 assert.match(fch3cSource,/activeAdminPlayerTab=fichasOpenContextTab\(\)/);
});
require('node:test')('FCH-32: existing pagination and filters survive detail opening',()=>{
 const assert=require('node:assert/strict');
 assert.match(fch3cSource,/function fichasOpenContextTab\(\)/);
 assert.match(fch3cSource,/renderListPagination\('club'/);
 assert.match(fch3cSource,/setAdminPlayerTab\(activeAdminPlayerTab\|\|'summary'\)/);
});
