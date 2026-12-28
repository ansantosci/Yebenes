'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const app=fs.readFileSync(path.resolve(__dirname,'../app.js'),'utf8');
const start=app.indexOf('function medicalWriteRefreshWarning(');
const end=app.indexOf('async function refreshRemoteMedicalAfterWrite()',start);
assert.ok(start>0&&end>start,'No se han encontrado las rutas de escritura RRMM');
function harness({failedRpc=false,acceptCancel=true}={}){
 const calls=[],messages=[],confirmations=[];
 const button=()=>({disabled:false,textContent:'Guardar',setAttribute(){},removeAttribute(){}});
 const save=button(),cancel=button();
 const inputs={appointmentDateTime:{value:'2026-12-28T10:00'},appointmentPlace:{value:'Centro de TEST'},
  appointmentAddress:{value:''},appointmentNotes:{value:''}};
 const ctx=vm.createContext({console:{warn(){}},
  can:()=>true,editingMedicalAppointment:false,selectedMedicalPersonId:'synthetic-person',
  selectedMedicalPlayerId:'synthetic-player',medicalListSnapshot:{rows:['old']},
  $:selector=>({'#saveMedicalAppointment':save,'#cancelMedicalAppointment':cancel,
    '#medicalForm':{elements:inputs}})[selector],
  sb:{rpc:async(fn,args)=>{calls.push({fn,args});return {error:failedRpc?new Error('RPC DENIED'):null};}},
  currentRemoteMedicalTarget:()=>({appointment:{id:'synthetic-appointment',estado:'programada',fecha_hora:'2030-01-01'}}),
  appointmentIsPast:()=>false,
  showAppConfirm:async options=>{confirmations.push(options);return acceptCancel;},
  showAppMessage:message=>{messages.push(String(message));},
  refreshRemoteMedicalContext:async()=>{throw new Error('test: postflight read failed')},
  renderRemoteFamily:async()=>{}
 });
 vm.runInContext(app.slice(start,end),ctx);
 return {ctx,calls,messages,confirmations,save,cancel};
}
test('una cita confirmada no se presenta como fallo si falla su refresco',async()=>{
 const {ctx,calls,messages}=harness();
 await vm.runInContext('saveRemoteMedicalAppointment',ctx)();
 assert.equal(calls.length,1);
 assert.equal(calls[0].fn,'programar_cita_rrmm_persona');
 assert.ok(messages.some(v=>v.includes('confirmada en el servidor')));
 assert.ok(messages.every(v=>!v.includes('No se ha podido guardar')));
 assert.equal(ctx.medicalListSnapshot,null);
});
test('cancelacion confirmada conserva su estado aunque falle el refresco',async()=>{
 const {ctx,calls,messages,confirmations}=harness();
 await vm.runInContext('cancelRemoteMedicalAppointment',ctx)();
 assert.equal(confirmations.length,1);
 assert.match(confirmations[0].message,/Cancelar esta cita/);
 assert.equal(calls.length,1);
 assert.equal(calls[0].fn,'cancelar_cita_rrmm');
 assert.ok(messages.some(v=>v.includes('confirmada en el servidor')));
 assert.ok(messages.every(v=>!v.includes('No se ha podido cancelar')));
});
test('cancelar el modal no escribe ni modifica la cita',async()=>{
 const {ctx,calls,messages,confirmations}=harness({acceptCancel:false});
 await vm.runInContext('cancelRemoteMedicalAppointment',ctx)();
 assert.equal(confirmations.length,1);
 assert.equal(calls.length,0);
 assert.equal(messages.length,0);
});
test('una RPC denegada no informa falsamente de escritura confirmada',async()=>{
 const {ctx,calls,messages}=harness({failedRpc:true});
 await vm.runInContext('saveRemoteMedicalAppointment',ctx)();
 assert.equal(calls.length,1);
 assert.ok(messages.some(v=>v.includes('No se ha podido guardar')));
 assert.ok(messages.every(v=>!v.includes('confirmada en el servidor')));
});
