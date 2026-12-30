'use strict';
// FCH-3E/I5: permanent read-only tests of privacy/guardrails and remote UI.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const app=fs.readFileSync(path.resolve(__dirname,'../app.js'),'utf8');
const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');
const migration=fs.readFileSync(path.resolve(__dirname,'../supabase/migrations/122_fch3e_cambio_tutor_autorrepresentacion.sql'),'utf8');
const sqlContract=fs.readFileSync(path.resolve(__dirname,'../supabase/tests/contracts/122_fch3e_cambio_tutor_autorrepresentacion_contract.sql'),'utf8');
function section(start,end){const a=app.indexOf(start),b=app.indexOf(end,a+start.length);assert.ok(a>=0&&b>a);return app.slice(a,b)}
const code=section('// FCH-3E/I5: the only remote mutation','function openChangeTutor(){');

function setup({role='admin',confirm=true,rpcError=null,refreshError=null}={}){
 const calls=[];
 const player={id:'j1',name:'Jugador de Prueba',birth:'2012-01-03',playerEmail:'',representation:{id:'r-current',representante_persona_id:'p-old'}};
 const tutor={id:'p-new',nombre:'María',primer_apellido:'De la Cruz',segundo_apellido:'Pérez',email_contacto:'tutora@example.com',activo:true,auth_user_id:'auth2',fecha_nacimiento:'1980-03-01'};
 const submit={disabled:false,textContent:'Cambiar tutor',isConnected:true};
 const modal={open:true,close(){this.open=false;calls.push(['close'])},showModal(){this.open=true;calls.push(['open'])}};
 const elements={
   '#changeTutorForm':{querySelector:()=>submit,elements:{legalException:{checked:false,closest:()=>({hidden:false,classList:{add(){}}})}},reset(){}},
   '#changeTutorModal':modal,
   '#tutorUserSelect':{disabled:false,innerHTML:''},
   '#selfRepresentationForm':{reset(){}},
   '#selfRepresentationLegacyFields':{hidden:false,classList:{add(){},remove(){}}},
   '#selfRepresentationRemoteStatus':{hidden:true,classList:{add(){},remove(){}},innerHTML:''},
   '#selfRepresentationSubmit':{hidden:false,classList:{add(){},remove(){}}},
   '#selfRepresentationHint':{textContent:''},
   '#selfRepresentationModal':{showModal(){calls.push(['selfOpen'])}}
 };
 const ctx={Set,Object,Date,Array,console,
   currentRole:role,currentUser:{source:'supabase'},selectedRemotePlayerId:'j1',dbPersons:[tutor],
   can:name=>name==='players.manage'||name==='people.manage',
   activeClubViewId:()=> 'clubView',fichasHistoricalSeason:()=>false,
   fichasDetailFor:id=>id==='j1'?player:null,
   showAppConfirm:async(args)=>{calls.push(['confirm',args]);return confirm},
   showAppMessage:async(...a)=>{calls.push(['message',...a]);},
   refreshAdminAfterWorkflowWrite:async(id)=>{calls.push(['refresh',id]);if(refreshError)throw refreshError;},
   sb:{rpc:async(name,args)=>{calls.push(['rpc',name,args]);return {data:null,error:rpcError}}},
   FormData:class{get(k){return {tutorUserId:'p-new',reason:'Cambio judicial acreditado, expediente 42/26'}[k]||null}},
   $:k=>{assert.ok(k in elements,`Missing element ${k}`);return elements[k]},
   loadSupabasePersons:async()=>{},remotePersonRoleCodes:()=>['tutor'],remotePersonName:p=>[p.nombre,p.primer_apellido,p.segundo_apellido].join(' '),
   isoToday:()=> '2026-12-29',ageOn:()=> 14,fmt:x=>x,
   addYears:()=> '2030-01-03',esc:x=>String(x).replaceAll('<','&lt;').replaceAll('>','&gt;')
 };
 vm.createContext(ctx);vm.runInContext(code,ctx);
 vm.runInContext("remoteTutorChangePlayerId='j1';remoteTutorChangeExpectedId='r-current'",ctx);
 return {ctx,calls,player,submit,tutor,elements};
}

test('FCH3E-I5-01: no remote change without explicit Admin profile',async()=>{
 const x=setup({role:'club'});await x.ctx.submitRemoteChangeTutor(x.elements['#changeTutorForm']);
 assert.equal(x.calls.filter(c=>c[0]==='rpc').length,0);
});
test('FCH3E-I5-02: cancellation cannot send RPC',async()=>{
 const x=setup({confirm:false});await x.ctx.submitRemoteChangeTutor(x.elements['#changeTutorForm']);
 assert.equal(x.calls.filter(c=>c[0]==='rpc').length,0);
 assert.equal(x.calls.filter(c=>c[0]==='refresh').length,0);
 assert.equal(x.submit.disabled,false);
});
test('FCH3E-I5-03: confirmed change sends current representation CAS and refreshes once',async()=>{
 const x=setup();await x.ctx.submitRemoteChangeTutor(x.elements['#changeTutorForm']);
 const r=x.calls.filter(c=>c[0]==='rpc');assert.equal(r.length,1);
 assert.equal(r[0][1],'cambiar_tutor_jugador_v1');
 assert.deepEqual({...r[0][2]},{p_jugador_id:'j1',p_nuevo_tutor_persona_id:'p-new',p_motivo:'Cambio judicial acreditado, expediente 42/26',p_representacion_actual_id:'r-current'});
 assert.equal(x.calls.filter(c=>c[0]==='refresh').length,1);
 assert.ok(x.calls.find(c=>c[0]==='message'&&String(c[1]).includes('Tutor actualizado')));
});
test('FCH3E-I5-04: server refusal cannot present successful mutation',async()=>{
 const x=setup({rpcError:{message:'FCH3E_TUTOR_STALE'}});
 await x.ctx.submitRemoteChangeTutor(x.elements['#changeTutorForm']);
 assert.equal(x.calls.filter(c=>c[0]==='refresh').length,0);
 assert.match(x.calls.find(c=>c[0]==='message')[1],/representación ha cambiado/);
});
test('FCH3E-I5-05: do not claim write failure after successful RPC and refresh error',async()=>{
 const x=setup({refreshError:new Error('Sin conexión')});
 await x.ctx.submitRemoteChangeTutor(x.elements['#changeTutorForm']);
 assert.equal(x.calls.filter(c=>c[0]==='rpc').length,1);
 assert.match(x.calls.find(c=>c[0]==='message')[1],/El tutor se ha cambiado/);
});
test('FCH3E-I5-06: majority-age readiness is informative and avoids auth or role writes',()=>{
 const x=setup();
 let out=x.ctx.remoteAdultReadinessHtml(x.player);
 assert.match(out,/Falta el correo propio/);
 x.player.playerEmail='jugadora@example.com';out=x.ctx.remoteAdultReadinessHtml(x.player);
 assert.match(out,/transición de roles y representación será automática/);
 x.player.representation.excepcion_representacion_adulto=true;
 assert.match(x.ctx.remoteAdultReadinessHtml(x.player),/excepción jurídica/);
 x.ctx.openRemoteSelfRepresentation();
 assert.equal(x.calls.filter(c=>c[0]==='rpc').length,0);
 assert.equal(x.elements['#selfRepresentationSubmit'].hidden,true);
 assert.equal(x.elements['#selfRepresentationLegacyFields'].hidden,true);
});
test('FCH3E-I5-07: remote buttons only for admin and no historical changes',()=>{
 const details=section('async function openRemoteAdminPlayer(id){','function openAdminPlayer(id)');
 assert.match(details,/currentRole==='admin'/);
 assert.match(details,/!historicReadOnly/);
 assert.match(details,/ageOn\(v\.birth\)<18/);
 assert.match(details,/selfRepresentationButton/);
 assert.match(html,/id="selfRepresentationLegacyFields"/);
 assert.match(html,/id="selfRepresentationRemoteStatus"/);
 assert.match(html,/id="selfRepresentationSubmit"/);
 assert.match(app,/if\(currentUser\?\.source==='supabase'\)return submitRemoteChangeTutor/);
 assert.match(app,/if\(currentUser\?\.source==='supabase'\)return;/);
});
test('FCH3E-I5-08: server contract enforces legal age, current tutor CAS, no same-day overlap and private credentials',()=>{
 for(const token of [
  "private.has_role('administrador')",'v_old_id IS DISTINCT FROM p_representacion_actual_id',
  'FOR UPDATE OF j','FOR UPDATE;',"v_birth+INTERVAL '18 years'",
  "MESSAGE='FCH3E_TUTOR_ADULT_MANUAL_REVIEW'",'v_old_desde>=v_today',
  'r.fecha_hasta>=v_today','fecha_hasta=v_today-1','motivo_fin=\'Cambio de tutor\'',
  'p.auth_user_id IS NOT NULL',"rol.codigo='tutor'",'private.persona_role_is_active',
  "d.tipo IN ('dni','nie')",'public.auditoria','public.notificaciones_salida',
  'representacion_anterior_id uuid','SET search_path=\'\'',
  'GRANT EXECUTE ON FUNCTION public.cambiar_tutor_jugador_v1(uuid,uuid,text,uuid)'
 ])assert.ok(migration.includes(token),`I5 SQL missing ${token}`);
 assert.doesNotMatch(migration,/INSERT INTO (?:public\.)?(?:personas|persona_roles|jugadores|inscripciones|auth\.users)/i);
 assert.doesNotMatch(migration,/UPDATE public\.(?:personas|persona_roles|jugadores|inscripciones)/i);
 assert.match(sqlContract,/SET TRANSACTION READ ONLY/);
 assert.match(sqlContract,/CONTRACT_122/);
 assert.match(sqlContract,/CONTRACT_122_NO_AUTH_ACCEPTED/);
 assert.doesNotMatch(code,/\.rpc\('procesar_mayorias_edad'/);
 assert.doesNotMatch(code,/\.rpc\('procesar_preparacion_mayoria_edad'/);
});
