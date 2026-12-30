'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sql = fs.readFileSync(path.join(__dirname, '../supabase/tests/contracts/120_fch3e_coach_alignment_and_photo_contract.sql'), 'utf8');
test('FCH3E contract 120 accepts PostgreSQL whitespace normalization in coach role predicate', () => {
  assert.match(sql, /v_definition\s*!~\s*'rol\[\.\]codigo\[\[:space:\]\]\*=\[\[:space:\]\]\*''entrenador'''/);
  assert.doesNotMatch(sql, /position\('rol\.codigo = ''entrenador''' IN v_definition\)/);
  assert.match(sql, /CONTRACT_120_SCOPE_LOGIC_MISSING/);
});

test('FCH3E contract 120 accepts PostgreSQL whitespace normalization in photo scope predicates', () => {
  assert.match(sql, /v_photo\)\) !~ 'r\[\.\]current_documento_id\[\[:space:\]\]\*=\[\[:space:\]\]\*d\[\.\]id'/);
  assert.match(sql, /v_photo\)\) !~ 'aee\[\.\]cancelada_at\[\[:space:\]\]\+is\[\[:space:\]\]\+null'/);
  assert.doesNotMatch(sql, /position\('r\.current_documento_id = d\.id'/);
  assert.doesNotMatch(sql, /position\('aee\.cancelada_at is null'/);
  assert.match(sql, /CONTRACT_120_PHOTO_SCOPE_MISSING/);
});
