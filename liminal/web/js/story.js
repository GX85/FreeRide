// Кампания: семь глав по пятидесяти этажам, катсцены глав, три слота сохранений и достижения.

export const CHAPTERS = [
  { from: 0, to: 5, n: 'Лифт вниз' }, { from: 6, to: 11, n: 'Гости не уезжают' }, { from: 12, to: 17, n: 'Мокрые этажи' }, { from: 18, to: 23, n: 'Чёрная дверь' },
  { from: 24, to: 32, n: 'Переписанные кнопки' }, { from: 33, to: 41, n: 'Под землёй' }, { from: 42, to: 49, n: 'Дно' },
];
export const LAST = 49, CODE_FLOOR = 23;   // после 24-го этажа набирают код, после 50-го решают, чем всё кончится
export const chapterOf = n => Math.max(0, CHAPTERS.findIndex(c => n <= c.to));
// чем дальше глава, тем чаще он приходит и тем дальше они видят
export const harder = (d, ch) => { const k = 1 - ch * .05; return { ...d, see: d.see + ch, cool: d.cool.map(x => x * k), spawn: d.spawn.map(x => x * k) }; };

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
  ['pieces', 'Двадцать четыре', 'Собрать все куски рисунка'], ['sheet', 'Мой почерк', 'Найти первую страницу дневника'], ['pages', 'Весь дневник', 'Собрать все 50 страниц дневника'], ['notes', 'Его почерк', 'Собрать все 26 его записок'],
  ['alone', 'Один наверху', 'Концовка: двери закрыты, не спасён никто'], ['good', 'Двери закрыты', 'Концовка: двери закрыты, спасены не все'], ['all', 'Все дома', 'Концовка: двери закрыты, спасены все четверо'],
  ['bad', 'Взял с собой', 'Концовка: он вышел с тобой, не спасён никто'], ['betray', 'За спиной', 'Концовка: он вышел с тобой и со спасёнными'], ['true', 'Свой конец', 'Дописать историю самому'],
  ['tv', 'Выключи это', 'Выключить десять телевизоров'], ['knock', 'Не дышать', 'Переждать, пока он стучит в шкаф'],
  ['dead', 'Первая кровь', 'Попасться в первый раз'], ['gave', 'Лёг и закрыл глаза', 'Сдаться'], ['clean', 'Ни разу', 'Пройти главу кампании без смертей'],
  ['net', 'Сети нет', 'Перезагрузить все семь роутеров'], ['hell', 'Без шансов', 'Пройти уровень на Экстриме'],
];
// концовка: что выбрал у лифта и сколько странников спас
export const ENDS = ['alone', 'good', 'all', 'bad', 'betray', 'true'], endOf = (k, n) => k === 'good' ? n > 3 ? 'all' : n ? 'good' : 'alone' : k === 'bad' && n ? 'betray' : k;
export const ACHK = { off: false };     // в режиме админа достижения не выдаём
export function unlockAch(id) {
  if (ACHK.off) return;
  const a = store.get().ach || {}; if (a[id] || !ACH.some(x => x[0] === id)) return;
  store.set({ ach: { ...a, [id]: Date.now() } }); const e = document.getElementById('toast'), [, n, d] = ACH.find(x => x[0] === id);
  e.innerHTML = ''; const b = document.createElement('b'); b.textContent = n; e.append('Достижение', b, d); e.classList.add('on'); clearTimeout(e.t); e.t = setTimeout(() => e.classList.remove('on'), 4200);
}
