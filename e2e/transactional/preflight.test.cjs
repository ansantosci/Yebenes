'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {spawnSync}=require('node:child_process');
test('preflight no conecta, no escribe y no certifica prematuramente',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yeb-v107-'));
 try {const r=spawnSync(process.execPath,[path.join(__dirname,'preflight.cjs')],{env:{...process.env,YEB_V107_REPORT_DIR:dir},encoding:'utf8'});
 assert.equal(r.status,0,r.stderr);const data=JSON.parse(fs.readFileSync(path.join(dir,'readiness.json'),'utf8'));
 assert.equal(data.writes,false);assert.equal(data.certified,false);assert.ok(data.checks.some(c=>c.id==='FIXTURE-APPROVED'&&c.status==='BLOCKED'));
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('modo de certificación bloquea si faltan garantías',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'yeb-v107-'));
 try {const r=spawnSync(process.execPath,[path.join(__dirname,'preflight.cjs'),'--require-certified'],{env:{...process.env,YEB_V107_REPORT_DIR:dir},encoding:'utf8'});assert.equal(r.status,2)}finally{fs.rmSync(dir,{recursive:true,force:true})}
});
