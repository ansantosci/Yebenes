'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const vm=require('node:vm');
const root=resolve(__dirname,'..');
const app=readFileSync(resolve(root,'app.js'),'utf8');
const sql=readFileSync(resolve(root,'supabase/migrations/117_coach_player_followup.sql'),'utf8');
const doc=readFileSync(resolve(root,'index.html'),'utf8');
const inventory=JSON.parse(readFileSync(resolve(__dirname,'functional-inventory.json'),'utf8'));
const backlog=JSON.parse(readFileSync(resolve(__dirname,'automation/backlog-coverage.json'),'utf8'));

test('COACH-PLAYER-01: migration is RLS-closed, RPC-only, and never opens data to anon',()=>{
 for(const table of ['seguimiento_notas_jugador','seguimiento_posiciones_jugador']){
  assert.match(sql,new RegExp('CREATE TABLE IF NOT EXISTS public\\.'+table+'\\s*\\('));
  assert.match(sql,new RegExp('ALTER TABLE public\\.'+table+' ENABLE ROW LEVEL SECURITY'));
 }
 assert.match(sql,/BEGIN;[\s\S]*SET LOCAL lock_timeout = '5s'/);
 assert.match(sql,/COMMIT;\s*$/);
 assert.match(sql,/REVOKE ALL ON TABLE public\.seguimiento_notas_jugador, public\.seguimiento_posiciones_jugador\s+FROM PUBLIC, anon, authenticated/);
 assert.doesNotMatch(sql,/GRANT\s+(SELECT|INSERT|UPDATE|DELETE|ALL)\s+ON\s+TABLE\s+public\.seguimiento_/i);
 assert.match(sql,/REVOKE ALL ON FUNCTION public\.seguimiento_plantilla_v1[\s\S]*FROM PUBLIC, anon/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION public\.seguimiento_plantilla_v1[\s\S]*TO authenticated/);
 for(const rpc of ['seguimiento_plantilla_v1','seguimiento_jugador_v1','anadir_nota_seguimiento_v1','guardar_posiciones_seguimiento_v1'])
  assert.match(sql,new RegExp('FUNCTION public\\.'+rpc+'\\('));
});
test('COACH-PLAYER-01: write authorization is enforced in DB and never trusts client author/date',()=>{
 assert.match(sql,/auth\.uid\(\) IS NOT NULL/);
 assert.match(sql,/private\.has_capability\('teams\.roster\.read_assigned'\)/);
 assert.match(sql,/private\.has_capability\('players\.read_assigned'\)/);
 assert.match(sql,/private\.current_person_id\(\)/);
 assert.match(sql,/a\.cancelada_at IS NULL/);
 assert.match(sql,/a\.fecha_desde <= CURRENT_DATE/);
 assert.match(sql,/ORDER BY a\.fecha_desde DESC,a\.id DESC LIMIT 1/);
 assert.match(sql,/t\.estado='activa'/);
 assert.match(sql,/IF NOT private\.seguimiento_jugador_autorizado_v1\(p_jugador_id,p_temporada_id,p_equipo_id,true\)/g);
 assert.match(sql,/p_comentario text\s*\) RETURNS uuid/);
 assert.match(sql,/fecha_comentario timestamptz NOT NULL DEFAULT clock_timestamp\(\)/);
 assert.match(sql,/entrenador_id uuid NOT NULL REFERENCES public\.entrenadores/);
});
test('COACH-PLAYER-01: position catalog client/database is identical and requires predominant membership',()=>{
 const codes=[...app.matchAll(/\['([^']+)','[^']+','(?:Portería|Defensa|Mediocampo|Delantera)'\]/g)].map(m=>m[1]);
 assert.equal(codes.length,18);
 assert.equal(new Set(codes).size,18);
 for(const code of codes)assert.ok(sql.includes("'"+code+"'"),'Position code not allowed by backend: '+code);
 assert.match(sql,/p_predominante IS NULL OR NOT \(p_predominante=ANY\(p_opciones\)\)/);
 assert.match(sql,/cardinality\(v_options\) <> cardinality\(p_opciones\)/);
 assert.match(sql,/FOR UPDATE/);
 assert.match(sql,/UPDATE public\.seguimiento_posiciones_jugador SET vigente_hasta=v_now/);
 assert.match(sql,/CREATE UNIQUE INDEX IF NOT EXISTS seguimiento_posiciones_una_vigente/);
 assert.match(sql,/WHERE vigente_hasta IS NULL/);
 assert.match(sql,/IF FOUND AND v_previous\.predominante=p_predominante AND v_previous\.opciones=v_options/);
});
test('COACH-PLAYER-01: grouped roster respects predominant, names, and non-assigned players',()=>{
 const catalog=app.match(/const COACH_PLAYER_POSITIONS=\[[\s\S]*?\];/)[0];
 const group=app.match(/const COACH_PLAYER_GROUPS=\[[^\n]*?\];/)[0];
 const helpers=app.slice(app.indexOf('function coachPlayerPosition(code)'),app.indexOf('function coachPlayerCanEdit(teamId)'));
 const render=app.slice(app.indexOf('function rosterSportPlayersHtml('),app.indexOf('let clubTeamRosterTab='));
 const sandbox={esc:s=>String(s),rosterCardHtml:v=>'<i>'+v.name+'</i>'};
 vm.runInNewContext(catalog+'\n'+group+'\n'+helpers+'\n'+render+'\nthis.render=rosterSportPlayersHtml',sandbox);
 const html=sandbox.render([{name:'No asignado',predominantCode:null},
   {name:'Delantero A',predominantCode:'delantero_centro'},
   {name:'Central A',predominantCode:'central_d'},
   {name:'Portero A',predominantCode:'portero'}],{groupByPosition:true});
 for(const title of ['Portería','Defensa','Delantera','Sin posición asignada'])assert.ok(html.includes(title));
 assert.ok(html.indexOf('Portería')<html.indexOf('Defensa'));
 assert.ok(html.indexOf('Defensa')<html.indexOf('Delantera'));
 assert.ok(html.indexOf('Delantera')<html.indexOf('Sin posición asignada'));
 assert.equal((html.match(/<i>/g)||[]).length,4);
});
test('COACH-PLAYER-01: coach and structure screens are wired, identity reset clears private notes',()=>{
 assert.match(doc,/id="coachPlayerFollowupModal"/);
 assert.match(app,/coachPlayerBindButtons\(panel,enriched,teamId,key\)/);
 assert.match(app,/coachPlayerBindButtons\(pane,enriched,teamId,key\)/);
 assert.match(app,/seguimiento_plantilla_v1/);
 assert.match(app,/seguimiento_jugador_v1/);
 assert.match(app,/guardar_posiciones_seguimiento_v1/);
 assert.match(app,/anadir_nota_seguimiento_v1/);
 assert.match(app,/if\(\$\('#coachPlayerFollowupModal'\)\?\.open\)\$\('#coachPlayerFollowupModal'\)\.close\(\)/);
 assert.match(app,/contextKey===clubLoadContextKey\(\)&&generation===identityContextGeneration/);
 const item=inventory.functions.find(x=>x.id==='COACH-PLAYER-01');assert.ok(item);
 assert.equal(item.level,'sin_certificar');
 assert.ok(backlog.some(x=>x.id==='COACH-PLAYER-01'));
});

test('COACH-PLAYER-01: TEST-S RESET cleans restrictive children without non-synthetic deletes',()=>{
 const sql=readFileSync(resolve(root,'supabase/seed/test-data/01-reset-test-s.sql'),'utf8');
 assert.match(sql,/to_regclass\(format\('public\.%I',v_table\)\)/);
 for(const field of ['jugador_id','equipo_id','temporada_id','entrenador_id'])
  assert.match(sql,new RegExp('e\\.entity_id=x\\.'+field));
 assert.match(sql,/e\.dataset_id='TEST-S'/);
 assert.match(sql,/seguimiento_notas_jugador','seguimiento_posiciones_jugador/);
});
test('COACH-PLAYER-01: mutation requests are denied by default and scoped to approved TEST-S player',()=>{
 const fixture=readFileSync(resolve(__dirname,'config/fixtures.js'),'utf8');
 const e2e=readFileSync(resolve(__dirname,'tests/21-yeb-coach-player.spec.js'),'utf8');
 assert.match(fixture,/seguimiento_plantilla_v1/);
 assert.match(fixture,/seguimiento_jugador_v1/);
 assert.match(fixture,/allowWrites\(\)/);
 assert.match(fixture,/YEB_COACH_PLAYER_PERSISTENT/);
 assert.match(fixture,/YEB_CP_TEST_S_PLAYER_ID/);
 assert.match(fixture,/body\?\.p_jugador_id===process\.env\.YEB_CP_TEST_S_PLAYER_ID/);
 assert.match(e2e,/r\.id===player/);
 assert.match(e2e,/r\.assignment\?\.equipo_id===team/);
 assert.match(e2e,/dbActiveSeason\(\)\?\.id===season/);
 assert.match(e2e,/activeProfileCoachAssignments\(\)/);
 assert.match(e2e,/info\.skip\(!persistentApproved/);
 const runner=readFileSync(resolve(__dirname,'automation/run.mjs'),'utf8');
 assert.match(runner,/delete childEnv\.YEB_COACH_PLAYER_PERSISTENT/);
});

// R13 R7 closure: prevent a regression to the CP-02 initialization race.
test('COACH-PLAYER-01: CP-02 awaits the assigned roster and checks remote RPC before negative ACL',()=>{
 const e2e=readFileSync(resolve(__dirname,'tests/21-yeb-coach-player.spec.js'),'utf8');
 const cp02=e2e.slice(e2e.indexOf("test('YEB-CP-02"),e2e.indexOf("test('YEB-CP-03"));
 assert.match(cp02,/await expect\(page\.locator\('#coachRosterTabContent \.roster-track-player'\)\.first\(\)/);
 assert.ok(cp02.indexOf('toBeVisible({timeout:30000})')<cp02.indexOf('page.evaluate('));
 assert.match(cp02,/sb\.rpc\('seguimiento_plantilla_v1'/);
 assert.match(cp02,/status:'BASELINE_RPC_FAILED'/);
 assert.match(cp02,/read\.error\?\.code==='42501'/);
 assert.match(cp02,/write\.error\?\.code==='42501'/);
 assert.doesNotMatch(cp02,/YEB_CP_TEST_S_PLAYER_ID|E2E_ENABLE_WRITES/);
});
