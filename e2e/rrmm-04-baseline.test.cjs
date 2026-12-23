'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'tests/20-yeb-rrmm-parity.spec.js'),'utf8');
test('RRM-04 creates its own legacy reference before switching to FAST',()=>{
  const block=source.split("test('YEB-RRM-04")[1];
  assert.ok(block,'RRM-04 must exist');
  const legacy=block.indexOf('window.YEBENES_RRMM_FAST_PREVIEW=false;');
  const read=block.indexOf('await renderRemoteMedical({refresh:true});',legacy);
  const baseline=block.indexOf('const baseline=new Map(remoteClubPlayers',read);
  const fast=block.indexOf('window.YEBENES_RRMM_FAST_PREVIEW=true;',baseline);
  assert.ok(legacy>=0&&read>legacy&&baseline>read&&fast>baseline);
  assert.match(block,/NO_LEGACY_BASELINE/);
  assert.match(block,/expect\(result\.compared\)\.toBeGreaterThanOrEqual\(3\)/);
});
