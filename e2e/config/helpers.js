const { expect } = require('@playwright/test');
const { configuredPaths } = require('./target');
function isPageUrl(href, baseURL) {
  try {
    const u = new URL(href, baseURL);
    return u.origin === new URL(baseURL).origin && ['http:', 'https:'].includes(u.protocol)
      && !/(logout|signout|cerrar.sesi[oó]n|eliminar|borrar|delete|remove|descargar|download|export|pagar)/i.test(u.pathname + u.search)
      && !/\.(pdf|jpg|jpeg|png|gif|webp|svg|zip|csv|xlsx|docx|ics|mp4)(\?|$)/i.test(u.pathname);
  } catch { return false; }
}
async function explore(page, baseURL, limit = 25) {
  const pending = [...configuredPaths()]; const seen = new Set(); const failures = [];
  while (pending.length && seen.size < limit) {
    const path = pending.shift();
    const u = new URL(path, baseURL);
    if (!isPageUrl(u.href, baseURL) || seen.has(u.pathname + u.search)) continue;
    seen.add(u.pathname + u.search);
    try {
      const response = await page.goto(u.href, { waitUntil: 'domcontentloaded' });
      if (!response || response.status() >= 400) { failures.push(`${u.pathname}: HTTP ${response?.status() ?? 'sin respuesta'}`); continue; }
      await expect(page.locator('body')).toBeVisible();
      const links = await page.locator('a[href]').evaluateAll(els => els.map(a => a.href));
      for (const href of links) {
        if (!isPageUrl(href, baseURL)) continue;
        const found = new URL(href);
        const route = found.pathname + found.search;
        if (!seen.has(route) && !pending.includes(route)) pending.push(route);
      }
    } catch (e) { failures.push(`${u.pathname}: ${String(e.message).slice(0, 250)}`); }
  }
  return { paths: [...seen], failures, pending: pending.length };
}
module.exports = { explore, isPageUrl };
