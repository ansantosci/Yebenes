'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {parse}=require('../scripts/ci/release-mode.cjs');
const valid={mode:'FULL',request_id:'R13R2-TEST-001',persistent_test_s:false,confirmation:'',scenario:'COMPLETO'};
test('safe FULL request',()=>assert.equal(parse(JSON.stringify(valid)).persistent_test_s,false));
test('persistent request needs explicit confirmation',()=>assert.throws(()=>parse(JSON.stringify({...valid,persistent_test_s:true}))));
test('persistent confirmation accepted',()=>assert.equal(parse(JSON.stringify({...valid,persistent_test_s:true,confirmation:'RESET_TEST_S_AND_WRITE'})).persistent_test_s,true));
test('invalid mode rejected',()=>assert.throws(()=>parse(JSON.stringify({...valid,mode:'FAST'}))));
test('invalid scenario rejected',()=>assert.throws(()=>parse(JSON.stringify({...valid,scenario:'PRODUCTION'}))));
const fs=require('node:fs');
const cp=require('node:child_process');
const os=require('node:os');
const path=require('node:path');
const {changed}=require('../scripts/ci/release-mode.cjs');
test('committed FULL request is valid and read-only',()=>{
 const request=parse(fs.readFileSync(path.join(__dirname,'certification-request.json'),'utf8'));
 assert.equal(request.mode,'FULL');
 assert.match(request.request_id,/^R[0-9]+R[0-9]+-[A-Z0-9][A-Z0-9-]+$/);
 assert.equal(request.persistent_test_s,false);
 assert.equal(request.confirmation,'');
});
test('changing request triggers FULL, subsequent ordinary commit returns FAST',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yebenes-release-mode-'));
 const git=(...args)=>cp.execFileSync('git',args,{cwd:dir,encoding:'utf8'}).trim();
 try{
  git('init','-q');git('config','user.email','ci-test@example.invalid');git('config','user.name','CI Test');
  fs.mkdirSync(path.join(dir,'e2e'));
  fs.writeFileSync(path.join(dir,'e2e/certification-request.json'),'{}\n');
  git('add','.');git('commit','-qm','initial');const base=git('rev-parse','HEAD');
  fs.writeFileSync(path.join(dir,'e2e/certification-request.json'),'{"mode":"FULL"}\n');
  git('add','.');git('commit','-qm','request');const full=git('rev-parse','HEAD');
  fs.writeFileSync(path.join(dir,'ordinary.txt'),'next commit\n');
  git('add','.');git('commit','-qm','ordinary');const fast=git('rev-parse','HEAD');
  const old=process.cwd();try{process.chdir(dir);assert.equal(changed(base,full),true);assert.equal(changed(full,fast),false);}finally{process.chdir(old);}
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
