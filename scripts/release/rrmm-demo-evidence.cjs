#!/usr/bin/env node
'use strict';
// Strict, read-only promotion check. Receives the complete artifact from a
// successful DEVELOP FULL on the exact Git tree to be deployed to DEMO.
const fs=require('node:fs');
const path=require('node:path');
const REQUIRED=['YEB-RRM-01','YEB-RRM-02','YEB-RRM-03','YEB-RRM-04'];
function evidence(dir,sha,version){
  if(!/^[a-f0-9]{40}$/.test(sha)||!/^\d+\.\d+\.\d+$/.test(version))throw Error('SHA/version esperados no validos');
  const report=fs.readFileSync(path.join(dir,'regression-report','INFORME.md'),'utf8');
  const results=JSON.parse(fs.readFileSync(path.join(dir,'test-results','results.json'),'utf8'));
  if(!/Gate certificado:\s*PASS\b/.test(report))throw Error('Gate certificado FULL no acreditado');
  const header=report.match(/Versi[oó]n\s+(\d+\.\d+\.\d+)\s*\/\s*HEAD local\s+([a-f0-9]{7,40})/i);
  if(!header||header[1]!==version||!sha.startsWith(header[2]))throw Error('Artefacto no corresponde a la version/commit de DEVELOP');
  const cases=new Map();
  function walk(suite){
    for(const spec of suite.specs||[]){
      const id=spec.title?.match(/\bYEB-RRM-0[1-4]\b/)?.[0];
      if(!id)continue;
      for(const test of spec.tests||[]){
        if(test.projectName!=='desktop')continue;
        if(cases.has(id))throw Error('Caso RRMM duplicado: '+id);
        const last=test.results?.at(-1);
        cases.set(id,{passed:test.status==='expected'&&test.expectedStatus==='passed'&&last?.status==='passed'});
      }
    }
    for(const child of suite.suites||[])walk(child);
  }
  for(const suite of results.suites||[])walk(suite);
  for(const id of REQUIRED){
    if(!cases.get(id)?.passed)throw Error('Bloqueo DEMO: '+id+' no tiene PASS REAL en desktop TEST');
  }
  return {version,sha:sha.slice(0,12),certified:'PASS',rrmm:REQUIRED};
}
if(require.main===module){
  try{
    const [dir,sha,version]=process.argv.slice(2);
    if(!dir||!sha||!version)throw Error('Uso: node rrmm-demo-evidence.cjs ARTIFACT_DIR FULL_SHA VERSION');
    console.log(JSON.stringify(evidence(dir,sha,version),null,2));
  }catch(e){console.error('PROMOCION RRMM DEMO DENEGADA: '+e.message);process.exitCode=1;}
}
module.exports={evidence,REQUIRED};
