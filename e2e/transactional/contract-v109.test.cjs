'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'live-readiness.cjs'),'utf8');
test('la RPC real de transicion es procesar_mayorias_edad',()=>{
 assert.match(source,/'procesar_preparacion_mayoria_edad','procesar_mayorias_edad'/);
 assert.doesNotMatch(source,/'procesar_transicion_mayoria_edad'/);
});
test('Cron sin filas visibles no se diagnostica como inexistente',()=>{
 assert.match(source,/DAILY-CRON-CONFIG','INCONCLUSIVE'/);
 assert.match(source,/no demuestra ausencia del Cron/);
});
test('no habilita escrituras ni certificacion transaccional',()=>{
 assert.match(source,/mode:'READ_ONLY',certified:false,writes:false/);
 assert.match(source,/BEGIN READ ONLY/);
 assert.doesNotMatch(source,/\b(COMMIT|INSERT INTO|UPDATE cron\.|DELETE FROM|CALL public\.)\b/);
});
