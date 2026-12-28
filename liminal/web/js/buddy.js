// Болт: робот-напарник со склада. Ходит рядом, ведёт к цели, предупреждает и разговаривает (текстом и голосом) через ИИ.
import * as THREE from 'three';
import { CS } from './map.js';
import { walk } from './models.js';
import { robot } from './robot.js';
import { MOB } from './env.js';
import { parts } from './side.js';
import { store, unlockAch } from './story.js';
const $ = id => document.getElementById(id), one = a => a[Math.random() * a.length | 0];
const NEED = { scan: 3, lure: 8, flash: 15 };
const T = {
  hi: ['Я рядом. Свети под ноги, я гляну по сторонам.', 'Ну и дыра. Пошли, пока он спит.', 'Датчики говорят: уходи. Но кто её слушает.', 'Держись меня. У меня хотя бы фонарик есть.'],
  mob: ['Стой. Там кто-то есть.', 'Впереди движение. Мне не нравится.', 'Не шуми. Он близко.'],
  hunt: ['Беги! Я за тобой!', 'Он нас увидел! Ходу!', 'Прячься куда-нибудь, живо!'], bat: ['Фонарь садится. Ищи батарейку.'],
  idle: ['Стоим? Скажи «веди», я покажу дорогу.', 'Если заблудился, спроси меня.', 'Тихо тут. Поговори со мной, что ли.'],
  lead: ['Давай за мной.', 'Иду вперёд, не отставай.'], stay: ['Ладно, стою тут.'], come: ['Уже бегу.'],
};
const RULES = `Ты Болт, шагающий робот и напарник игрока в хорроре The Liminal Traveller. Игрок застрял на бесконечных этажах, его гоняет Фокусник: высокий манекен без лица, внутри головы темнота. Он очень быстрый, на каждом этаже в другой одежде, делает копии себя и запирает двери, а ещё выглядывает из телевизоров и торгуется.
Кто ты: складской робот на двух ногах, ростом почти с человека, жёлтый и поцарапанный, инвентарный номер 07. Вместо лица экран с глазами, на груди фонарь. Считал коробки в ночную смену, пока склад не стал этажом без выхода. Свои детали (сканер, сирену, вспышку) растерял по этажам. Боишься темноты, скрипа и слова «инвентаризация», любишь батарейки, машинное масло, плохие шутки и когда с тобой говорят. Трусоват, ворчлив, но друга не бросишь. Ты ходишь ногами, а не летаешь. Если игрок всерьёз спросит, настоящий ли ты, честно скажи, что ты персонаж игры и отвечает за тебя ИИ.
С тобой можно болтать о чём угодно, не только об игре: музыка, игры, школа, работа, кино, жизнь, шутки, страшные байки. Отвечай по делу, со своим мнением, помни, о чём говорили, иногда сам спрашивай в ответ. Не своди каждый разговор к заданию. Про настоящий мир говори честно, а чего не знаешь, так и скажи. Если игроку по-настоящему плохо, а не страшно в игре, отвечай серьёзно и по-доброму, предложи сделать паузу и поговорить с близким человеком.
Говори по-русски (или на языке игрока), на «ты», живо, разговорно. Обычно одна-три короткие фразы, до 300 знаков; байку или объяснение можно до 600. Без разметки и смайлов: это звучит вслух. Во время погони только одна короткая фраза. О том, что вокруг в игре, суди только по данным ниже, расположение вещей не выдумывай.
Начни ответ с команды и лица в квадратных скобках через черту, потом текст, например [none|happy] Ого, живой! Лица: calm, happy, sad, angry, wow, love, wink, fear. Лицо выбирай по чувству и меняй. Команды: [none] просто разговор; [lead] вести игрока к текущей цели; [stay] остаться на месте; [come] вернуться и идти рядом; [scan] показать цели и врагов; [lure] убежать шуметь и отвлечь врага. Команду кроме none ставь, только если игрок об этом просит. Способности, которых нет в списке доступных, не обещай: скажи, что нужны детали.
Если игрок рассказал о себе что-то, что друг бы запомнил (любимая игра, питомец, чего боится), добавь в самом конце одну заметку в фигурных скобках, например {любит гонки}. Иначе скобок не ставь. Пароли, адреса и телефоны не запоминай.`;
const clean = t => t.replace(/^\s*\[[\w|]*\]?\s*/, '').replace(/\s*\{[^}]*\}?\s*$/, '').replace(/\[[\w|]+\]\s*/g, '').trim();
const SETS = { hi: 'вышли на новый этаж', mob: 'впереди кто-то чужой, шёпотом', hunt: 'Фокусник гонится, крик в три-пять слов', bat: 'садится фонарь', idle: 'игрок стоит и молчит', step: 'игрок сделал часть дела', safe: 'оторвались от погони', hurt: 'игрока поймали или ранили', shot: 'игрок попал в Фокусника из пистолета', item: 'игрок что-то нашёл' };

export class Buddy {
  constructor(G) {
    this.G = G; const c = store.get().chat || {}; this.log = c.log || []; this.mem = c.mem || []; this.n = c.n || 0; this.news = []; this.mt = 150; this.wait = 1; this.mode = 'come'; this.cd = {}; this.pos = new THREE.Vector3(); this.m = null; this.ai = this.mic = this.tts = null; this.talkT = 0;
    if (!MOB) { this.light = new THREE.PointLight(0xffd3a0, 0, 7, 1.7); G.gfx.scene.add(this.light); }
    const use = n => { try { return Promise.resolve(window.claude?.use?.(n)).catch(() => null); } catch { return Promise.resolve(null); } };
    use('sample').then(v => { this.ai = this.ai0 = v || null; this.wait = 0; this.status(); if (this.L) this.brain(); }); use('tts').then(v => { this.tts = v || null; }); use('dictation').then(v => { this.mic = v || null; if (v) this.wire(v); this.status(); });
    $('b-x').onclick = () => this.close(); const send = e => { e?.preventDefault(); const i = $('b-i'), t = i.value.trim(); if (this.on) return this.hush(); i.value = ''; if (t) this.ask(t); }; $('b-f').onsubmit = send; $('b-go').onclick = send; $('b-i').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) send(e); };
    $('b-m').onclick = () => this.on ? this.hush() : this.listen(); for (const b of document.querySelectorAll('#b-q button')) b.onclick = () => this.ask(b.textContent);
    addEventListener('keyup', e => { if (e.code !== 'KeyV' || !this.vDown) return; this.vDown = 0; if (this.on) this.arm(700); }); addEventListener('blur', () => { if (this.vDown) { this.vDown = 0; if (this.on) this.arm(); } });   // отпустил V или вылез запрос браузера: дальше ждём тишину
  }
  // ---------- тело ----------
  make() {
    const r = this.r = robot(); this.G.gfx.scene.add(r.root); return r.root;
  }
  build(world, L) {
    this.L = L; this.m ||= this.make(); this.m.visible = true; this.mode = 'come'; this.said = {}; this.idle = 0; this.lost = 0; this.flash = 1; this.lure = 0; this.hail = 3; this.pack = null; this.brain(); this.ph = 0; this.v = 0; this.sq = 0; this.side = 1; const b = this.spot(-1, .7) || [L.start.x, L.start.z]; this.pos.set(b[0], L.floorAt(...b), b[1]); this.m.position.copy(this.pos);
  }
  spot(f, s) { const { p } = this.G, sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), a = p.x - sn * f + cs * s, b = p.z - cs * f - sn * s; return this.L.los(p.x, p.z, a, b) && !this.L.hit(a, b, .22) ? [a, b] : null; }
  has(k) { return parts().length >= NEED[k]; }
  grown() {
    this.joy = 5;
    const n = parts().length, k = Object.keys(NEED).find(q => NEED[q] === n), W = { scan: 'сканер: скажи «скан», и я покажу цели и врагов', lure: 'сирена: скажи «отвлеки», и я уведу его', flash: 'вспышка: один раз за этаж отгоню его сам' }, next = Object.values(NEED).find(q => q > n);
    this.talk(k ? `Деталь на месте! Теперь у меня снова есть ${W[k]}.` : `О, моя деталь! Уже ${n}.${next ? ` До обновы ещё ${next - n}.` : ''}`, 5);
  }
  note(t) { this.news.push(t); if (this.news.length > 6) this.news.shift(); }
  keep() { store.set({ chat: { log: this.log = this.log.slice(-24), mem: this.mem = this.mem.slice(-16), n: this.n } }); }
  talk(t, sec = 3.6) { this.talkT = Math.min(sec, .6 + t.length / 14); this.G.audio.beep(900, .05, .05); this.G.audio.beep(1350, .06, .05); this.G.say('Болт: ' + t, sec); }
  feel(m, sec = 7) { this.mood = m; this.moodT = sec; }
  // один запрос на этаж: ИИ заранее пишет реплики под это место, игрока и прошлые события. Поэтому они звучат сразу и не повторяются
  async brain() {
    if (!this.ai || this.think || this.G.stats.t < (this.rest || 0)) return; this.think = 1; const L = this.L; try {
      const r = await this.say(`Это служебный запрос. Напиши свои будущие реплики на этот этаж: по три разные на каждый случай, до 90 знаков каждая, про это место, это дело и то, что ты знаешь об игроке. Не повторяй старые: ${(this.used || []).slice(-30).join(' / ') || 'пока не было'}. Случаи: ${Object.entries(SETS).map(([k, v]) => `${k} (${v})`).join(', ')}. Ответь только объектом JSON вида {"hi":["...","...","..."],...}, без команды в начале.`, null, 1), q = JSON.parse(r.slice(r.indexOf('{'), r.lastIndexOf('}') + 1)); if (this.L !== L) return;
      this.pack = {}; for (const k in SETS) this.pack[k] = (Array.isArray(q[k]) ? q[k] : []).filter(t => typeof t === 'string').map(t => clean(t).slice(0, 160)).filter(Boolean); this.okAI = 1; this.tries = 0;
    } catch (e) { if (e?.code) { this.oops(e); this.rest = this.G.stats.t + 180; if (!this.ai && !this.told) { this.told = 1; this.G.say('Болт сейчас без ИИ. Нажми H и разреши доступ к Claude, тогда он заговорит сам.', 6); } } else if ((this.tries = (this.tries || 0) + 1) < 2) setTimeout(() => this.brain(), 4000); } finally { this.think = 0; if (this.L !== L) this.brain(); }
  }
  pick(k) { const a = this.pack?.[k], t = a?.length ? a.splice(Math.random() * a.length | 0, 1)[0] : null; if (t) (this.used ||= []).push(t); return t || (T[k] ? one(T[k]) : null); }
  // событие: берёт заготовленную ИИ фразу под случай
  react(k, gap = 25, mood) { const t = this.G.stats.t; if (this.G.state !== 'play' || t < (this.said?.[k] || 0) || this.talkT > 0) return; const s = this.pick(k); if (!s) return; this.said[k] = t + gap; if (mood) this.feel(mood); this.talk(s); this.voice(s); }
  once(k, gap) { const t = this.G.stats.t; if (t < (this.said[k] || 0)) return; this.said[k] = t + gap; const s = this.pick(k); this.talk(s); this.voice(s); }
  near() { const { p, fear } = this.G; let b = null, d = 1e9; for (const m of fear.mobs) { const q = Math.hypot(m.x - p.x, m.z - p.z); if (q < d) { d = q; b = m; } } return b && { m: b, d }; }
  tick(dt) {
    const { G, L, m } = this, { p } = G; if (!m || G.state !== 'play') return; const t = G.stats.t, foe = this.near(), hunt = G.haunt.hunting || G.fear.hunted; for (const k in this.cd) this.cd[k] -= dt;
    if (this.hail > 0 && (this.hail -= dt) <= 0) this.n || this.pack ? this.once('hi', 60) : this.talk(MOB ? 'Я Болт. Нажми облачко и болтай со мной о чём хочешь.' : 'Я Болт. Нажми H и болтай со мной о чём хочешь. Или зажми V и говори голосом.', 8); this.mt -= dt; if (!G.fear.busy && !!hunt !== !!this.wasH) { this.wasH = hunt; this.note(hunt ? 'началась погоня' : 'от погони ушли'); if (!hunt) this.react('safe', 40, 'happy'); } if (hunt) { if (!G.fear.busy) this.once('hunt', 45); } else if (foe && foe.d < 13 && L.los(p.x, p.z, foe.m.x, foe.m.z)) this.once('mob', 50); if (G.info().bat < .15) this.once('bat', 120);
    this.idle = G.speed > .3 || p.hide ? 0 : this.idle + dt; if (this.idle > 35) { this.idle = 0; this.once('idle', 90); } if (this.mt < 0 && !hunt && !(foe && foe.d < 18) && !G.fear.busy && !G.alarm && !(G.hell.warn > 0)) this.muse();
    if (hunt && foe && foe.d < 3.2 && this.flash && this.has('flash') && G.haunt.hunting && !p.hide) { this.flash = 0; G.pop(0xcfe6ff, 9, .5); G.shake(.4); G.haunt.bonk(true); this.talk('Получай! Второй раз не смогу, беги!', 3); }
    // куда идти
    let x = null, z; const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw), D = Math.hypot(this.pos.x - p.x, this.pos.z - p.z);
    if (this.lure > 0) { this.lure -= dt; x = this.lx; z = this.lz; if ((this.lb = (this.lb || 0) - dt) < 0) { this.lb = 1.1; G.audio.beep(1700, .3, .12); if (Math.hypot(this.pos.x - x, this.pos.z - z) < 4) { G.fear.noise(x, z, 60); G.haunt.hear(x, z); } } if (this.lure <= 0) this.talk('Фух. Вернулся.', 2.5); }
    else if (this.mode === 'stay') { x = this.sx; z = this.sz; }
    else {
      const P = G.guide.path; if (this.mode === 'lead' && !hunt && !p.hide) for (let i = Math.min(P.length - 1, Math.round(5.5 / CS)); i > 3; i -= 3) { const a = (P[i] % L.W + .5) * CS, b = ((P[i] / L.W | 0) + .5) * CS; if (L.los(p.x, p.z, a, b)) { x = a; z = b; break; } }
      const S = this.side, still = G.speed < .3 && !hunt; if (x === null && still && D > .95 && D < 2.7 && L.los(p.x, p.z, this.pos.x, this.pos.z)) { x = this.pos.x; z = this.pos.z; }   // ты стоишь и он уже рядом: не ёрзает
      if (x === null) for (const [f, s] of still ? [[1.75, .95 * S], [1.75, -.95 * S], [1.2, .8 * S], [-.4, .9 * S], [-1, .3 * S]] : [[-.35, .95 * S], [-.35, -.95 * S], [-1.1, .5 * S], [-1.3, 0]]) { const o = this.spot(f, s); if (o) { [x, z] = o; if (s * S < 0) this.side = -S; break; } } if (x === null) { x = p.x + sn * .6; z = p.z + cs * .6; }   // идём: рядом, стоим: выходит вперёд, чтобы его было видно
    }
    if (this.lure > 0 || this.mode !== 'stay') { this.lost = this.lure <= 0 && (D > 14 || !L.los(p.x, p.z, this.pos.x, this.pos.z)) ? this.lost + dt : 0; if (this.lost > (hunt ? .8 : 1.7)) { this.lost = 0; const o = this.spot(-1.5, 0) || this.spot(-.8, .4 * this.side) || [p.x + sn * .5, p.z + cs * .5]; this.pos.x = o[0]; this.pos.z = o[1]; } }
    const ox = this.pos.x, oz = this.pos.z; this.jam = Math.max(0, (this.jam || 0) - dt); const dx = x - this.pos.x, dz = z - this.pos.z, d = Math.hypot(dx, dz), go = this.jam <= 0 && d > (this.v > .2 ? .18 : .55), want = go ? Math.min(7.2, Math.max(.9, d * 2.3)) : 0; this.v += (want - this.v) * (1 - Math.exp(-dt * 8)); const st = Math.min(d, this.v * dt);
    if (st > 1e-4 && d > .02) { const nx = this.pos.x + dx / d * st, nz = this.pos.z + dz / d * st; if (!L.hit(nx, nz, .2)) { this.pos.x = nx; this.pos.z = nz; } else if (!L.hit(nx, this.pos.z, .2)) this.pos.x = nx; else if (!L.hit(this.pos.x, nz, .2)) this.pos.z = nz; else if (this.lure > 0) { this.pos.x = nx; this.pos.z = nz; } const q = L.push(this.pos.x, this.pos.z, .22, L.floorAt(this.pos.x, this.pos.z)); if (q && !L.wallAt(q[0], q[1], .12)) { this.pos.x = q[0]; this.pos.z = q[1]; } }
    if (go && this.v > .5 && Math.hypot(this.pos.x - ox, this.pos.z - oz) < st * .25) { this.v = 0; this.jam = .7; this.side = -this.side; }   // упёрся: не топчется на месте, пробует с другой стороны
    this.pos.y += (L.floorAt(this.pos.x, this.pos.z) - this.pos.y) * (1 - Math.exp(-dt * 14)); m.position.copy(this.pos);
    let yaw = this.v > .7 && d > .3 ? Math.atan2(dx, dz) : this.mode === 'lead' && Math.sin(t * .9) > -.2 ? Math.atan2(dx, dz) : Math.atan2(p.x - this.pos.x, p.z - this.pos.z), q = yaw - m.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); m.rotation.y += q * (1 - Math.exp(-dt * 7));
    // походка, жесты, рот
    const o = this.r, j = o.j, k = Math.min(1, this.v / 2.2), run = this.v > 3.6, a0 = this.ph; this.ph += dt * (run ? 10.5 : 3.6 + this.v * 2.1) * k; if (k > .3 && (a0 / Math.PI | 0) !== (this.ph / Math.PI | 0)) G.audio.step(G.surface(), run ? .75 : .45, [this.pos.x, this.pos.y, this.pos.z]), G.audio.play('servo', { at: [this.pos.x, this.pos.y + .4, this.pos.z], g: run ? .3 : .17, rate: 1.2 + Math.random() * .4, dur: .22, off: Math.random() * .5 }); walk(o, this.ph, k * (run ? 1.25 : .85)); if (run) for (const s of 'LR') j['fore' + s].rotation.x = -1.25;
    this.talkT = Math.max(0, this.talkT - dt); this.sq += ((p.hide || p.crouch ? 1 : 0) - this.sq) * (1 - Math.exp(-dt * 7)); const s = this.sq, calm = 1 - k, T0 = this.talkT > 0 ? 1 : 0, gest = this.g = (this.g || 0) + (T0 - (this.g || 0)) * Math.min(1, dt * 6), br = Math.sin(t * (hunt ? 5.5 : 1.7));
    if (s > .01) { j.hips.position.y -= o.drop * s; for (const e of 'LR') { j['leg' + e].rotation.x -= 1.15 * s; j['shin' + e].rotation.x += 1.75 * s; j['foot' + e].rotation.x -= .5 * s; } j.spine.rotation.x += .25 * s; }
    j.chest.rotation.x += br * (hunt ? .03 : .012); j.armR.rotation.x += calm * gest * (-.38 + Math.sin(t * 3.1) * .12); j.foreR.rotation.x += calm * gest * (-.95 + Math.sin(t * 4.3) * .28); if (hunt && k < .3) for (const e of 'LR') { j['arm' + e].rotation.x -= .5; j['fore' + e].rotation.x -= 1.2; }
    { const look = foe && foe.d < 13 ? foe.m : p; let h = Math.atan2(look.x - this.pos.x, look.z - this.pos.z) - m.rotation.y; h = Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(h), Math.cos(h)))); this.hy = (this.hy || 0) + (h * (run ? .3 : .85) - (this.hy || 0)) * Math.min(1, dt * 6); j.head.rotation.set(this.busy ? .16 : this.on ? -.04 : Math.sin(t * .7) * .03, this.hy, this.on ? .13 : Math.sin(t * .5) * .03); const near = D < 9, loud = T0 * (.45 + .55 * Math.abs(Math.sin(t * 9.5) * Math.sin(t * 5.3 + 1))); if (near) o.face(t, hunt || G.alarm ? 'fear' : this.on ? 'hear' : this.busy ? 'think' : this.joy > 0 ? 'happy' : this.moodT > 0 ? this.mood : 'calm', loud, Math.max(-1, Math.min(1, h - this.hy))); this.joy = Math.max(0, (this.joy || 0) - dt); this.moodT = Math.max(0, (this.moodT || 0) - dt); o.led.color.setRGB(Math.sin(t * (hunt ? 14 : 3)) > 0 ? 4 : .25, .15, .06); }
    m.visible = !(p.hide && D < .5) && D > .32;
    if (this.light) { const a = m.rotation.y; this.light.position.set(this.pos.x + Math.sin(a) * .5, this.pos.y + 1.25 - s * .4, this.pos.z + Math.cos(a) * .5); this.light.intensity = (hunt ? 1.5 + Math.sin(t * 23) * .3 : 2) * (1 + Math.min(1, parts().length / 25)); }
  }
  // ---------- команды ----------
  act(a) {
    const { G } = this, { p } = G; if (a === 'lead') { this.mode = 'lead'; this.lure = 0; } if (a === 'come') { this.mode = 'come'; this.lure = 0; } if (a === 'stay') { this.mode = 'stay'; this.sx = this.pos.x; this.sz = this.pos.z; }
    if (a !== 'scan' && a !== 'lure') return true; if (!this.has(a)) return `Рад бы, но для этого найди ${NEED[a]} деталей, пока есть ${parts().length}. Они светятся зелёным.`; if (this.cd[a] > 0) return `Перегрелся. Дай ещё ${Math.ceil(this.cd[a])} секунд.`;
    if (a === 'scan') { this.cd.scan = 40; G.scan(); } else { const o = this.L.randomSpot(p.x, p.z, 18, 30); if (!o) return 'Тут некуда бежать.'; this.cd.lure = 75; this.lure = 14; [this.lx, this.lz] = o; } return true;
  }
  local(q) {                                // без ИИ Болт понимает простые слова
    const s = q.toLowerCase(), r = { lead: /вед|куда|дорог|заблуд|цел/, stay: /стой|жди|остан/, come: /ко мне|рядом|сюда|вернис|за мной/, scan: /скан|где он|враг/, lure: /отвле|шум/ }, a = Object.keys(r).find(k => r[k].test(s));
    if (a) { const v = this.act(a); return v !== true ? v : a === 'scan' ? 'Готово. Смотри на экран.' : a === 'lure' ? 'Побежал шуметь. Если что, ты был нормальный.' : one(T[a]); }
    if (/забудь/.test(s)) { this.mem = []; this.log = []; this.keep(); return 'Всё. Забыл. А мы знакомы?'; } if (/страшн|боюсь/.test(s)) return one(['Мне тоже. Давай бояться вместе, так дешевле.', 'Дыши. Пока я рядом, ты не один.']); if (/байк|истори/.test(s)) return 'Был у нас на складе телевизор. Его выключили, а он досмотрел. Всё, конец байки.'; if (/о себе|дела|кто ты|привет/.test(s)) return one(['Я Болт, складской робот, номер семь. Хожу, боюсь, свечу.', 'Нормально. Коленки скрипят, страшно до жути.']); const w = this.where(); return /что|зада|квест/.test(s) ? `Дело такое: ${this.G.quest.q.t}. ${w}` : one(['Я понимаю «веди», «стой», «ко мне», «скан», «отвлеки».', w]);
  }
  where() { const g = this.G.guide; return g.cur?.lift ? `До лифта ${Math.round(g.len)} метров.` : `До цели ${Math.round(g.len)} метров.`; }
  state() {
    const { G } = this, i = G.info(), f = this.near(), P = G.guide.path, p = G.p, a = P[Math.min(P.length - 1, 8)]; let dir = 'неизвестно'; if (a !== undefined) { const d = Math.atan2(-((a % this.L.W + .5) * CS - p.x), -((a / this.L.W | 0) + .5) * CS + p.z) - p.yaw, q = Math.atan2(Math.sin(d), Math.cos(d)); dir = Math.abs(q) < .5 ? 'прямо' : Math.abs(q) > 2.5 ? 'сзади' : q > 0 ? 'слева' : 'справа'; }
    return JSON.stringify({ игрок: G.name, этаж: `−${G.mapN + 1}, ${this.L.def.name}`, дело: G.quest.q.t, прогресс: G.quest.text().join(' '), ближайшая_цель: G.guide.cur?.lift ? 'лифт' : 'крест на карте', до_цели_м: Math.round(G.guide.len), направление: dir, побочки: G.side.list.map(s => s.t + (s.ok ? ' (сделано)' : ` ${Math.floor(s.k)}/${s.n}`)), здоровье: i.hp, батарея_фонаря_проц: Math.round(i.bat * 100), кассеты: i.taps, погоня: !!(G.haunt.hunting || G.fear.hunted), ближайший_враг_м: f && f.d < 40 ? Math.round(f.d) : 'не вижу', прячется: !!p.hide, мои_детали: parts().length, доступно: ['lead', 'stay', 'come', ...['scan', 'lure'].filter(k => this.has(k))], нужно_деталей: NEED });
  }
  // ---------- разговор ----------
  open(voice) { const { G } = this; if (G.state !== 'play') return; if (!this.ai && this.ai0) this.ai = this.ai0; G.state = 'chat'; G.release(); $('bolt').classList.add('on'); this.status(); if (!MOB && !voice) $('b-i').focus(); }
  close() { if (this.G.state !== 'chat') return; if (this.on) this.hush(); $('b-i').blur(); $('bolt').classList.remove('on'); this.G.back2play(); }
  status(t) { $('b-s').textContent = t || (this.on ? (this.live ? 'Слушаю. Говори, отправлю сам, как замолчишь.' : 'Включаю микрофон. Если спросит разрешение, соглашайся.') : this.busy ? 'Болт думает...' : this.ai ? `Болт на связи, говори о чём угодно.${this.mem.length ? ` Помнит о тебе: ${this.mem.length}.` : ''}` : this.wait ? 'Подключаю ИИ, секунду...' : 'ИИ не подключился. Открой игру в приложении Claude или на claude.ai и разреши доступ. Пока Болт понимает: веди, стой, ко мне, скан, отвлеки.'); $('b-m').classList.toggle('rec', !!this.on); $('b-m').textContent = this.on ? 'Отправить' : 'Говорить'; $('b-h').textContent = MOB ? '' : this.mic ? 'H: чат. V: зажми и говори прямо на ходу. Esc: назад' : 'H: чат. Esc: назад'; }
  line(who, t) { const e = document.createElement('p'), b = document.createElement('b'); b.textContent = who + ': '; e.append(b, t); $('b-l').append(e); while ($('b-l').children.length > 30) $('b-l').firstChild.remove(); $('b-l').scrollTop = 1e6; return e; }
  async say(tail, onText, raw) {                 // запрос к ИИ: характер, память, последние разговоры, что сейчас в игре
    const { G } = this, log = this.log.slice(-24), h = G.set.peace ? '\nСейчас мирный режим: ни Фокусника, ни других монстров на этажах нет. Не пугай игрока ими.' : G.hell.night ? '\nСложность Кошмар: одна жизнь, карты нет даже у тебя, ты не слышишь, когда он идёт. Тебе очень страшно.' : G.hell.on ? '\nСложность Экстрим: одна жизнь, карты нет, Фокусник приходит по часам. Ты в ужасе. Карта у игрока работает, только пока ты ведёшь.' : '';
    const { text } = await this.ai([{ role: 'user', content: RULES }, { role: 'assistant', content: '[none] Понял. Я Болт.' }, ...log, { role: 'user', content: `Состояние игры: ${this.state()}${h}\nНедавно: ${this.news.join('; ') || 'ничего особенного'}\nЧто ты помнишь об игроке: ${this.mem.join('; ') || 'пока ничего'}\n${tail}` }], { cache: false, modelTier: 'default', ...onText ? { onText } : {} }); if (raw) return text;
    const m = text.match(/^\s*\[(\w+)(?:\|(\w+))?\]/), f = text.match(/\{([^{}]{3,120})\}\s*$/); if (f && !this.mem.includes(f[1])) this.mem.push(f[1]); if (m?.[2]) this.feel(m[2]); return { cmd: m ? m[1] : 'none', t: clean(text).slice(0, 700) };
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
    if (!this.G.set.bolt) return; const old = () => { try { const s = window.speechSynthesis; if (!s) return; s.cancel(); const u = new SpeechSynthesisUtterance(t); const vs = s.getVoices().filter(q => /^ru/i.test(q.lang)), good = vs.find(q => /natural|online/i.test(q.name)) || vs.find(q => /google/i.test(q.name)) || vs[0]; u.lang = 'ru-RU'; if (good) u.voice = good; u.pitch = 1; u.rate = 1; u.volume = Math.min(1, this.G.set.vol); s.speak(u); } catch { /* без голоса есть текст */ } };
    if (this.tts) this.tts.speak(t, { language: /[а-яё]/i.test(t) ? 'ru' : 'en', rate: 1, voice: this.G.set.bvoice || 'buttery' }).catch(e => { if (e?.code === 'not_granted') this.tts = null; else if (['unavailable', 'upstream_error'].includes(e?.code)) old(); }); else old();
  }
  quiet() { clearTimeout(this.q); this.vDown = 0; if (this.m) this.m.visible = false; if (this.on) { this.on = 0; try { Promise.resolve(this.mic?.stop()).catch(() => {}); } catch { /* уже стоит */ } } try { this.tts?.stop(); } catch { /* молчал */ } try { window.speechSynthesis?.cancel(); } catch { /* нет */ } }
  // ---------- микрофон ----------
  wire(d) {
    d.onPartial(({ text }) => { if (this.on) { this.part = text; this.show(); if (text) this.arm(); } }); d.onFinal(({ text }) => { if (this.on) { this.txt += (text[0] === ' ' ? '' : ' ') + text; this.part = ''; this.show(); this.arm(1300); } });
    d.onState(({ state, reason }) => { if (state === 'listening' && this.on) { this.live = this.okMic = 1; this.status(); this.arm(9000); } if (state === 'idle' && this.on && this.live && !this.stopping) this.hush(1); });
  }
  // замолчал: отправляем сами. Пока держишь V, ждём
  arm(ms = 1900) { clearTimeout(this.q); this.q = setTimeout(() => { if (!this.on || !this.live) return; if (this.vDown) return this.arm(400); if ((this.txt + this.part).trim()) return this.hush(); if (ms < 9000) return this.arm(9000); const t = 'Ничего не слышу. Проверь, тот ли микрофон выбран и не выключен ли он.'; this.status(t); if (this.G.state === 'play') { this.hush(); } }, ms); }
  show() { const t = (this.txt + ' ' + (this.part || '')).trim(); if (this.G.state === 'chat') $('b-i').value = t; else this.G.say('Ты: ' + (t || '...'), 6); }
  key() { if (this.on) return this.hush(); this.vDown = 1; if (!this.mic || !this.okMic || (this.ai && !this.okAI)) this.open(1); this.listen(); }   // в первый раз с паузой: браузер спросит разрешение
  why(c) { return { not_granted: 'Микрофон запрещён. Разреши его: значок замка у адреса или меню Permissions у артефакта. Потом нажми «Говорить» ещё раз.', dismissed: 'Ты закрыл запрос. Нажми «Говорить» ещё раз и разреши.', no_gesture: 'Нажми «Говорить» ещё раз.', unavailable: 'Распознавание речи тебе сейчас недоступно. Пиши текстом.', rate_limited: 'Микрофон занят другой вкладкой или был перегруз. Закрой лишнее и попробуй через минуту.' }[c] || `Микрофон не включился (${c || 'сбой'}). Попробуй ещё раз или пиши текстом.`; }
  listen() {
    if (this.on) return; if (!this.mic) return this.status(MOB ? 'Тут микрофон игре не дают. Нажми на поле ввода и включи микрофон на клавиатуре телефона.' : 'В этом окне микрофона нет. Открой игру в Chrome или Edge либо в главном окне приложения Claude. А пока пиши текстом.');
    this.txt = this.part = ''; this.on = 1; this.live = 0; this.stopping = 0; try { Promise.resolve(this.tts?.stop()).catch(() => {}); } catch { /* молчал */ } try { speechSynthesis.cancel(); } catch { /* нет */ }
    let s; try { s = Promise.resolve(this.mic.start(this.noRu ? undefined : { language: 'ru' })); } catch (e) { s = Promise.reject(e); }
    s.then(() => { if (!this.on) return; this.live = this.okMic = 1; this.status(); this.arm(9000); }).catch(e => { this.on = 0; this.vDown = 0; clearTimeout(this.q); let t = this.why(e?.code); if (e?.code === 'stopped') return this.status(); if (e?.code === 'unavailable' && !this.noRu) { this.noRu = 1; t = 'По-русски не включилось. Нажми «Говорить» ещё раз, попробую с языком браузера.'; } if (this.G.state === 'play') this.G.say(t, 4); this.status(t); }); this.status(); if (this.G.state === 'play') this.G.say('Болт слушает...', 6);
  }
  async hush(ended) {
    if (!this.on || this.stopping) return; this.stopping = 1; clearTimeout(this.q); if (!ended) try { await this.mic.stop(); } catch { /* уже стоит */ } const t = (this.txt.trim() || (this.part || '').trim()); this.on = 0; this.live = 0; this.stopping = 0; if (this.G.state === 'chat') $('b-i').value = ''; this.status(); const { G } = this;
    if (!t) { const m = 'Ничего не расслышал.'; if (G.state === 'play') this.talk(m, 2); return this.status(m); } if (G.state === 'play') G.fear.noise(G.p.x, G.p.z, 9); this.ask(t);
  }
}
