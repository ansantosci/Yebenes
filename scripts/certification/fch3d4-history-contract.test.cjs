'use strict';
// Regression for unified admin history: contracts + real client RPC invocation.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const migration=fs.readFileSync(path.join(root,'supabase/migrations/119_fch3d4_historial_administrativo_unificado.sql'),'utf8');
const contract=fs.readFileSync(path.join(root,'supabase/tests/contracts/119_fch3d4_historial_administrativo_contract.sql'),'utf8');
function clientHelpers(stub){
  const start=app.indexOf('async function loadRemoteHistory(');
  const end=app.indexOf('let activeAdminPlayerTab=',start);
  assert.ok(start>=0&&end>start,'No se encuentra el cliente de historial');
  const sandbox={sb:stub,activeProfileForRole:()=>({grantId:'grant-for-club'}),can:()=>true,
    remotePlayerStateLabel:(_p,state)=>state};
  vm.runInNewContext(app.slice(start,end)+'\nthis.getHelpers={loadRemoteHistory,adminHistoryEventView};',sandbox);
  return sandbox.getHelpers;
}
test('historial unificado consulta RPC con grant de perfil y sin SELECT cliente a auditoria',async()=>{
 let called=null;
 const {loadRemoteHistory}=clientHelpers({rpc:async(...args)=>{called=args;return {data:[{tipo:'equipo',anterior:'A',nuevo:'B'}],error:null}}});
 const result=await loadRemoteHistory('ins-test');
 assert.equal(called[0],'obtener_historial_administrativo_jugador_v1');
 assert.equal(called[1].p_inscripcion_id,'ins-test');
 assert.equal(called[1].p_persona_rol_id,'grant-for-club');
 assert.equal(result.length,1);
});
test('cliente rechaza error RPC y respuestas de tipo incorrecto',async()=>{
 const denied=clientHelpers({rpc:async()=>({data:null,error:new Error('Access denied')})});
 await assert.rejects(denied.loadRemoteHistory('i'),/Access denied/);
 const malformed=clientHelpers({rpc:async()=>({data:{unexpected:1},error:null})});
 await assert.rejects(malformed.loadRemoteHistory('i'),/formato esperado/);
});
test('eventos equipo, actividad y estado conservan origen, destino, motivo y actor',()=>{
 const {adminHistoryEventView}=clientHelpers({});
 const team=adminHistoryEventView({tipo:'equipo',anterior:'Equipo A',nuevo:'Equipo B',motivo:'Cambio solicitado',actor:'Operador Club',fecha:'2026-12-28T15:00:00Z'},{});
 assert.equal(team.title,'Cambio de equipo');
 assert.match(team.detail,/Equipo A → Equipo B/);
 assert.match(team.detail,/Cambio solicitado/);
 assert.equal(team.actor,'Operador Club');
 const activity=adminHistoryEventView({tipo:'actividad',anterior:'Inactivo',nuevo:'Activo',motivo:'Reingreso'},{});
 assert.equal(activity.title,'Jugador reactivado');
 const state=adminHistoryEventView({tipo:'estado',anterior:'pendiente_revision_inicial',nuevo:'datos_validados',motivo:'Comprobado'},{});
 assert.match(state.detail,/Comprobado/);
});
test('migracion 119 proyecta estado, equipo, actividad, legado sin duplicados y permisos por perfil',()=>{
 for(const field of ['public.historico_estados_inscripcion','public.asignaciones_jugador_equipo','public.auditoria',
   "a.accion='perf01a_cambiar_equipo'","a.accion='perf01a_cambiar_actividad_jugador'",
   'a.datos_nuevos->>\'asignacion_id\'=aje.id::text','pr.id=p_persona_rol_id',"rc.capacidad_codigo='players.manage'",
   'auth.uid()','SECURITY DEFINER',"SET search_path = ''"]){assert.ok(migration.includes(field),field)}
 assert.match(migration,/REVOKE ALL ON FUNCTION[\s\S]*FROM PUBLIC, anon, authenticated, service_role;/);
 assert.match(migration,/GRANT EXECUTE ON FUNCTION[\s\S]*TO authenticated;/);
 assert.doesNotMatch(migration,/UPDATE public\.|DELETE FROM public\.|INSERT INTO public\./);
 assert.match(contract,/FCH3D4_HISTORY_FUNCTION_MISSING/);
});
test('frontend escapa la informacion del evento antes de pintarla y mantiene representaciones',()=>{
 assert.match(app,/events=hist\.map\(h=>adminHistoryEventView\(h,v\)\)/);
 assert.match(app,/esc\(e\.detail\)/);
 assert.match(app,/esc\(e\.actor\)/);
 assert.match(app,/v\.representationHistory/);
});
test('observaciones es el mensaje de correcciones, no un campo interno independiente',()=>{
 assert.match(app,/\$\('#returnMessage'\)\.value=state==='devuelta_familia'\?\(v\.inscription\?\.observaciones\|\|''\)/);
 assert.match(app,/updateRemoteInscriptionState\(v,'devuelta_familia'/);
 assert.match(app,/p_observaciones:observaciones/);
});
