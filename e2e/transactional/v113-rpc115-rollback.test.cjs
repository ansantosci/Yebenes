'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {pick,profile}=require('./v113-rpc115-rollback.cjs');
test('fixture selection restricted to TEST-S and active assignments',()=>{assert.match(pick,/dataset_id='TEST-S'/);assert.match(pick,/a\.n=1/);assert.match(pick,/e\.activo IS TRUE/)});
test('role requires active grant and players.manage',()=>{assert.match(profile,/players\.manage/);assert.match(profile,/pr\.activo IS TRUE/);assert.match(profile,/persona_role_is_active/);assert.match(profile,/club\.test@yebenes\.test/)});
