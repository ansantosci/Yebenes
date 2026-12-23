'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const full = fs.readFileSync(path.join(root,'.github/workflows/test-full-certification.yml'),'utf8');
const transactional = fs.readFileSync(path.join(root,'.github/workflows/yebenes-certificacion-transaccional-test.yml'),'utf8');
const call = transactional.match(/^  workflow_call:\s*\n([\s\S]*?)(?=^  workflow_dispatch:)/m);
test('transactional reusable workflow declares persistent input', () => {
  assert.ok(call, 'workflow_call block missing');
  assert.match(call[1], /^      v115_persistent_http:\s*$/m);
  assert.match(call[1], /v115_persistent_http:\s*\n(?:.*\n)*?        type: boolean/m);
  assert.match(full, /v115_persistent_http:\s*\$\{\{ inputs\.persistent_test_s \}\}/);
});
test('manual dispatch remains available and fail-closed by default', () => {
  assert.match(transactional,/^  workflow_dispatch:\s*\n/m);
  assert.match(call[1],/v115_persistent_http:[\s\S]*?default: false/);
  assert.match(transactional,/V115_MODE:.*PERSIST_TEST_S.*READ_ONLY/);
});
