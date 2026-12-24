'use strict';
const fs=require('node:fs');const assert=require('node:assert/strict');
const EXPECTED=['YEB-CP-03','YEB-CP-04'];
function validate(j){
  const tests=[];
  function walk(s){for(const sp of s.specs||[])for(const t of sp.tests||[])tests.push({title:sp.title,project:t.projectName,status:t.status,results:t.results});for(const child of s.suites||[])walk(child)}
  for(const s of j.suites||[])walk(s);
  for(const id of EXPECTED){const matching=tests.filter(x=>x.title.startsWith(id+' ')&&x.project==='desktop');
    assert.equal(matching.length,1,id+' must run exactly once on desktop');
    assert.equal(matching[0].status,'expected',id+' must pass, not skip/fail');
    assert.deepEqual(matching[0].results.map(x=>x.status),['passed'],id+' must truly execute');
  }
  assert.equal((j.errors||[]).length,0,'Unexpected Playwright errors');
  return {status:'PASS',ids:EXPECTED};
}
if(require.main===module){try{const result=validate(JSON.parse(fs.readFileSync(process.argv[2]||'', 'utf8')));console.log(JSON.stringify(result))}catch(e){console.error('CERTIFICATION_GATE_FAILED:',e.message);process.exitCode=1}}
module.exports={validate};
