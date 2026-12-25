// Кампания: семь глав по пятидесяти этажам, катсцены глав, три слота сохранений и достижения.
import { SCENES } from './cut.js';
import { BLK, RED, BLU, GRN } from './studio.js';

export const CHAPTERS = [
  { from: 0, to: 5, n: 'Лифт вниз' }, { from: 6, to: 11, n: 'Гости не уезжают' }, { from: 12, to: 17, n: 'Мокрые этажи' }, { from: 18, to: 23, n: 'Чёрная дверь' },
  { from: 24, to: 32, n: 'Переписанные кнопки' }, { from: 33, to: 41, n: 'Под землёй' }, { from: 42, to: 49, n: 'Дно' },
];
export const LAST = 49, CODE_FLOOR = 23;   // после 24-го этажа набирают код, после 50-го решают, чем всё кончится
export const chapterOf = n => Math.max(0, CHAPTERS.findIndex(c => n <= c.to));
// чем дальше глава, тем чаще он приходит и тем дальше они видят
export const harder = (d, ch) => { const k = 1 - ch * .05; return { ...d, see: d.see + ch, cool: d.cool.map(x => x * k), spawn: d.spawn.map(x => x * k) }; };

// ---------- катсцены глав ----------
const P = (t, v, d, f, cam) => ({ t, v, d, f, cam });
const title = (k, i) => { k.txt('Глава ' + (i + 1), 800, 200, 80); k.txt(CHAPTERS[i].n, 800, 330, 120, RED); };
const card = (i, t, v, f) => () => [P(t, v, 4.6, k => { title(k, i); f(k); })];
Object.assign(SCENES, {
  ch1: card(0, 'Первые этажи я рисовал аккуратно.', 'z1', k => { k.lift(660, 440, 1.05); k.kid(380, 640, 1); k.ln(150, 920, 1450, 910, GRN, 10); }),
  ch2: card(1, 'Тут у меня гости. Они не уезжают.', 'z2', k => { k.house(520, 620, 1.1); k.kid(1050, 660, .8); k.kid(1220, 660, .8); k.kid(330, 660, .8, RED); }),
  ch3: card(2, 'Дальше мокро. Не простудись.', 'z3', k => { for (let i = 0; i < 6; i++) k.w([[120, 700 + i * 46], [420, 670 + i * 46], [720, 700 + i * 46], [1020, 670 + i * 46], [1480, 700 + i * 46]], BLU, 9); k.kid(800, 640, .9); }),
  ch4: card(3, 'Ты почти всё собрал. Мне это не нравится.', 'z4', k => { k.him(800, 470, 1.5); }),
  twist: () => [P('Лифт поехал. Только не наверх.', 'z5', 4.6, k => { k.lift(560, 200, 1.45); k.w([[1180, 260], [1184, 820], [1116, 720]], RED, 18); k.w([[1184, 820], [1256, 716]], RED, 18); k.kid(330, 480, 1.1); }, [0, -60, 1, 0, 60, 1.1])],
  ch5: card(4, 'Ты набрал верх. А я переписал кнопки.', 'z6', k => { k.lift(640, 460, 1); for (let i = 0; i < 5; i++) k.txt('−' + (25 + i), 1180, 520 + i * 90, 70, BLK); k.him(330, 520, .8); }),
  ch6: card(5, 'Под землёй меня лучше слышно.', 'z7', k => { k.ln(100, 520, 1500, 500, BLK, 14); k.him(800, 620, 1); k.kid(320, 440, .6); }),
  ch7: card(6, 'Это дно. Ниже только я.', 'z8', k => { k.hall(); k.him(800, 600, 1.1); }),
  true: n => [
    P('Все страницы у тебя.', 'z9', 3.6, k => { for (let i = 0; i < 26; i++) { const x = 340 + i % 7 * 154, y = 220 + (i / 7 | 0) * 170; k.w([[x - 55, y - 68], [x + 55, y - 66], [x + 53, y + 68], [x - 57, y + 66], [x - 55, y - 68]], BLK, 6); k.ln(x - 35, y - 20, x + 35, y - 18, BLU, 5); k.ln(x - 35, y + 14, x + 28, y + 16, BLU, 5); } }),
    P('Пиши конец сам. Я подожду.', 'z10', 4.4, k => { k.kid(560, 520, 1.3); k.him(1120, 360, .9); k.ln(700, 640, 960, 540, RED, 16); }),
    P('Ладно. Пусть будет хороший.', 'z11', 5.6, k => { k.sun(280, 220, 1.2); k.house(980, 420, 1.3); k.kid(520, 560, 1, RED); k.kid(730, 460, 1.3); k.him(1420, 520, .5); k.ln(90, 870, 1520, 860, GRN, 14); k.txt(n, 730, 950, 72, BLU); }, [0, 0, 1, 0, 0, 1.12]),
  ],
});

// ---------- сохранения ----------
export const store = {
  get() { try { return JSON.parse(localStorage.getItem('tlt.v1') || localStorage.getItem('volna.v1')) || {}; } catch { return {}; } },
  set(o) { try { localStorage.setItem('tlt.v1', JSON.stringify({ ...store.get(), ...o })); } catch { /* без памяти тоже играется */ } },
};
export const slots = () => { const a = store.get().slots || []; return [0, 1, 2].map(i => a[i] || null); };
export const writeSlot = (i, o) => { const a = slots(); a[i] = o && { ...a[i], ...o, when: Date.now() }; store.set({ slots: a }); };
export const lastSlot = () => { let b = -1; slots().forEach((s, i, a) => { if (s && !s.done && (b < 0 || s.when > a[b].when)) b = i; }); return b; };
export const clock = t => { const m = Math.floor((t || 0) / 60); return m < 60 ? `${m} мин` : `${m / 60 | 0} ч ${m % 60} мин`; };

// ---------- достижения ----------
export const ACH = [
  ['first', 'Первый кусок', 'Забрать кусок рисунка'], ...CHAPTERS.map((c, i) => ['ch' + i, c.n, `Пройти главу ${i + 1} кампании`]),
  ['pieces', 'Двадцать четыре', 'Собрать все куски рисунка'], ['pages', 'Весь дневник', 'Собрать все 26 страниц'],
  ['bad', 'Взял с собой', 'Концовка «Взять»'], ['good', 'Двери закрыты', 'Концовка «Закрыть»'], ['true', 'Свой конец', 'Дописать историю самому'],
  ['tv', 'Выключи это', 'Выключить десять телевизоров'], ['knock', 'Тук-тук', 'Переждать, пока он стучит в шкаф'],
  ['dead', 'Внутри тепло', 'Попасться в первый раз'], ['gave', 'Врунишка', 'Сдаться'], ['clean', 'Ни разу', 'Пройти главу кампании без смертей'],
  ['hell', 'Сухие штаны', 'Пройти этаж на Экстриме'], ['bolt', 'Лучший друг', 'Поболтать с Болтом двадцать раз'],
];
export function unlockAch(id) {
  const a = store.get().ach || {}; if (a[id] || !ACH.some(x => x[0] === id)) return;
  store.set({ ach: { ...a, [id]: Date.now() } }); const e = document.getElementById('toast'), [, n, d] = ACH.find(x => x[0] === id);
  e.innerHTML = ''; const b = document.createElement('b'); b.textContent = n; e.append('Достижение', b, d); e.classList.add('on'); clearTimeout(e.t); e.t = setTimeout(() => e.classList.remove('on'), 4200);
}
