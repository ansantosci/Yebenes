const { test, expect } = require('../config/fixtures');
test.beforeEach(async ({page}) => { await page.addInitScript(() => { window.YEBENES_ENVIRONMENT = 'test'; }); });
const { configuredPaths } = require('../config/target');
for (const path of configuredPaths()) {
  test(`YEB-BAS-01 @smoke carga basica ${path}`, async ({ page }) => {
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response, 'Sin respuesta HTTP').not.toBeNull();
    expect(response.status(), 'HTTP de error').toBeLessThan(400);
    await expect(page.locator('body')).toBeVisible();
    expect((await page.locator('body').innerText()).trim().length).toBeGreaterThan(0);
  });
}
