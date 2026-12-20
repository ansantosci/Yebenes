const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const s=fs.readFileSync(require('node:path').join(__dirname,'run.mjs'),'utf8');
test('V291.106 evidence diagnostics remain read-only and noncertifying',()=>{
 for(const id of ['RPC115-READ-EVIDENCE','DAILY-RPC-READ-EVIDENCE','DAILY-RUN-READ-EVIDENCE']) assert.ok(s.includes(id));
 assert.match(s,/BEGIN READ ONLY/);
 assert.match(s,/default_transaction_read_only=on/);
 assert.match(s,/pg_get_functiondef/);
 assert.ok(s.includes("add('RPC115-READ-EVIDENCE','Supabase TEST','DIAGNOSTICO'"));
 assert.doesNotMatch(s,/client\.query\(\s*['"`]\s*(?:SELECT\s+public\.)?(?:perf01a_cambiar_equipo|procesar_mayorias_edad)\s*\(/i);
});
