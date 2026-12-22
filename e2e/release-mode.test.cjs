'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {parse}=require('../scripts/ci/release-mode.cjs');
const valid={mode:'FULL',request_id:'R13R2-TEST-001',persistent_test_s:false,confirmation:'',scenario:'COMPLETO'};
test('safe FULL request',()=>assert.equal(parse(JSON.stringify(valid)).persistent_test_s,false));
test('persistent request needs explicit confirmation',()=>assert.throws(()=>parse(JSON.stringify({...valid,persistent_test_s:true}))));
test('persistent confirmation accepted',()=>assert.equal(parse(JSON.stringify({...valid,persistent_test_s:true,confirmation:'RESET_TEST_S_AND_WRITE'})).persistent_test_s,true));
test('invalid mode rejected',()=>assert.throws(()=>parse(JSON.stringify({...valid,mode:'FAST'}))));
test('invalid scenario rejected',()=>assert.throws(()=>parse(JSON.stringify({...valid,scenario:'PRODUCTION'}))));
