#!/usr/bin/env node
'use strict';
// Fail closed: passing node exit is insufficient when Playwright skipped cases.
// All selected desktop, non-mutating cases must execute with real PASS.
const fs=require('node:fs');
const assert=require('node:assert/strict');
function validate(j,project='desktop'){
  const cases=[];
  function walk(s){
    for(const spec of s.specs||[]){
      if(/@transactional|@write\b/i.test(spec.title||''))continue;
      for(const t of spec.tests||[]){
        if(t.projectName!==project)continue;
        cases.push({title:spec.title,status:t.status,expectedStatus:t.expectedStatus,results:t.results});
      }
    }
    for(const child of s.suites||[])walk(child);
  }
  for(const s of j.suites||[])walk(s);
  assert.ok(cases.length>0,'FRONTEND_COVERAGE: no non-mutating desktop tests executed');
  assert.equal((j.errors||[]).length,0,'Unexpected Playwright errors');
  for(const t of cases){
    assert.equal(t.status,'expected',t.title+' is not PASS');
    assert.equal(t.expectedStatus,'passed',t.title+' is expected to be skipped or fail');
    assert.ok(t.results?.some(x=>x.status==='passed'),t.title+' was not actually executed');
    assert.ok(t.results?.every(x=>x.status==='passed'),t.title+' has a failed/retried execution');
  }
  return {status:'PASS',count:cases.length,tests:cases.map(x=>x.title)};
}
if(require.main===module){
  try{
    const file=process.argv[2];if(!file)throw Error('Path to Playwright JSON is required');
    console.log(JSON.stringify(validate(JSON.parse(fs.readFileSync(file,'utf8')),process.argv[3]||'desktop'),null,2));
  }catch(e){console.error('FRONTEND_TEST_GATE: '+e.message);process.exitCode=24;}
}
module.exports={validate};
