'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const runner=fs.readFileSync(path.join(__dirname,'fch3d3-jwt-test-s.cjs'),'utf8');
test('cross-family JWT preflight is required before any Storage upload',()=>{
 const pre=runner.indexOf("pass('cross_family_acl_precondition')");
 const upload=runner.indexOf('const uploaded=await upload(tutor1,positivePath)');
 assert.ok(pre>0&&upload>pre);
 assert.match(runner,/assert\.equal\(otherView\.data\.length,0,'FIXTURE_CROSS_FAMILY_ACL_NOT_ISOLATED'\)/);
 assert.match(runner,/assert\.equal\(adultView\.data\.length,0,'FIXTURE_ADULT_ACL_NOT_ISOLATED'\)/);
});
test('unexpected cross-family Storage success stays blocking and reports only sanitized HTTP status',()=>{
 assert.match(runner,/CROSS_FAMILY_STORAGE_READ_ALLOWED_AFTER_ACL_PREFLIGHT/);
 assert.match(runner,/diagnostic\('cross_family_storage_http'/);
 assert.doesNotMatch(runner,/diagnostic\('cross_family_storage_http',[^\n]*positivePath/);
});
