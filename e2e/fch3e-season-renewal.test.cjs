'use strict';
// FCH-3E/I4: persistent contracts. No backend writes, new workflow, or test data seeding.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const app=fs.readFileSync(path.resolve(__dirname,'../app.js'),'utf8');
const migration=fs.readFileSync(path.resolve(__dirname,'../supabase/migrations/121_fch3e_renovacion_inscripcion_temporada.sql'),'utf8');
const contract=fs.readFileSync(path.resolve(__dirname,'../supabase/tests/contracts/121_fch3e_renovacion_inscripcion_temporada_contract.sql'),'utf8');
function section(from,to){const a=app.indexOf(from),b=app.indexOf(to,a+from.length);assert.ok(a>=0&&b>a,`${from} -> ${to}`);return app.slice(a,b)}
const source=section('function canRenewRemoteInscription(p){','function familyPlayerTabbedCard(p){');
function setup({role='family',age=12,season='activa',confirm=true,rpcResult=[{creada:true}],rpcError=null}={}){
 const calls=[];
 const sb={rpc:async(name,args)=>{calls.push(['rpc',name,args]);return {data:rpcResult,error:rpcError}}};
 const player={id:'j1',name:'Niña De la Cruz',birth:'2014-01-01',active:true,inscription:null};
 const sandbox={Set,Object,Date,Array,console,sb,currentRole:role,
  currentUser:{source:'supabase',personId:'p1'},dbActiveSeason:()=>({id:'s2',name:'2027/2028',status:season}),
  ageOn:()=>age,madridToday:()=> '2026-12-29',esc:x=>String(x),remoteFamilyPlayers:[player],document:{querySelectorAll:()=>[]},
  showAppConfirm:async()=>{calls.push(['confirm']);return confirm},
  showAppMessage:async(...args)=>{calls.push(['message',...args])},
  renderRemoteFamily:async()=>{calls.push(['refresh'])}
 };
 vm.createContext(sandbox);vm.runInContext(source,sandbox);
 return {sandbox,player,calls};
}

test('FCH3E-I4-01: no-inscription CTA only for current season, valid role/age and active player',()=>{
 let x=setup();assert.equal(x.sandbox.canRenewRemoteInscription(x.player),true);
 assert.match(x.sandbox.remoteFamilyRenewalCard(x.player),/class="primary small renew-remote-inscription"/);
 x.player.inscription={id:'i2'};assert.equal(x.sandbox.canRenewRemoteInscription(x.player),false);
 x=setup({role:'family',age:18});assert.equal(x.sandbox.canRenewRemoteInscription(x.player),false);
 x=setup({role:'player',age:18});assert.equal(x.sandbox.canRenewRemoteInscription(x.player),true);
 x=setup({role:'player',age:12});assert.equal(x.sandbox.canRenewRemoteInscription(x.player),false);
 x=setup({season:'planificacion'});assert.equal(x.sandbox.canRenewRemoteInscription(x.player),false);
 x=setup();x.player.active=false;assert.equal(x.sandbox.canRenewRemoteInscription(x.player),false);
 x=setup();x.sandbox.currentUser.source='local';assert.equal(x.sandbox.canRenewRemoteInscription(x.player),false);
});
test('FCH3E-I4-02: cancellation never calls mutation',async()=>{
 const x=setup({confirm:false});await x.sandbox.renewRemoteInscription('j1');
 assert.equal(x.calls.filter(c=>c[0]==='rpc').length,0);
 assert.equal(x.calls.filter(c=>c[0]==='confirm').length,1);
});
test('FCH3E-I4-03: authenticated renewal RPC sends only player and season IDs; refresh on success',async()=>{
 const x=setup();await x.sandbox.renewRemoteInscription('j1');
 const rpc=x.calls.find(c=>c[0]==='rpc');assert.ok(rpc);assert.equal(rpc[1],'renovar_inscripcion_jugador_v1');
 assert.deepEqual({...rpc[2]},{p_jugador_id:'j1',p_temporada_id:'s2'});
 assert.equal(x.calls.filter(c=>c[0]==='refresh').length,1);
 assert.match(x.calls.find(c=>c[0]==='message')[1],/pendiente de revisión/);
});
test('FCH3E-I4-04: server errors do not render success and do not write fallback',async()=>{
 const x=setup({rpcError:{message:'FCH3E_RENEWAL_TUTOR_UNAUTHORIZED'}});
 await x.sandbox.renewRemoteInscription('j1');
 assert.equal(x.calls.filter(c=>c[0]==='refresh').length,0);
 assert.match(x.calls.find(c=>c[0]==='message')[1],/representación legal vigente/);
});
test('FCH3E-I4-05: existing inscription is reported as existing, without claiming new',async()=>{
 const x=setup({rpcResult:[{creada:false}]});await x.sandbox.renewRemoteInscription('j1');
 assert.match(x.calls.find(c=>c[0]==='message')[1],/ya existía/);
});
test('FCH3E-I4-06: season identity and existing-player safeguards are in backend, not only UI',()=>{
 for(const token of [
  "t.estado='activa'","FOR UPDATE OF j",'v_player_active IS NOT TRUE',
  "rol.codigo='jugador'","rol.codigo='tutor'",'tutor.auth_user_id=v_actor',
  'r.jugador_id=p_jugador_id','private.persona_role_is_active',
  'v_birth + INTERVAL \'18 years\'',
  "v_old_state='cancelada'",'RETURN QUERY SELECT v_ins_id,false',
  'reglas_categoria_temporada','public.documentos_identidad',
  'representacion_usada_id','public.historico_estados_inscripcion',
  'public.auditoria','SECURITY DEFINER',"SET search_path=''",
  'GRANT EXECUTE ON FUNCTION public.renovar_inscripcion_jugador_v1(uuid,uuid)'
 ])assert.ok(migration.includes(token),`Missing safeguard: ${token}`);
 assert.doesNotMatch(migration,/INSERT INTO public\.(personas|jugadores|representaciones_jugador)\s*\(/i);
 assert.doesNotMatch(migration,/UPDATE public\.(personas|jugadores|inscripciones)\s+/i);
 assert.match(migration,/INSERT INTO public\.inscripciones\(/);
 assert.match(contract,/SET TRANSACTION READ ONLY/);
 assert.match(contract,/CONTRACT_121/);
});
test('FCH3E-I4-07: existing family rendering and binder reuse the central renewal flow',()=>{
 const card=section('function familyPlayerTabbedCard(p){','function familyCardTabSnapshot(');
 const painter=section('function paintRemoteFamily(){','async function renderRemoteFamily(options={}){');
 assert.match(card,/if\(!i\)return remoteFamilyRenewalCard\(p\)/);
 assert.match(painter,/\.renew-remote-inscription/);
 assert.match(painter,/renewRemoteInscription\(b\.dataset\.id\)/);
 assert.doesNotMatch(source,/registrar_menor|crear_inscripcion_jugador_adulto/);
});
