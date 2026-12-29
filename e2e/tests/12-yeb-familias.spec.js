const {test,expect}=require('../config/fixtures');
const {loginAs,available}=require('../config/auth');
function noMobile(t){t.skip(t.project.name!=='desktop','Los flujos autenticados se ejecutan en desktop; mobile en caso dedicado.');}
async function family(page,key='tutor'){
 await loginAs(page,key);
 await expect(page.locator('#familyView')).toBeVisible();
 // El shell se abre antes de terminar la carga asíncrona de jugadores.
 // No pulsar navegación ni perfil hasta que la tarjeta y sus handlers estén montados.
 await expect(page.locator('#familyPlayerSelector [data-family-select-player].active')).toBeVisible({timeout:30000});
 await expect(page.locator('#playersList .player-card[data-family-player]')).toBeVisible({timeout:30000});
}
test.describe('TEST-ACCESS Tutor/Familia',()=>{
 test.skip(!available('tutor'),'Sin E2E_TEST_PASSWORD; no certificar familias sin ejecutar');
 test('YEB-FAM-01 @auth: acceso familia y navegación sin funciones administrativas',async({page},t)=>{noMobile(t);await family(page);
   await expect(page.locator('#familyView')).toHaveClass(/active/);
   await expect(page.locator('#clubNav')).toBeHidden();
   await expect(page.locator('#addPlayerButton')).toBeVisible();
   await expect(page.locator('#familyPlayerSelector')).toBeAttached();
 });
 test('YEB-FAM-02 @auth @dataset: tutor muestra al menor TEST-ACCESS representado',async({page},t)=>{noMobile(t);await family(page);
   await expect(page.locator('#familyView')).toContainText('Jugador Menor TEST Acceso',{timeout:20000});
   await expect(page.locator('#familyPlayerCount')).not.toContainText('0 jugadores');
 });
 test('YEB-FAM-03 @auth: pestañas familiares cambian vista sin guardar datos',async({page},t)=>{noMobile(t);await family(page);
   for(const tab of ['data','docs','medical','inscription','summary']){
     const button=page.locator(`#familyContextNav [data-family-context-tab="${tab}"]`);
     await expect(button).toBeVisible();await button.click();
     await expect(button).toHaveClass(/active/);
     await expect(page.locator(`#playersList .player-card[data-family-player] [data-family-card-panel="${tab}"]`)).toBeVisible();
   }
 });
 test('YEB-FAM-04 @auth: alta de jugador abre y cierra sin escritura',async({page},t)=>{noMobile(t);await family(page);
   await page.locator('#addPlayerButton').click();await expect(page.locator('#playerModal')).toBeVisible();
   await expect(page.locator('#playerForm input[name="birth"]')).toBeAttached();
   await page.keyboard.press('Escape');
   await expect(page.locator('#playerModal')).toBeHidden();
 });
 test('YEB-FAM-05 @auth: logout revoca visualmente el acceso y retorna a login',async({page},t)=>{noMobile(t);await family(page);
   await page.locator('#logoutButton').click();
   await expect(page.locator('#authScreen')).toBeVisible({timeout:20000});
   await expect(page.locator('#appShell')).toBeHidden();
 });
 test('YEB-FAM-06 @auth: Mi cuenta conserva datos y ofrece pestañas de seguridad',async({page},t)=>{noMobile(t);await family(page);
   await page.locator('#familyContextNav [data-family-profile-action]').click();
   await expect(page.locator('#accountProfileModal')).toBeVisible();
   await expect(page.locator('#accountProfileRoles')).toContainText(/Familia|Tutor/i);
   await page.locator('#accountProfileModal [data-account-tab="security"]').click();
   await expect(page.locator('#accountProfileModal [data-account-panel="security"]')).toHaveClass(/active/);
   await page.locator('#closeAccountProfileModal').click();
   await expect(page.locator('#accountProfileModal')).toBeHidden();
 });
});
test.describe('TEST-ACCESS Jugador adulto',()=>{
 test.skip(!available('adult'),'Sin cuenta TEST-ACCESS de jugador');
 test('YEB-ADU-01 @auth @dataset: jugador adulto solo gestiona su ficha',async({page},t)=>{noMobile(t);await family(page,'adult');
   await expect(page.locator('#addPlayerButton')).toBeHidden();
   await expect(page.locator('#familyHeroTitle')).toContainText('tu ficha');
   await expect(page.locator('#clubNav')).toBeHidden();
   await expect(page.locator('#familyPlayerCount')).toContainText(/1 jugador|autorrepresentación/);
 });
 test('YEB-ADU-02 @auth: contexto de jugador no permite funciones de gestión',async({page},t)=>{noMobile(t);await family(page,'adult');
   for(const id of ['personsView','usersView','equipmentView','sponsorsView']) await expect(page.locator('#'+id)).toBeHidden();
 });
});
test.describe('Familia móvil',()=>{
 test.skip(!available('tutor'),'Sin credenciales TEST');
 test('YEB-FAM-07 @auth @mobile: tutor navega documentos y ficha en móvil emulado',async({page},t)=>{
   t.skip(t.project.name==='desktop','Solo emulaciones móviles');
   await family(page);
   // En móvil el menú contextual lateral está oculto por diseño:
   // la navegación visible son las pestañas de la tarjeta del jugador.
   const card=page.locator('#playersList .player-card[data-family-player]');
   for(const tab of ['docs','data']){
     const button=card.locator(`[data-family-card-tab="${tab}"]`);
     await expect(button).toBeVisible();await button.click();await expect(button).toHaveClass(/active/);
     await expect(card.locator(`[data-family-card-panel="${tab}"]`)).toBeVisible();
   }
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   expect(overflow).toBeLessThanOrEqual(4);
 });
});

test.describe('Validaciones de alta del menor en cuenta TEST-ACCESS',()=>{
 test.skip(!available('tutor'),'Sin E2E_TEST_PASSWORD');
 test('YEB-FAM-08 @auth: nacimiento adulto se rechaza al intentar inscribir como menor',async({page},t)=>{
  noMobile(t);await family(page);
  await page.locator('#addPlayerButton').click();await expect(page.locator('#playerModal')).toBeVisible();
  const form=page.locator('#playerForm');
  await form.locator('[name="name"]').fill('E2E');await form.locator('[name="surname1"]').fill('NO_CREAR');
  await form.locator('[name="birth"]').fill('2000-01-01');
  await form.locator('[name="playerEmail"]').fill('no-crear-e2e@yebenes.test');
  await form.locator('[name="playerEmailConfirm"]').fill('no-crear-e2e@yebenes.test');
  await form.locator('[name="dni"]').fill('12345678Z');
  await form.locator('input[type="checkbox"]').check();
  // La validación sigue bloqueando el alta: el mensaje usa el modal
  // de la aplicación (no el alert nativo del navegador).
  await form.locator('#savePlayer').click();
  await expect(page.locator('#appConfirmModal')).toBeVisible();
  await expect(page.locator('#appConfirmMessage')).toContainText(/menores de 18|adulto/i);
  await page.locator('#appConfirmAccept').click();
  await expect(page.locator('#appConfirmModal')).toBeHidden();
  await expect(page.locator('#playerModal')).toBeVisible();
 });
 test('YEB-FAM-09 @auth: jugador de 14 años exige DNI/NIE del propio menor',async({page},t)=>{
  noMobile(t);await family(page);await page.locator('#addPlayerButton').click();
  await page.locator('#playerForm [name="birth"]').fill('2012-01-01');
  await expect(page.locator('#playerForm [name="dni"]')).toHaveAttribute('required','');
  await expect(page.locator('#playerForm [name="childDocumentType"]')).toHaveAttribute('required','');
 });
 test('YEB-FAM-10 @auth: jugador de 16 años exige correo propio confirmado',async({page},t)=>{
  noMobile(t);await family(page);await page.locator('#addPlayerButton').click();
  await page.locator('#playerForm [name="birth"]').fill('2010-01-01');
  await expect(page.locator('#playerForm [name="playerEmail"]')).toHaveAttribute('required','');
  await expect(page.locator('#playerForm [name="playerEmailConfirm"]')).toHaveAttribute('required','');
 });
 test('YEB-FAM-11 @auth @dataset: resumen familiar distingue validación y aptitud médica real',async({page},t)=>{
  noMobile(t);await family(page);
  const card=page.locator('#playersList .player-card[data-family-player]').first();
  const data=card.locator('[data-family-card-panel="summary"] .check').filter({hasText:'Datos personales'});
  await expect(data).toContainText(/Validados por el club|Pendientes de validar|Correcciones solicitadas|Cancelada/);
  const medical=card.locator('[data-family-card-panel="summary"] .check').filter({hasText:'RRMM'});
  await expect(medical).toContainText(/Vigente|Vence en|No apto|Pendiente|caducado|Sin reconocimiento/i);
  await card.locator('[data-family-card-tab="medical"]').click();
  const detail=card.locator('[data-family-card-panel="medical"] .check').filter({hasText:'Estado RRMM'});
  await expect(detail).not.toBeEmpty();
  if(/No apto|Sin reconocimiento|Pendiente de resultados|caducado/i.test(await detail.innerText())){
    await expect(medical).not.toContainText('✓ Vigente');
  }
 });
 test('YEB-FAM-12 @auth: caída de consulta RRMM no se disfraza de dato ausente y permite reintentar',async({page},t)=>{
  noMobile(t);await family(page);
  const pattern='**/rest/v1/reconocimientos_medicos*';let interrupted=0;
  await page.route(pattern,route=>{
    if(route.request().method()!=='GET')return route.continue();
    interrupted++;
    return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({code:'FCH3E_SYNTHETIC_READ_FAILURE',message:'fallo de lectura simulado'})});
  });
  await page.evaluate(()=>renderRemoteFamily({refresh:true}));
  expect(interrupted).toBeGreaterThan(0);
  await expect(page.locator('#playersList .app-status-panel--danger')).toContainText('No se ha podido cargar toda la información');
  await expect(page.locator('#familyPlayerCount')).toContainText('Datos no disponibles');
  await page.unroute(pattern);
  await page.locator('#playersList .retry-remote-family').click();
  await expect(page.locator('#playersList .player-card[data-family-player]').first()).toBeVisible({timeout:30000});
 });
});
