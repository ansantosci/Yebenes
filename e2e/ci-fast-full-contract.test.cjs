'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const fast = fs.readFileSync(
  '.github/workflows/develop-frontend-preview.yml',
  'utf8'
);

function jobSection(name) {
  const marker = `  ${name}:`;
  const start = fast.indexOf(marker);

  assert.ok(start >= 0, `Missing job: ${name}`);

  const rest = fast.slice(start + marker.length);
  const next = rest.search(/^  [a-z_]+:/m);

  return next < 0 ? rest : rest.slice(0, next);
}

test('DEVELOP push supports FAST and FULL selection', () => {
  assert.match(fast, /branches: \[develop\]/);
  assert.match(fast, /Select FAST or FULL from committed request/);
  assert.match(fast, /Publish DEVELOP preview/);
});

test('long-running jobs require FULL mode', () => {
  const jobs = [
    ['regression', 'yebenes-regresion-automatica.yml'],
    ['transactional', 'yebenes-certificacion-transaccional-test.yml'],
    ['quality', 'code-quality.yml']
  ];

  for (const [name, workflow] of jobs) {
    const section = jobSection(name);

    assert.ok(
      section.includes(workflow),
      `Missing reusable workflow: ${workflow}`
    );

    assert.ok(
      section.includes("needs.release_mode.outputs.mode == 'FULL'"),
      `${name} must require FULL mode`
    );
  }
});

test('persistent TEST-S operations require explicit authorization', () => {
  for (const name of ['reset_before', 'reset_after']) {
    const section = jobSection(name);

    assert.ok(
      section.includes("needs.release_mode.outputs.mode == 'FULL'"),
      `${name} must require FULL`
    );

    assert.ok(
      section.includes("needs.release_mode.outputs.persistent == 'true'"),
      `${name} must require persistent authorization`
    );
  }
});

test('release verdict checks certified jobs and RESET results', () => {
  const section = jobSection('summary');

  assert.match(section, /RELEASE_GATE_FAILED/);
  assert.match(section, /reset_before/);
  assert.match(section, /reset_after/);
  assert.match(section, /regression/);
  assert.match(section, /transactional/);
});
