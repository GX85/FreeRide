// Экран дневника: записи вместо роликов, найденные страницы, перечитать можно в любой момент.
import { lang } from './i18n.js';
import { ENTRY, PAGE, DIGIT } from './pages.js';
import { PAGES as HIS } from './floors2.js';
import { LORE } from './cut.js';
import { tr } from './i18n.js';
const $ = id => document.getElementById(id), ORD = { ru: ['Первая', 'Вторая', 'Третья', 'Четвёртая', 'Пятая', 'Шестая'], en: ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'] };
export class Diary {
  constructor(G) { this.G = G; this.on = null; $('dy-n').onclick = () => this.next(); $('dy-b').onclick = () => this.prev(); $('dy-x').onclick = () => this.close(); $('dy-p').onclick = () => this.done || this.fill(); $('dy-l').onclick = e => { const b = e.target.closest('button'); if (b) this.at(+b.dataset.i); }; }
  get have() { return this.G.diary ||= []; }
  sheet(r) { const en = lang === 'en'; return { d: en ? r[2] : r[0], t: en ? r[3] : r[1], r: en ? r[5] : r[4] }; }
  page(n) {
    const s = this.sheet(PAGE[n]), G = this.G, en = lang === 'en', k = DIGIT[n]; s.n = n; s.f = en ? `Page ${n + 1} of ${PAGE.length}` : `Страница ${n + 1} из ${PAGE.length}`;
    if (k !== undefined) s.m = en ? `${ORD.en[k]} digit for the black door: ${G.code[k]}` : `${ORD.ru[k]} цифра от чёрной двери: ${G.code[k]}`;
    if (n < 24 ? G.pieces.includes(n) : G.pages.includes(n)) s.r = tr(n < 24 ? LORE[n] : HIS[n - 24]); return s;   // его приписка появляется, когда уровень пройден
  }
  // записи вместо сцены: обещание выполнится, когда дочитали
  play(name) { return this.open(ENTRY[name].map(r => this.sheet(r)), 0, 'story'); }
  found(n) { return this.open([this.page(n)], 0, 'found'); }
  // весь дневник: начало, дошедшие главы и найденные страницы
  book(chap = 0) {
    const L = ENTRY.intro.map(r => this.sheet(r)), list = []; this.chap = chap; const from = [0, 6, 12, 18, 24, 33, 42]; for (let n = 0; n < PAGE.length; n++) { const c = from.indexOf(n); if (c >= 0 && (c <= chap || this.have.some(h => h >= n && h < (from[c + 1] ?? 99)))) { if (c === 4) L.push(this.sheet(ENTRY.twist[0])); L.push(this.sheet(ENTRY['ch' + (c + 1)][0])); } if (this.have.includes(n)) { list[n] = L.length; L.push(this.page(n)); } }
    this.jump = list; return this.open(L, 0, 'book');
  }
  open(L, i, mode) {
    return new Promise(ok => {
      this.on = { L, ok, mode }; const e = $('diary'); e.dataset.mode = mode; for (const s of document.querySelectorAll('.screen')) s.classList.toggle('on', s === e); this.G.audio.play('book', { dry: 1, g: 1 });
      $('dy-x').hidden = mode !== 'book'; $('dy-l').hidden = mode !== 'book'; if (mode === 'book') { const { have } = this; $('dy-l').replaceChildren(...PAGE.map((_, n) => { const b = document.createElement('button'); b.dataset.i = this.jump[n] ?? -1; b.disabled = !have.includes(n); b.title = b.ariaLabel = String(n + 1); return b; })); $('dy-c').textContent = lang === 'en' ? `Found pages: ${have.length} of ${PAGE.length}` : `Найдено страниц: ${have.length} из ${PAGE.length}`; } else $('dy-c').textContent = '';
      this.at(i, 1);
    });
  }
  at(i, first) {
    const o = this.on; if (!o || i < 0 || i >= o.L.length) return; const s = o.L[i], p = $('dy-p'), last = i === o.L.length - 1; o.i = i; if (!first) this.G.audio.play(Math.random() < .5 ? 'page1' : 'page2', { dry: 1, g: 1.1 });
    $('dy-d').textContent = s.d; $('dy-t').textContent = s.t; $('dy-r').textContent = s.r || ''; $('dy-m').textContent = s.m || ''; $('dy-f').textContent = s.f || ''; $('dy-r').style.setProperty('--a', `${(i * 37 % 5) - 3.2}deg`); p.style.setProperty('--a', `${(i * 53 % 7 - 3) * .22}deg`); p.style.setProperty('--ox', `${i * 31 % 60}%`);
    const b = $('dy-n'); b.textContent = o.mode === 'book' ? 'Следующая' : last ? o.mode === 'found' ? 'Забрать страницу' : 'Закрыть дневник' : 'Перевернуть страницу'; b.disabled = o.mode === 'book' && last; $('dy-b').hidden = !i;
    $('dy-l').querySelectorAll('button').forEach(q => q.classList.toggle('on', +q.dataset.i === i));
    // строки появляются одна за другой, как будто их пишут
    for (const a of this.an || []) a.cancel(); this.an = []; this.done = 0; p.scrollTop = 0; if (o.mode === 'book' || this.G.set.shake) { this.done = 1; } else {
      let d = 150; for (const [id, q] of [['dy-d', 14], ['dy-t', 17], ['dy-m', 20], ['dy-r', 26]]) { const e = $(id), n = e.textContent.length; if (!n) continue; const rows = Math.max(1, Math.round(e.clientHeight / parseFloat(getComputedStyle(e).lineHeight) || 1)), T = n * q; this.an.push(e.animate(Array.from({ length: rows * 2 }, (_, k) => { const r = k >> 1, y0 = r / rows * 100, y1 = (r + 1) / rows * 100, X = k & 1 ? 100 : 0; return { clipPath: `polygon(-4% -20%,104% -20%,104% ${y0}%,${X}% ${y0}%,${X}% ${y1 + (r === rows - 1 ? 20 : 0)}%,-4% ${y1 + (r === rows - 1 ? 20 : 0)}%)`, offset: (r + (k & 1)) / rows }; }), { duration: T, delay: d, fill: 'backwards' })); d += T + 180; }
      const A = this.an.at(-1); A.onfinish = () => { this.done = 1; };
    }
    if (!this.G.mob) b.focus({ focusVisible: false });
  }
  fill() { for (const a of this.an || []) a.finish(); this.done = 1; }
  next() { const o = this.on; if (!o) return; if (!this.done) return this.fill(); if (o.i < o.L.length - 1) return this.at(o.i + 1); if (o.mode !== 'book') this.close(); }
  prev() { const o = this.on; if (o) this.at(o.i - 1); }
  close() { const o = this.on; if (!o) return; this.on = null; for (const a of this.an || []) a.cancel(); this.G.audio.play('page1', { dry: 1, g: .8 }); o.ok(); }
  // Esc: в дневнике закрыть, в записи долистать до конца
  esc() { const o = this.on; if (!o) return; if (o.mode === 'story' && o.i < o.L.length - 1) { this.fill(); return this.at(o.L.length - 1); } this.close(); }
}
