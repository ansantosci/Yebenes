'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const {validateTarget}=require('./v111-admin-discovery.cjs');const {TEST_PROJECT_REF}=require('../automation/db-guard.cjs');
const valid=`postgresql://postgres:secret@db.${TEST_PROJECT_REF}.supabase.co:5432/postgres`;
test('rejects DEMO and unexpected project refs',()=>{assert.throws(()=>validateTarget(valid,'other'));assert.throws(()=>validateTarget('postgresql://postgres:secret@db.demo.supabase.co/postgres',TEST_PROJECT_REF));});
test('accepts only explicit TEST target',()=>assert.equal(validateTarget(valid,TEST_PROJECT_REF).hostname,`db.${TEST_PROJECT_REF}.supabase.co`));
test('no writes or privileged RPC execution',()=>{const src=fs.readFileSync(path.join(__dirname,'v111-admin-discovery.cjs'),'utf8');assert.match(src,/BEGIN READ ONLY/);assert.match(src,/ROLLBACK/);assert.match(src,/rejectUnauthorized:true/);assert.doesNotMatch(src,/NODE_TLS_REJECT_UNAUTHORIZED|rejectUnauthorized:false/);});
