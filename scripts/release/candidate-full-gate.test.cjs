'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const promote=fs.readFileSync(path.join(root,'.github/workflows/promote-yebenes-release-v2.yml'),'utf8');
const regression=fs.readFileSync(path.join(root,'.github/workflows/yebenes-regresion-automatica.yml'),'utf8');
test('FULL is explicitly scheduled after a successful TEST tree gate',()=>{
 assert.match(promote,/full_release_tests:[\s\S]*?if: \$\{\{ always\(\) && needs\.gate_tree\.result == 'success' && inputs\.mode == 'TEST_TO_DEMO' \}\}/);
});
test('FULL receives exact TEST commit, not mutable develop',()=>{
 assert.match(promote,/test_sha: \$\{\{ steps\.tree\.outputs\.test_sha \}\}/);
 assert.match(promote,/candidate_sha: \$\{\{ needs\.gate_tree\.outputs\.test_sha \}\}/);
 assert.match(regression,/candidate_sha:[\s\S]*?required: false[\s\S]*?type: string/);
 assert.match(regression,/ref: \$\{\{ inputs\.candidate_sha \|\|/);
 assert.match(regression,/git rev-parse HEAD/);
});
test('DEMO remains fail-closed on FULL and detects moving TEST commit',()=>{
 assert.match(promote,/needs\.full_release_tests\.result == 'success'/);
 assert.match(promote,/EXPECTED_TEST_SHA: \$\{\{ needs\.gate_tree\.outputs\.test_sha \}\}/);
 assert.match(promote,/RELEASE_SHA_CHANGED/);
});
test('summary names mandatory gate on failure',()=>{
 assert.match(promote,/RELEASE_GATE_FAILED: required job/);
 assert.match(promote,/check_required 'full_release_tests'/);
});
