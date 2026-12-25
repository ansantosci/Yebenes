'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const cp=require('node:child_process');
const os=require('node:os');
const path=require('node:path');

const yaml=fs.readFileSync('.github/workflows/promote-yebenes-release-v2.yml','utf8');
// Match the function in the promotion summary, not the similarly named analyze helper.
const summary=yaml.indexOf('      - name: Verify required release jobs');
assert.ok(summary>=0,'promotion summary step must exist');
const section=yaml.slice(summary);
const match=section.match(/^          check_required\(\) \{\r?\n(?:(?!^          \}).*\r?\n)*          \}/m);
assert.ok(match,'complete check_required function must exist in summary');
const script=match[0].split(/\r?\n/).map(line=>line.replace(/^          /,'')).join('\n');

function run(status){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yeb-promotion-summary-'));
  const output=path.join(dir,'summary.md');
  try {
    const result=cp.spawnSync('bash',['-c',`set -euo pipefail\n${script}\ncheck_required promote_demo "${status}"`],{
      encoding:'utf8',env:{...process.env,GITHUB_STEP_SUMMARY:output}
    });
    return {...result,summary:fs.existsSync(output)?fs.readFileSync(output,'utf8'):''};
  } finally {fs.rmSync(dir,{recursive:true,force:true});}
}

test('check_required is defined before its first summary invocation',()=>{
  assert.ok(yaml.indexOf("check_required 'promote_demo'",summary)>summary);
  assert.ok(!script.includes('Promotion V2.8'));
  assert.ok(!script.includes('frontend_changed='));
});
test('check_required executes bash and accepts success',()=>{
  const result=run('success');
  assert.equal(result.status,0,result.stderr);
  assert.match(result.summary,/- PASS: promote_demo/);
});
test('check_required executes bash and rejects skipped or failure',()=>{
  for(const status of ['skipped','failure']){
    const result=run(status);
    assert.notEqual(result.status,0,`${status} must block`);
    assert.match(result.stdout,new RegExp(`Required release job 'promote_demo' ended with '${status}'`));
    assert.match(result.summary,new RegExp(`BLOCKED: promote_demo = ${status}`));
  }
});
