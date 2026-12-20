'use strict';
// Executable without npm install: static verifications are not E2E validations.
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const {guardTarget,TEST_SUPABASE_ORIGIN,allowWrites}=require('../config/target');
const root=path.resolve(process.env.E2E_SOURCE_DIR||'..');
function get(file){return fs.readFileSync(path.join(root,file),'utf8');}
const checks=[
 ['Fuente del repositorio disponible',()=>assert.ok(fs.existsSync(path.join(root,'app.js')))],
 ['Versión HTML == version.json',()=>{const v=JSON.parse(get('version.json')).version;assert.ok(get('index.html').includes(`YEBENES_APP_VERSION = '${v}'`))}],
 ['Separación TEST/DEMO y TEST/develop',()=>{const urls=[...get('config.js').matchAll(/supabaseUrl:\s*'(.*?)'/g)].map(m=>m[1]);assert.equal(urls.length,3);assert.notEqual(urls[0],urls[1]);assert.equal(urls[1],urls[2]);assert.equal(urls[1],TEST_SUPABASE_ORIGIN)}],
 ['Capacidades desde backend',()=>assert.ok(get('app.js').includes("sb.rpc('mis_capacidades')"))],
 ['TEST-S baseline y reset disponibles',()=>{for(const n of ['01-reset-test-s.sql','10-test-s-v1-baseline.sql'])assert.ok(fs.existsSync(path.join(root,'supabase/seed/test-data',n)))}],
 ['Identidades sintéticas disponibles en bootstrap',()=>{for(const s of ['club.test@yebenes.test','tutor.test@yebenes.test','multiprofile.test@yebenes.test'])assert.ok(get('scripts/bootstrap-test-access.mjs').includes(s))}],
 ['Guardia bloquea DEMO',()=>{const x=process.env.E2E_BASE_URL;try{process.env.E2E_BASE_URL='https://ansantosci.github.io/Yebenes/';assert.throws(guardTarget)}finally{if(x===undefined)delete process.env.E2E_BASE_URL;else process.env.E2E_BASE_URL=x}}],
 ['La escritura viene desactivada por defecto',()=>{if(process.env.E2E_ENABLE_WRITES!== 'YES_TEST_ONLY')assert.equal(allowWrites(),false)}]
];
let fails=0;for(const [name,fn] of checks){try{fn();console.log('OK     '+name)}catch(e){fails++;console.error('FALLO  '+name+' - '+e.message)}}
console.log(`\nContratos estáticos: ${checks.length-fails}/${checks.length}. No implican validación funcional.`);
if(fails)process.exitCode=1;
