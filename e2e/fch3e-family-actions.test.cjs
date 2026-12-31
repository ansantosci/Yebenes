'use strict';
// FCH-3E/I7: cumulative, fully local, no database writes or network.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const base=path.resolve(__dirname,'..');
const app=fs.readFileSync(path.join(base,'app.js'),'utf8');
const css=fs.readFileSync(path.join(base,'styles.css'),'utf8');
const source=(first,last)=>{
 const a=app.indexOf(first);assert.ok(a>=0,first);
 const b=app.indexOf(last,a+first.length);assert.ok(b>a,last);
 return app.slice(a,b);
};
const attentionSrc=source('function familyAttentionFor(p){','// FCH-3E/I4: an existing identity');
const docSrc=source('function federationUploadForm(','function renderDocumentManagerPlayer(');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fakePlayer(id,reqs=[],state='datos_validados'){
 return {id,personId:'pers-'+id,name:'Jugador '+id,birth:'2015-03-01',playerEmail:'',childDocumentNumber:'',inscription:state?{id:'ins-'+id,estado:state,observaciones:'Revisar el nombre completo'}:null,requirements:reqs};
}
function sandbox({role='family',players=[],consents=[],renew=false}={}){
 const banner={classList:{hidden:false,add(k){this[k]=true},remove(k){this[k]=false}},innerHTML:'',querySelectorAll:()=>[]};
 const api={console,Set,Array,Map,Object,Date,Number,CSS:{escape:String},
   remoteFamilyPlayers:players,currentRole:role,
   familyCoachConsentsFor:pid=>consents.filter(x=>x.personId===pid),
   ageOn:()=>11,isoToday:()=> '2026-12-29',dayDiff:()=>200,addYears:()=> '2040-01-01',
   canRenewRemoteInscription:()=>renew,esc,
   $:selector=>selector==='#familyActionBanner'?banner:null,
   ensureFamilySelectedPlayerContext:()=> 'family-key',
   sessionStorage:{setItem(){}},
   document:{querySelector:()=>null},
   familySelectedPlayerId:players[0]?.id||''
 };
 vm.createContext(api);vm.runInContext(attentionSrc,api);
 return {api,banner};
}
const req=(id,estado,motivo)=>({id,nombre:`Documento ${id}`,estado,requiere_archivo:true,
 motivo_rechazo:motivo,motivo_nueva_version:motivo});
test('FCH3E-I7-01: returned club correction + every rejected/replacement requirement, not merely first issue',()=>{
 const p=fakePlayer('p1',[req('a','rechazado','Falta firma'),req('b','nueva_version_solicitada','Nueva fotografía'),req('c','aportado',''),req('d','validado','')],'devuelta_familia');
 const {api}=sandbox({players:[p]});const actions=api.familyAttentionFor(p);
 assert.equal(actions.filter(a=>a.kind==='club_correction').length,1);
 assert.equal(actions.filter(a=>a.kind==='fed_requirement').length,2);
 assert.deepEqual(Array.from(actions.filter(a=>a.kind==='fed_requirement').map(a=>a.requirementId)),['a','b']);
 assert.ok(actions.every(a=>a.tab==='summary'||a.tab==='docs'||a.tab==='data'));
 assert.match(actions.find(a=>a.requirementId==='a').detail,/Falta firma/);
 assert.match(actions.find(a=>a.requirementId==='b').detail,/Nueva fotografía/);
});
test('FCH3E-I7-02: multiple children and same-kind requirements remain separate in the global queue',()=>{
 const a=fakePlayer('p1',[req('a','rechazado','Repetir')]);
 const b=fakePlayer('p2',[req('b','rechazado','Repetir')]);
 const {api,banner}=sandbox({players:[a,b]});api.renderFamilyActionBanner();
 assert.match(banner.innerHTML,/data-player="p1"/);
 assert.match(banner.innerHTML,/data-player="p2"/);
 assert.match(banner.innerHTML,/data-requirement="a"/);
 assert.match(banner.innerHTML,/data-requirement="b"/);
 assert.match(banner.innerHTML,/2 acciones pendientes/);
});
test('FCH3E-I7-03: cancellation stops returned-doc prompts without changing the model',()=>{
 const p=fakePlayer('p1',[req('a','rechazado','')],'cancelada');
 const {api}=sandbox({players:[p]});assert.equal(api.familyAttentionFor(p).filter(x=>x.kind==='fed_requirement').length,0);
 assert.equal(p.requirements[0].estado,'rechazado');
});
test('FCH3E-I7-04: pending, uploaded and validated items are NOT incorrectly called family subsanations',()=>{
 const p=fakePlayer('p1',[req('a','pendiente',''),req('b','aportado',''),req('c','validado',''),req('d','declarado_realizado','')]);
 const {api}=sandbox({players:[p]});assert.equal(api.familyAttentionFor(p).filter(x=>x.kind==='fed_requirement').length,0);
});
test('FCH3E-I7-05: supported annual renewal produces a navigable read-only reminder',()=>{
 const p=fakePlayer('p1',[],null);
 const x=sandbox({players:[p],renew:true});assert.equal(x.api.familyAttentionFor(p).find(x=>x.kind==='renewal').tab,'summary');
 const y=sandbox({players:[p],renew:false});assert.equal(y.api.familyAttentionFor(p).length,0);
});
test('FCH3E-I7-06: original email, minor-coach consent and DNI checks are preserved and coalesced',()=>{
 const p=fakePlayer('p1');
 const {api,banner}=sandbox({players:[p],consents:[{personId:p.personId,estado:'pendiente_email'},{personId:p.personId,estado:'pendiente'}]});
 const a=api.familyAttentionFor(p);
 assert.equal(a.filter(x=>x.kind==='email').length,1);
 assert.equal(a.filter(x=>x.kind==='consent').length,1);
 api.renderFamilyActionBanner();assert.match(banner.innerHTML,/correo propio/);
 assert.match(banner.innerHTML,/Autorización de entrenador/);
});
test('FCH3E-I7-07: player self-view is supported, admin/coach queue stays hidden',()=>{
 const p=fakePlayer('p1',[req('a','rechazado','')]);
 const adult=sandbox({role:'player',players:[p]});adult.api.renderFamilyActionBanner();assert.equal(adult.banner.classList.hidden,false);
 const coach=sandbox({role:'coach',players:[p]});coach.api.renderFamilyActionBanner();assert.equal(coach.banner.classList.hidden,true);
});
test('FCH3E-I7-08: server-controlled rejection reason is HTML-escaped in action banner',()=>{
 const p=fakePlayer('p1',[req('a','rechazado','<img src=x onerror=alert(1)>')]);
 const x=sandbox({players:[p]});x.api.renderFamilyActionBanner();
 assert.doesNotMatch(x.banner.innerHTML,/<img /);
 assert.match(x.banner.innerHTML,/&lt;img/);
});
test('FCH3E-I7-09: exact requirement has focus anchor and existing document manager target',()=>{
 const p=fakePlayer('p1',[req('a','rechazado','Motivo')]);
 const ctx={esc,identitySubtypeLabel:()=>'',federationReqState:()=>['returned','Rechazado'],
  currentFedDoc:()=>null,federationUploadForm:()=>'<div>Subir</div>'};
 vm.createContext(ctx);vm.runInContext(docSrc,ctx);
 const html=ctx.documentRequirementHtml(p,p.requirements[0],'family');
 assert.match(html,/data-document-requirement="a" tabindex="-1"/);
 assert.match(attentionSrc,/await openDocumentManager\(playerId\)/);
 assert.match(attentionSrc,/target\.focus\(\{preventScroll:true\}\)/);
 assert.match(css,/federation-requirement\.family-requirement-target/);
});
test('FCH3E-I7-10: adult editor composes ModalUI and retains confirmation/correction RPCs',()=>{
 const body=source('async function openSelfPlayerEdit(id){','async function openRemoteFamilyEdit(id){');
 assert.match(body,/ModalUI\.mount\(dlg/);
 assert.match(body,/ModalUI\.open\(dlg\)/);
 assert.match(body,/ModalUI\.close\(dlg\)/);
 assert.doesNotMatch(body,/dlg\.innerHTML=`<form/);
 assert.match(body,/responder_correcciones_jugador/);
 assert.match(body,/actualizar_jugador_autorrepresentado/);
 assert.match(body,/remotePlayerIdentityParts\(p\)/);
 assert.match(body,/submit\.disabled=true/);
});
test('FCH3E-I7-11: names, secrets and money are absent from coach-facing family action queue',()=>{
 assert.doesNotMatch(attentionSrc,/\bselect\(|\bsb\.rpc\(|\bstorage\.from\(/);
 assert.match(attentionSrc,/\['family','player'\]\.includes\(currentRole\)/);
 assert.doesNotMatch(attentionSrc,/\bfinancial\b|\bmedicalResult\b/);
});
test('FCH3E-I7-12: cache-busting references track version.json without a stale hard-coded version',()=>{
 const info=JSON.parse(fs.readFileSync(path.join(base,'version.json'),'utf8'));
 assert.match(info.version,/^\d+\.\d+\.\d+$/);
 for(const name of ['app.js','index.html','sw.js']){
  const content=fs.readFileSync(path.join(base,name),'utf8');
  assert.ok(content.includes(info.version),`${name} must use ${info.version}`);
 }
 const index=fs.readFileSync(path.join(base,'index.html'),'utf8');
 for(const resource of ['app.js','styles.css','config.js']){
  assert.ok(index.includes(`${resource}?v=${info.version}`),`Missing cache-bust for ${resource}`);
 }
});
