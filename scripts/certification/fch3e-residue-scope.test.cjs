'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sql = fs.readFileSync(path.join(__dirname,'fch3e-no-residue.sql'),'utf8');
test('post-RESET verification is read-only and fail-closed',()=>{
 assert.match(sql,/BEGIN TRANSACTION READ ONLY/);
 assert.match(sql,/FCH3E_TEST_TARGET_OR_ACCESS_MISSING/);
 assert.match(sql,/FCH3E_TEST_S_RESIDUE/);
 assert.doesNotMatch(sql,/\b(?:DELETE|TRUNCATE|UPDATE|INSERT)\s+(?:FROM\s+|INTO\s+)?(?:public|private|storage)\./i);
});
test('preserve TEST-S dataset inventory; reject only known FCH3E fixture ownership',()=>{
 assert.doesNotMatch(sql,/EXISTS\s*\(\s*SELECT\s+1\s+FROM\s+private\.test_dataset_entities\s+WHERE\s+dataset_id\s*=\s*'TEST-S'\s*\)/i);
 for (const token of ['fch3e:jwt:renewal:person','fch3e:jwt:renewal:minor','fch3e:jwt:admin-grant','fch3e:jwt:renewal:rep']) {
  assert.match(sql,new RegExp(`e\\.entity_id=private\\.test_uuid\\('${token}'\\)`));
 }
 assert.match(sql,/e\.dataset_id='TEST-S'/);
});
test('retain independent checks for JWT changes, audit, notifications and photo storage',()=>{
 for(const token of ['notificaciones_salida','perf01a_rpc_idempotencia','public.auditoria','storage.objects','fch3e-portrait-']) assert.ok(sql.includes(token));
});
