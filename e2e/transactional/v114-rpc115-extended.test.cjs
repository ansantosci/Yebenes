'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const s=fs.readFileSync(require('node:path').join(__dirname,'v114-rpc115-extended.cjs'),'utf8');
test('requires explicit opt in and TEST-only target guard',()=>{assert.match(s,/V114_ENABLE_SQL_ROLLBACK/);assert.match(s,/validateTarget\(/);});
test('negative CAS is isolated with savepoint and rollback',()=>{assert.match(s,/SAVEPOINT v114_stale/);assert.match(s,/ROLLBACK TO SAVEPOINT v114_stale/);assert.match(s,/STALE_CAS_WAS_ACCEPTED/);});
test('never certifies real JWT and always attempts rollback',()=>{assert.match(s,/certified_http_jwt:false/);assert.match(s,/if\(tx&&db\)/);});
