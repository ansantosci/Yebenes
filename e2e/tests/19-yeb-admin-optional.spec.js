const {test,expect}=require('../config/fixtures');
const {loginAs,available,openView}=require('../config/auth');
test.describe('Administrador TEST (solo con cuenta explícitamente autorizada)',()=>{
 test.skip(!available('admin'),'E2E_ADMIN_EMAIL/E2E_ADMIN_PASSWORD no configuradas. No usar Admin DEMO.');
 test('YEB-ADM-01 @auth: administrador puede abrir alta de Persona y cancelar',async({page},t)=>{
  t.skip(t.project.name!=='desktop','Admin solo desktop');
  await loginAs(page,'admin','admin');await openView(page,'personsView');
  await expect(page.locator('#openPersonModal')).toBeVisible();await page.locator('#openPersonModal').click();
  await expect(page.locator('#personModal')).toBeVisible();
  await page.locator('#cancelPerson').click();await expect(page.locator('#personModal')).toBeHidden();
 });
});

test.describe('FCH-3E/I5 Representación en Administrador (solo lectura)',()=>{
 test.skip(!available('admin'),'Sin credenciales de administrador TEST-ACCESS');
 test('YEB-ADM-02 @auth: preparación de mayoría de edad no crea contraseñas ni ejecuta cambios',async({page},t)=>{
  t.skip(t.project.name!=='desktop','Administración solo desktop');
  await loginAs(page,'admin','admin');await openView(page,'clubView');await page.locator('[data-fch4-mode="list"]').click();
  await expect(page.locator('#adminTable tr.admin-row[data-id]').first()).toBeVisible({timeout:30000});
  await page.locator('#adminTable tr.admin-row[data-id]').first().click();
  await expect(page.locator('#adminPlayerModal')).toBeVisible({timeout:30000});
  await page.locator('#adminPlayerTabs [data-player-tab="data"]').click();
  await expect(page.locator('#selfRepresentationButton')).toBeVisible();
  await page.locator('#selfRepresentationButton').click();
  await expect(page.locator('#selfRepresentationModal')).toBeVisible();
  await expect(page.locator('#selfRepresentationRemoteStatus')).toBeVisible();
  await expect(page.locator('#selfRepresentationLegacyFields')).toBeHidden();
  await expect(page.locator('#selfRepresentationSubmit')).toBeHidden();
  await page.locator('#cancelSelfRepresentation').click();
  await expect(page.locator('#selfRepresentationModal')).toBeHidden();
 });
 test('YEB-ADM-03 @auth: tutor change only for minors, selection can be cancelled',async({page},t)=>{
  t.skip(t.project.name!=='desktop','Administración solo desktop');
  await loginAs(page,'admin','admin');await openView(page,'clubView');await page.locator('[data-fch4-mode="list"]').click();
  await expect(page.locator('#adminTable tr.admin-row[data-id]').first()).toBeVisible({timeout:30000});
  await page.locator('#adminTable tr.admin-row[data-id]').first().click();
  await expect(page.locator('#adminPlayerModal')).toBeVisible({timeout:30000});
  await page.locator('#adminPlayerTabs [data-player-tab="data"]').click();
  const change=page.locator('#changeTutorButton');
  if(await change.isVisible()){
    await change.click();await expect(page.locator('#changeTutorModal')).toBeVisible();
    await expect(page.locator('#changeTutorForm [name="legalException"]')).toBeHidden();
    await page.locator('#cancelChangeTutor').click();
    await expect(page.locator('#changeTutorModal')).toBeHidden();
  }else{await expect(change).toBeHidden();}
 });
});

// FCH-3E/I6: entirely read-only UX, cancel at the last confirmation (no RPC write).
test.describe('FCH-3E/I6 Estado operativo del jugador (solo lectura)',()=>{
 test.skip(!available('admin'),'Sin credenciales de administrador TEST-ACCESS');
 test('YEB-ADM-04 @auth: motivo y segunda confirmación de baja/reactivación son cancelables',async({page},t)=>{
  t.skip(t.project.name!=='desktop','Administración solo desktop');
  let activityWrites=0;
  page.on('request',request=>{if(request.url().includes('/rpc/perf01a_cambiar_actividad_jugador_autorizado_v2'))activityWrites++;});
  await loginAs(page,'admin','admin');await openView(page,'clubView');await page.locator('[data-fch4-mode="list"]').click();
  await expect(page.locator('#adminTable tr.admin-row[data-id]').first()).toBeVisible({timeout:30000});
  await page.locator('#adminTable tr.admin-row[data-id]').first().click();
  await expect(page.locator('#adminPlayerModal')).toBeVisible({timeout:30000});
  await page.locator('#adminPlayerTabs [data-player-tab="data"]').click();
  const button=page.locator('#togglePlayerActive');await expect(button).toBeVisible();
  await button.click();await expect(page.locator('#appConfirmModal')).toBeVisible();
  await expect(page.locator('#appConfirmInput')).toBeVisible();
  await page.locator('#appConfirmInput').fill('Revisión administrativa pendiente de la familia');
  await page.locator('#appConfirmAccept').click();
  await expect(page.locator('#appConfirmMessage')).toContainText('Motivo:');
  await page.locator('#appConfirmCancel').click();
  await expect(page.locator('#appConfirmModal')).toBeHidden();
  await expect(button).toBeEnabled();
  expect(activityWrites).toBe(0);
 });
});
