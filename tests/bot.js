// Автопилот: node tests/bot.js [трасса]. Проходит трассы на разных байках и печатает результат. Нужен Playwright.
const { open } = require('./lib');
(async () => {
  const only = process.argv[2], { br, pg, errs } = await open({ viewport: { width: 320, height: 200 } }, { q: 0, best: { forest: 9e5, canyon: 9e5, city: 9e5 } });
  await pg.evaluate(() => { FR.manual = true; });
  let bad = 0;
  for (const [track, bike] of [['forest', 'kink'], ['canyon', 'kink'], ['canyon', 'canyon'], ['city', 'kink'], ['city', 'sc']]) for (const style of ['plain', 'tricks']) {
    if (only && only !== track) continue;
    const r = await pg.evaluate(([track, bike, style]) => {
      Object.assign(FR.save, { track, bike }); FR.start(); const log = [], landed = []; let t = 0, dead = false, spun = false;
      while (FR.s.mode === 'ride' && t < 240) {
        const { p, tr } = FR.s, rock = tr.rocks.find(o => o.x > p.x - 30 && o.x < p.x + 700), coin = tr.coins.find(c => c.x > p.x + 30);
        let to = coin ? coin.d : 0; if (rock) to = rock.d > 0 ? Math.min(to, rock.d - 100) : Math.max(to, rock.d + 100);
        FR.press('gas', !p.air); FR.press('left', !p.air && p.d > to + 10); FR.press('right', !p.air && p.d < to - 10);
        FR.press('boost', !p.air && p.v < 560 && !!tr.jumps.find(j => j.kind === 'gap' && j.x0 - p.x < 500 && j.x1 > p.x));
        if (!p.air) spun = false;
        FR.press('back', style === 'tricks' && p.air && p.plan > 6.28 / FR.s.phys.spin + .25 && p.rot > -5.7);
        if (style === 'tricks' && p.air && p.plan > .85 && p.airT > .1 && !spun) { spun = true; FR.press('bar', true); FR.press('bar', false); }
        if (p.dead && !dead) log.push(Math.round(p.x) + ' ' + document.getElementById('call').textContent); dead = !!p.dead;
        FR.step(1 / 120); t += 1 / 120;
      }
      const s = FR.s; return { track, bike, style, sec: Math.round(t), done: s.p.x >= s.tr.finish, score: s.run.score, tricks: s.run.tricks, coins: s.run.coins + '/' + s.tr.coins.length, rocks: s.tr.rocks.length, falls: log };
    }, [track, bike, style]);
    console.log(JSON.stringify(r)); if (!r.done) bad++;
  }
  if (errs.length) console.log('Ошибки:', [...new Set(errs)]);
  await br.close(); process.exit(errs.length || bad ? 1 : 0);
})();
