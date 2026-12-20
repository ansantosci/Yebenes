const { test, expect } = require('../config/fixtures');
test.beforeEach(async ({page}) => { await page.addInitScript(() => { window.YEBENES_ENVIRONMENT = 'test'; }); });
const { configuredPaths } = require('../config/target');
for (const path of configuredPaths()) {
  test(`YEB-BAS-03 @smoke sin excepciones JS al entrar en ${path}`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(600);
    expect(errors).toEqual([]);
  });
  test(`YEB-BAS-04 imagenes visibles cargan en ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    const broken = await page.locator('img').evaluateAll(imgs => imgs.filter(i => {
      const rect = i.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && i.complete && i.naturalWidth === 0;
    }).map(i => i.currentSrc || i.src));
    expect(broken, 'Imagenes rotas en la zona renderizada').toEqual([]);
  });
}
