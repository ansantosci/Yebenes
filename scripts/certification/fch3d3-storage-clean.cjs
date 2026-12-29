'use strict';
// Called by the EXISTING TEST-S RESET while the registry still exists.
// Storage bytes are NOT deleted by PostgreSQL ROLLBACK or FK cascades.
const assert=require('node:assert/strict');
const {dbRead,safeName,target,BUCKET}=require('./fch3d3-utils.cjs');
const {TEST_PROJECT_REF}=require('../../e2e/automation/db-guard.cjs');
async function run(){
 assert.equal(process.env.FCH3D3_RESET_CONFIRM,'RESET_SYNTHETIC_TEST_S_ONLY','Explicit reset confirmation required');
 const {ref}=target();assert.equal(ref,TEST_PROJECT_REF);
 const key=process.env.SUPABASE_TEST_SERVICE_ROLE_KEY;
 assert.ok(key&&key.length>20,'TEST service role secret missing');
 const sql=`select coalesce(jsonb_agg(o.name order by o.name),'[]'::jsonb)::text
   from storage.objects o
   join private.test_dataset_entities own on own.dataset_id='TEST-S'
     and own.table_name='inscripciones'
     and o.name like own.entity_id::text || '/fch3d3/%'
   where o.bucket_id='documentacion-federativa'`;
 const names=JSON.parse(dbRead(sql));
 assert.ok(Array.isArray(names),'Storage inventory malformed');
 for(const name of names)safeName(name);
 // No object of any other bucket/path can be deleted by this procedure.
 if(names.length){
   // Storage API removal (not SQL metadata DELETE) removes backing bytes as well.
   const response=await fetch(`https://${ref}.supabase.co/storage/v1/object/${BUCKET}`,{
      method:'DELETE',redirect:'error',signal:AbortSignal.timeout(30000),
      headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},
      body:JSON.stringify({prefixes:names})
   });
   if(!response.ok)throw Error('FCH3D3_STORAGE_REMOVAL_FAILED_HTTP_'+response.status);
 }
 const left=JSON.parse(dbRead(sql));
 assert.deepEqual(left,[],'TEST-S Storage residue remains: abort DB reset');
 console.log(JSON.stringify({operation:'FCH3D3_TEST_S_STORAGE_CLEAN',removed:names.length,residue:0}));
}
if(require.main===module)run().catch(e=>{console.error('FCH3D3 CLEAN BLOCKED:',e.message);process.exitCode=1});
module.exports={run};
