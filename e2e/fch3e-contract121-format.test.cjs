const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sql = fs.readFileSync(path.resolve(__dirname, '../supabase/tests/contracts/121_fch3e_renovacion_inscripcion_temporada_contract.sql'), 'utf8');
test('contract 121 retains security, authorization, idempotency and audit checks', () => {
  for (const token of ['CONTRACT_121_SCOPE_OR_AUDIT_MISSING', 'CONTRACT_121_WRONG_ACL', 'CONTRACT_121_SEARCH_PATH_NOT_LOCKED', 'CONTRACT_121_DUPLICATE_IDENTITY', 'CONTRACT_121_ANON_INPUT_ACCEPTED', 'auth.uid()', 'persona_role_is_active', 'representaciones_jugador', 'historico_estados_inscripcion', 'public[.]auditoria']) assert.ok(sql.includes(token), token);
});
test('contract 121 tolerates PostgreSQL spacing around renewal SQL', () => {
  for (const token of ["return[[:space:]]+query[[:space:]]+select[[:space:]]+v_ins_id[[:space:]]*,[[:space:]]*false", "insert[[:space:]]+into[[:space:]]+public[.]inscripciones[[:space:]]*[(]", "for[[:space:]]+update[[:space:]]+of[[:space:]]+j"]) assert.ok(sql.includes(token), token);
  assert.ok(!sql.includes("position('return query select v_ins_id, false'"));
});
