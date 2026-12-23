'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');
const app=fs.readFileSync(path.resolve(__dirname,'../app.js'),'utf8');
const start=app.indexOf('function medicalWriteRefreshWarning(');
const end=app.indexOf('async function refreshRemoteMedicalAfterWrite()',start);
assert.ok(start>0&&end>start,'No se han encontrado las rutas de escritura RRMM');
function harness({failedRpc=false}={}){
 const calls=[],alerts=[];
 const button=()=>({disabled:false,textContent:'Guardar',setAttribute(){},removeAttribute(){}});
 const save=button(),cancel=button();
 const inputs={appointmentDateTime:{value:'2026-12-28T10:00'},appointmentPlace:{value:'Centro de TEST'},
  appointmentAddress:{value:''},appointmentNotes:{value:''}};
 const ctx=vm.createContext({console:{warn(){}},
  can:()=>true,editingMedicalAppointment:false,selectedMedicalPersonId:'synthetic-person',
  selectedMedicalPlayerId:'synthetic-player',
  medicalListSnapshot:{rows:['old']},
  $:selector=>({'#saveMedicalAppointment':save,'#cancelMedicalAppointment':cancel,
    '#medicalForm':{elements:inputs}})[selector],
  sb:{rpc:async(fn,args)=>{calls.push({fn,args});return {error:failedRpc?new Error('RPC DENIED'):null};}},
  currentRemoteMedicalTarget:()=>({appointment:{id:'synthetic-appointment',estado:'programada',fecha_hora:'2030-01-01'}}),
  appointmentIsPast:()=>false,
  confirm:()=>true,
  alert:message=>alerts.push(message),
  refreshRemoteMedicalContext:async()=>{throw new Error('test: postflight read failed')},
  renderRemoteFamily:async()=>{}
 });
 vm.runInContext(app.slice(start,end),ctx);
 return {ctx,calls,alerts,save,cancel};
}
test('una cita confirmada no se presenta como fallo si falla su refresco',async()=>{
 const {ctx,calls,alerts}=harness();
 await vm.runInContext('saveRemoteMedicalAppointment',ctx)();
 assert.equal(calls.length,1);
 assert.equal(calls[0].fn,'programar_cita_rrmm_persona');
 assert.ok(alerts.some(v=>v.includes('confirmada en el servidor')));
 assert.ok(alerts.every(v=>!v.includes('No se ha podido guardar')));
 assert.equal(ctx.medicalListSnapshot,null);
});
test('cancelacion confirmada conserva su estado aunque falle el refresco',async()=>{
 const {ctx,calls,alerts}=harness();
 await vm.runInContext('cancelRemoteMedicalAppointment',ctx)();
 assert.equal(calls.length,1);
 assert.equal(calls[0].fn,'cancelar_cita_rrmm');
 assert.ok(alerts.some(v=>v.includes('confirmada en el servidor')));
 assert.ok(alerts.every(v=>!v.includes('No se ha podido cancelar')));
});
test('una RPC denegada no informa falsamente de escritura confirmada',async()=>{
 const {ctx,calls,alerts}=harness({failedRpc:true});
 await vm.runInContext('saveRemoteMedicalAppointment',ctx)();
 assert.equal(calls.length,1);
 assert.ok(alerts.some(v=>v.includes('No se ha podido guardar')));
 assert.ok(alerts.every(v=>!v.includes('confirmada en el servidor')));
});
