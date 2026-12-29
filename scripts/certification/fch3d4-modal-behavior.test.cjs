'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const app=fs.readFileSync(path.resolve(__dirname,'../../app.js'),'utf8');
const script=app.slice(app.indexOf('let appDialogQueue=Promise.resolve();'),app.indexOf('async function equipmentDeliverSelected('));
function fixture(){
 const elements={};
 for(const id of ['appConfirmEyebrow','appConfirmTitle','appConfirmMessage','appConfirmAccept','appConfirmCancel','appConfirmInput']){
  const listeners=new Map();
  elements[id]={textContent:'',hidden:false,value:'',focus(){},addEventListener(e,fn){listeners.set(e,fn)},
   removeEventListener(e,fn){if(listeners.get(e)===fn)listeners.delete(e)},click(){listeners.get('click')?.()},keyDown(e){listeners.get('keydown')?.(e)}};
 }
 const events=new Map();const dialog={open:false,dataset:{},showModal(){assert.equal(this.open,false);this.open=true},close(){this.open=false},
  addEventListener(e,fn){events.set(e,fn)},removeEventListener(e,fn){if(events.get(e)===fn)events.delete(e)}};
 elements.appConfirmModal=dialog;
 const context=vm.createContext({document:{getElementById:id=>elements[id]},console,Promise});
 vm.runInContext(script,context);
 return {elements,context,dialog};
}
const tick=async()=>{await Promise.resolve();await Promise.resolve();await Promise.resolve()};
test('informational notifications run in the existing modal and serialize without stacking',async()=>{
 const {context,elements,dialog}=fixture();
 const a=vm.runInContext('showAppMessage("Primero")',context);
 const b=vm.runInContext('showAppMessage("Segundo")',context);
 await tick();assert.equal(dialog.open,true);assert.equal(elements.appConfirmMessage.textContent,'Primero');
 elements.appConfirmAccept.click();await a;await tick();assert.equal(elements.appConfirmMessage.textContent,'Segundo');
 elements.appConfirmAccept.click();await b;assert.equal(dialog.open,false);
});
test('confirmation rejects cancellation, and textual reason requires nonempty input',async()=>{
 const {context,elements}=fixture();
 const a=vm.runInContext('showAppConfirm({message:"Seguro?"})',context);await tick();elements.appConfirmCancel.click();assert.equal(await a,false);
 const b=vm.runInContext('showAppPrompt("Motivo")',context);await tick();
 elements.appConfirmAccept.click();assert.equal(elements.appConfirmInput.hidden,false);
 elements.appConfirmInput.value='  Necesita corrección  ';elements.appConfirmAccept.click();
 assert.equal(await b,'Necesita corrección');
});
