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
  // Desktop uses the visible contextual sidebar; card tabs are mobile-only.
  const medicalNav=page.locator('#familyContextNav [data-family-context-tab="medical"]');
  await expect(medicalNav).toBeVisible();
  await medicalNav.click();
  await expect(card.locator('[data-family-card-panel="medical"]')).toBeVisible();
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

// FCH-3E/I3: read-only edit smoke. Compose a client-side complex name for the
// test session; inspect prefilled fields; close without submitting or writing.
test.describe('FCH-3E/I3 · identidad estructurada en editores',()=>{
  test.skip(!available('tutor'),'Sin cuenta TEST-ACCESS tutor');
  test('YEB-FAM-13 @auth: nombres y dos apellidos compuestos no se fragmentan al editar',async({page},t)=>{
    noMobile(t);await family(page);
    const id=await page.evaluate(()=>{
      const p=remoteFamilyPlayers[0];
      p.name='María del Carmen De la Cruz Pérez García';
      p.firstName='María del Carmen';p.surname1='De la Cruz';p.surname2='Pérez García';
      return p.id;
    });
    await page.evaluate(id=>openRemoteFamilyEdit(id),id);
    const dialog=page.locator('#playerModal');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('#playerForm [name="name"]')).toHaveValue('María del Carmen');
    await expect(dialog.locator('#playerForm [name="surname1"]')).toHaveValue('De la Cruz');
    await expect(dialog.locator('#playerForm [name="surname2"]')).toHaveValue('Pérez García');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });
});
test.describe('FCH-3E/I3 · identidad de jugador adulto',()=>{
  test.skip(!available('adult'),'Sin cuenta TEST-ACCESS jugador adulto');
  test('YEB-ADU-03 @auth: el editor autorrepresentado conserva nombre y apellidos compuestos',async({page},t)=>{
    noMobile(t);await family(page,'adult');
    const id=await page.evaluate(()=>{
      const p=remoteFamilyPlayers[0];
      p.name='José María Fernández de la Hoz García López';
      p.firstName='José María';p.surname1='Fernández de la Hoz';p.surname2='García López';
      return p.id;
    });
    await page.evaluate(id=>openSelfPlayerEdit(id),id);
    const dialog=page.locator('dialog.app-modal.modal-ui-shell:visible').filter({has:page.locator('.self-player-form')});
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('[name="name"]')).toHaveValue('José María');
    await expect(dialog.locator('[name="surname1"]')).toHaveValue('Fernández de la Hoz');
    await expect(dialog.locator('[name="surname2"]')).toHaveValue('García López');
    await dialog.locator('.modal-ui-close').click();
    await expect(dialog).toBeHidden();
  });
});

// FCH-3E/I4: read-only season renewal UX; the test NEVER invokes the write RPC.
test.describe('FCH-3E/I4 · renovación de temporada',()=>{
 test.skip(!available('tutor'),'Sin cuenta TEST-ACCESS tutor');
 test('YEB-FAM-14 @auth: la inscripción existente no muestra renovación',async({page},t)=>{
   noMobile(t);await family(page);
   await expect(page.locator('#playersList .player-card[data-family-player]')).toBeVisible();
   await expect(page.locator('#playersList .renew-remote-inscription')).toHaveCount(0);
 });
 test('YEB-FAM-15 @auth: una ficha sin temporada ofrece renovar y permite cancelar sin escritura',async({page},t)=>{
   noMobile(t);await family(page);
   const eligible=await page.evaluate(()=>{
     const p=remoteFamilyPlayers.find(x=>x.inscription&&x.active!==false&&ageOn(x.birth)!==null&&ageOn(x.birth)<18);
     if(!p||dbActiveSeason()?.status!=='activa')return false;
     // Client-side ephemeral fixture ONLY. No Supabase write and no state persisted.
     p.inscription=null;paintRemoteFamily();return true;
   });
   t.skip(!eligible,'El dataset TEST-ACCESS no tiene un menor representado con temporada activa');
   const button=page.locator('#playersList .renew-remote-inscription');
   await expect(button).toBeVisible();await button.click();
   await expect(page.locator('#appConfirmModal')).toBeVisible();
   await expect(page.locator('#appConfirmMessage')).toContainText(/temporadas anteriores/);
   await page.locator('#appConfirmCancel').click();
   await expect(page.locator('#appConfirmModal')).toBeHidden();
   await expect(button).toBeEnabled();
 });
});
test.describe('FCH-3E/I4 · renovación de jugador adulto',()=>{
 test.skip(!available('adult'),'Sin cuenta TEST-ACCESS jugador adulto');
 test('YEB-ADU-04 @auth: adulto sin inscripción solicita desde su perfil, cancelar no escribe',async({page},t)=>{
   noMobile(t);await family(page,'adult');
   const eligible=await page.evaluate(()=>{
     const p=remoteFamilyPlayers.find(x=>x.inscription&&x.active!==false&&ageOn(x.birth)>=18);
     if(!p||dbActiveSeason()?.status!=='activa')return false;
     p.inscription=null;paintRemoteFamily();return true;
   });
   t.skip(!eligible,'El dataset TEST-ACCESS no tiene un adulto activo');
   const button=page.locator('#playersList .renew-remote-inscription');
   await expect(button).toBeVisible();await button.click();
   await expect(page.locator('#appConfirmModal')).toBeVisible();
   await page.locator('#appConfirmCancel').click();
   await expect(page.locator('#appConfirmModal')).toBeHidden();
 });
});

// FCH-3E/I7: in-memory synthetic correction data, no backend changes or uploads.
test.describe('FCH-3E/I7 · solicitudes y navegación de subsanaciones',()=>{
 test.skip(!available('tutor'),'Sin cuenta TEST-ACCESS tutor');
 test('YEB-FAM-16 @auth @readonly: avisos globales abren el documento concreto devuelto',async({page},t)=>{
  noMobile(t);await family(page);
  const prepared=await page.evaluate(()=>{
   const p=remoteFamilyPlayers.find(x=>x.inscription);
   if(!p)return false;
   p.inscription={...p.inscription,estado:'devuelta_familia',observaciones:'FCH3E-E2E-Revisar datos'};
   p.requirements=[...(p.requirements||[]),
    {id:'fch3e-e2e-doc-a',nombre:'FCH3E documento A',requiere_archivo:true,estado:'rechazado',motivo_rechazo:'FCH3E-E2E-Motivo A'},
    {id:'fch3e-e2e-doc-b',nombre:'FCH3E documento B',requiere_archivo:true,estado:'nueva_version_solicitada',motivo_nueva_version:'FCH3E-E2E-Motivo B'}];
   paintRemoteFamily();return true;
  });
  t.skip(!prepared,'El dataset no tiene inscripción accesible para el tutor');
  const banner=page.locator('#familyActionBanner');
  await expect(banner).toBeVisible();
  await expect(banner.locator('[data-requirement="fch3e-e2e-doc-a"]')).toBeVisible();
  await expect(banner.locator('[data-requirement="fch3e-e2e-doc-b"]')).toBeVisible();
  await expect(banner).toContainText('FCH3E-E2E-Revisar datos');
  await banner.locator('[data-requirement="fch3e-e2e-doc-b"]').click();
  await expect(page.locator('#documentModal')).toBeVisible();
  await expect(page.locator('#documentModal [data-document-requirement="fch3e-e2e-doc-b"]')).toHaveClass(/family-requirement-target/);
  await page.locator('#closeDocumentModal').click();
  await expect(page.locator('#documentModal')).toBeHidden();
  await expect(page.locator('#playersList [data-family-card-panel="docs"]')).toBeVisible();
 });
});
test.describe('FCH-3E/I7 · modal del adulto',()=>{
 test.skip(!available('adult'),'Sin cuenta TEST-ACCESS jugador adulto');
 test('YEB-ADU-05 @auth @readonly: editor usa ModalUI, abre y cierra sin escritura',async({page},t)=>{
  noMobile(t);await family(page,'adult');
  // On desktop the edit action belongs to the Data panel, not Summary.
  const dataNav=page.locator('#familyContextNav [data-family-context-tab="data"]');
  await expect(dataNav).toBeVisible();await dataNav.click();
  const selected=page.locator('#playersList .player-card[data-family-player]').first();
  await expect(selected.locator('[data-family-card-panel="data"]')).toBeVisible();
  const button=selected.locator('[data-family-card-panel="data"] .edit-self-player');
  await expect(button).toBeVisible();await button.click();
  const dialog=page.locator('dialog.app-modal.modal-ui-shell:visible').filter({has:page.locator('.self-player-form')});
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.app-modal__head')).toBeVisible();
  await expect(dialog.locator('.app-modal__body .self-player-form')).toBeVisible();
  await dialog.locator('.modal-ui-close').click();
  await expect(dialog).toBeHidden();
 });
});
