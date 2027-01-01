'use strict';
/**
 * Browser checks for ONE ephemeral account created/removed by the parent
 * reg-people-positive-test-s.cjs. The local frontend is already started by
 * the existing Action 03. Browser contexts never share cookies or storage.
 * Public signup UI is tested with a LOCAL intercepted Auth response: no mail,
 * no Auth account creation and no writes to the remote project.
 * This helper NEVER writes a report containing credentials or test PII.
 */
const assert = require('node:assert/strict');
const {TEST_SUPABASE_ORIGIN} = require('../../e2e/config/target');

function guardLocalFrontend(raw) {
  const target = new URL(raw || 'http://127.0.0.1:8787');
  assert.equal(target.protocol,'http:','REG_PEOPLE_BROWSER_PROTOCOL_DENIED');
  assert.equal(target.hostname,'127.0.0.1','REG_PEOPLE_BROWSER_HOST_DENIED');
  assert.equal(target.port,'8787','REG_PEOPLE_BROWSER_PORT_DENIED');
  assert.equal(target.pathname,'/','REG_PEOPLE_BROWSER_PATH_DENIED');
  assert.equal(target.search,'','REG_PEOPLE_BROWSER_QUERY_DENIED');
  assert.equal(target.hash,'','REG_PEOPLE_BROWSER_FRAGMENT_DENIED');
  assert.equal(target.username,'','REG_PEOPLE_BROWSER_CREDENTIALS_DENIED');
  assert.equal(target.password,'','REG_PEOPLE_BROWSER_CREDENTIALS_DENIED');
  return target.href;
}
/**
 * The root URL on loopback defaults to DEMO unless TEST is selected before
 * index.html runs. Mirror the established e2e/config/fixtures.js pre-navigation
 * selection; never alter production's index.html environment routing.
 *
 * Fail closed on requests to any *other* Supabase project, before they can
 * carry credentials. This is separate from the existing TEST-S write guard.
 */
async function configureIsolatedTestContext(context) {
  await context.addInitScript(() => { window.YEBENES_ENVIRONMENT = 'test'; });
  const blocked = [];
  await context.route('**/*', async route => {
    const requestUrl = route.request().url();
    let dest;
    try { dest = new URL(requestUrl); }
    catch { blocked.push('invalid_url'); return route.abort('blockedbyclient'); }
    if (dest.hostname.toLowerCase().endsWith('.supabase.co') &&
        dest.origin !== TEST_SUPABASE_ORIGIN) {
      blocked.push('unapproved_supabase_origin');
      return route.abort('blockedbyclient');
    }
    return route.continue();
  });
  return () => assert.equal(blocked.length, 0,
    'REG_PEOPLE_BROWSER_CROSS_PROJECT_REQUEST_DENIED');
}
async function isolatedContext(fn) {
  guardLocalFrontend(process.env.REG_PEOPLE_BROWSER_BASE_URL);
  // Already installed by the SAME Action 03 for its allowlisted CP tests.
  // Lazy load keeps offline Node contracts independent of browser binaries.
  const {chromium} = require('../../e2e/node_modules/playwright');
  const browser = await chromium.launch({headless:true});
  try {
    const context = await browser.newContext({serviceWorkers:'block'});
    try {
      const assertNoCrossProjectRequests = await configureIsolatedTestContext(context);
      const page = await context.newPage();
      // Do not record traces, screenshots, HAR, videos or Auth tokens.
      page.setDefaultTimeout(16000);
      await fn(page);
      assertNoCrossProjectRequests();
    } finally {await context.close();}
  } finally {await browser.close();}
}
async function login(page,email,password) {
  const url=guardLocalFrontend(process.env.REG_PEOPLE_BROWSER_BASE_URL);
  const response=await page.goto(url,{waitUntil:'domcontentloaded'});
  assert.equal(response?.ok(),true,'REG_PEOPLE_BROWSER_LOCAL_FRONTEND_UNAVAILABLE');
  const target=await page.evaluate(()=>({environment:window.YEBENES_ENVIRONMENT,
    backend:window.YEBENES_CONFIG?.supabaseUrl}));
  assert.equal(target.environment,'test','REG_PEOPLE_BROWSER_ENVIRONMENT_DENIED');
  assert.equal(target.backend,`https://${process.env.SUPABASE_TEST_PROJECT_REF}.supabase.co`,
    'REG_PEOPLE_BROWSER_BACKEND_DENIED');
  await page.locator('#authScreen').waitFor({state:'visible',timeout:22000});
  await page.locator('#loginForm input[name="email"]').fill(email);
  await page.locator('#loginForm input[name="password"]').fill(password);
  await page.locator('#loginForm button[type="submit"]').click();
  await page.locator('#regPeopleOnboarding').waitFor({state:'visible',timeout:30000});
}
async function beforeIdentity(email,password) {
  try {await isolatedContext(async page=>{
    await login(page,email,password);
    await page.locator('#regPeopleIdentityForm').waitFor({state:'visible'});
    await page.locator('#regPeoplePostponeTop').click();
    await page.locator('#regPeopleDeferred').waitFor({state:'visible'});
    assert.equal(await page.locator('#appShell').isVisible(),false,
      'REG_PEOPLE_BROWSER_NO_ROLE_ACCESS_LEAK');
    await page.locator('#regPeopleResume').click();
    await page.locator('#regPeopleIdentityForm').waitFor({state:'visible'});
  });}catch(e){if(String(e.message).startsWith('REG_PEOPLE_'))throw e;throw Error('REG_PEOPLE_BROWSER_PRE_ONBOARDING_FAILED');}
}
/**
 * regPeopleShowOnboarding() exposes the proof section synchronously, but
 * regPeopleRefreshAccreditation() fills its text after an async RPC. Visibility
 * of the section is NOT evidence that the remote accreditation state loaded.
 * Wait for the initial loading placeholder to be replaced, then validate the
 * exact pending state. Never fabricate or override the displayed status.
 */
async function waitForProofStatus(page) {
  try {
    await page.waitForFunction(() => {
      const section = document.getElementById('regPeopleIdentityProof');
      const status = document.getElementById('regPeopleProofStatus');
      const text = String(status?.textContent || '').trim();
      return Boolean(section && !section.hidden && text && text !== 'Consultando estado...');
    }, null, {timeout: 30000});
  } catch {
    throw Error('REG_PEOPLE_BROWSER_PROOF_STATUS_NOT_SETTLED');
  }
  const text = await page.locator('#regPeopleProofStatus').innerText();
  assert.match(text, /Documento recibido\. Pendiente de comprobaci[oó]n/i,
    'REG_PEOPLE_BROWSER_PROOF_STATUS_MISSING');
  return text;
}
async function afterIdentity(email,password) {
  // Fresh browser process AND context: no cookies, no local PII, no Auth reuse.
  try {await isolatedContext(async page=>{
    await login(page,email,password);
    await page.locator('#regPeopleIdentityProof').waitFor({state:'visible',timeout:30000});
    await waitForProofStatus(page);
    assert.equal(await page.locator('#regPeopleIdentityForm').isVisible(),false,
      'REG_PEOPLE_BROWSER_IDENTITY_NOT_RECOVERED');
    assert.equal(await page.locator('#appShell').isVisible(),false,
      'REG_PEOPLE_BROWSER_NO_ROLE_ACCESS_LEAK');
    await page.locator('#regPeoplePostpone').click();
    await page.locator('#regPeopleDeferred').waitFor({state:'visible'});
  });}catch(e){if(String(e.message).startsWith('REG_PEOPLE_'))throw e;throw Error('REG_PEOPLE_BROWSER_SECOND_SESSION_FAILED');}
}

/**
 * The application sends session diagnostic telemetry when it boots, even for an
 * anonymous visitor. It is a real POST RPC (registrar_telemetria_sesion), NOT
 * part of the signup. In this read-only UI test, intercept and answer it only
 * for the exactly pinned TEST endpoint. Never forward a telemetry write.
 */
function isMockableBootTelemetry(method,rawUrl){
  try {
    const u=new URL(rawUrl);
    return method==='POST' && u.origin===TEST_SUPABASE_ORIGIN &&
      u.pathname==='/rest/v1/rpc/registrar_telemetria_sesion' &&
      u.search==='' && u.hash==='';
  }catch{return false;}
}
/**
 * Exercise the actual public signup UI without sending mail or creating any
 * Auth account. Both the exact signup request and the known boot telemetry RPC
 * are intercepted locally. Any other non-read HTTP request is blocked.
 * This certifies the form/client contract, NOT email delivery/link acceptance.
 */
async function publicSignupUiWithoutDelivery() {
  const observed=[];
  await isolatedContext(async page=>{
    const unexpectedWrites=[];
    await page.route('**/*',async route=>{
      const method=route.request().method();
      if(method!=='GET' && method!=='HEAD'){
        // Log only a method and a pathname from our pinned TEST project; no
        // query string, email, password, JWT, token or foreign URL in evidence.
        let safeTarget='other-origin';
        try { const u=new URL(route.request().url());
          if(u.origin===TEST_SUPABASE_ORIGIN)safeTarget=u.pathname;
        }catch{}
        unexpectedWrites.push(`${method} ${safeTarget}`);
        return route.abort('blockedbyclient');
      }
      return route.fallback(); // preserve configured cross-project guard
    });
    // Later page routes take precedence. No request matching this route reaches Auth.
    await page.route('**/auth/v1/signup**',async route=>{
      const req=route.request(),url=new URL(req.url());
      assert.equal(url.origin,TEST_SUPABASE_ORIGIN,'REG_PEOPLE_SIGNUP_WRONG_PROJECT');
      assert.equal(url.pathname,'/auth/v1/signup','REG_PEOPLE_SIGNUP_WRONG_ENDPOINT');
      assert.equal(req.method(),'POST','REG_PEOPLE_SIGNUP_WRONG_METHOD');
      const body=JSON.parse(req.postData()||'{}');
      assert.equal(body.email,'regpeople-final-ui@yebenes.test','REG_PEOPLE_SIGNUP_WRONG_EMAIL');
      assert.equal(body.data?.club_signup_birth_date,'1990-05-04','REG_PEOPLE_SIGNUP_BIRTH_NOT_PROPAGATED');
      assert.equal(body.data?.club_signup_adult_declared,true,'REG_PEOPLE_SIGNUP_ADULT_NOT_DECLARED');
      assert.equal(typeof body.data?.club_legal_version,'string','REG_PEOPLE_SIGNUP_LEGAL_VERSION_MISSING');
      assert.ok(body.data.club_legal_version.length>5,'REG_PEOPLE_SIGNUP_LEGAL_VERSION_INVALID');
      assert.ok(!body.data?.role && !body.data?.tipo_alta,'REG_PEOPLE_SIGNUP_PREASSIGNED_ROLE');
      observed.push('AUTH_REQUEST_INTERCEPTED');
      return route.fulfill({status:200,contentType:'application/json',headers:{'cache-control':'no-store'},
        body:JSON.stringify({user:{id:'b0000000-0000-4000-8000-000000000001',
          aud:'authenticated',role:'authenticated',email:'regpeople-final-ui@yebenes.test',
          email_confirmed_at:null,user_metadata:body.data,identities:[]},session:null})});
    });
    // The existing application runs remote session telemetry on anonymous boot.
    // Fulfill it only in the browser, without sending ANY RPC write to TEST-S.
    // This route is more specific than the generic write-denial route.
    await page.route('**/rest/v1/rpc/registrar_telemetria_sesion**',async route=>{
      const req=route.request();
      if(!isMockableBootTelemetry(req.method(),req.url())){
        unexpectedWrites.push('unapproved-telemetry-target');
        return route.abort('blockedbyclient');
      }
      return route.fulfill({status:200,contentType:'application/json',
        headers:{'cache-control':'no-store'},body:'null'});
    });
    const url=guardLocalFrontend(process.env.REG_PEOPLE_BROWSER_BASE_URL);
    const response=await page.goto(url,{waitUntil:'domcontentloaded'});
    assert.equal(response?.ok(),true,'REG_PEOPLE_SIGNUP_LOCAL_FRONTEND_UNAVAILABLE');
    const target=await page.evaluate(()=>({environment:window.YEBENES_ENVIRONMENT,
      backend:window.YEBENES_CONFIG?.supabaseUrl}));
    assert.equal(target.environment,'test','REG_PEOPLE_SIGNUP_ENVIRONMENT_DENIED');
    assert.equal(target.backend,TEST_SUPABASE_ORIGIN,'REG_PEOPLE_SIGNUP_BACKEND_DENIED');
    await page.locator('#authScreen').waitFor({state:'visible'});
    await page.locator('#showFamilySignup').click();
    const form=page.locator('#familySignupForm');
    await form.waitFor({state:'visible'});
    await form.locator('[name="email"]').fill('regpeople-final-ui@yebenes.test');
    await form.locator('[name="emailConfirm"]').fill('regpeople-final-ui@yebenes.test');
    await form.locator('[name="password"]').fill('Local-Mocked-Only-67!');
    await form.locator('[name="password2"]').fill('Local-Mocked-Only-67!');
    await page.locator('#openRegPeopleLegal').click();
    await page.locator('#regPeopleLegalModal').waitFor({state:'visible'});
    assert.equal(await page.locator('#regPeopleLegalAccept').isDisabled(),true,
      'REG_PEOPLE_LEGAL_ACCEPT_NOT_GATED');
    await page.locator('#regPeopleLegalScroll').evaluate(el=>{
      el.scrollTop=el.scrollHeight;el.dispatchEvent(new Event('scroll'));
    });
    await page.locator('#regPeopleLegalAccept').waitFor({state:'visible'});
    assert.equal(await page.locator('#regPeopleLegalAccept').isEnabled(),true,
      'REG_PEOPLE_LEGAL_NOT_ACCEPTABLE_AT_END');
    await page.locator('#regPeopleLegalAccept').click();
    assert.equal(await form.locator('[name="termsAccepted"]').isChecked(),true,
      'REG_PEOPLE_SIGNUP_LEGAL_NOT_ACCEPTED');
    const minor=new Date();minor.setUTCFullYear(minor.getUTCFullYear()-17);
    const minorIso=minor.toISOString().slice(0,10);
    await form.locator('[name="signupBirth"]').fill(minorIso);
    assert.equal(await form.evaluate(el=>el.checkValidity()),false,
      'REG_PEOPLE_MINOR_SIGNUP_FORM_NOT_BLOCKED');
    await form.locator('button[type="submit"]').click();
    assert.equal(observed.length,0,'REG_PEOPLE_MINOR_SIGNUP_SENT_AUTH_REQUEST');
    await form.locator('[name="signupBirth"]').fill('1990-05-04');
    assert.equal(await form.evaluate(el=>el.checkValidity()),true,
      'REG_PEOPLE_ADULT_SIGNUP_FORM_INVALID');
    await form.locator('button[type="submit"]').click();
    await page.locator('#loginForm').waitFor({state:'visible',timeout:16000});
    await page.locator('#confirmationContext').waitFor({state:'visible',timeout:16000});
    assert.deepEqual(observed,['AUTH_REQUEST_INTERCEPTED'],
      'REG_PEOPLE_SIGNUP_REQUEST_COUNT_WRONG');
    assert.deepEqual(unexpectedWrites,[],'REG_PEOPLE_SIGNUP_UNEXPECTED_NETWORK_MUTATION');
  });
  return true;
}

module.exports={guardLocalFrontend,configureIsolatedTestContext,beforeIdentity,afterIdentity,waitForProofStatus,isMockableBootTelemetry,publicSignupUiWithoutDelivery};
