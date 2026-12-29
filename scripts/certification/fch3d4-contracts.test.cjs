'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const src=fs.readFileSync(path.join(root,'app.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const sql=fs.readFileSync(path.join(root,'supabase/migrations/118_fch3d4_admin_state_activity_facades.sql'),'utf8');
test('all six existing selectable statuses stay in the application',()=>{
 const states=['pendiente_revision_inicial','devuelta_familia','datos_validados','documentacion_validada','lista_para_federar','ficha_tramitada'];
 for(const state of states){assert.match(html,new RegExp(`value="${state}"`));assert.ok(sql.includes(`'${state}'`));}
 assert.doesNotMatch(html,/<option value="cancelada">/);
});
test('no browser-native messages remain; shared modal supports queued info and reason',()=>{
 assert.doesNotMatch(src,/(?:\bwindow\.)?\balert\s*\(/);
 assert.doesNotMatch(src,/(?:\bwindow\.)?\bconfirm\s*\(/);
 assert.doesNotMatch(src,/(?:\bwindow\.)?\bprompt\s*\(/);
 assert.match(src,/function showAppConfirmImmediate\(/);
 assert.match(src,/appDialogQueue/);
 assert.match(src,/function showAppPrompt\(/);
 assert.match(html,/id="appConfirmModal"/);
 assert.match(html,/id="appConfirmInput"/);
});
test('remote player writes use RPC facades and view revisions, not direct UPDATE',()=>{
 const state=src.slice(src.indexOf('async function updateRemoteInscriptionState('),src.indexOf('async function loadRemoteHistory('));
 assert.match(state,/perf01a_cambiar_estado_inscripcion_autorizado_v2/);
 assert.match(state,/ins\.perf01a_revision/);
 assert.doesNotMatch(state,/\.from\('inscripciones'\)\.update\(/);
 const activity=src.slice(src.indexOf('async function toggleRemotePlayerActive('),src.indexOf('function playerEmailIsRequired('));
 assert.match(activity,/perf01a_cambiar_actividad_jugador_autorizado_v2/);
 assert.match(activity,/v\.playerRevision/);
 assert.doesNotMatch(activity,/\.from\('jugadores'\)\.update\(/);
});
test('server validates active granted capacity, CAS, idempotency, mandatory documents, team and economy',()=>{
 for(const s of ['players.manage','persona_role_is_active','FOR UPDATE','PERF01A_REVISION_CONFLICT',
 'cambiar_estado_admin','DOCUMENTATION_NOT_VALIDATED','situacion_economica_inscripcion','asignaciones_jugador_equipo',
 'solicitar_correcciones_inscripcion','perf01a_cambiar_estado_inscripcion_v1','perf01a_cambiar_actividad_jugador_v1',
 'historico_estados_inscripcion','public.auditoria'])assert.ok(sql.includes(s),s);
 assert.ok(!sql.includes('v_rrmm_ok'),'RRMM not a federation gate');
});
test('old v1 remains inaccessible to authenticated; no CI workflow added',()=>{
 assert.match(sql,/has_function_privilege\('authenticated','public\.perf01a_cambiar_estado_inscripcion_v1/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION public\.perf01a_cambiar_estado_inscripcion_autorizado_v2/);
 assert.match(sql,/GRANT EXECUTE ON FUNCTION public\.perf01a_cambiar_actividad_jugador_autorizado_v2/);
});
