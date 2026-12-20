const {test,expect}=require('../config/fixtures');
const fs=require('fs');const path=require('path');
const root=process.env.E2E_SOURCE_DIR;
test.skip(!root || !fs.existsSync(path.join(root,'index.html')),'Configura E2E_SOURCE_DIR para auditar el código fuente');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
test('YEB-SRC-01: frontend declara los tres entornos',()=>{
  const s=read('config.js');
  for(const env of ['demo','test','develop'])expect(s).toMatch(new RegExp(`\\b${env}: Object\\.freeze`));
});
test('YEB-SRC-02: no se publican claves privilegiadas en config',()=>{
  const s=read('config.js');
  expect(s).not.toMatch(/(?:service_role|sb_secret_)[A-Za-z0-9_-]{12,}/);
});
test('YEB-SRC-03: se mantienen rutas funcionales críticas',()=>{
  const s=read('index.html');
  for(const id of ['clubView','familyView','medicalView','coachesView','structureView','historyView','personsView','usersView','equipmentView','sponsorsView','rostersView','teamRffmForm','appConfirmModal'])expect(s).toContain(`id="${id}"`);
});
test('YEB-SRC-04: hay versión de despliegue y manifest',()=>{
  expect(JSON.parse(read('version.json')).version).toBeTruthy();
  expect(fs.existsSync(path.join(root,'manifest.webmanifest'))).toBe(true);
});
