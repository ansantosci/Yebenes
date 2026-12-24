'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../..');const wf=fs.readFileSync(path.join(root,'.github/workflows/certify-test-s-transactional.yml'),'utf8');
test('transactional workflow requires manual explicit authorization',()=>{assert.match(wf,/workflow_dispatch:/);assert.doesNotMatch(wf,/on:\s*push:/);assert.match(wf,/refs\/heads\/develop/);assert.match(wf,/test-s-gate\.cjs/)});
test('transactional workflow preserves RESET-before, RESET-after and refusal on failure',()=>{assert.match(wf,/reset_before:/);assert.match(wf,/reset_after:/);assert.match(wf,/if: \$\{\{ always\(\)/);assert.match(wf,/coach-player-no-residue\.sql/);assert.match(wf,/assert-playwright-results\.cjs/)});
test('TEST-S SQL uses owned player registry and restricts to coach',()=>{const sql=fs.readFileSync(path.join(__dirname,'coach-player-fixture.sql'),'utf8');assert.match(sql,/dataset_id='TEST-S'/);assert.match(sql,/table_name='jugadores'/);assert.match(sql,/ta.key='coach'/)});
