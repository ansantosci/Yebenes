'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const app=fs.readFileSync(path.resolve(__dirname,'../app.js'),'utf8');
const start=app.indexOf('// A single PostgREST response is capped');
const end=app.indexOf('// Only the selected player\'s clinical details',start);
assert.ok(start>0&&end>start,'No se encuentra el lector de páginas');
const ctx=vm.createContext({});
vm.runInContext(app.slice(start,end),ctx);
function mockDb(byTable,{broken=false}={}){
 const calls=[];
 const sb={from(table){const state={table};return {
  select(columns,opts){state.columns=columns;state.options=opts;return this;},
  in(column,ids){assert.equal(column,'jugador_id');state.ids=ids;return this;},
  order(column,opts){(state.orders??=[]).push([column,opts.ascending]);return this;},
  async range(start,end){calls.push({...state,start,end});const data=byTable[table].filter(r=>state.ids.includes(r.jugador_id))
    .sort((a,b)=>String(b[state.orders[0][0]]).localeCompare(String(a[state.orders[0][0]]))||String(b.id).localeCompare(String(a.id)));
   return broken&&start>0?{data:[],count:data.length,error:null}:{data:data.slice(start,end+1),count:data.length,error:null};
  }
 };}};
 ctx.sb=sb;
 return calls;
}
test('paginas completas de reconocimientos y citas con mas de 1000 filas y lotes pequenos',async()=>{
 const ids=Array.from({length:170},(_,i)=>'jugador-'+String(i).padStart(3,'0'));
 const medical=ids.flatMap((id,n)=>Array.from({length:n<80?8:4},(_,j)=>({
  id:`med-${n}-${j}`,jugador_id:id,fecha_reconocimiento:`2026-12-${String(22-j).padStart(2,'0')}`,
  resultado:j%2?'no_superado':'superado'
 })));
 const appointments=ids.flatMap((id,n)=>Array.from({length:n<80?9:3},(_,j)=>({
  id:`cita-${n}-${j}`,jugador_id:id,fecha_hora:`2026-12-${String(22-j).padStart(2,'0')}`,
  estado:j%2?'cancelada':'programada'
 })));
 const calls=mockDb({reconocimientos_medicos:medical,citas_reconocimiento_medico:appointments});
 const result=await vm.runInContext('fetchIndependentMedicalRelations',ctx)(ids);
 assert.equal(result.medicalRows.length,medical.length);
 assert.equal(result.appointmentRows.length,appointments.length);
 assert.ok(calls.some(c=>c.table==='reconocimientos_medicos'&&c.start===500));
 assert.ok(calls.some(c=>c.table==='citas_reconocimiento_medico'&&c.start===500));
 assert.ok(calls.every(c=>c.ids.length<=80&&c.end-c.start===499));
 assert.ok(calls.every(c=>c.options.count==='exact'));
 assert.ok(calls.every(c=>c.orders.some(([col])=>col==='id')));
});
test('lectura incongruente aborta en vez de publicar datos parciales',async()=>{
 const ids=['a'];const rows=Array.from({length:515},(_,i)=>({id:String(i),jugador_id:'a',fecha_reconocimiento:'2026-12-01'}));
 mockDb({reconocimientos_medicos:rows,citas_reconocimiento_medico:[]},{broken:true});
 await assert.rejects(()=>vm.runInContext('fetchIndependentMedicalRelations',ctx)(ids),/pagina vacia antes del final/);
});
test('preview solo TEST/DEVELOP y permisos, siempre desactivada sin consentimiento',()=>{
 const block=app.match(/function canUseIndependentMedicalList\(\)\{([\s\S]*?)\n\}/)?.[1];
 assert.ok(block);assert.match(block,/\['develop','test'\]/);
 assert.match(block,/YEBENES_RRMM_FAST_PREVIEW===true/);
 for(const c of ['medical.read_all','medical.manage','players.read_all'])assert.ok(block.includes(c));
 assert.doesNotMatch(block,/\['develop','test','demo'\]/);
});
