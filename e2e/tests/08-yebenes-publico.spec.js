const {test, expect} = require('../config/fixtures');

// Solo lectura: no registra usuarios ni envía formularios.
test.beforeEach(async ({page}) => {
  await page.addInitScript(() => { window.YEBENES_ENVIRONMENT = 'test'; });
  await page.goto('/', {waitUntil:'domcontentloaded'});
});

test('YEB-PUB-01: se carga la identidad del club y los formularios de acceso', async ({page}) => {
  await expect(page.locator('#authScreen')).toBeAttached();
  await expect(page.locator('#loginForm input[name=email]')).toHaveAttribute('type','email');
  await expect(page.locator('#loginForm input[name=password]')).toHaveAttribute('type','password');
  await expect(page.locator('#showFamilySignup')).toBeAttached();
  await expect(page.locator('#forgotPasswordButton')).toBeAttached();
});

test('YEB-PUB-02: el cliente usa exclusivamente Supabase TEST', async ({page}) => {
  const env = await page.evaluate(() => ({env:window.YEBENES_ENVIRONMENT, url:window.YEBENES_CONFIG?.supabaseUrl}));
  expect(env.env).toBe('test');
  expect(env.url).toBe('https://eenzhtnwnimpqurjpaok.supabase.co');
});

test('YEB-PUB-03: registro universal sin perfiles prematuros', async ({page}) => {
  await page.locator('#showFamilySignup').click();
  await expect(page.locator('#familySignupForm')).toBeVisible();
  await expect(page.locator('#loginForm')).toBeHidden();
  await expect(page.locator('#familySignupForm input[name=emailConfirm]')).toBeAttached();
  await expect(page.locator('#familySignupForm input[name=signupMode]')).toHaveCount(0);
  await expect(page.locator('#regPeopleOnboarding')).toBeAttached();
  await page.locator('#showLogin').click();
  await expect(page.locator('#loginForm')).toBeVisible();
});

test('YEB-PUB-04: login vacío no envía datos', async ({page}) => {
  await expect(page.locator('#loginForm input[name=email]')).toHaveAttribute('required','');
  await expect(page.locator('#loginForm input[name=password]')).toHaveAttribute('required','');
  await page.locator('#loginForm button[type=submit]').click();
  const valid = await page.locator('#loginForm').evaluate(el=>el.checkValidity());
  expect(valid).toBe(false);
});

test('YEB-PUB-05: el árbol de vistas y diálogos de gestión existe', async ({page}) => {
  const views=['family','club','equipment','sponsors','medical','coaches','structure','rosters','history','persons','users'];
  for(const name of views) await expect(page.locator(`#${name}View`),name).toHaveCount(1);
  const dialogs=['sponsorModal','teamModal','seasonModal','personModal','appConfirmModal','rffmResultsModal','sessionExpiredModal'];
  for(const name of dialogs) await expect(page.locator(`#${name}`),name).toHaveCount(1);
});
