'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const {sql}=require('./v112-fixture-selection.cjs');
const src=fs.readFileSync(path.join(__dirname,'v112-fixture-selection.cjs'),'utf8');
test('only TEST-S registry memberships qualify',()=>{assert.match(sql,/dataset_id=\$1/);assert.match(sql,/table_name='inscripciones'/);assert.match(sql,/s\.entity_id=i\.id/);});
test('requires a single current assignment and eligible destination',()=>{assert.match(sql,/a\.active_count=1/);assert.match(sql,/destination_count/);assert.match(sql,/e\.categoria_id=i\.categoria_id/);});
test('no writes, authenticated calls or TLS bypass',()=>{assert.match(src,/BEGIN READ ONLY/);assert.match(src,/ROLLBACK/);assert.match(src,/rejectUnauthorized:true/);assert.doesNotMatch(src,/\b(INSERT|UPDATE|DELETE|TRUNCATE|COMMIT)\b|NODE_TLS_REJECT_UNAUTHORIZED|rejectUnauthorized:false/);});
