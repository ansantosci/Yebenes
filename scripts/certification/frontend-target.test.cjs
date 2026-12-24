'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const config=fs.readFileSync(path.join(root,'config.js'),'utf8');
const script=html.match(/<script>\s*\/\/ Seleccion segura del entorno segun la ruta publicada\.([\s\S]*?)<\/script>/);
assert.ok(script,'Environment bootstrap script not found');
function evaluate(hostname,pathname,initial){
  const window={location:{hostname,pathname},YEBENES_ENVIRONMENT:initial};
  const context={window,console:{info(){}}};
  vm.runInNewContext(script[0].replace(/^<script>/,'').replace(/<\/script>$/,''),context);
  vm.runInNewContext(config,context);
  return {environment:window.YEBENES_ENVIRONMENT,origin:window.YEBENES_CONFIG.supabaseUrl};
}
const TEST='https://eenzhtnwnimpqurjpaok.supabase.co';
const DEMO='https://ypyzochuqtetddffohpv.supabase.co';
test('isolated localhost with explicit TEST request uses TEST backend',()=>{
  assert.deepEqual(evaluate('127.0.0.1','/','test'),{environment:'test',origin:TEST});
  assert.deepEqual(evaluate('localhost','/','test'),{environment:'test',origin:TEST});
});
test('hosted DEMO root ignores any preexisting TEST request',()=>{
  assert.deepEqual(evaluate('ansantosci.github.io','/Yebenes/','test'),{environment:'demo',origin:DEMO});
});
test('hosted TEST and DEVELOP use TEST backend',()=>{
  assert.deepEqual(evaluate('ansantosci.github.io','/Yebenes/test/','demo'),{environment:'test',origin:TEST});
  assert.deepEqual(evaluate('ansantosci.github.io','/Yebenes/develop/','demo'),{environment:'develop',origin:TEST});
});
test('local default remains DEMO unless TEST explicitly requested',()=>{
  assert.deepEqual(evaluate('127.0.0.1','/'),{environment:'demo',origin:DEMO});
});
