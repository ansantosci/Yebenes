'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const promote=fs.readFileSync(path.join(root,'.github/workflows/promote-yebenes-release-v2.yml'),'utf8');
const regression=fs.readFileSync(path.join(root,'.github/workflows/yebenes-regresion-automatica.yml'),'utf8');
test('FULL is conditional on the same certification request delta in TEST and DEMO',()=>{
 assert.match(promote,/certification_mode == 'FULL'/);
 assert.match(promote,/promotion-certification-mode\.cjs/);
 assert.match(promote,/full_release_tests:[\s\S]*?inputs\.mode == 'DEVELOP_TO_TEST' && needs\.promote_test\.result == 'success' && needs\.migrations_test\.result == 'success'/);
});
test('FULL receives exact TEST commit, not mutable develop',()=>{
 assert.match(promote,/test_sha: \$\{\{ steps\.tree\.outputs\.test_sha \}\}/);
 assert.match(promote,/candidate_sha: [^\n]*needs\.analyze\.outputs\.develop_before_sha \|\| needs\.gate_tree\.outputs\.test_sha/);
 assert.match(regression,/candidate_sha:[\s\S]*?required: false[\s\S]*?type: string/);
 assert.match(regression,/ref: \$\{\{ inputs\.candidate_sha \|\|/);
 assert.match(regression,/git rev-parse HEAD/);
});
test('DEMO remains fail-closed when FULL is requested and detects moving TEST commit',()=>{
 assert.match(promote,/needs\.full_release_tests\.result == 'success'/);
 assert.match(promote,/EXPECTED_TEST_SHA: \$\{\{ needs\.gate_tree\.outputs\.test_sha \}\}/);
 assert.match(promote,/RELEASE_SHA_CHANGED/);
});
test('summary names mandatory gate on failure',()=>{
 assert.match(promote,/RELEASE_GATE_FAILED: required job/);
 assert.match(promote,/check_required 'full_release_tests'/);
 assert.match(promote,/check_required 'frontend_release_tests'/);
});

test('DEVELOP to TEST certification cannot be reported green without common gates',()=>{
 assert.match(promote,/check_required 'full_release_tests' '\$\{\{ needs\.full_release_tests\.result \}\}'/);
 assert.match(promote,/check_required 'frontend_release_tests' '\$\{\{ needs\.frontend_release_tests\.result \}\}'/);
 assert.match(promote,/inputs\.mode == 'DEVELOP_TO_TEST' && needs\.promote_test\.result == 'success'/);
});

test('read-only history exception stays narrow; writes remain guarded',()=>{
 const fixture=fs.readFileSync(path.join(root,'e2e/config/fixtures.js'),'utf8');
 assert.match(fixture,/safeRpc=new Set\(\[[^\]]*'obtener_historial_administrativo_jugador_v1'/);
 assert.match(fixture,/unsafe=!safeRpc\.has\(rpc\)&&!permittedCoachWrite&&!permittedNegativeAcl/);
 assert.match(fixture,/blocked\.push\('Mutacion bloqueada en modo lectura:/);
});
