'use strict';
// FCH-3E/I6: permanent, zero-write contracts for operational state changes.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const migration=fs.readFileSync(path.join(root,'supabase/migrations/123_fch3e_motivo_obligatorio_actividad.sql'),'utf8');
const contract=fs.readFileSync(path.join(root,'supabase/tests/contracts/123_fch3e_motivo_obligatorio_actividad_contract.sql'),'utf8');
function section(from,to){const a=app.indexOf(from),b=app.indexOf(to,a+from.length);assert.ok(a>=0&&b>a,`${from} -> ${to}`);return app.slice(a,b)}
const source=section('const remoteActivityChangesInFlight=new Set();','function playerEmailIsRequired(');
const coach=section('function coachAlignmentState(v){','async function coachRosterWithPortraits(');
const button={disabled:false,isConnected:true,textContent:'Marcar como inactivo'};
function setup({active=true,prompt='Baja solicitada por el club',confirm=true,role='club',origin='supabase',rpcError=null,refreshError=null,revision=3}={}){
 const calls=[],player={id:'j1',name:'Ana De la Cruz',active,playerRevision:revision},profile={grantId:'grant-123'};
 const element={...button,textContent:active?'Marcar como inactivo':'Reactivar jugador'};
 const sandbox={Set,Object,Date,Array,console,crypto:{randomUUID:()=> 'fresh-key'},
   currentRole:role,currentUser:{source:origin},selectedRemotePlayerId:'j1',
   fichasDetailFor:id=>id==='j1'?player:null,
   activeProfileForRole:()=>profile,can:code=>code==='players.manage',
   activeClubViewId:()=> 'clubView',fichasHistoricalSeason:()=> false,
   clubLoadContextKey:()=> 'club|season|profile',
   showAppPrompt:async(...a)=>{calls.push(['prompt',...a]);return prompt},
   showAppConfirm:async(...a)=>{calls.push(['confirm',...a]);return confirm},
   showAppMessage:async(...a)=>{calls.push(['message',...a]);},
   sb:{rpc:async(name,args)=>{calls.push(['rpc',name,args]);return {data:{cambiado:true},error:rpcError}}},
   invalidateRosterRead:()=>calls.push(['invalidate_roster']),
   invalidateFichasRead:()=>calls.push(['invalidate_fichas']),
   refreshAdminAfterWorkflowWrite:async(id)=>{calls.push(['refresh',id]);if(refreshError)throw refreshError;},
   perf01aConflictMessage:e=>String(e?.message||e),
   $:selector=>{assert.equal(selector,'#togglePlayerActive');return element;}
 };
 vm.createContext(sandbox);vm.runInContext(source,sandbox);
 return {sandbox,calls,player,profile,element};
}
function records(x,label){return x.calls.filter(c=>c[0]===label)}

test('FCH3E-I6-01: cancellation on reason prompt performs no write and unlocks',async()=>{
 const x=setup({prompt:null});await x.sandbox.toggleRemotePlayerActive();
 assert.equal(records(x,'prompt').length,1);assert.equal(records(x,'rpc').length,0);
 assert.equal(x.element.disabled,false);assert.equal(x.element.textContent,'Marcar como inactivo');
});
test('FCH3E-I6-02: short reason is rejected before confirmation and RPC',async()=>{
 const x=setup({prompt:'Sin motivo'});await x.sandbox.toggleRemotePlayerActive();
 assert.equal(records(x,'confirm').length,0);assert.equal(records(x,'rpc').length,0);
 assert.match(records(x,'message')[0][1],/12 y 500/);
});
test('FCH3E-I6-03: cancellation of the second confirmation never writes',async()=>{
 const x=setup({confirm:false});await x.sandbox.toggleRemotePlayerActive();
 assert.equal(records(x,'confirm').length,1);assert.match(records(x,'confirm')[0][1].message,/Motivo:/);
 assert.equal(records(x,'rpc').length,0);assert.equal(x.element.disabled,false);
});
test('FCH3E-I6-04: confirmed deactivation sends exact canonical CAS, key, reason; refresh and audit notice',async()=>{
 const x=setup({prompt:'Baja por traslado temporal a otro club'});await x.sandbox.toggleRemotePlayerActive();
 const rpc=records(x,'rpc');assert.equal(rpc.length,1);
 assert.equal(rpc[0][1],'perf01a_cambiar_actividad_jugador_autorizado_v2');
 assert.deepEqual({...rpc[0][2]},{p_jugador_id:'j1',p_activo_nuevo:false,p_revision_esperada:3,p_persona_rol_id:'grant-123',p_idempotency_key:'fresh-key',p_motivo:'Baja por traslado temporal a otro club'});
 assert.equal(records(x,'invalidate_roster').length,1);assert.equal(records(x,'invalidate_fichas').length,1);
 assert.equal(records(x,'refresh').length,1);assert.equal(records(x,'message').at(-1)[2].tone,'success');
 assert.equal(x.element.disabled,false);
});
test('FCH3E-I6-05: reactivation does not imply medical or federation approval',async()=>{
 const x=setup({active:false,prompt:'Regresa a los entrenamientos del club'});await x.sandbox.toggleRemotePlayerActive();
 assert.equal(records(x,'rpc')[0][2].p_activo_nuevo,true);
 assert.match(records(x,'confirm')[0][1].message,/NO confirma que el jugador sea alineable/);
 assert.match(records(x,'message').at(-1)[1],/Comprueba por separado ficha federativa y reconocimiento médico/);
});
test('FCH3E-I6-06: rejected RPC never reports success and does not invalidate caches',async()=>{
 const x=setup({rpcError:{message:'PERF01A_REVISION_CONFLICT'}});await x.sandbox.toggleRemotePlayerActive();
 assert.equal(records(x,'invalidate_roster').length,0);assert.equal(records(x,'refresh').length,0);
 assert.equal(records(x,'message').at(-1)[2].tone,'warning');assert.equal(x.element.disabled,false);
});
test('FCH3E-I6-07: successful write plus refresh failure reports saved, not failed write',async()=>{
 const x=setup({refreshError:new Error('Network failed')});await x.sandbox.toggleRemotePlayerActive();
 assert.equal(records(x,'rpc').length,1);assert.equal(records(x,'invalidate_fichas').length,1);
 assert.match(records(x,'message').at(-1)[1],/La operación se ha guardado/);
});
test('FCH3E-I6-08: session/profile/selection change during dialogs blocks mutation',async()=>{
 const x=setup();x.sandbox.showAppConfirm=async()=>{x.sandbox.selectedRemotePlayerId='j2';return true;};
 await x.sandbox.toggleRemotePlayerActive();assert.equal(records(x,'rpc').length,0);
 assert.equal(records(x,'message').at(-1)[2].tone,'warning');
});
test('FCH3E-I6-09: concurrent click while prompt open does not open second prompt',async()=>{
 const x=setup();let resume;
 x.sandbox.showAppPrompt=()=>{x.calls.push(['prompt']);return new Promise(resolve=>{resume=resolve;});};
 const first=x.sandbox.toggleRemotePlayerActive();await x.sandbox.toggleRemotePlayerActive();
 assert.equal(records(x,'prompt').length,1);resume(null);await first;
 assert.equal(x.element.disabled,false);assert.equal(records(x,'rpc').length,0);
});
test('FCH3E-I6-10: historical view and coach cannot mutate activity',async()=>{
 const x=setup({role:'coach'});x.sandbox.can=()=>false;
 await x.sandbox.toggleRemotePlayerActive();assert.equal(records(x,'prompt').length,0);
 const y=setup();y.sandbox.fichasHistoricalSeason=()=>true;
 await y.sandbox.toggleRemotePlayerActive();assert.equal(records(y,'prompt').length,0);
});
test('FCH3E-I6-11: coach never marks inactive rows eligible even if snapshots stale',()=>{
 const sandbox={};vm.createContext(sandbox);vm.runInContext(coach,sandbox);
 assert.equal(sandbox.coachAlignmentState({active:false,fichaTramitada:true,reconocimientoVigente:true}).alineable,false);
 assert.equal(sandbox.coachAlignmentState({active:true,fichaTramitada:true,reconocimientoVigente:true}).alineable,true);
 assert.equal(sandbox.coachAlignmentState({active:true,fichaTramitada:true,reconocimientoVigente:false}).alineable,false);
});
test('FCH3E-I6-12: SQL enforces reason for both directions without bypassing canonical security/audit',()=>{
 for(const token of ['CREATE OR REPLACE FUNCTION public.perf01a_cambiar_actividad_jugador_autorizado_v2',
  'p_motivo IS NULL','char_length','btrim(p_motivo)','BETWEEN 12 AND 500',
  'FCH3E_ACTIVITY_REASON_REQUIRED','perf01a_cambiar_actividad_jugador_v1',
  'p_revision_esperada','p_idempotency_key','SECURITY DEFINER',"SET search_path=''",'GRANT EXECUTE ON FUNCTION'])assert.ok(migration.includes(token),token);
 assert.doesNotMatch(migration,/UPDATE public\.(jugadores|inscripciones|personas)/i);
 assert.match(contract,/BEGIN TRANSACTION READ ONLY/);assert.match(contract,/CONTRACT_123/);
 assert.match(app,/FCH3E_ACTIVITY_REASON_REQUIRED/);
 assert.match(html,/Una reactivación no confirma que el jugador sea alineable/);
 assert.match(app,/recordAudit\(next\?'Jugador reactivado':'Jugador marcado inactivo',p\.id,note\)/);
});
