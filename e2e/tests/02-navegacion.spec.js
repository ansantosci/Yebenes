const { test, expect } = require('../config/fixtures');
test.beforeEach(async ({page}) => { await page.addInitScript(() => { window.YEBENES_ENVIRONMENT = 'test'; }); });
const fs = require('fs'); const path = require('path');
const { explore } = require('../config/helpers');
test('YEB-BAS-02 @smoke enlaces internos navegables y rutas descubiertas', async ({ page, baseURL }, testInfo) => {
  const result = await explore(page, baseURL, Number(process.env.E2E_MAX_CRAWL || 25));
  const dir = path.join('artifacts'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `routes-${testInfo.project.name}.json`), JSON.stringify(result, null, 2));
  await testInfo.attach('rutas-exploradas', { body: JSON.stringify(result, null, 2), contentType: 'application/json' });
  expect(result.paths.length).toBeGreaterThan(0);
  expect(result.failures, 'Fallo en rutas internas').toEqual([]);
});
