'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../.github/workflows');
const fast=fs.readFileSync(path.join(root,'develop-frontend-preview.yml'),'utf8');
const full=fs.readFileSync(path.join(root,'test-full-certification.yml'),'utf8');
test('FAST does not run long regression, quality or transactional jobs',()=>{assert.match(fast,/branches: \[develop\]/);assert.doesNotMatch(fast,/uses: .*yebenes-regresion-automatica/);assert.doesNotMatch(fast,/uses: .*yebenes-certificacion-transaccional-test/);assert.doesNotMatch(fast,/uses: .*code-quality\.yml/);assert.match(fast,/Publish DEVELOP preview/)});
test('FULL is manual, pins develop HEAD and requires explicit write confirmation',()=>{assert.match(full,/workflow_dispatch:/);assert.doesNotMatch(full,/^  push:/m);assert.match(full,/git rev-parse origin\/develop/);assert.match(full,/RESET_TEST_S_AND_WRITE/);assert.match(full,/v115_persistent_http: \$\{\{ inputs.persistent_test_s \}\}/)});
test('FULL persistent mode resets TEST-S before and after even on failure',()=>{assert.match(full,/reset_before:/);assert.match(full,/reset_after:/);assert.match(full,/needs.reset_before.result == 'success'/);assert.match(full,/if: \$\{\{ always\(\) && inputs.persistent_test_s/);assert.match(full,/critical\+=\['reset_before','reset_after'\]/)});
