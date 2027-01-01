'use strict';
/**
 * Browser checks for ONE ephemeral account created/removed by the parent
 * reg-people-positive-test-s.cjs. The local frontend is already started by
 * the existing Action 03. Browser contexts never share cookies or storage.
 * No public signup, no external email, no real identification document.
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
module.exports={guardLocalFrontend,configureIsolatedTestContext,beforeIdentity,afterIdentity,waitForProofStatus};
