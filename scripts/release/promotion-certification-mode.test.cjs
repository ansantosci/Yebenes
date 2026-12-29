'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {mode}=require('./promotion-certification-mode.cjs');
const request=JSON.stringify({mode:'FULL',request_id:'RELEASE-20261229-001',persistent_test_s:false,confirmation:'',scenario:'COMPLETO'});
function mock(changed,body=request){return (_cmd,args)=>args[0]==='diff'?(changed?'e2e/certification-request.json\n':''):body;}
test('FAST when the existing request file has not changed',()=>assert.equal(mode('origin/main','origin/test',{exec:mock(false)}),'FAST'));
test('FULL for the same candidate in both release transitions when request differs',()=>{
 for(const base of ['origin/test','origin/main'])assert.equal(mode(base,'origin/develop',{exec:mock(true)}),'FULL');
});
test('FULL request must be valid and may not authorize persistent writes',()=>{
 assert.throws(()=>mode('origin/main','origin/test',{exec:mock(true,'{}')}),/INVALID_CERTIFICATION_REQUEST/);
 const persistent=JSON.stringify({mode:'FULL',request_id:'RELEASE-20261229-001',persistent_test_s:true,confirmation:'RESET_TEST_S_AND_WRITE',scenario:'COMPLETO'});
 assert.throws(()=>mode('origin/main','origin/test',{exec:mock(true,persistent)}),/PERSISTENT_TEST_S/);
});
test('reject unsafe git refs',()=>assert.throws(()=>mode('HEAD;rm','origin/test',{exec:mock(false)}),/INVALID_RELEASE_REF/));
