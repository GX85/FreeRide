// Болт: дрон-напарник. Летает рядом, ведёт к цели, предупреждает и разговаривает (текстом и голосом) через ИИ.
import * as THREE from 'three';
import { CS } from './map.js';
import { patch } from './gfx.js';
import { Mesher } from './models.js';
import { MOB } from './env.js';
import { parts } from './side.js';
import { store, unlockAch } from './story.js';
const $ = id => document.getElementById(id), one = a => a[Math.random() * a.length | 0];
const NEED = { scan: 3, lure: 8, flash: 15 };
const MOOD = { calm: [2.2, 1.35, .45], fear: [3, .25, .12], hear: [.35, 1.8, 2.8], think: [1.6, .8, 2.6] };
const T = {
  hi: ['Я рядом. Свети под ноги, я гляну по сторонам.', 'Ну и дыра. Пошли, пока он спит.', 'Датчики говорят: уходи. Но кто их слушает.', 'Держись меня. У меня хотя бы лампочка есть.'],
  mob: ['Стой. Там кто-то есть.', 'Впереди движение. Мне не нравится.', 'Не шуми. Он близко.'],
  hunt: ['Беги! Я за тобой!', 'Он нас увидел! Ходу!', 'Прячься куда-нибудь, живо!'], bat: ['Фонарь садится. Ищи батарейку.'],
  idle: ['Стоим? Скажи «веди», я покажу дорогу.', 'Если заблудился, спроси меня.', 'Тихо тут. Поговори со мной, что ли.'],
  lead: ['Давай за мной.', 'Лечу вперёд, не отставай.'], stay: ['Ладно, вишу тут.'], come: ['Уже лечу.'],
};
const RULES = `Ты Болт, маленький летающий дрон-напарник в хорроре The Liminal Traveller. Игрок застрял на бесконечных этажах, его гоняет существо по имени Саранча: оно выглядывает из телевизоров, болтает и торгуется.
Кто ты: бывший складской дрон, инвентарный номер 7. Считал коробки, пока склад не стал этажом без выхода. Своих деталей не помнишь где растерял. Боишься темноты, скрипа и слова «инвентаризация», любишь батарейки, плохие шутки и когда с тобой говорят. Трусоват, ворчлив, но друга не бросишь.
С тобой можно болтать о чём угодно, не только об игре: музыка, игры, школа, работа, кино, жизнь, шутки, страшные байки. Отвечай по делу, со своим мнением, помни, о чём говорили, иногда сам спрашивай в ответ. Не своди каждый разговор к заданию. Про настоящий мир говори честно, а чего не знаешь, так и скажи. Если игроку по-настоящему плохо, а не страшно в игре, отвечай серьёзно и по-доброму, предложи сделать паузу и поговорить с близким человеком.
Говори по-русски (или на языке игрока), на «ты», живо, разговорно. Обычно одна-три короткие фразы, до 300 знаков; байку или объяснение можно до 600. Без разметки и смайлов: это звучит вслух. Во время погони только одна короткая фраза. О том, что вокруг в игре, суди только по данным ниже, расположение вещей не выдумывай.
Начни ответ с одной команды в квадратных скобках, потом текст. Команды: [none] просто разговор; [lead] вести игрока к текущей цели; [stay] остаться на месте; [come] вернуться и лететь рядом; [scan] показать цели и врагов; [lure] улететь шуметь и отвлечь врага. Команду кроме none ставь, только если игрок об этом просит. Способности, которых нет в списке доступных, не обещай: скажи, что нужны детали.
Если игрок рассказал о себе что-то, что друг бы запомнил (любимая игра, питомец, чего боится), добавь в самом конце одну заметку в фигурных скобках, например {любит гонки}. Иначе скобок не ставь. Пароли, адреса и телефоны не запоминай.`;
const clean = t => t.replace(/^\s*\[\w*\]?\s*/, '').replace(/\s*\{[^}]*\}?\s*$/, '').replace(/\[\w+\]\s*/g, '').trim();

export class Buddy {
  constructor(G) {
    this.G = G; const c = store.get().chat || {}; this.log = c.log || []; this.mem = c.mem || []; this.n = c.n || 0; this.news = []; this.mt = 150; this.wait = 1; this.mode = 'come'; this.cd = {}; this.pos = new THREE.Vector3(); this.m = null; this.ai = this.mic = this.tts = null;
    if (!MOB) { this.light = new THREE.PointLight(0xffd3a0, 0, 7, 1.7); G.gfx.scene.add(this.light); }
    const use = n => { try { return Promise.resolve(window.claude?.use?.(n)).catch(() => null); } catch { return Promise.resolve(null); } };
    use('sample').then(v => { this.ai = this.ai0 = v || null; this.wait = 0; this.status(); }); use('tts').then(v => { this.tts = v || null; }); use('dictation').then(v => { this.mic = v || null; if (v) this.wire(v); this.status(); });
    $('b-x').onclick = () => this.close(); $('b-f').onsubmit = e => { e.preventDefault(); const i = $('b-i'), t = i.value.trim(); i.value = ''; if (t) this.ask(t); };
    $('b-m').onclick = () => this.on ? this.hush() : this.listen(); for (const b of document.querySelectorAll('#b-q button')) b.onclick = () => this.ask(b.textContent);
    addEventListener('keyup', e => { if (e.code === 'KeyV' && this.on && this.okMic && this.byKey && performance.now() - this.t0 > 450) this.hush(); });
  }
  // ---------- тело ----------
  make() {
    const g = new THREE.Group(), b = new Mesher().ball(.13, '#4a4f52', 0, 0, 0, .86).cyl(.137, .137, .03, '#a5843c', 0, 0, 0, 0, 0, 0, 24).cyl(.07, .08, .05, '#1a1613', 0, 0, .1, Math.PI / 2, 0, 0, 20).cyl(.006, .006, .13, '#8f8a7c', .03, .16, 0, 0, 0, -.2, 8);
    for (const s of [-1, 1]) b.box(.12, .015, .03, '#403a33', s * .17, .03, 0).cyl(.02, .02, .05, '#1a1613', s * .23, .05, 0, 0, 0, 0, 12);
    const body = new THREE.Mesh(b.geo(), patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .35 }), { macro: 0, nocau: 1 })); body.castShadow = false; g.add(body);
    this.eyeM = new THREE.MeshBasicMaterial({ color: 0xffffff }); const eye = this.eye = new THREE.Mesh(new THREE.CircleGeometry(.05, 24), this.eyeM); eye.position.z = .141; g.add(eye);
    this.rot = [-1, 1].map(s => { const r = new THREE.Mesh(new THREE.BoxGeometry(.2, .004, .02), new THREE.MeshBasicMaterial({ color: 0x15120f })); r.position.set(s * .23, .08, 0); g.add(r); return r; }); return g;
  }
  build(world, L) {
    this.L = L; this.m = this.make(); world.root.add(this.m); this.mode = 'come'; this.said = {}; this.idle = 0; this.lost = 0; this.flash = 1; this.lure = 0; this.hail = 3; this.pos.set(L.start.x, 1.6, L.start.z); this.m.position.copy(this.pos);
  }
  has(k) { return parts().length >= NEED[k]; }
  grown() {
    const n = parts().length, k = Object.keys(NEED).find(q => NEED[q] === n), W = { scan: 'сканер: скажи «скан», и я покажу цели и врагов', lure: 'сирену: скажи «отвлеки», и я уведу его', flash: 'вспышку: один раз за этаж отгоню его сам' }, next = Object.values(NEED).find(q => q > n);
    this.talk(k ? `Деталь на месте! Теперь у меня есть ${W[k]}.` : `О, моя деталь! Уже ${n}.${next ? ` До обновы ещё ${next - n}.` : ''}`, 5);
  }
  note(t) { this.news.push(t); if (this.news.length > 6) this.news.shift(); }
  keep() { store.set({ chat: { log: this.log = this.log.slice(-12), mem: this.mem = this.mem.slice(-16), n: this.n } }); }
  talk(t, sec = 3.6) { this.G.audio.beep(900, .05, .05); this.G.audio.beep(1350, .06, .05); this.G.say('Болт: ' + t, sec); }
  once(k, gap) { const t = this.G.stats.t; if (t < (this.said[k] || 0)) return; this.said[k] = t + gap; this.talk(one(T[k])); }
  near() { const { p, fear } = this.G; let b = null, d = 1e9; for (const m of fear.mobs) { const q = Math.hypot(m.x - p.x, m.z - p.z); if (q < d) { d = q; b = m; } } return b && { m: b, d }; }
  tick(dt) {
    const { G, L, m } = this, { p } = G; if (!m || G.state !== 'play') return; const t = G.stats.t, foe = this.near(), hunt = G.haunt.hunting || G.fear.hunted; for (const k in this.cd) this.cd[k] -= dt;
    if (this.hail > 0 && (this.hail -= dt) <= 0) this.n ? this.talk(one(T.hi)) : this.talk(MOB ? 'Я Болт. Нажми облачко и болтай со мной о чём хочешь.' : 'Я Болт. Нажми H и болтай со мной о чём хочешь. Или зажми V и говори голосом.', 8); this.mt -= dt; if (!G.fear.busy && !!hunt !== !!this.wasH) { this.wasH = hunt; this.note(hunt ? 'началась погоня' : 'от погони ушли'); } if (hunt) { if (!G.fear.busy) this.once('hunt', 45); } else if (foe && foe.d < 13 && L.los(p.x, p.z, foe.m.x, foe.m.z)) this.once('mob', 50); if (G.info().bat < .15) this.once('bat', 120);
    this.idle = G.speed > .3 || p.hide ? 0 : this.idle + dt; if (this.idle > 35) { this.idle = 0; this.once('idle', 90); } if (this.mt < 0 && !hunt && !(foe && foe.d < 18) && !G.fear.busy && !G.alarm && !(G.hell.warn > 0)) this.muse();
    if (hunt && foe && foe.d < 3.2 && this.flash && this.has('flash') && G.haunt.hunting && !p.hide) { this.flash = 0; G.pop(0xcfe6ff, 9, .5); G.shake(.4); G.haunt.bonk(true); this.talk('Получай! Второй раз не смогу, беги!', 3); }
    // куда лететь
    let x, z, y = p.y + 1.62; const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
    if (this.lure > 0) { this.lure -= dt; x = this.lx; z = this.lz; if ((this.lb = (this.lb || 0) - dt) < 0) { this.lb = 1.1; G.audio.beep(1700, .3, .12); if (Math.hypot(this.pos.x - x, this.pos.z - z) < 4) { G.fear.noise(x, z, 60); G.haunt.hear(x, z); } } if (this.lure <= 0) this.talk('Фух. Вернулся.', 2.5); }
    else if (this.mode === 'stay') { x = this.sx; z = this.sz; }
    else {
      const P = G.guide.path; x = null; if (this.mode === 'lead' && !hunt) for (let i = Math.min(P.length - 1, Math.round(5.5 / CS)); i > 3; i -= 3) { const a = (P[i] % L.W + .5) * CS, b = ((P[i] / L.W | 0) + .5) * CS; if (L.los(p.x, p.z, a, b)) { x = a; z = b; break; } }
      if (x === null) for (const [f, s] of [[1.9, .85], [1.9, -.85], [1.1, .5], [.5, .35]]) { const a = p.x - sn * f + cs * s, b = p.z - cs * f - sn * s; if (L.los(p.x, p.z, a, b) && !L.hit(a, b, .2)) { x = a; z = b; break; } } if (x === null) { x = p.x + sn * .4; z = p.z + cs * .4; }
    }
    if (p.hide) y -= .9; y = Math.min(y, L.ceilAt(x, z) - .3); const far = Math.hypot(this.pos.x - p.x, this.pos.z - p.z); if (this.mode !== 'stay' && this.lure <= 0) { this.lost = far > 16 || !L.los(p.x, p.z, this.pos.x, this.pos.z) ? this.lost + dt : 0; if (this.lost > 1.6) { this.lost = 0; this.pos.set(p.x + sn * .8, y, p.z + cs * .8); } }
    const k = 1 - Math.exp(-dt * 3.4); this.pos.x += (x - this.pos.x) * k; this.pos.z += (z - this.pos.z) * k; this.pos.y += (y - this.pos.y) * k; const bob = Math.sin(t * 2.3) * .035 + (hunt ? Math.sin(t * 31) * .012 : 0); m.position.set(this.pos.x, this.pos.y + bob, this.pos.z);
    const lead = this.mode === 'lead' && Math.sin(t * .9) > -.2, dx = lead ? x - p.x : p.x - this.pos.x, dz = lead ? z - p.z : p.z - this.pos.z, yaw = Math.atan2(dx, dz); let d = yaw - m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.rotation.y += d * (1 - Math.exp(-dt * 5)); m.rotation.z = Math.sin(t * 1.7) * .06; for (const r of this.rot) r.rotation.y += dt * 40;
    const c = MOOD[this.on ? 'hear' : this.busy ? 'think' : hunt ? 'fear' : 'calm']; this.eyeM.color.setRGB(...c); this.eye.scale.y = t % 4.3 < .12 ? .12 : this.busy ? .55 + .4 * Math.sin(t * 9) : 1; m.visible = !(p.hide && far < .5);
    if (this.light) { this.light.position.copy(m.position); this.light.color.setRGB(...c.map(v => v / 3)); this.light.intensity = (hunt ? 1.3 : 2.2) * (1 + Math.min(1, parts().length / 25)); }
  }
  // ---------- команды ----------
  act(a) {
    const { G } = this, { p } = G; if (a === 'lead') { this.mode = 'lead'; this.lure = 0; } if (a === 'come') { this.mode = 'come'; this.lure = 0; } if (a === 'stay') { this.mode = 'stay'; this.sx = this.pos.x; this.sz = this.pos.z; }
    if (a !== 'scan' && a !== 'lure') return true; if (!this.has(a)) return `Рад бы, но нужно ${NEED[a]} моих деталей, а есть ${parts().length}. Они светятся зелёным.`; if (this.cd[a] > 0) return `Перегрелся. Дай ${Math.ceil(this.cd[a])} секунд.`;
    if (a === 'scan') { this.cd.scan = 40; G.scan(); } else { const o = this.L.randomSpot(p.x, p.z, 18, 30); if (!o) return 'Тут некуда улететь.'; this.cd.lure = 75; this.lure = 14; [this.lx, this.lz] = o; } return true;
  }
  local(q) {                                // без ИИ Болт понимает простые слова
    const s = q.toLowerCase(), r = { lead: /вед|куда|дорог|заблуд|цел/, stay: /стой|жди|остан/, come: /ко мне|рядом|сюда|вернис|за мной/, scan: /скан|где он|враг/, lure: /отвле|шум/ }, a = Object.keys(r).find(k => r[k].test(s));
    if (a) { const v = this.act(a); return v !== true ? v : a === 'scan' ? 'Готово. Смотри на экран.' : a === 'lure' ? 'Полетел шуметь. Если что, я тебя любил.' : one(T[a]); }
    if (/забудь/.test(s)) { this.mem = []; this.log = []; this.keep(); return 'Всё. Забыл. А мы знакомы?'; } if (/страшн|боюсь/.test(s)) return one(['Мне тоже. Давай бояться вместе, так дешевле.', 'Дыши. Пока я свечу, ты не один.']); if (/байк|истори/.test(s)) return 'Был у нас на складе телевизор. Его выключили, а он досмотрел. Всё, конец байки.'; if (/о себе|дела|кто ты|привет/.test(s)) return one(['Я Болт, дрон со склада, номер семь. Летаю, боюсь, свечу.', 'Нормально. Винты крутятся, страшно до жути.']); const w = this.where(); return /что|зада|квест/.test(s) ? `Дело такое: ${this.G.quest.q.t}. ${w}` : one(['Я понимаю «веди», «стой», «ко мне», «скан», «отвлеки».', w]);
  }
  where() { const g = this.G.guide; return g.cur?.lift ? `До лифта ${Math.round(g.len)} метров.` : `До цели ${Math.round(g.len)} метров.`; }
  state() {
    const { G } = this, i = G.info(), f = this.near(), P = G.guide.path, p = G.p, a = P[Math.min(P.length - 1, 8)]; let dir = 'неизвестно'; if (a !== undefined) { const d = Math.atan2(-((a % this.L.W + .5) * CS - p.x), -((a / this.L.W | 0) + .5) * CS + p.z) - p.yaw, q = Math.atan2(Math.sin(d), Math.cos(d)); dir = Math.abs(q) < .5 ? 'прямо' : Math.abs(q) > 2.5 ? 'сзади' : q > 0 ? 'слева' : 'справа'; }
    return JSON.stringify({ игрок: G.name, этаж: `−${G.mapN + 1}, ${this.L.def.name}`, дело: G.quest.q.t, прогресс: G.quest.text().join(' '), ближайшая_цель: G.guide.cur?.lift ? 'лифт' : 'крест на карте', до_цели_м: Math.round(G.guide.len), направление: dir, побочки: G.side.list.map(s => s.t + (s.ok ? ' (сделано)' : ` ${Math.floor(s.k)}/${s.n}`)), здоровье: i.hp, батарея_фонаря_проц: Math.round(i.bat * 100), кассеты: i.taps, погоня: !!(G.haunt.hunting || G.fear.hunted), ближайший_враг_м: f && f.d < 40 ? Math.round(f.d) : 'не вижу', прячется: !!p.hide, мои_детали: parts().length, доступно: ['lead', 'stay', 'come', ...['scan', 'lure'].filter(k => this.has(k))], нужно_деталей: NEED });
  }
  // ---------- разговор ----------
  open() { const { G } = this; if (G.state !== 'play') return; if (!this.ai && this.ai0) this.ai = this.ai0; G.state = 'chat'; G.release(); $('bolt').classList.add('on'); this.status(); if (!MOB) $('b-i').focus(); }
  close() { if (this.G.state !== 'chat') return; if (this.on) this.hush(); $('b-i').blur(); $('bolt').classList.remove('on'); this.G.back2play(); }
  status(t) { $('b-s').textContent = t || (this.on ? 'Слушаю. Говори.' : this.busy ? 'Болт думает...' : this.ai ? `Болт на связи, говори о чём угодно.${this.mem.length ? ` Помнит о тебе: ${this.mem.length}.` : ''}` : this.wait ? 'Подключаю ИИ, секунду...' : 'ИИ не подключился. Открой игру в приложении Claude или на claude.ai и разреши доступ. Пока Болт понимает: веди, стой, ко мне, скан, отвлеки.'); $('b-m').hidden = !this.mic; $('b-m').classList.toggle('rec', !!this.on); $('b-m').textContent = this.on ? 'Стоп' : 'Говорить'; $('b-h').textContent = MOB ? '' : this.mic ? 'H: чат. V: зажми и говори прямо на ходу. Esc: назад' : 'H: чат. Esc: назад'; }
  line(who, t) { const e = document.createElement('p'), b = document.createElement('b'); b.textContent = who + ': '; e.append(b, t); $('b-l').append(e); while ($('b-l').children.length > 30) $('b-l').firstChild.remove(); $('b-l').scrollTop = 1e6; return e; }
  async say(tail, onText) {                 // запрос к ИИ: характер, память, последние разговоры, что сейчас в игре
    const { G } = this, log = this.log.slice(-12), h = G.hell.on ? '\nСложность Экстрим: одна жизнь, карты нет, Саранча приходит по часам. Ты в ужасе. Карта у игрока работает, только пока ты ведёшь.' : '';
    const { text } = await this.ai([{ role: 'user', content: RULES }, { role: 'assistant', content: '[none] Понял. Я Болт.' }, ...log, { role: 'user', content: `Состояние игры: ${this.state()}${h}\nНедавно: ${this.news.join('; ') || 'ничего особенного'}\nЧто ты помнишь об игроке: ${this.mem.join('; ') || 'пока ничего'}\n${tail}` }], { cache: false, modelTier: 'default', onText });
    const m = text.match(/^\s*\[(\w+)\]/), f = text.match(/\{([^{}]{3,120})\}\s*$/); if (f && !this.mem.includes(f[1])) this.mem.push(f[1]); return { cmd: m ? m[1] : 'none', t: clean(text).slice(0, 700) };
  }
  oops(e) { const c = e?.code || 'сбой'; if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(c)) this.ai = null; this.err = c === 'rate_limited' ? 'Лимит Claude на сейчас кончился. Болт отвечает заготовками.' : c === 'not_granted' ? 'Нет доступа к ИИ. Открой чат заново и нажми «Разрешить».' : `ИИ не ответил (${c}). Попробуй ещё раз.`; this.mt = 400; }
  async ask(q) {
    if (this.busy) return this.status('Погоди, он ещё думает над прошлым.'); q = q.slice(0, 300); this.G.side.on('talk'); this.line(this.G.name || 'Ты', q); let a, e; this.err = ''; this.mt = 150; if (++this.n >= 20) unlockAch('bolt');
    if (this.ai && !/^\s*забудь (всё|все)\s*[.!]?\s*$/i.test(q)) {
      this.busy = 1; this.status(); try {
        const r = await this.say(`Игрок говорит: ${q}`, ({ text }) => { const s = clean(text); if (!s || !/\]/.test(text)) return; e ||= this.line('Болт', ''); e.lastChild.textContent = s; $('b-l').scrollTop = 1e6; }), v = r.cmd !== 'none' ? this.act(r.cmd) : true; this.okAI = 1; a = v === true ? r.t || 'Ага.' : v; this.log.push({ role: 'user', content: q }, { role: 'assistant', content: `[${r.cmd}] ${a}` });
      } catch (x) { this.oops(x); a = this.local(q); }
      this.busy = 0;
    } else a = this.local(q);
    this.keep(); this.status(this.err); if (e) e.lastChild.textContent = a; else this.line('Болт', a); if (this.G.state === 'play') this.talk(a, Math.max(3.5, Math.min(16, a.length / 13))); this.voice(a);
  }
  // сам заводит разговор, но только если с ним уже говорили и это не выключено
  async muse() {
    this.mt = 170 + Math.random() * 80; if (!this.ai || !this.okAI || this.busy || this.on || !this.G.set.bself) return; this.busy = 1; try { const r = await this.say('Игрок молчит. Скажи сам одну живую фразу до 160 знаков: продолжи прошлый разговор, спроси что-то про него или отзовись на то, что недавно случилось. Команда только [none]. Не повторяй то, что уже говорил.'); if (r.t) { this.log.push({ role: 'user', content: '(игрок молчит)' }, { role: 'assistant', content: '[none] ' + r.t }); this.keep(); this.line('Болт', r.t); if (this.G.state === 'play') { this.talk(r.t, Math.max(3.5, Math.min(12, r.t.length / 13))); this.voice(r.t); } } } catch (x) { this.oops(x); } this.busy = 0;
  }
  voice(t) {
    if (!this.G.set.bolt) return; const old = () => { try { const s = window.speechSynthesis; if (!s) return; s.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ru-RU'; u.pitch = 1.5; u.rate = 1.12; u.volume = Math.min(1, this.G.set.vol); s.speak(u); } catch { /* без голоса есть текст */ } };
    if (this.tts) this.tts.speak(t, { language: 'ru', rate: 1.1, voice: 'glassy' }).catch(e => { if (e?.code === 'not_granted') this.tts = null; else if (!['viewer_stopped', 'busy', 'replaced'].includes(e?.code)) old(); }); else old();
  }
  quiet() { if (this.on) { this.on = 0; try { Promise.resolve(this.mic?.stop()).catch(() => {}); } catch { /* уже стоит */ } } try { this.tts?.stop(); } catch { /* молчал */ } try { window.speechSynthesis?.cancel(); } catch { /* нет */ } }
  // ---------- микрофон ----------
  wire(d) { d.onPartial(({ text }) => { if (this.on) { this.part = text; this.show(); } }); d.onFinal(({ text }) => { if (this.on) { this.txt += ' ' + text; this.part = ''; this.show(); } }); d.onState(({ state, reason }) => { if (state === 'idle' && this.on && !this.stopping && reason) this.hush(1); }); }
  show() { const t = (this.txt + ' ' + (this.part || '')).trim(); if (this.G.state === 'chat') $('b-i').value = t; else this.G.say('Ты: ' + (t || '...'), 6); }
  key() { if (!this.mic) { this.open(); return this.status('Микрофон тут недоступен. Пиши текстом.'); } if (this.on) return this.hush(); if (!this.okMic || (this.ai && !this.okAI)) this.open(); this.listen(); this.byKey = 1; }   // в первый раз с паузой: браузер спросит разрешение
  listen() {
    if (this.on || !this.mic) return; this.txt = this.part = ''; this.on = 1; this.byKey = 0; this.stopping = 0; this.t0 = performance.now(); try { this.tts?.stop(); } catch { /* молчал */ } try { speechSynthesis.cancel(); } catch { /* нет */ }
    let s; try { s = Promise.resolve(this.mic.start()); } catch (e) { s = Promise.reject(e); } s.then(() => { this.okMic = 1; }).catch(e => { this.on = 0; if (e?.code === 'not_granted') this.mic = null; const t = 'Микрофон не включился. Пиши текстом или попробуй ещё раз.'; if (this.G.state === 'play') this.G.say(t, 3); this.status(t); }); this.status(); if (this.G.state === 'play') this.G.say('Болт слушает...', 6);
  }
  async hush(ended) {
    if (!this.on || this.stopping) return; this.stopping = 1; if (!ended) try { await this.mic.stop(); } catch { /* уже стоит */ } const t = (this.txt.trim() || (this.part || '').trim()); this.on = 0; this.stopping = 0; if (this.G.state === 'chat') $('b-i').value = ''; this.status(); const { G } = this;
    if (!t) { const m = 'Ничего не расслышал.'; if (G.state === 'play') this.talk(m, 2); return this.status(m); } if (G.state === 'play') G.fear.noise(G.p.x, G.p.z, 9); this.ask(t);
  }
}
