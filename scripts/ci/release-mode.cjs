'use strict';
const fs=require('node:fs');
const cp=require('node:child_process');
const path=require('node:path');
const file='e2e/certification-request.json';
function parse(raw){const x=JSON.parse(raw);if(!x||x.mode!=='FULL'||!['BASELINE','NOTIFICATIONS','EQUIPACIONES','ECONOMIA','COMPLETO'].includes(x.scenario)||typeof x.request_id!=='string'||!/^[A-Za-z0-9._-]{8,80}$/.test(x.request_id)||typeof x.persistent_test_s!=='boolean'||(x.persistent_test_s&&x.confirmation!=='RESET_TEST_S_AND_WRITE')||(!x.persistent_test_s&&x.confirmation!==''))throw Error('INVALID_CERTIFICATION_REQUEST');return x;}
function changed(base,head){const files=cp.execFileSync('git',['diff','--name-only',base,head,'--',file],{encoding:'utf8'}).trim().split('\n').filter(Boolean);return files.includes(file)}
function main(){const base=process.env.BEFORE_SHA,head=process.env.COMMIT_SHA;if(!/^[a-f0-9]{40}$/i.test(base||'')||!/^[a-f0-9]{40}$/i.test(head||''))throw Error('INVALID_COMMIT_RANGE');let isChanged;if(/^0{40}$/.test(base)){isChanged=true;}else{isChanged=changed(base,head);}let mode='FAST',persistent='false',scenario='BASELINE';if(isChanged){const req=parse(fs.readFileSync(file,'utf8'));mode='FULL';persistent=String(req.persistent_test_s);scenario=req.scenario;}const lines=[`mode=${mode}`,`persistent=${persistent}`,`scenario=${scenario}`,`commit=${head}`];fs.appendFileSync(process.env.GITHUB_OUTPUT||'/dev/stdout',lines.join('\n')+'\n');console.log(`Release mode ${mode}; commit ${head}; persistent ${persistent}`)}
if(require.main===module){try{main()}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={parse,changed};
