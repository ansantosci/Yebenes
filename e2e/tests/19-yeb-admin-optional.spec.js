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
