// Запуск игры в Playwright. THREE_DIR=<папка three из npm> подменяет CDN локальными файлами.
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
exports.open = async (ctx = {}, save) => {
  const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), c = await br.newContext({ viewport: { width: 1280, height: 720 }, ...ctx }), pg = await c.newPage(), errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels|Automatic fallback/.test(m.text())) errs.push(m.text().slice(0, 600)); });
  if (process.env.THREE_DIR) await c.route('https://cdn.jsdelivr.net/npm/three@*/**', r => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(path.join(process.env.THREE_DIR, r.request().url().replace(/.*three@[\d.]+\//, ''))) }));
  if (save) await c.addInitScript(s => localStorage.setItem('freeride-save-1', JSON.stringify(s)), save);
  await pg.goto('file://' + path.resolve(__dirname, '../index.html')); await pg.waitForFunction(() => window.FR || /Не удалось|не дал/.test(document.getElementById('loadText').textContent), null, { timeout: 120000 });
  return { br, pg, errs };
};
