#!/usr/bin/env node
'use strict';
// Compute changed read-only desktop specs from the two Git trees being promoted.
// Output one relative Playwright spec path per line; nothing is ever executed here.
const cp=require('node:child_process');
const path=require('node:path');
function select(base,source,{diff=cp.execFileSync}={}){
  if(!base||!source||/[^a-zA-Z0-9._\/-]/.test(base+source))throw Error('Invalid git ref');
  const output=diff('git',['diff','--no-renames','--name-only','-z',base,source,'--'],{encoding:'buffer'});
  const paths=Buffer.isBuffer(output)?output.toString('utf8').split('\0').filter(Boolean):String(output).split('\0').filter(Boolean);
  const specs=[];
  for(const p of paths){
    if(p.startsWith('e2e/tests/')&&p.endsWith('.spec.js')&&!p.split('/').includes('..')){
      const testPath=p.slice('e2e/'.length);
      if(!/^tests\/[a-zA-Z0-9_.\/-]+\.spec\.js$/.test(testPath))throw Error('Unsafe spec path');
      specs.push(testPath);
    }
  }
  return [...new Set(specs)].sort();
}
if(require.main===module){
  try{
    const [base,source]=process.argv.slice(2);
    const specs=select(base,source);
    if(specs.length===0)throw Error('FRONTEND_COVERAGE: no modified Playwright specs in release');
    console.log(specs.join('\n'));
  }catch(e){console.error('FRONTEND_COVERAGE: '+e.message);process.exitCode=23;}
}
module.exports={select};
