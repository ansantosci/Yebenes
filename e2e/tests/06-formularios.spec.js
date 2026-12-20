const { test, expect } = require('../config/fixtures');
test.beforeEach(async ({page}) => { await page.addInitScript(() => { window.YEBENES_ENVIRONMENT = 'test'; }); });
const { configuredPaths } = require('../config/target');
for (const route of configuredPaths()) {
  test(`YEB-BAS-07 formularios: campos tienen identificacion ${route}`, async ({ page }) => {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const anonymous = await page.locator('input:not([type=hidden]):not([type=submit]):not([type=button]), select, textarea').evaluateAll(fields => {
      return fields.filter(el => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return false;
        const id = el.id;
        const label = id && document.querySelector(`label[for="${CSS.escape(id)}"]`);
        return !label && !el.closest('label') && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !el.getAttribute('title');
      }).map(el => el.outerHTML.slice(0, 200));
    });
    expect(anonymous, 'Campos visibles sin nombre accesible').toEqual([]);
  });
}
