'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const os=require('node:os');const fs=require('node:fs');const path=require('node:path');
const {evidence,REQUIRED}=require('./rrmm-demo-evidence.cjs');
const sha='7db9eebc5b288979b1b0904d8bce827fc210bd13',version='96.6.72';
function fixture(modify=()=>{}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'rrmm-gate-'));
 fs.mkdirSync(path.join(dir,'regression-report'));fs.mkdirSync(path.join(dir,'test-results'));
 const report=`**Gate certificado: PASS.**\nVersión ${version} / HEAD local ${sha.slice(0,7)}; referencia documental TEST\n`;
 const results={suites:[{specs:REQUIRED.map(id=>({title:id,tests:[
  {projectName:'desktop',status:'expected',expectedStatus:'passed',results:[{status:'passed'}]},
  {projectName:'mobile-chrome',status:'skipped',expectedStatus:'skipped',results:[{status:'skipped'}]}
 ]}))}]};
 modify(results);
 fs.writeFileSync(path.join(dir,'regression-report','INFORME.md'),report);
 fs.writeFileSync(path.join(dir,'test-results','results.json'),JSON.stringify(results));
 return dir;
}
test('validates four real RRMM tests, exact version and SHA',()=>{
 const dir=fixture();try{assert.equal(evidence(dir,sha,version).rrmm.length,4);assert.throws(()=>evidence(dir,'1'.repeat(40),version),/version\/commit/);}finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('fails closed if a new diagnostic fails or is skipped',()=>{
 const dir=fixture(r=>r.suites[0].specs[2].tests[0].status='unexpected');
 try{assert.throws(()=>evidence(dir,sha,version),/YEB-RRM-03/);}finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('a previous two-case FULL cannot authorize DEMO',()=>{
 const dir=fixture(r=>r.suites[0].specs.splice(2));
 try{assert.throws(()=>evidence(dir,sha,version),/YEB-RRM-03/);}finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('any unconfirmed certified gate prevents promotion',()=>{
 const dir=fixture();const p=path.join(dir,'regression-report','INFORME.md');
 fs.writeFileSync(p,fs.readFileSync(p,'utf8').replace('PASS','FALLA'));
 try{assert.throws(()=>evidence(dir,sha,version),/Gate certificado/);}finally{fs.rmSync(dir,{recursive:true,force:true})}
});
