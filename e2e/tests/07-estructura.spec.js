const { test, expect } = require('../config/fixtures');
test.beforeEach(async ({page}) => { await page.addInitScript(() => { window.YEBENES_ENVIRONMENT = 'test'; }); });
const { configuredPaths } = require('../config/target');
for (const route of configuredPaths()) {
  test(`YEB-BAS-08 estructura HTML sin identificadores duplicados ${route}`, async ({ page }) => {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const duplicates = await page.locator('[id]').evaluateAll(nodes => {
      const ids = nodes.map(n => n.id).filter(Boolean);
      return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
    });
    expect(duplicates, 'IDs HTML duplicados').toEqual([]);
  });
  test(`YEB-BAS-09 enlaces internos no contienen javascript: ${route}`, async ({ page }) => {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const unsafe = await page.locator('a[href]').evaluateAll(nodes => nodes.filter(n => /^javascript:/i.test(n.getAttribute('href').trim())).map(n => n.outerHTML.slice(0, 180)));
    expect(unsafe).toEqual([]);
  });
  test(`YEB-BAS-10 controles visibles no estan cortados fuera de pantalla ${route}`, async ({ page }) => {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const offscreen = await page.locator('button, input, select, textarea').evaluateAll(nodes => nodes.filter(n => {
      const r = n.getBoundingClientRect(); const style = getComputedStyle(n);
      return r.width > 0 && r.height > 0 && style.visibility !== 'hidden' && style.position !== 'fixed'
        && (r.left < -5 || r.right > innerWidth + 5);
    }).map(n => n.outerHTML.slice(0, 160)));
    expect(offscreen, 'Controles fuera del viewport horizontal').toEqual([]);
  });
}
