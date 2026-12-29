'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const cp=require('node:child_process');
const path=require('node:path');
const {select}=require('./select-frontend-tests.cjs');
const {validate}=require('./assert-frontend-playwright.cjs');
const ROOT=path.resolve(__dirname,'../..');
function fixture(files){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yeb-front-release-'));
  const git=(...args)=>cp.execFileSync('git',args,{cwd:dir,encoding:'utf8'}).trim();
  git('init','-q');git('config','user.email','ci-test@example.invalid');git('config','user.name','CI');
  fs.writeFileSync(path.join(dir,'index.html'),'base');git('add','.');git('commit','-qm','base');
  const base=git('rev-parse','HEAD');
  for(const [name,data] of Object.entries(files)){
    const f=path.join(dir,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,data);
  }
  git('add','.');git('commit','-qm','source');
  const source=git('rev-parse','HEAD');
  const check=cp.spawnSync('bash',[path.join(ROOT,'scripts/release/validate-frontend-only-delta.sh'),base,source],{cwd:dir,encoding:'utf8'});
  const selected=select(base,source,{diff:(cmd,args)=>cp.execFileSync(cmd,args,{cwd:dir})});
  return {check,selected,cleanup:()=>fs.rmSync(dir,{recursive:true,force:true})};
}
function releaseCase(name,files,expected,selected){
  test(name,()=>{
    const f=fixture(files);
    try{
      assert.equal(f.check.status,expected,`stdout=${f.check.stdout} stderr=${f.check.stderr}`);
      assert.deepEqual(f.selected,selected);
    }finally{f.cleanup()}
  });
}
releaseCase('frontend and related tests/inventory are one safe change',{
  'index.html':'new','styles.css':'x',
  'e2e/tests/21-yeb-coach-player.spec.js':'test',
  'e2e/coach-player-ux.test.cjs':'test',
  'e2e/functional-inventory.json':'{}'
},0,['tests/21-yeb-coach-player.spec.js']);
releaseCase('migration cannot be shipped via frontend path',{
  'app.js':'changed','e2e/tests/21-yeb-coach-player.spec.js':'test',
  'supabase/migrations/118_unsafe.sql':'select 1;'
},20,['tests/21-yeb-coach-player.spec.js']);
releaseCase('workflow change cannot be shipped via frontend path',{
  'app.js':'changed','e2e/tests/21-yeb-coach-player.spec.js':'test',
  '.github/workflows/promote-yebenes-release-v2.yml':'change'
},20,['tests/21-yeb-coach-player.spec.js']);
releaseCase('test harness changes require full release path',{
  'app.js':'changed','e2e/tests/21-yeb-coach-player.spec.js':'test',
  'e2e/config/fixtures.js':'harness'
},20,['tests/21-yeb-coach-player.spec.js']);
releaseCase('runtime frontend without E2E coverage does not pass',{
  'styles.css':'new styles'
},23,[]);
releaseCase('test-only change is allowed when it is itself verified',{
  'e2e/tests/20-yeb-rrmm-parity.spec.js':'assert'
},0,['tests/20-yeb-rrmm-parity.spec.js']);
const pass={suites:[{specs:[
  {title:'YEB-CP-01 @auth',tests:[{projectName:'desktop',status:'expected',expectedStatus:'passed',results:[{status:'passed'}]}]},
  {title:'YEB-CP-05 @auth',tests:[{projectName:'desktop',status:'expected',expectedStatus:'passed',results:[{status:'passed'}]}]},
  {title:'YEB-CP-03 @transactional',tests:[{projectName:'desktop',status:'skipped',expectedStatus:'skipped',results:[]}]}
]}],errors:[]};
test('read-only browser assertions require real PASS and exclude opt-in writes',()=>{
  assert.equal(validate(pass).count,2);
});
test('read-only browser assertions reject skip/fail/missing tests',()=>{
  for(const bad of [{status:'skipped',expectedStatus:'skipped',results:[]},{status:'unexpected',expectedStatus:'passed',results:[{status:'failed'}]},{status:'expected',expectedStatus:'passed',results:[]}]){
    const data=structuredClone(pass);Object.assign(data.suites[0].specs[1].tests[0],bad);
    assert.throws(()=>validate(data));
  }
  assert.throws(()=>validate({suites:[],errors:[]}));
});
test('workflow gates TEST->DEMO on actual candidate tests, not old RRMM artifact',()=>{
  const y=fs.readFileSync(path.join(ROOT,'.github/workflows/promote-yebenes-release-v2.yml'),'utf8');
  assert.match(y,/frontend_release_tests:[\s\S]*?Run common read-only desktop and mobile browser certification/);
  assert.match(y,/--project=mobile-chrome/);
  assert.match(y,/full_release_tests:[\s\S]*?yebenes-regresion-automatica\.yml/);
  assert.match(y,/promote_demo:[\s\S]*?needs\.frontend_release_tests\.result == 'success'/);
  assert.match(y,/promote_demo:[\s\S]*?needs\.full_release_tests\.result == 'success'/);
  assert.match(y,/validate-release-tree\.sh/);
  assert.doesNotMatch(y,/Require exact R13 R6 FULL RRMM evidence|No retained FULL regression artifact/);
  assert.doesNotMatch(y,/gh run download/);
});

test('all frontend publishing paths explicitly require common FAST/FULL gates',()=>{
 const y=fs.readFileSync(path.join(ROOT,'.github/workflows/promote-yebenes-release-v2.yml'),'utf8');
 const frontend=y.split('\n  frontend:\n')[1].split('\n  summary:\n')[0];
 for(const mode of ['DEVELOP_TO_TEST','TEST_TO_DEMO','FRONTEND_ONLY_TO_TEST','FRONTEND_ONLY_TO_DEMO','FRONTEND_ONLY_ALL']){
   const branch=frontend.split(`inputs.mode == '${mode}'`)[1].split(/\n|\|\|(?=\s*\(inputs\.mode)/)[0];
   assert.match(branch,/needs.frontend_release_tests.result == 'success'/,mode);
   assert.match(branch,/needs.analyze.outputs.certification_mode != 'FULL' \|\| needs.full_release_tests.result == 'success'/,mode);
 }
});
test('FULL for combined frontend-only promotion uses gate_tree TEST SHA and fail-closed dependencies',()=>{
 const y=fs.readFileSync(path.join(ROOT,'.github/workflows/promote-yebenes-release-v2.yml'),'utf8');
 const full=y.split('\n  full_release_tests:\n')[1].split('\n  frontend_release_tests:\n')[0];
 assert.match(full,/needs: \[gate_tree, analyze, migrations_test, edge_test, promote_test\]/);
 assert.match(full,/FRONTEND_ONLY_ALL/);
 assert.match(full,/needs.gate_tree.result == 'success'/);
 assert.match(full,/needs.gate_tree.outputs.test_sha/);
});
test('summary reports requested certification mode instead of claiming unconditional FULL',()=>{
 const y=fs.readFileSync(path.join(ROOT,'.github/workflows/promote-yebenes-release-v2.yml'),'utf8');
 const summary=y.split('\n  summary:\n')[1];
 assert.match(summary,/Certification mode: \$\{\{ needs.analyze.outputs.certification_mode \}\}/);
 assert.doesNotMatch(summary,/TEST full read-only gate and mandatory backend validation completed/);
});
