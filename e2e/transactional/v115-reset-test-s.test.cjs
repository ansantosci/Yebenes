'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const sql=fs.readFileSync(path.resolve(__dirname,'../../supabase/seed/test-data/01-reset-test-s.sql'),'utf8');
test('REL-115 derived assignments are removed before registry-driven inscription deletion',()=>{
 const cleanup=sql.indexOf('delete from public.asignaciones_jugador_equipo a\nwhere exists');
 const generic=sql.indexOf('-- remaining registered entities use id as their primary key');
 assert.ok(cleanup>0 && cleanup<generic);
 const block=sql.slice(cleanup,generic);
 assert.match(block,/e\.dataset_id='TEST-S'/);
 assert.match(block,/e\.table_name='inscripciones'/);
 assert.match(block,/e\.entity_id=a\.inscripcion_id/);
 assert.doesNotMatch(block,/cascade|disable trigger/i);
});
test('reset remains transactionally bounded',()=>{
 assert.match(sql,/^begin;/im);
 assert.match(sql,/^commit;/im);
});
