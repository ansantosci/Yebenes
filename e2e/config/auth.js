'use strict';
const {expect}=require('@playwright/test');
const {TEST_SUPABASE_ORIGIN}=require('./target');
// Official TEST-ACCESS identities from docs/architecture/test-datasets.md and scripts/bootstrap-test-access.mjs.
const accounts=Object.freeze({
 club:['club.test@yebenes.test','club'],coach:['coach.test@yebenes.test','coach'],
 coachPlayer:['coach-player.test@yebenes.test','coach'],tutor:['tutor.test@yebenes.test','family'],
 adult:['player-adult.test@yebenes.test','player'],multi:['multiprofile.test@yebenes.test','club'],
 tutor1:['tutor-family-1.test@yebenes.test','family'],tutor2:['tutor-family-2.test@yebenes.test','family'],
 tutor3:['tutor-family-3.test@yebenes.test','family'],admin:[process.env.E2E_ADMIN_EMAIL||'','admin']
});
function available(key){return Boolean(accounts[key]?.[0]&&(key==='admin'?process.env.E2E_ADMIN_PASSWORD:process.env.E2E_TEST_PASSWORD));}
async function assertTest(page){
  const info=await page.evaluate(()=>({environment:window.YEBENES_ENVIRONMENT,name:window.YEBENES_CONFIG?.name,endpoint:window.YEBENES_CONFIG?.supabaseUrl}));
  expect(info,'Bloqueado: el front no esta conectado a Supabase TEST').toEqual({environment:'test',name:'TEST',endpoint:TEST_SUPABASE_ORIGIN});
}
async function loginAs(page,key,role){
  const account=accounts[key];if(!account||!available(key))throw Error('Cuenta TEST-ACCESS sin credenciales: '+key);
  const [email,expectedRole]=account;
  const password=key==='admin'?process.env.E2E_ADMIN_PASSWORD:process.env.E2E_TEST_PASSWORD;
  const alerts=[];
  page.on('dialog',async dialog=>{alerts.push(dialog.message().slice(0,230));await dialog.dismiss();});
  const response=await page.goto('/',{waitUntil:'domcontentloaded'});
  expect(response?.ok(),'El servidor web no ha respondido 2xx').toBe(true);
  await expect(page.locator('#authScreen')).toBeVisible({timeout:30000});
  await assertTest(page);
  await page.locator('#loginForm input[name="email"]').fill(email);
  await page.locator('#loginForm input[name="password"]').fill(password);
  await page.locator('#loginForm button[type="submit"]').click();
  await expect.poll(async()=>await page.locator('#appShell').isVisible()||await page.locator('#roleChooserModal').evaluate(el=>el.open),{timeout:35000,message:'No se completo login TEST: '+key}).toBe(true);
  const wanted=role||expectedRole;
  if(await page.locator('#roleChooserModal').evaluate(el=>el.open)){
    await page.locator(`#roleChooserModal [data-role="${wanted}"]`).click();
  }
  await expect(page.locator('#appShell')).toBeVisible({timeout:35000});
  await assertTest(page);
  const actual=await page.evaluate(async()=>{
    const r=await sb.auth.getUser();return r.error?'ERROR':r.data?.user?.email?.toLowerCase()||'';
  });
  expect(actual,'La identidad no corresponde al usuario sintetico previsto').toBe(email);
  expect(alerts,'Alertas durante el login '+key).toEqual([]);
  await expect(page.locator('#currentRoleLabel')).not.toBeEmpty();
  return {email,key,role:wanted};
}
async function switchRole(page,role){
  await expect(page.locator('#roleSwitchButton')).toBeVisible();
  await page.locator('#roleSwitchButton').click();
  await expect(page.locator('#roleChooserModal')).toBeVisible();
  await page.locator(`#roleChooserModal [data-role="${role}"]`).click();
  await expect(page.locator('#roleChooserModal')).not.toBeVisible();
  await expect(page.locator('#appShell')).toBeVisible();
}
async function openSidebar(page){
  const s=page.locator('#clubSidebar');
  if(!(await s.isVisible())){
    await expect(page.locator('#sidebarMenuButton')).toBeVisible({timeout:5000});
    await page.locator('#sidebarMenuButton').click();
    await expect(s).toBeVisible();
  }
}
async function openView(page,name){
  await openSidebar(page);
  const nav=page.locator(`#clubNav [data-club-view="${name}"]`);
  await expect(nav,'Vista no permitida/accesible: '+name).toBeVisible();
  await nav.click();
  await expect(page.locator('#'+name)).toHaveClass(/active/);
  await expect(page.locator('#'+name)).toBeVisible();
}
async function visibleNav(page){
  return await page.locator('#clubNav [data-club-view],#rffmResultsNavButton').evaluateAll(nodes=>nodes.filter(el=>getComputedStyle(el).display!=='none'&&!el.classList.contains('hidden')).map(el=>el.dataset.clubView||'rffmResultsNavButton'));
}
module.exports={accounts,available,loginAs,assertTest,switchRole,openSidebar,openView,visibleNav};
