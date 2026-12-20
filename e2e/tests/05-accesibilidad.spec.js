const { test, expect } = require('../config/fixtures');
test.beforeEach(async ({page}) => { await page.addInitScript(() => { window.YEBENES_ENVIRONMENT = 'test'; }); });
const AxeBuilder = require('@axe-core/playwright').default;
const { configuredPaths } = require('../config/target');
for (const route of configuredPaths()) {
  test(`YEB-BAS-06 accesibilidad critica/seria ${route}`, async ({ page }, testInfo) => {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const report = await new AxeBuilder({ page }).analyze();
    const issues = report.violations.filter(v => ['critical', 'serious'].includes(v.impact));
    await testInfo.attach('axe-result', { body: JSON.stringify(report.violations, null, 2), contentType: 'application/json' });
    expect(issues.map(x => `${x.id}: ${x.nodes.length} elementos`)).toEqual([]);
  });
}
