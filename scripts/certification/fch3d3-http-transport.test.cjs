'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {request}=require('./fch3d3-utils.cjs');
const cfg={url:'https://test.invalid',key:'synthetic-publishable-key'};
async function withFetch(mock,run){
 const previous=global.fetch;
 global.fetch=mock;
 try {await run();} finally {global.fetch=previous;}
}
test('authenticated binary download returns exact bytes, not parsed JSON',async()=>{
 const bytes=Buffer.from([0,255,1,2,128,64]);
 await withFetch(async(url,opts)=>{
   assert.equal(url,'https://test.invalid/storage/v1/object/authenticated/documentacion-federativa/file');
   assert.equal(opts.headers.Authorization,'Bearer synthetic-jwt');
   return new Response(bytes,{status:200,headers:{'content-type':'image/png'}});
 },async()=>{
   const r=await request(cfg,'/storage/v1/object/authenticated/documentacion-federativa/file',{jwt:'synthetic-jwt',binary:true});
   assert.equal(r.status,200);assert.equal(r.ok,true);
   assert.ok(Buffer.isBuffer(r.raw));assert.ok(r.raw.equals(bytes));
 });
});
test('binary request preserves structured Storage errors without inventing raw bytes',async()=>{
 await withFetch(async()=>new Response(JSON.stringify({code:'NoSuchKey',message:'Not found'}),{status:400,headers:{'content-type':'application/json'}}),async()=>{
   const r=await request(cfg,'/storage/v1/object/authenticated/test',{binary:true});
   assert.equal(r.ok,false);assert.equal(r.status,400);
   assert.equal(r.data.code,'NoSuchKey');assert.equal(r.raw,undefined);
 });
});
test('normal JSON authentication and RPC transport remains unchanged',async()=>{
 await withFetch(async()=>new Response(JSON.stringify({access_token:'synthetic'}),{status:200,headers:{'content-type':'application/json'}}),async()=>{
   const r=await request(cfg,'/auth/v1/token?grant_type=password',{method:'POST',contentType:'application/json',body:'{}'});
   assert.equal(r.data.access_token,'synthetic');assert.equal(r.raw,undefined);
 });
});
test('binary mode is explicitly used for owner and cross-family downloads',()=>{
 const fs=require('node:fs');const path=require('node:path');
 const src=fs.readFileSync(path.join(__dirname,'fch3d3-jwt-test-s.cjs'),'utf8');
 assert.match(src,/async function download\(jwt,name\)\s*\{\s*return request\(cfg,objectUrl\(name,'object\/authenticated'\),\{jwt,binary:true\}\)/);
 assert.match(src,/readable\.raw\.equals\(PNG\)/);
});
