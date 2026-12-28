'use strict';
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const {validateTarget}=require('../../e2e/transactional/v111-admin-discovery.cjs');
const {TEST_PROJECT_REF}=require('../../e2e/automation/db-guard.cjs');
const BUCKET='documentacion-federativa';
const OBJECT_NAME=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\/fch3d3\/[a-z0-9-]+\.png$/i;
const CASES=['family1_file','family2_file','family1_race','family1_missing','family1_step','family1_identity'];
function target(){
 const ref=process.env.SUPABASE_TEST_PROJECT_REF;
 assert.equal(ref,TEST_PROJECT_REF,'TEST project reference not approved');
 const db=validateTarget(process.env.SUPABASE_TEST_DB_URL,ref);
 assert.equal(db.pathname,'/postgres','Unexpected database');
 return {ref,db};
}
function dbRead(sql){
 target();
 assert.match(sql,/^\s*select\s|^\s*with\s/i,'Only SELECT or WITH permitted');
 // Per-query read-only transaction; psql returns one JSON aggregate scalar.
 let output;
 try {
   output=execFileSync('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-d',process.env.SUPABASE_TEST_DB_URL,'-c',`BEGIN READ ONLY; SET LOCAL statement_timeout='10s'; ${sql}; ROLLBACK;`],
     {encoding:'utf8',timeout:18000,maxBuffer:1024*1024,stdio:['ignore','pipe','pipe']});
 }catch{throw Error('READ_ONLY_SQL_QUERY_FAILED')} // Never expose DB URL in exec error.
 return output.trim();
}
function safeName(name){assert.match(name,OBJECT_NAME,'Unapproved synthetic Storage path');return name;}
function apiConfig(){
 const {ref}=target();
 const cfg=fs.readFileSync(path.resolve(__dirname,'../../config.js'),'utf8');
 const block=cfg.match(/test:\s*Object\.freeze\(\{([\s\S]*?)\}\)/)?.[1]||'';
 const url=block.match(/supabaseUrl:\s*'([^']+)'/)?.[1];
 const key=block.match(/supabasePublishableKey:\s*'([^']+)'/)?.[1];
 assert.equal(url,`https://${ref}.supabase.co`,'Frontend not pointed at TEST');
 assert.match(key||'',/^sb_publishable_/,'No approved TEST publishable key');
 return {url,key};
}
async function request(cfg,endpoint,{jwt,method='GET',body,contentType,binary=false}={}){
 const headers={apikey:cfg.key};
 if(jwt)headers.Authorization=`Bearer ${jwt}`;
 if(contentType)headers['Content-Type']=contentType;
 const response=await fetch(cfg.url+endpoint,{method,headers,body,redirect:'error',signal:AbortSignal.timeout(18000)});
 if(binary&&response.ok){
  const raw=Buffer.from(await response.arrayBuffer());
  return {status:response.status,ok:true,data:{},raw};
 }
 const t=await response.text();let data;
 try{data=JSON.parse(t)}catch{data={}};
 return {status:response.status,ok:response.ok,data};
}
function objectUrl(name,kind='object'){
 safeName(name);
 return `/storage/v1/${kind}/${BUCKET}/${name.split('/').map(encodeURIComponent).join('/')}`;
}
module.exports={target,dbRead,safeName,apiConfig,request,objectUrl,CASES,BUCKET,OBJECT_NAME};
