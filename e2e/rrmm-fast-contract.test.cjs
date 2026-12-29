'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const app=fs.readFileSync(path.resolve(__dirname,'../app.js'),'utf8');
const inventory=JSON.parse(fs.readFileSync(path.resolve(__dirname,'functional-inventory.json'),'utf8'));
test('RRMM fast is preview-only in TEST and scope-limited in DEMO',()=>{
  const fn=app.match(/function canUseIndependentMedicalList\(\)\{([\s\S]*?)\n\}/);
  assert.ok(fn,'Missing eligibility guard');
  assert.match(fn[1],/YEBENES_RRMM_FAST_PREVIEW===true/);
  assert.match(fn[1],/env==='demo'/);
  assert.match(fn[1],/YEBENES_RRMM_LEGACY_ONLY/);
  assert.match(fn[1],/medicalFastLegacyContextKey/);
  assert.match(fn[1],/currentRole==='club'/);
  for(const cap of ['players.read_all','medical.read_all','medical.manage'])assert.ok(fn[1].includes(cap));
});
test('RRMM fast route uses independent authorized scope and scoped detail',()=>{
  assert.match(app,/sb\.rpc\('participacion_autorizada_v1'/);
  assert.match(app,/async function fetchIndependentMedicalRelations\(ids\)/);
  assert.match(app,/async function fetchIndependentMedicalDetail\(id,base\)/);
  assert.match(app,/if\(canUseIndependentMedicalList\(\)\)return renderIndependentMedical\(options\)/);
});
test('RRMM fast route guards stale identity and asynchronous requests',()=>{
  assert.match(app,/serial===medicalListSerial/);
  assert.match(app,/serial===medicalDetailSerial/);
  assert.match(app,/key!==medicalListContextKey\(\)/);
});
test('inventory has unique identifiers and does not invent certification evidence',()=>{
  const ids=inventory.functions.map(x=>x.id);
  assert.equal(new Set(ids).size,ids.length);
  for(const item of inventory.functions){
    assert.ok(item.name&&item.scope&&item.level);
    if(item.level==='certificada_en_ejecucion_previa')assert.match(item.scope,/previa/);
    if(item.test)assert.ok(fs.existsSync(path.resolve(__dirname,'..',item.test)),'Missing '+item.test);
  }
});

test('DEMO fast read failure automatically rolls back to legacy for this session',()=>{
  assert.match(app,/if\(window\.YEBENES_ENVIRONMENT==='demo'\)\{/);
  assert.match(app,/medicalFastLegacyContextKey=key/);
  assert.match(app,/await renderRemoteMedical\(\{refresh:true\}\)/);
});
test('RRMM write handlers keep targeted detail refresh and original server RPCs',()=>{
  for(const name of ['programar_cita_rrmm_persona','modificar_cita_rrmm','cancelar_cita_rrmm','marcar_no_asiste_cita_rrmm','perf01a_registrar_reconocimiento_rrmm_v2'])
    assert.ok(app.includes(name),'Missing existing RRMM write contract: '+name);
  assert.match(app,/async function refreshRemoteMedicalAfterWrite\(\)/);
  assert.match(app,/await fetchIndependentMedicalDetail\(id,base\)/);
  assert.match(app,/medicalListSnapshot=\{key:contextKey,rows:Object\.freeze/);
});

// The existing RRMM-STATIC stage now exercises cumulative FCH-3E family
// consistency contracts too; no new job, workflow, selector or release mode.
require('./fch3e-family-consistency.test.cjs');
