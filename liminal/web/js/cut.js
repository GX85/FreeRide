// Катсцены: их рисует ребёнок, штрих за штрихом. Экран загрузки и смерть тоже его рисунки.
import { pen, crayon, BLK, RED, BLU, YEL, GRN } from './studio.js';
const mix = (a, b, k) => a + (b - a) * k;
let paper; export function sheet() {             // бумага: пятна, сгибы, грязь по краям
  if (paper) return paper; const c = paper = document.createElement('canvas'); c.width = 1600; c.height = 1000; const g = c.getContext('2d'); g.fillStyle = '#b8ab8b'; g.fillRect(0, 0, 1600, 1000); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 90; i++) { const x = r() * 1600, y = r() * 1000, R = 40 + r() * 240, G = g.createRadialGradient(x, y, 0, x, y, R); G.addColorStop(0, `rgba(${i % 3 ? '92,72,42' : '214,204,176'},${.03 + r() * .08})`); G.addColorStop(1, 'rgba(92,72,42,0)'); g.fillStyle = G; g.fillRect(x - R, y - R, R * 2, R * 2); } for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${r() < .5 ? '40,30,18' : '236,228,206'},${r() * .12})`; g.fillRect(r() * 1600, r() * 1000, 1 + r() * 2, 1 + r() * 2); } for (const x of [533, 1066]) { g.fillStyle = 'rgba(60,46,26,.16)'; g.fillRect(x, 0, 3, 1000); g.fillStyle = 'rgba(240,232,210,.2)'; g.fillRect(x + 3, 0, 3, 1000); } g.fillStyle = 'rgba(60,46,26,.14)'; g.fillRect(0, 498, 1600, 3); const G = g.createRadialGradient(800, 480, 420, 800, 500, 1040); G.addColorStop(0, 'rgba(20,12,4,0)'); G.addColorStop(1, 'rgba(16,9,3,.82)'); g.fillStyle = G; g.fillRect(0, 0, 1600, 1000); return c;
}
const kit = P => { const { S, ln, w, ring, fill, R, him, kid, txt } = P; return { ...P,
  lift(x, y, k, c = BLK) { w([[x, y], [x + 260 * k, y + 4], [x + 256 * k, y + 380 * k], [x - 4, y + 376 * k], [x, y - 4]], c, 11 * k); ln(x + 130 * k, y, x + 128 * k, y + 378 * k, c, 7 * k); ring(x + 300 * k, y + 190 * k, 12 * k, 14 * k, RED, 8 * k); },
  sun(x, y, k) { ring(x, y, 60 * k, 60 * k, YEL, 12 * k); fill(x, y, 50 * k, 50 * k, YEL, 15 * k); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28; ln(x + Math.cos(a) * 82 * k, y + Math.sin(a) * 82 * k, x + Math.cos(a) * 140 * k, y + Math.sin(a) * 140 * k, YEL, 9 * k); } },
  house(x, y, k) { w([[x, y], [x + 150 * k, y - 130 * k], [x + 300 * k, y]], RED, 11 * k); ln(x + 10 * k, y, x + 12 * k, y + 230 * k); ln(x + 290 * k, y, x + 288 * k, y + 230 * k); ln(x + 10 * k, y + 230 * k, x + 288 * k, y + 228 * k); w([[x + 120 * k, y + 228 * k], [x + 122 * k, y + 110 * k], [x + 180 * k, y + 110 * k], [x + 180 * k, y + 228 * k]], BLK, 8 * k); },
  hall() { for (const [a, b] of [[60, 60], [1540, 70], [70, 930], [1530, 920]]) ln(a, b, a < 800 ? 640 : 960, b < 500 ? 400 : 610, BLK, 9); ring(800, 505, 160, 105, BLK, 8, 1.05); for (let i = 0; i < 4; i++) { const t = i / 4, x = mix(150, 600, t), h = mix(330, 90, t), y = mix(520, 505, t); w([[x, y + h], [x, y - h * .5], [x + h * .32, y - h * .42], [x + h * .32, y + h * .8]], BLK, mix(9, 4, t)); w([[1600 - x, y + h], [1600 - x, y - h * .5], [1600 - x - h * .32, y - h * .42], [1600 - x - h * .32, y + h * .8]], BLK, mix(9, 4, t)); } },
  dark(n = 60) { for (let i = 0; i < n; i++) ln(R(-60, 1660), R(-60, 1060), R(-60, 1660), R(-60, 1060), BLK, 34); } }; };
const P = (t, v, d, f, cam) => ({ t, v, d, f, cam });
export const SCENES = {
  intro: n => [
    P('Это ты.', 'c1', 3.2, k => { k.kid(800, 400, 1.7); k.txt(n, 800, 890, 92, BLU); }),
    P('Ты любил кататься на лифте.', 'c2', 3.8, k => { k.lift(520, 260, 1.35); k.kid(1130, 440, 1.25); k.sun(1360, 190, .8); k.ln(200, 800, 1450, 790, GRN, 10); }),
    P('Один раз лифт поехал вниз. И не остановился.', 'c3', 5, k => { for (let i = 0; i < 9; i++) { k.ln(520, 60 + i * 112, 1080, 56 + i * 112, BLK, 6); k.txt('−' + (i + 1), 450, 140 + i * 112, 50); } k.ln(690, 0, 690, 1000, BLK, 8); k.ln(910, 0, 912, 1000, BLK, 8); k.lift(720, 700, .62); k.w([[1220, 260], [1224, 820], [1160, 720]], RED, 16); k.w([[1224, 820], [1290, 716]], RED, 16); }, [0, -60, 1, 0, 60, 1.08]),
    P('Внизу никого не было. Только комнаты.', 'c4', 4.6, k => { k.hall(); k.kid(800, 640, .7); }, [0, 0, 1, 0, 10, 1.16]),
    P('А потом пришёл я.', 'c5', 4, k => { k.hall(); k.him(800, 270, 1.05); k.kid(520, 660, .8); }, [0, 0, 1.05, 0, -90, 1.5]),
    P('Я порвал рисунок с кодом. На двадцать четыре кусочка.', 'c6', 5.4, k => { for (let i = 0; i < 24; i++) { const x = 330 + i % 6 * 170 + k.R(-22, 22), y = 170 + (i / 6 | 0) * 185 + k.R(-20, 20), a = 62; k.w([[x - a, y - a + k.R(-9, 9)], [x + a, y - a + k.R(-9, 9)], [x + a, y + a + k.R(-9, 9)], [x - a, y + a + k.R(-9, 9)], [x - a, y - a]], BLK, 6); k.txt('' + Math.floor(k.R(0, 10)), x, y + 34, 88, RED); } }),
    P('Собери его, и лифт поедет домой.', 'c7', 4, k => { k.house(980, 420, 1.35); k.sun(1420, 170, .8); k.lift(260, 380, 1.05); k.w([[620, 560], [900, 560]], GRN, 14); k.w([[850, 510], [905, 560], [850, 612]], GRN, 14); }),
    P('Только я вожу.', 'c8', 3.4, k => { k.him(800, 430, 3.1); }, [0, 0, 1, 0, -40, 1.55]),
  ],
  gave: n => [P('Сдаваться не больно.', 'b3', 3.6, k => { k.kid(800, 600, 1.1); k.txt(n, 800, 930, 80, BLU); }), P('Теперь мы играем всегда.', 'v_give1', 5, k => { k.him(1010, 300, 1.05); k.kid(560, 560, .95); k.ring(780, 500, 420, 330, RED, 12); k.txt('сдался', 800, 950, 96, RED); }, [0, 0, 1, 0, 0, 1.15])],
  dead: n => [P('Внутри темно.', 'd2', 4.2, k => { k.him(800, 210, 1.15); k.S.splice(-14, 0); k.kid(800, 420, .55); k.ring(800, 500, 120, 190, RED, 14); k.txt(n, 800, 930, 80, BLU); }, [0, 0, 1, 0, 0, 1.3])],
  good: n => [
    P('Ты всё собрал.', 'e1', 3.4, k => { k.txt('0', 800, 660, 520, RED); k.ring(800, 480, 330, 320, BLK, 12); }),
    P('Лифт поехал наверх.', 'e2', 3.8, k => { k.lift(640, 300, 1.2); k.w([[1180, 760], [1184, 300]], GRN, 18); k.w([[1110, 390], [1184, 296], [1256, 392]], GRN, 18); k.kid(330, 480, 1.1); }),
    P('Там было солнце. И мама.', 'e3', 4.4, k => { k.sun(300, 220, 1.2); k.house(1040, 400, 1.3); k.kid(560, 540, .95); k.kid(770, 440, 1.35, RED); k.ln(90, 850, 1520, 842, GRN, 14); k.txt(n, 560, 940, 72, BLU); k.txt('мама', 780, 940, 72, RED); }),
    P('А я остался один.', 'e4', 5.4, k => { k.hall(); k.him(800, 400, .62); k.txt('пока', 800, 960, 90); }, [0, 0, 1.4, 0, 0, 1]),
  ],
  bad: n => [
    P('Ты всё собрал.', 'e1', 3.4, k => { k.txt('0', 800, 660, 520, RED); k.ring(800, 480, 330, 320, BLK, 12); }),
    P('Лифт поехал наверх.', 'e2', 3.8, k => { k.lift(560, 240, 1.45); k.him(1180, 300, .8); k.kid(330, 520, 1.1); }),
    P('Там было солнце. И мама.', 'e3', 4.4, k => { k.sun(300, 220, 1.2); k.house(1040, 400, 1.3); k.kid(640, 480, 1.3, RED); k.ln(90, 850, 1520, 842, GRN, 14); k.txt('мама', 640, 940, 72, RED); }),
    P('Поэтому я поехал с тобой.', 'e5', 5.6, k => { k.house(1040, 400, 1.3); k.him(640, 210, 1.25); k.kid(330, 620, .8); k.txt(n, 330, 940, 72, BLU); k.sun(1420, 160, .7); k.fill(1420, 160, 90, 90, BLK, 26); k.fill(1420, 160, 90, 90, BLK, 26); }, [0, 0, 1, 90, -70, 1.7]),
  ],
};
// что нарисовано на найденном куске: история одной строкой на этаж
import { PAGES } from './floors2.js';
export const LORE = ['Это мой дом. Он под твоим.', 'Я долго ждал на лавочке.', 'Дом улетел. Я держал верёвочку.', 'Мама стирала меня. Я не отстирался.', 'Суп был из всех.', 'Лифт меня прищемил. Поэтому я длинный.', 'В каждой комнате лежит один и тот же дядя.', 'На день рождения никто не пришёл. Потом пришли. Потом не ушли.', 'Они танцевали. Я держал их за ниточки.', 'Папа забыл меня в машине.', 'Я стоял с ними в витрине. Никто не заметил.', 'В кино показывали, как ты спишь.', 'Я умею не дышать. Смотри.', 'Меня лечили водой. Семь дней.', 'Это не планета. Это глаз.', 'Тут плывут все, кого не нашли.', 'Я кричал в трубе. Меня слышно до сих пор.', 'Внизу ещё один я. Больше.', 'Меня нарисовали тут. На бумаге я был добрый.', 'Про тебя написано до конца. Конец плохой.', 'Поезд возил моих друзей. Он всё ещё возит.', 'Я сделал двери сам. Чтобы ты приходил.', 'Во всех окнах я. Помаши.', 'Последний кусочек. Не уезжай. Пожалуйста.', ...PAGES];
export class Cut {
  constructor(cv, cap, audio, set) { this.c = cv; this.cap = cap; this.a = audio; this.set = set; this.on = null; }
  size() { const d = Math.min(devicePixelRatio || 1, 1.5), W = innerWidth * d | 0, H = innerHeight * d | 0; if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; } return [W, H]; }
  paint(g, W, H, S, k, b, cam = [0, 0, 1, 0, 0, 1], t = 0) { const p = sheet(), s0 = Math.max(W / 1600, H / 1000), e = t * t * (3 - 2 * t), z = mix(cam[2], cam[5], e), s = Math.min(W / (W < H ? 1050 : 1500), H / (W < H ? 1500 : 1000)) * z; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(p, (W - 1600 * s0) / 2, (H - 1000 * s0) / 2, 1600 * s0, 1000 * s0); g.setTransform(s, 0, 0, s, W / 2 - (800 + mix(cam[0], cam[3], e)) * s, H * .47 - (500 + mix(cam[1], cam[4], e)) * s); crayon(g, S, k, b); g.setTransform(1, 0, 0, 1, 0, 0); }
  strokes(f, seed) { const k = kit(pen(seed)); f(k); return k.S; }
  play(name, who, flash) {                // вернётся, когда досмотрели или пропустили
    return new Promise(done => {
      const pages = SCENES[name](who), g = this.c.getContext('2d'), me = this.on = { skip: 0 }, calm = this.set.shake; let i = -1, t0 = 0, S = [], last = 0, v; for (const q of pages) this.a.load1('l_' + q.v); const next = now => { i++; if (i >= pages.length || me.skip > 1) return end(); const q = pages[i]; t0 = now; S = this.strokes(q.f, 301 + i * 13 + name.length); last = 0; me.skip = 0; this.cap.textContent = q.t; v?.stop?.(); v = this.a.play('l_' + q.v, { dry: 1, g: 1.1, wet: .25, delay: .5 }); }, end = () => { v?.stop?.(); this.on = null; this.cap.textContent = ''; flash ? flash(done) : done(); };
      const f = now => { if (this.on !== me) return; if (!t0 || me.skip) { next(now); if (this.on !== me) return; } const q = pages[i], t = (now - t0) / 1000, [W, H] = this.size(); if (now - last > 95) { if (Math.floor(Math.min(1, t / 1.9) * S.length) !== me.n && t < 1.9) { me.n = Math.floor(Math.min(1, t / 1.9) * S.length); if (Math.random() < .55) this.a.play('scratch', { dry: 1, g: .34, off: Math.random() * 4, dur: .1 + Math.random() * .12, rate: 1.5 + Math.random() * .5 }); } last = now; this.paint(g, W, H, S, Math.min(1, t / 1.9), calm ? 1 : 1 + Math.floor(now / 140) % 4, q.cam, Math.min(1, t / q.d)); } if (t > Math.max(q.d, (this.a.b['l_' + q.v]?.duration || 0) + 1)) next(now); if (this.on === me) requestAnimationFrame(f); }; requestAnimationFrame(f);
    });
  }
  skip(all) { if (this.on) this.on.skip = all ? 2 : 1; }
  // загрузка: лифт едет по нарисованной шахте, штрихов столько, сколько загружено
  ride(cv, n, name, k) { const d = Math.min(devicePixelRatio || 1, 1.5), W = cv.width = innerWidth * d | 0, H = cv.height = innerHeight * d | 0; if (this.rn !== n) { this.rn = n; this.rs = this.strokes(q => { for (let i = -2; i < 4; i++) { const y = 210 + i * 230; q.ln(330, y, 1270, y - 6, BLK, 8); if (n + i >= 0) q.txt('−' + (n + i + 1), 260, y + 140, i ? 60 : 120, i ? BLK : RED); } q.ln(620, -80, 620, 1080, BLK, 9); q.ln(980, -80, 984, 1080, BLK, 9); q.lift(700, 232, .72); q.kid(790, 330, .5); q.him(1130, 130 + (n % 3) * 30, .5); q.w([[1080, 700], [1190, 760], [1100, 830], [1220, 900]], BLK, 7); }, 900 + n); } this.paint(cv.getContext('2d'), W, H, this.rs, k, 1); }
}
