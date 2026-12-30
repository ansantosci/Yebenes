'use strict';
// FCH-3E/I1: cumulative local contracts, without HTTP writes or TEST-S mutations.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const app=fs.readFileSync(path.resolve(__dirname,'../app.js'),'utf8');
const part=(first,last)=>{
  const a=app.indexOf(first);
  assert.ok(a>=0,`Missing ${first}`);
  const b=app.indexOf(last,a+first.length);
  assert.ok(b>a,`Missing ${last}`);
  return app.slice(a,b);
};
function context(script,extra={}){
  const sandbox={Date,Intl,Object,Map,Set,Number,Array,...extra};
  vm.createContext(sandbox);
  vm.runInContext(script,sandbox);
  return sandbox;
}
const timeSource=part('function madridToday(','async function loadRemoteFamilyData()');
const medicalSource=part('function remoteMedicalEvaluation(','function remoteFederationReadiness(');
const personalSource=part('function remoteDataValidated(','function moneyEUR(value)');
const evaluation=context(medicalSource,{
  madridToday:()=> '2026-12-29',
  appointmentIsPast:()=>false,
  medicalState:({expiry},today)=>({key:expiry===today?'soon':'ok',label:'En vigor',days:1})
});
const record=(fecha_reconocimiento,resultado,fecha_valido_hasta='2027-07-01')=>({fecha_reconocimiento,resultado,fecha_valido_hasta});

test('FCH3E-01: Madrid DATE changes correctly at midnight and across CET/CEST',()=>{
  const clock=context(timeSource);
  assert.equal(clock.madridToday(new Date('2026-12-29T22:59:59Z')),'2026-12-29');
  assert.equal(clock.madridToday(new Date('2026-12-29T23:00:00Z')),'2026-12-30');
  assert.equal(clock.madridToday(new Date('2026-03-29T21:59:59Z')),'2026-03-29');
  assert.equal(clock.madridToday(new Date('2026-03-29T22:00:00Z')),'2026-03-30');
});
test('FCH3E-02: team assignment uses timestamp instants with [start,end), not YYYY-MM-DD lexicographic comparison',()=>{
  const clock=context(timeSource);
  const rows=[
    {inscripcion_id:'i1',equipo_id:'OLD',fecha_desde:'2026-08-01T10:00:00+02:00',fecha_hasta:'2026-12-29T14:00:00+01:00'},
    {inscripcion_id:'i1',equipo_id:'NEW',fecha_desde:'2026-12-29T14:00:00+01:00',fecha_hasta:null},
    {inscripcion_id:'other',equipo_id:'OTHER',fecha_desde:'2020-01-01T00:00:00Z',fecha_hasta:null}
  ];
  const at=t=>clock.remoteEffectiveAssignment(rows,'i1',Date.parse(t))?.equipo_id||null;
  assert.equal(at('2026-12-29T12:59:59Z'),'OLD');
  assert.equal(at('2026-12-29T13:00:00Z'),'NEW');
  assert.equal(at('2026-12-29T13:00:01Z'),'NEW');
  assert.equal(clock.remoteEffectiveAssignment(rows,'nope',Date.now()),null);
  assert.equal(clock.remoteEffectiveAssignment([{inscripcion_id:'i1',fecha_desde:'bad-date',fecha_hasta:null}], 'i1',Date.now()),null);
});
test('FCH3E-03: latest confirmed result rules: negative, correction, contradiction, expiry and pending',()=>{
  const calc=rows=>evaluation.remoteMedicalEvaluation({medicals:rows});
  assert.equal(calc([record('2026-12-01','superado')]).apto,true);
  assert.equal(calc([record('2026-12-01','superado'),record('2026-12-15','no_superado')]).apto,false);
  assert.equal(calc([record('2026-12-01','no_superado'),record('2026-12-16','superado')]).apto,true);
  assert.equal(calc([record('2026-12-16','superado'),record('2026-12-16','no_superado')]).apto,false);
  assert.equal(calc([record('2026-12-01','superado'),record('2026-12-20',null)]).apto,true);
  assert.equal(calc([record('2026-12-01','superado','2026-12-28')]).apto,false);
  assert.equal(calc([record('2026-12-30','no_superado'),record('2026-12-01','superado')]).apto,true);
  assert.equal(calc([record('2026-12-01',null)]).key,'awaiting_result');
  assert.equal(calc([]).key,'missing');
  assert.equal(calc([record('2026-12-01','superado')]).effectiveExpiry,'2027-07-01');
});
test('FCH3E-04: personal data cannot show validated before actual administrative validation',()=>{
  const c=context(personalSource);
  const s=state=>c.remotePersonalDataStatus({inscription:{estado:state}});
  assert.match(s('pendiente_revision_inicial').label,/Pendientes de validar/);
  assert.match(s('devuelta_familia').label,/Correcciones solicitadas/);
  assert.match(s('datos_validados').label,/Validados por el club/);
  assert.match(s('ficha_tramitada').label,/Validados por el club/);
  assert.match(s('cancelada').label,/Cancelada/);
  assert.match(c.remotePersonalDataStatus({}).label,/Pendientes de validar/);
  assert.doesNotMatch(part('function familyPlayerTabbedCard(','function familyCardTabSnapshot('),/<span>Datos personales<\/span><strong>✓<\/strong>/);
  assert.doesNotMatch(app, /\$\('#adminPlayerData'\)\.textContent='Completo'/);
});

// A minimal query-chain doubles fixture; all reads use the same accessible family scope.
function familyContext({medical=[],medicalError=null,identityError=null,person={}}={}){
  const responses={
    representaciones_jugador:{data:[{jugador_id:'j1'}],error:null},
    jugadores:{data:[{id:'j1',persona_id:'p1',activo:true}],error:null},
    personas:{data:[{id:'p1',nombre:'Niña',primer_apellido:'De la Cruz',segundo_apellido:'García',fecha_nacimiento:'2015-03-01',...person}],error:null},
    documentos_identidad:{data:[],error:identityError},
    reconocimientos_medicos:{data:medical.map(row=>({jugador_id:'j1',...row})),error:medicalError},
    citas_reconocimiento_medico:{data:[],error:null}
  };
  const reads=[];
  const sb={from(table){
    reads.push(table);
    if(!responses[table])throw new Error('Unexpected mocked table '+table);
    const q={select:()=>q,eq:()=>q,in:()=>q,order:()=>q,
      then(resolve,reject){return Promise.resolve(responses[table]).then(resolve,reject)}};
    return q;
  }};
  const source='let remoteFamilyPlayers=[];\n'+timeSource+part('async function loadRemoteFamilyData(){','function remoteStateMeta(');
  return {sandbox:context(source,{
    sb,currentUser:{personId:'tutor1'},currentRole:'family',
    dbActiveSeason:()=>null,dbTeams:[],dbCategoryName:()=> '—',ageOn:()=>11,
  }),reads};
}
test('FCH3E-05: an empty medical query is a valid empty result; negative clinical results stay in family model',async()=>{
  const blank=familyContext();
  const rows=await blank.sandbox.loadRemoteFamilyData();
  assert.equal(rows.length,1);
  assert.equal(rows[0].medical,null);
  assert.equal(rows[0].medicals.length,0);
  const medicallyFailed=familyContext({medical:[record('2026-12-20','no_superado')]});
  const result=await medicallyFailed.sandbox.loadRemoteFamilyData();
  assert.equal(result[0].medicals[0].resultado,'no_superado');
  assert.equal(result[0].name,'Niña De la Cruz García');
});
test('FCH3E-06: medical and identity fetch errors cannot become false empty results',async()=>{
  const medicalError=familyContext({medicalError:new Error('simulated RLS denial')});
  await assert.rejects(medicalError.sandbox.loadRemoteFamilyData(),/simulated RLS denial/);
  const identityError=familyContext({identityError:new Error('simulated identity read error')});
  await assert.rejects(identityError.sandbox.loadRemoteFamilyData(),/simulated identity read error/);
  const render=part('async function renderRemoteFamily(options={}){','function federationReqState(');
  assert.match(render,/No se ha podido cargar toda la información/);
  assert.match(render,/app-status-panel--danger/);
  assert.match(render,/retry-remote-family/);
  assert.match(render,/remoteFamilyPlayers=\[\]/);
  assert.match(render,/Información no disponible/);
});
test('FCH3E-07: query loads clinical resultado and displays effective validity, not bare expiry',()=>{
  const loader=part('async function loadRemoteFamilyData(){','function remoteStateMeta(');
  const card=part('function familyPlayerTabbedCard(','function familyCardTabSnapshot(');
  assert.match(loader,/fecha_validacion_rffm,resultado,created_at/);
  assert.match(loader,/remoteEffectiveAssignment\(assignRows,ins\.id,assignmentAtMs\)/);
  assert.match(card,/remoteMedicalEvaluation\(p\)/);
  assert.match(card,/m\.apto&&m\.effectiveExpiry/);
  assert.doesNotMatch(card,/medicalState\(p\.medical/);
});

// FCH-3E/I3: protect compound names and family/adult form initial values.
test('FCH3E-08: family loader preserves all three persona identity fields separately',async()=>{
  const {sandbox}=familyContext({person:{nombre:'María del Carmen',primer_apellido:'De la Cruz',segundo_apellido:'Pérez García'}});
  const rows=await sandbox.loadRemoteFamilyData();
  assert.equal(rows.length,1);
  assert.equal(rows[0].name,'María del Carmen De la Cruz Pérez García');
  assert.equal(rows[0].firstName,'María del Carmen');
  assert.equal(rows[0].surname1,'De la Cruz');
  assert.equal(rows[0].surname2,'Pérez García');
  const identityScript=part('function remotePlayerIdentityParts(player){','async function openSelfPlayerEdit(id){');
  const ctx=context(identityScript);
  const actual=ctx.remotePlayerIdentityParts(rows[0]);
  assert.deepEqual({...actual},{firstName:'María del Carmen',surname1:'De la Cruz',surname2:'Pérez García'});
});
test('FCH3E-09: adult form uses source identity for initial values AND change detection',()=>{
  const source=part('async function openSelfPlayerEdit(id){','async function openRemoteFamilyEdit(id){');
  assert.match(source,/const parts=remotePlayerIdentityParts\(p\)/);
  assert.match(source,/esc\(parts\.firstName\)/);
  assert.match(source,/esc\(parts\.surname1\)/);
  assert.match(source,/esc\(parts\.surname2\)/);
  assert.match(source,/name!==oldParts\.firstName/);
  assert.match(source,/surname1!==oldParts\.surname1/);
  assert.match(source,/surname2!==oldParts\.surname2/);
  assert.doesNotMatch(source,/\.name\.split\(/);
  assert.doesNotMatch(source,/parts\.slice\(/);
});
test('FCH3E-10: family editor uses source identity, not display name',()=>{
  const source=part('async function openRemoteFamilyEdit(id){','function mustChangeTemporaryPassword(');
  assert.match(source,/const parts=remotePlayerIdentityParts\(p\)/);
  assert.match(source,/f\.elements\.name\.value=parts\.firstName/);
  assert.match(source,/f\.elements\.surname1\.value=parts\.surname1/);
  assert.match(source,/f\.elements\.surname2\.value=parts\.surname2/);
  assert.doesNotMatch(source,/\.name\.split\(/);
});
