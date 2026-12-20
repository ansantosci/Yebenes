const { test, expect } = require('../config/fixtures');
test.beforeEach(async ({page}) => { await page.addInitScript(() => { window.YEBENES_ENVIRONMENT = 'test'; }); });
const { configuredPaths } = require('../config/target');
for (const route of configuredPaths()) {
  test(`YEB-BAS-05 responsive: sin desbordamiento horizontal en ${route}`, async ({ page }, testInfo) => {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(450);
    const delta = await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth);
    expect(delta, `Desbordamiento horizontal ${delta}px (${testInfo.project.name})`).toBeLessThanOrEqual(3);
  });
}
