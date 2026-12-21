'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const sql=fs.readFileSync(path.resolve(__dirname,'../../supabase/seed/test-data/01-reset-test-s.sql'),'utf8');
test('synthetic medical graph deleted child-first before player registry teardown',()=>{
 const names=['notificaciones_salida','historico_citas_rrmm','citas_reconocimiento_medico','reconocimientos_medicos'];
 const positions=names.map(n=>sql.indexOf(`delete from public.${n} `));
 assert.ok(positions.every(n=>n>0));
 assert.ok(positions.every((n,i)=>i===0||n>positions[i-1]));
 assert.ok(positions.at(-1)<sql.indexOf('-- remaining registered entities use id as their primary key'));
 for(let i=0;i<names.length;i++){
  const segment=sql.slice(positions[i],i+1<names.length?positions[i+1]:sql.indexOf('-- remaining registered entities use id as their primary key'));
  assert.match(segment,/dataset_id='TEST-S'/);
  assert.match(segment,/table_name='jugadores'/);
 }
});
test('reset retains transaction and does not disable referential integrity',()=>{
 assert.match(sql,/^begin;/im);assert.match(sql,/^commit;/im);
 assert.doesNotMatch(sql,/disable trigger|session_replication_role|delete from public\.jugadores\s*;/i);
});
