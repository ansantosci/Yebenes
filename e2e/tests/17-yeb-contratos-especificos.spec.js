const {test,expect}=require('../config/fixtures');
const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(process.env.E2E_SOURCE_DIR||'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
test.skip(!fs.existsSync(path.join(root,'index.html')),'Configura E2E_SOURCE_DIR para auditar el código real');
test('YEB-CON-01 @source: versión coherente en HTML/CSS/JS',()=>{
  const h=read('index.html'),v=JSON.parse(read('version.json')).version;
  expect(v).toMatch(/^\d+\.\d+\.\d+$/);
  expect(h).toContain(`YEBENES_APP_VERSION = '${v}'`);
  expect(h).toContain(`styles.css?v=${v}`);expect(h).toContain(`app.js?v=${v}`);
});
test('YEB-CON-02 @source: TEST y develop comparten backend, DEMO separado',()=>{
  const c=read('config.js');
  const refs=[...c.matchAll(/supabaseUrl:\s*'(https:\/\/[^']+)'/g)].map(m=>m[1]);
  expect(refs).toHaveLength(3);
  expect(refs[0]).not.toBe(refs[1]);expect(refs[1]).toBe(refs[2]);
  expect(refs[1]).toBe('https://eenzhtnwnimpqurjpaok.supabase.co');
});
test('YEB-CON-03 @source: identidad por capacidades y perfil de navegación separado',()=>{
  const js=read('app.js');
  expect(js).toContain("sb.rpc('mis_capacidades')");
  expect(js).toMatch(/function capabilitiesForRole\(/);
  expect(js).toMatch(/function applyCapabilityNavigation\(/);
  expect(js).toMatch(/function resetSensitiveContextForIdentityChange\(/);
});
test('YEB-CON-04 @source: existe ciclo de TEST-S con reset registrado y fixture de acceso',()=>{
  expect(fs.existsSync(path.join(root,'supabase/seed/test-data/01-reset-test-s.sql'))).toBe(true);
  expect(fs.existsSync(path.join(root,'supabase/seed/test-data/10-test-s-v1-baseline.sql'))).toBe(true);
  const boot=read('scripts/bootstrap-test-access.mjs');
  for(const s of ['club.test@yebenes.test','coach.test@yebenes.test','tutor.test@yebenes.test','player-adult.test@yebenes.test','multiprofile.test@yebenes.test'])expect(boot).toContain(s);
});
test('YEB-CON-05 @source: modalidades F5, F7 y F11 están soportadas por BD',()=>{
  const schema=read('supabase/migrations/097_equipos_modalidad_f5.sql');
  expect(schema).toContain('F5');
  const h=read('index.html');for(const mode of ['F7','F11'])expect(h).toContain(mode);
});
test('YEB-CON-06 @source: controles de escritura crítica siguen presentes en HTML',()=>{
  const h=read('index.html');
  for(const id of ['savePlayer','saveWorkflow','saveTeamAssignment','savePersonRoles','saveAccountPhone'])expect(h).toContain(`id="${id}"`);
});
