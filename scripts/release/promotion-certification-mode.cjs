#!/usr/bin/env node
'use strict';
const cp=require('node:child_process');
const {parse}=require('../ci/release-mode.cjs');
const file='e2e/certification-request.json';
function mode(base,head,{exec=cp.execFileSync}={}){
  if(![base,head].every(x=>/^[a-zA-Z0-9._/-]+$/.test(x||'')))throw Error('INVALID_RELEASE_REF');
  const changed=exec('git',['diff','--name-only',base,head,'--',file],{encoding:'utf8'}).trim().split('\n').includes(file);
  if(!changed)return 'FAST';
  // Read the candidate, not the runner checkout, to avoid using stale FULL requests.
  const raw=exec('git',['show',`${head}:${file}`],{encoding:'utf8'});
  const req=parse(raw);
  if(req.persistent_test_s)throw Error('PERSISTENT_TEST_S_REQUIRES_ISOLATED_AUTHORIZATION');
  return 'FULL';
}
if(require.main===module){try{console.log('mode='+mode(process.argv[2],process.argv[3]));}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={mode};
