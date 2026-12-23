// Автопилот: node tests/bot.js [папка для скриншотов]. Проходит трассы и печатает результат. Нужен Playwright.
const { chromium } = require('playwright'), path = require('path');
const shots = process.argv[2];
(async () => {
  const br = await chromium.launch(), pg = await br.newPage({ viewport: { width: 1280, height: 720 } }), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + path.resolve(__dirname, '../index.html'));
  if (shots) { await pg.waitForTimeout(700); await pg.screenshot({ path: shots + '/menu.png' }); }
  let bad = 0;
  for (const [track, bike] of [['forest', 'kink'], ['canyon', 'kink'], ['canyon', 'canyon'], ['city', 'kink'], ['city', 'sc']]) for (const style of ['plain', 'tricks']) {
    const r = await pg.evaluate(([track, bike, style]) => {
      Object.assign(FR.save, { track, bike }); FR.start(); const log = []; let t = 0, dead = false, n = 0;
      while (FR.s.mode === 'ride' && t < 240) {
        const { p, tr } = FR.s; FR.press('right', !p.air); FR.press('boost', !p.air && p.v < 560 && !!tr.jumps.find(j => j.kind === 'gap' && j.x0 - p.x < 500 && j.x1 > p.x));
        if (style === 'tricks') {
          // сальто, только если до земли хватает времени
          if (!p.air) p.spun = false;
          if (p.air && p.airT < .02) { let k = 0, x = p.x, y = p.y, vy = p.vy; while (y < tr.H(x) && k < 3) { k += .02; vy += 22; x += p.vx * .02; y += vy * .02; } p.plan = k; n++; }
          const need = 6.28 / FR.s.phys.spin + .25;
          FR.press('left', p.air && p.plan > need && p.rot > -5.7);
          if (p.air && p.plan > .85 && p.airT > .1 && !p.spun) { p.spun = true; FR.press('bar', true); FR.press('bar', false); }
        } else FR.press('left', false);
        if (p.dead && !dead) log.push(Math.round(p.x) + ' ' + document.getElementById('call').textContent); dead = !!p.dead;
        FR.step(1 / 120); t += 1 / 120;
      }
      const s = FR.s; return { track, bike, style, sec: Math.round(t), done: s.p.x >= s.tr.finish, score: s.run.score, tricks: s.run.tricks, coins: s.run.coins + '/' + s.tr.coins.length, max: Math.round(s.phys.max), log };
    }, [track, bike, style]);
    console.log(JSON.stringify(r)); if (!r.done) bad++;
  }
  if (errs.length) console.log('Ошибки:', errs);
  await br.close(); process.exit(errs.length || bad ? 1 : 0);
})();
