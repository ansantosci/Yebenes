const {test,expect}=require('../config/fixtures');
const {loginAs,available}=require('../config/auth');
const {allowWrites}=require('../config/target');
test.describe('TEST-ACCESS: operación transaccional de prueba reversible',()=>{
 test.skip(!available('tutor')||!allowWrites(),'Escrituras deshabilitadas: configurar E2E_ENABLE_WRITES=YES_TEST_ONLY y E2E_WRITE_CONFIRM=SOLO_TEST_SINTETICO');
 test('YEB-WRT-01 @write: modificar teléfono sintético, comprobar persistencia y restaurar',async({page},t)=>{
  t.skip(t.project.name!=='desktop','Un único perfil de ejecución para evitar colisiones');
  await loginAs(page,'tutor');
  async function profile(){await page.locator('#familyContextNav [data-family-profile-action]').click();await expect(page.locator('#accountProfileModal')).toBeVisible();}
  async function save(phone){await page.locator('#accountPhone').fill(phone);await page.locator('#saveAccountPhone').click();await expect(page.locator('#accountPhoneFeedback')).toContainText('Teléfono actualizado.',{timeout:20000});}
  await profile();
  const original=await page.locator('#accountPhone').inputValue();
  const newPhone= original==='600000123'?'600000124':'600000123';
  let changed=false,restoreFailure=null;
  try{
   await save(newPhone);changed=true;
   await page.locator('#closeAccountProfileModal').click();
   await page.reload({waitUntil:'domcontentloaded'});
   await expect(page.locator('#familyView')).toBeVisible({timeout:30000});
   await profile();
   await expect(page.locator('#accountPhone')).toHaveValue(newPhone);
  }finally{
   // Try to restore even if persistence verification failed: never leave a synthetic fixture modified.
   try{
    if(!await page.locator('#accountProfileModal').isVisible()){
     if(!await page.locator('#familyView').isVisible())await page.reload();
     await profile();
    }
    if(changed || (await page.locator('#accountPhone').inputValue())!==original)await save(original);
    await page.locator('#closeAccountProfileModal').click();
    await page.reload({waitUntil:'domcontentloaded'});
    await expect(page.locator('#familyView')).toBeVisible({timeout:30000});
    await profile();await expect(page.locator('#accountPhone')).toHaveValue(original);
   }catch(e){restoreFailure=e.message;}
  }
  expect(restoreFailure,'ALERTA: no se pudo restaurar el teléfono del usuario TEST-ACCESS').toBeNull();
 });
});
