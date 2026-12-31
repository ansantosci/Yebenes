const {test,expect}=require('../config/fixtures');
const {assertTest}=require('../config/auth');

test.beforeEach(async({page})=>{
 await page.goto('/',{waitUntil:'domcontentloaded'});
 await assertTest(page);
 await expect(page.locator('#authScreen')).toBeVisible({timeout:30000});
});

test('YEB-REG-01 @public: registro universal y vuelta al acceso',async({page})=>{
 await page.locator('#showFamilySignup').click();
 await expect(page.locator('#familySignupForm')).toBeVisible();
 await expect(page.locator('#loginForm')).toBeHidden();
 await expect(page.locator('#familySignupForm h1')).toContainText('Crear cuenta');
 await page.locator('#showLogin').click();
 await expect(page.locator('#loginForm')).toBeVisible();
 await expect(page.locator('#familySignupForm')).toBeHidden();
});

test('YEB-REG-02 @public: edad declarada, sin rol ni DNI en el alta Auth',async({page})=>{
 await page.locator('#showFamilySignup').click();
 const f=page.locator('#familySignupForm');
 await expect(f.locator('[name="emailConfirm"]')).toBeEnabled();
 await expect(f.locator('[name="password2"]')).toBeEnabled();
 await expect(f.locator('[name="signupBirth"]')).toHaveAttribute('type','date');
 await expect(f.locator('[name="signupBirth"]')).toHaveAttribute('required','');
 for(const field of ['signupMode','tutorDni','tutorDocumentType','birth','firstName','surname1','phone']){
  await expect(f.locator(`[name="${field}"]`)).toHaveCount(0);
 }
 await expect(page.locator('#regPeopleOnboarding')).toBeAttached();
 await expect(page.locator('#regPeopleIdentityForm input[name="birth"]')).toHaveCount(1);
 await expect(page.locator('#regPeopleGuardianChoice')).toBeAttached();
 await expect(page.locator('#regPeoplePlayerChoice')).toBeAttached();
 await expect(page.locator('#regPeopleAccountOnly')).toBeAttached();
});

test('YEB-REG-03 @public: identidad y documento de Tutor separados del alta',async({page})=>{
 await page.locator('#showFamilySignup').click();
 await expect(page.locator('#regPeopleTutorDocForm [name="documentType"]')).toBeAttached();
 await expect(page.locator('#regPeopleTutorDocForm [name="documentNumber"]')).toBeAttached();
 await expect(page.locator('#regPeoplePlayerApply')).toBeAttached();
 await expect(page.locator('#regPeopleOnboarding')).toBeHidden();
});

test('YEB-REG-04 @public: campos y consentimiento obligatorios, sin escritura',async({page})=>{
 await page.locator('#showFamilySignup').click();
 const f=page.locator('#familySignupForm');
 await expect(f.locator('[name="emailConfirm"]')).toHaveAttribute('required','');
 await expect(f.locator('[name="password2"]')).toHaveAttribute('required','');
 await expect(f.locator('input[type="checkbox"][required]')).toHaveCount(1);
 await f.locator('button[type="submit"]').click();
 expect(await f.evaluate(el=>el.checkValidity())).toBe(false);
 await expect(page.locator('#authScreen')).toBeVisible();
});

test('YEB-REG-05 @public: acceso vacío no envía datos',async({page})=>{
 const f=page.locator('#loginForm');
 await f.locator('button[type="submit"]').click();
 expect(await f.evaluate(el=>el.checkValidity())).toBe(false);
 await expect(page.locator('#authScreen')).toBeVisible();
});

test('YEB-REG-06 @public: recursos estáticos, manifest y version coherentes',async({page,request})=>{
 const info=await page.evaluate(()=>({version:window.YEBENES_APP_VERSION,icon:document.querySelector('link[rel="icon"]')?.href}));
 expect(info.version).toMatch(/^\d+\.\d+\.\d+$/);
 const vers=await request.get('version.json');expect(vers.ok()).toBe(true);
 expect((await vers.json()).version).toBe(info.version);
 for(const asset of ['styles.css','app.js','config.js','manifest.webmanifest','assets/club-shield.png']){
  const r=await request.get(asset);expect(r.ok(),asset+' '+r.status()).toBe(true);
 }
});


test('YEB-REG-07 @public: modal legal desbloquea consentimiento al llegar al final, sin envío',async({page})=>{
 await page.locator('#showFamilySignup').click();
 const checkbox=page.locator('#familySignupForm [name="termsAccepted"]');
 await expect(checkbox).toBeDisabled();
 await page.locator('#openRegPeopleLegal').click();
 const legal=page.locator('#regPeopleLegalModal');
 await expect(legal).toBeVisible();
 await expect(page.locator('#regPeopleLegalAccept')).toBeDisabled();
 await page.locator('#regPeopleLegalScroll').evaluate(el=>{el.scrollTop=el.scrollHeight;el.dispatchEvent(new Event('scroll'));});
 await expect(page.locator('#regPeopleLegalAccept')).toBeEnabled();
 await page.locator('#regPeopleLegalAccept').click();
 await expect(legal).toBeHidden();
 await expect(checkbox).toBeChecked();
 await expect(checkbox).toBeEnabled();
});

// No Auth signup request or writes: the browser rejects minors before submit.
test('YEB-REG-08 @public: fecha declarada menor impide el alta y DNI queda para onboarding',async({page})=>{
 await page.locator('#showFamilySignup').click();
 const f=page.locator('#familySignupForm'),birth=f.locator('[name="signupBirth"]');
 const minor=await page.evaluate(()=>{const d=new Date();d.setFullYear(d.getFullYear()-17);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');});
 await birth.fill(minor);
 await expect(birth).not.toBeValid();
 await expect(page.locator('#regPeopleSignupBirthHint')).toContainText('mayores de 18');
 expect(await f.evaluate(el=>el.checkValidity())).toBe(false);
 await expect(f.locator('[name="documentNumber"]')).toHaveCount(0);
 await expect(page.locator('#regPeopleIdentityForm [name="documentNumber"]')).toHaveCount(1);
});

// Public structural certification. No Auth, RLS or Storage writes.
test('YEB-REG-10 @public: document proof is part of Person onboarding and private admin panel',async({page})=>{
 await page.locator('#showFamilySignup').click();
 await expect(page.locator('#regPeopleIdentityProof')).toBeAttached();
 await expect(page.locator('#regPeopleProofUploadForm input[type="file"]')).toHaveAttribute('accept','image/jpeg,image/png,image/webp,application/pdf');
 await expect(page.locator('#regPeopleIdentityProof')).toBeHidden();
 await expect(page.locator('#personAdminProofPanel')).toBeAttached();
 await expect(page.locator('#personAdminProofState')).toBeAttached();
});


test('YEB-REG-07 @public: cierre de onboarding y acceso desde Perfil sin duplicar menu',async({page})=>{
 await expect(page.locator('#regPeoplePostponeTop')).toBeAttached();
 await expect(page.locator('#regPeoplePostpone')).toBeAttached();
 await expect(page.locator('#regPeopleResume')).toBeAttached();
 await expect(page.locator('#accountManageIdentityFunctions')).toBeAttached();
 await expect(page.locator('#regPeopleManageFunctions')).toHaveCount(0);
});
