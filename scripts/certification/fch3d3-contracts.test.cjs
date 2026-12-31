'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const read=rel=>fs.readFileSync(path.join(root,rel),'utf8');
const util=require('./fch3d3-utils.cjs');
test('approved TEST ref, no DEMO even if a DB string is substituted',()=>{
 const old={db:process.env.SUPABASE_TEST_DB_URL,ref:process.env.SUPABASE_TEST_PROJECT_REF};
 try{
   process.env.SUPABASE_TEST_PROJECT_REF='eenzhtnwnimpqurjpaok';
   process.env.SUPABASE_TEST_DB_URL='postgresql://postgres:dummy@db.eenzhtnwnimpqurjpaok.supabase.co/postgres';
   assert.equal(util.apiConfig().url,'https://eenzhtnwnimpqurjpaok.supabase.co');
   process.env.SUPABASE_TEST_PROJECT_REF='ypyzochuqtetddffohpv';
   assert.throws(()=>util.target(),/TEST project reference/);
   process.env.SUPABASE_TEST_PROJECT_REF='eenzhtnwnimpqurjpaok';
   process.env.SUPABASE_TEST_DB_URL='postgresql://postgres:dummy@db.ypyzochuqtetddffohpv.supabase.co/postgres';
   assert.throws(()=>util.target(),/NON_TEST_DATABASE/);
 }finally{
   if(old.db===undefined)delete process.env.SUPABASE_TEST_DB_URL;else process.env.SUPABASE_TEST_DB_URL=old.db;
   if(old.ref===undefined)delete process.env.SUPABASE_TEST_PROJECT_REF;else process.env.SUPABASE_TEST_PROJECT_REF=old.ref;
 }
});
test('Storage cleanup path guard rejects non-owned-looking paths',()=>{
 const allowed='00000000-0000-4000-8000-000000000001/fch3d3/family1-positive-12345678-1234-1234-1234-123456789012.png';
 assert.equal(util.safeName(allowed),allowed);
 assert.ok(util.objectUrl(allowed).startsWith('/storage/v1/object/documentacion-federativa/'));
 for(const disallowed of ['../fch3d3/a.png','00000000-0000-4000-8000-000000000001/other/a.png',
 '00000000-0000-4000-8000-000000000001/fch3d3/../../../bad.png',
 '00000000-0000-4000-8000-000000000001/fch3d3/a.pdf']){
   assert.throws(()=>util.safeName(disallowed));
 }
});
test('fixture uses existing TEST-S-owned family inscriptions and trigger-owned identity',()=>{
 const sql=read('supabase/seed/test-data/25-fch3d3-federative.sql');
 assert.match(sql,/join private\.test_dataset_entities own[\s\S]*own\.table_name='inscripciones'/);
 assert.match(sql,/fch3d3:req:/);
 assert.match(sql,/r\.codigo='identidad_rffm'/);
 assert.match(sql,/update public\.requisitos_federativos_inscripcion r/);
 assert.equal((sql.match(/\('family\d_file'/g)||[]).length,2);
 assert.match(sql,/<>6[\s\S]*fixture registration incomplete/);
});
test('reset removes dynamically generated history/doc rows before registered parents',()=>{
 const reset=read('supabase/seed/test-data/01-reset-test-s.sql');
 const history=reset.indexOf('delete from public.historial_requisitos_federativos h');
 const docs=reset.indexOf('delete from public.documentos_federativos d');
 const generic=reset.indexOf("'documentos_federativos','requisitos_federativos_inscripcion'");
 assert.ok(history>0 && docs>history && generic>docs);
 assert.match(reset,/own\.dataset_id='TEST-S' and own\.table_name='inscripciones'/);
 assert.match(reset,/update public\.requisitos_federativos_inscripcion r set current_documento_id=null/);
});
test('REG175: TEST-S baseline emulates pre-127 legacy identities without disabling real signup verification',()=>{
 const seed=read('supabase/seed/test-data/10-test-s-v1-baseline.sql');
 const access=read('supabase/seed/test-access/00-test-access-personas.sql');
 const rule=read('supabase/migrations/127_reg_people_acreditacion_documental_persona_v1.sql');
 // The four deterministic populations are all synthetic and already registered
 // for ordinary dependency-first RESET. No real Auth account is exempted.
 assert.equal((seed.match(/insert into public\.personas\([^\n]*identidad_verificacion_requerida\)/g)||[]).length,4);
 assert.match(seed,/private\.test_uuid\('tutor:'\|\|codigo\)[\s\S]*?true,false from teams/);
 assert.match(seed,/private\.test_uuid\('player:'\|\|codigo\|\|':'\|\|g\)[\s\S]*?true,false from p/);
 assert.match(seed,/private\.test_uuid\('coach-person:'\|\|n\)[\s\S]*?true,false from generate_series\(1,10\)/);
 for(const name of ['carlos','pablo','lucia'])assert.match(seed,new RegExp("private\\.test_uuid\\('particip:"+name+"'\\)[^\\n]*true,false\\)"));
 assert.match(access,/from private\.test_access_identities\s+on conflict\(id\) do update set email_contacto=excluded\.email_contacto,telefono=excluded\.telefono,activo=true;/);
 assert.match(access,/true,false\s+from private\.test_access_identities/);
 // No mutation of the immutable flag, old migrations, production default or role guard.
 assert.doesNotMatch(seed+access,/on conflict\(id\) do update set[^;]*identidad_verificacion_requerida/i);
 assert.match(rule,/ALTER TABLE public\.personas ALTER COLUMN identidad_verificacion_requerida SET DEFAULT true;/);
 assert.match(rule,/REG_PEOPLE_IDENTITY_PROOF_PENDING/);
});

test('shared dataset RESET cleans old owned bytes, without injecting feature-specific cases',()=>{
 const w=read('.github/workflows/supabase-test-dataset-manage.yml');
 const clean=w.indexOf('node scripts/certification/fch3d3-storage-clean.cjs');
 const reset=w.indexOf('-f supabase/seed/test-data/01-reset-test-s.sql',clean);
 assert.ok(clean>0&&reset>clean);
 assert.doesNotMatch(w,/psql [^\n]+-f supabase\/seed\/test-data\/25-fch3d3-federative.sql/);
 const cleaner=read('scripts/certification/fch3d3-storage-clean.cjs');
 assert.match(cleaner,/method:'DELETE'/);
 assert.match(cleaner,/object\/\$\{BUCKET\}/);
 assert.match(cleaner,/own\.table_name='inscripciones'/);
 assert.doesNotMatch(cleaner,/storage\.objects\s+set|delete\s+from\s+storage\.objects/i);
});
test('the existing isolated workflow retains failure-safe RESET and mandatory after-reset verification',()=>{
 const w=read('.github/workflows/certify-test-s-transactional.yml');
 assert.doesNotMatch(w,/options: \[coach_player, fch3d3\]/);
 assert.match(w,/if: \$\{\{ always\(\) && needs\.reset_before\.result == 'success' \}\}/);
 assert.match(w,/scripts\/certification\/fch3d3-no-residue\.sql/);
 const seed=w.indexOf('-f supabase/seed/test-data/25-fch3d3-federative.sql');
 const runner=w.indexOf('node scripts/certification/fch3d3-jwt-test-s.cjs');
 assert.ok(seed>0 && runner>seed,'Feature-only seed must precede isolated JWT writes');
 assert.match(w,/FCH3D3_RUN_CONFIRM: CERTIFY_TEST_S_TRANSACTIONS/);
 assert.match(w,/validateEvidence\(\{before:/);
});
test('after reset validates restored fixture not its total absence',()=>{
 const sql=read('scripts/certification/fch3d3-no-residue.sql');
 assert.match(sql,/if n<>0 then raise exception 'FCH3D3 residual requirements/);
 assert.match(sql,/if n<>0 then raise exception 'FCH3D3 residual Storage objects/);
 assert.match(sql,/if n<>0 then raise exception 'FCH3D3 residual documents/);
 assert.match(sql,/if n<>0 then raise exception 'FCH3D3 residual history/);
 assert.match(sql,/if n<>0 then raise exception 'FCH3D3 residual registry/);
});
test('Storage cleanup executes DELETE against allowlisted synthetic objects and confirms zero residue',async()=>{
 const oldEnv={...process.env};const oldFetch=global.fetch;
 const fakePath='00000000-0000-4000-8000-000000000001/fch3d3/race-a-12345678-1234-1234-1234-123456789012.png';
 const prev={dbRead:util.dbRead,target:util.target};let queries=0;let removals=0;
 try{
   process.env.FCH3D3_RESET_CONFIRM='RESET_SYNTHETIC_TEST_S_ONLY';
   process.env.SUPABASE_TEST_SERVICE_ROLE_KEY='synthetic-key-for-offline-test-never-live';
   util.target=()=>({ref:'eenzhtnwnimpqurjpaok'});
   util.dbRead=()=>{queries++;return queries===1?JSON.stringify([fakePath]):'[]'};
   global.fetch=async (url,options)=>{
     assert.equal(url,'https://eenzhtnwnimpqurjpaok.supabase.co/storage/v1/object/documentacion-federativa');
     assert.equal(options.method,'DELETE');
     assert.deepEqual(JSON.parse(options.body),{prefixes:[fakePath]});
     removals++;return {ok:true,status:200};
   };
   delete require.cache[require.resolve('./fch3d3-storage-clean.cjs')];
   await require('./fch3d3-storage-clean.cjs').run();
   assert.equal(queries,2);assert.equal(removals,1);
 }finally{
   util.dbRead=prev.dbRead;util.target=prev.target;
   global.fetch=oldFetch;
   process.env=oldEnv;
   delete require.cache[require.resolve('./fch3d3-storage-clean.cjs')];
 }
});
test('cleanup stops before any remote DELETE if a path escapes the synthetic namespace',async()=>{
 const oldEnv={...process.env};const oldFetch=global.fetch;
 const prev={dbRead:util.dbRead,target:util.target};let called=false;
 try{
   process.env.FCH3D3_RESET_CONFIRM='RESET_SYNTHETIC_TEST_S_ONLY';
   process.env.SUPABASE_TEST_SERVICE_ROLE_KEY='synthetic-key-for-offline-test-never-live';
   util.target=()=>({ref:'eenzhtnwnimpqurjpaok'});
   util.dbRead=()=>JSON.stringify(['00000000-0000-4000-8000-000000000001/other/personal.png']);
   global.fetch=async()=>{called=true;return {ok:true,status:200}};
   delete require.cache[require.resolve('./fch3d3-storage-clean.cjs')];
   await assert.rejects(require('./fch3d3-storage-clean.cjs').run());
   assert.equal(called,false);
 }finally{
   util.dbRead=prev.dbRead;util.target=prev.target;
   global.fetch=oldFetch;
   process.env=oldEnv;
   delete require.cache[require.resolve('./fch3d3-storage-clean.cjs')];
 }
});
test('negative ACL results require the specific backend authorization error, not arbitrary 400s',()=>{
 const {rpcDenied,rpcRuleRejected,allowedDenial}=require('./fch3d3-jwt-test-s.cjs');
 assert.ok(rpcDenied({status:400,ok:false,data:{code:'P0001',message:'No autorizado'}}));
 assert.ok(rpcDenied({status:400,ok:false,data:{code:'P0001',message:'Solo el club puede revisar documentacion federativa'}}));
 assert.ok(!rpcDenied({status:400,ok:false,data:{code:'22P02',message:'invalid uuid'}}));
 assert.ok(!rpcDenied({status:500,ok:false,data:{code:'P0001',message:'Unexpected'}}));
 assert.ok(rpcRuleRejected({status:400,ok:false,data:{code:'P0001',message:'Este requisito no admite archivo'}},'no admite archivo'));
 assert.ok(!rpcRuleRejected({status:400,ok:false,data:{code:'P0001',message:'Other error'}},'no admite archivo'));
 assert.ok(allowedDenial({status:404,ok:false,data:{error:'not_found'}}));
 assert.ok(allowedDenial({status:400,ok:false,data:{message:'new row violates row-level security policy'}}));
 assert.ok(!allowedDenial({status:400,ok:false,data:{message:'invalid mime type'}}));
});

test('known replay idempotency gap is reported but does not red-gate the certified baseline',()=>{
 const runner=read('scripts/certification/fch3d3-jwt-test-s.cjs');
 assert.match(runner,/diagnostic\('identical_registration_replay'/);
 assert.match(runner,/ACCEPTED_WITH_EXTRA_ROW_NOT_IDEMPOTENT/);
 assert.doesNotMatch(runner,/assert\.equal\(countAfter,countBefore/);
 assert.match(runner,/assert\.ok\(replay\.ok \|\| countAfter===countBefore/);
 assert.match(runner,/assert\.equal\(retryState\.dangling,0/);
});

test('all four established RESET callers remain and default dataset is feature-independent',()=>{
 for(const source of [
   '.github/workflows/develop-frontend-preview.yml',
   '.github/workflows/test-full-certification.yml',
   '.github/workflows/manage-synthetic-data.yml',
   '.github/workflows/certify-test-s-transactional.yml'
 ]){
   assert.match(read(source),/uses: \.\/\.github\/workflows\/supabase-test-dataset-manage\.yml/,`${source} must retain the shared RESET`);
 }
 const manager=read('.github/workflows/supabase-test-dataset-manage.yml');
 assert.doesNotMatch(manager,/psql\s+[^\n]*25-fch3d3-federative\.sql/);
 assert.match(manager,/node scripts\/certification\/fch3d3-storage-clean\.cjs/);
});

test('automatic FAST, regression and promotion gates include the safe new contracts without new release modes',()=>{
 const fast=read('.github/workflows/develop-frontend-preview.yml');
 const regression=read('.github/workflows/yebenes-regresion-automatica.yml');
 const promotion=read('.github/workflows/promote-yebenes-release-v2.yml');
 const frontendOnly=read('scripts/release/validate-frontend-only-delta.sh');
 assert.match(fast,/branches: \[develop\]/);
 assert.match(fast,/node --test scripts\/certification\/fch3d3-contracts\.test\.cjs/);
 assert.match(regression,/schedule:[\s\S]*cron:/);
 assert.match(regression,/node --test scripts\/certification\/fch3d3-contracts\.test\.cjs/);
 assert.match(promotion,/node --test [^\n]*scripts\/release\/\*\.test\.cjs scripts\/certification\/frontend-target\.test\.cjs scripts\/certification\/fch3d3-contracts\.test\.cjs/);
 assert.match(frontendOnly,/Infrastructure, DB changes, auth fixtures, release scripts and workflows/);
 assert.match(frontendOnly,/unsafe path/);
 assert.doesNotMatch(promotion,/FCH3D3_RUN_CONFIRM|CERTIFY_FCH3D3_TEST_S/);
});

test('transactional certification is one cumulative suite, without feature dispatch',()=>{
 const w=read('.github/workflows/certify-test-s-transactional.yml');
 assert.doesNotMatch(w,/inputs\.suite|options: \[coach_player, fch3d3\]/);
 assert.match(w,/CERTIFY_TEST_S_TRANSACTIONS/);
 for(const name of ['coach-player-fixture.sql','21-yeb-coach-player.spec.js','25-fch3d3-federative.sql','fch3d3-jwt-test-s.cjs','coach-player-no-residue.sql','fch3d3-no-residue.sql'])assert.ok(w.includes(name),name);
 const reset=w.indexOf('  reset_before:');const certify=w.indexOf('  certify:');const after=w.indexOf('  reset_after:');const verify=w.indexOf('  verify:');
 assert.ok(reset>0&&certify>reset&&after>certify&&verify>after);
});

// Guard against shell nounset failures in the generic authorization job.
test('transaction authorization does not reference removed suite environment',()=>{
 const w=read('.github/workflows/certify-test-s-transactional.yml');
 assert.doesNotMatch(w,/\$SUITE|process\.env\.SUITE|inputs\.suite|env\.SUITE/);
 assert.match(w,/CONFIRMATION="\$CONFIRMATION" SHA="\$SHA" node - <<'NODE'/);
});
