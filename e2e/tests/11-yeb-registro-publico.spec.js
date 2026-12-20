const {test,expect}=require('../config/fixtures');
const {assertTest}=require('../config/auth');
test.beforeEach(async({page})=>{
 await page.goto('/',{waitUntil:'domcontentloaded'});
 await assertTest(page);
 await expect(page.locator('#authScreen')).toBeVisible({timeout:30000});
});
test('YEB-REG-01 @public: alternar login, alta familia y volver',async({page})=>{
 await page.locator('#showFamilySignup').click();
 await expect(page.locator('#familySignupForm')).toBeVisible();
 await expect(page.locator('#loginForm')).toBeHidden();
 await page.locator('#showLogin').click();
 await expect(page.locator('#loginForm')).toBeVisible();
 await expect(page.locator('#familySignupForm')).toBeHidden();
});
test('YEB-REG-02 @public: tutor exige documento y permite NIE',async({page})=>{
 await page.locator('#showFamilySignup').click();
 const f=page.locator('#familySignupForm');
 await expect(f.locator('[name="tutorDni"]')).toBeEnabled();
 await expect(f.locator('[name="tutorDni"]')).toHaveAttribute('required','');
 await f.locator('[name="tutorDocumentType"]').selectOption('nie');
 await expect(f.locator('[name="tutorDocumentType"]')).toHaveValue('nie');
 await expect(page.locator('#guardianSignupFields')).toBeVisible();
 await expect(page.locator('#selfSignupFields')).toBeHidden();
});
test('YEB-REG-03 @public: adulto cambia a alta propia sin documento de tutor',async({page})=>{
 await page.locator('#showFamilySignup').click();
 const f=page.locator('#familySignupForm');
 await f.locator('[name="signupMode"][value="self"]').check();
 await expect(page.locator('#selfSignupFields')).toBeVisible();
 await expect(page.locator('#guardianSignupFields')).toBeHidden();
 await expect(f.locator('[name="tutorDni"]')).toBeDisabled();
 await expect(f.locator('[name="selfDocumentType"]')).toBeEnabled();
 await expect(f.locator('[data-category-calculated]')).toBeAttached();
});
test('YEB-REG-04 @public: alta exige datos y consentimiento antes de enviar',async({page})=>{
 await page.locator('#showFamilySignup').click();
 const f=page.locator('#familySignupForm');
 await expect(f.locator('[name="emailConfirm"]')).toHaveAttribute('required','');
 await expect(f.locator('[name="password2"]')).toHaveAttribute('required','');
 await expect(f.locator('input[type="checkbox"][required]')).toHaveCount(1);
 await f.locator('button[type="submit"]').click();
 expect(await f.evaluate(el=>el.checkValidity())).toBe(false);
 await expect(page.locator('#authScreen')).toBeVisible();
});
test('YEB-REG-05 @public: acceso no envía formulario vacío',async({page})=>{
 const f=page.locator('#loginForm');
 await f.locator('button[type="submit"]').click();
 expect(await f.evaluate(el=>el.checkValidity())).toBe(false);
 await expect(page.locator('#authScreen')).toBeVisible();
});
test('YEB-REG-06 @public: recursos estáticos, manifest y version coherentes',async({page,request})=>{
 const info=await page.evaluate(()=>({version:window.YEBENES_APP_VERSION,icon:document.querySelector('link[rel="icon"]')?.href}));
 expect(info.version).toMatch(/^\d+\.\d+\.\d+$/);
 const vers=await request.get('version.json'); expect(vers.ok()).toBe(true);
 expect((await vers.json()).version).toBe(info.version);
 for(const asset of ['styles.css','app.js','config.js','manifest.webmanifest','assets/club-shield.png']){
  const r=await request.get(asset);expect(r.ok(),asset+' '+r.status()).toBe(true);
 }
});
