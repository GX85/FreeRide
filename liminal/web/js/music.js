// Музыка. Своя есть сразу: Шопен в живом исполнении и старые пластинки (кто и откуда, в assets/CREDITS.md). Игрок может добавить файлы, и они встанут поверх неё.
// Файлы живут в его браузере и никуда не уходят. Известные песни узнаём по имени файла и ставим каждую на своё место, остальные закрывают пустые места.
export const SLOTS = [['fall', 'Fallen Down', /fall(en|ing)?[\s_-]*down/i], ['num', 'Numbers', /numbers?/i], ['weeks', 'Seven Weeks & 3 Days', /(seven|7)[\s_-]*weeks?/i], ['end', 'Everywhere at the End of Time', /eateot|everywhere|end[\s_-]*of[\s_-]*time|caretaker/i]];
const OWN = { fall: ['prelude6', 'waltz19'], num: ['nocturne_cis', 'nocturne72'], weeks: ['waltz69', 'nocturne55'], end: ['destiny', 'impassioned', 'angels'] };   // по одной на уровень, по кругу
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), OK = f => /^audio\//.test(f.type) || /\.(mp3|ogg|wav|m4a|aac|flac|opus)$/i.test(f.name);
export class Music {
  constructor(G) { this.G = G; this.files = []; this.by = {}; this.now = ''; this.k = 0; this.el = null; this.open(); }
  db() { return new Promise((ok, no) => { const r = indexedDB.open('tlt-music', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
  async open() { try { const d = await this.db(), q = d.transaction('f').objectStore('f').get('list'); q.onsuccess = () => { if (q.result?.length && !this.files.length) this.add(q.result, 1); }; } catch { /* браузер не даёт хранить: играем до перезагрузки */ } }
  // новые файлы добавляются к старым, песня с тем же именем заменяет прежнюю
  add(list, quiet) {
    const a = [...list].filter(OK); if (!a.length) return 0; const names = new Set(a.map(f => f.name)); this.files = [...this.files.filter(f => !names.has(f.name)), ...a]; this.sort(); if (!quiet) this.keep(); return a.length;
  }
  clear() { this.files = []; this.sort(); this.keep(); }
  keep() { this.db().then(d => d.transaction('f', 'readwrite').objectStore('f').put(this.files, 'list')).catch(() => {}); }
  sort() {
    for (const u of Object.values(this.by)) URL.revokeObjectURL(u.url); this.by = {}; const rest = []; for (const f of this.files) { const s = SLOTS.find(q => q[2].test(f.name)); s && !this.by[s[0]] ? this.by[s[0]] = { name: f.name, url: URL.createObjectURL(f), own: 1 } : rest.push(f); }
    for (const [k] of SLOTS) if (!this.by[k] && rest.length) { const f = rest.shift(); this.by[k] = { name: f.name, url: URL.createObjectURL(f) }; } this.now = ''; this.el?.pause(); this.onlist?.();
  }
  want() {
    const { G } = this, L = G.level?.def, has = (...a) => a.find(k => this.by[k]) || a[0]; if (!(G.set.musV ?? .6)) return ''; if (G.state === 'desk') return has('fall'); if (!['play', 'pause', 'lift', 'puz', 'brief', 'load', 'ride'].includes(G.state) || !L) return '';
    if (L.core) return has(...L.n % 2 ? ['weeks', 'fall'] : ['fall', 'weeks']); if (L.lim) return has(...L.n % 2 ? ['num', 'weeks'] : ['weeks', 'num']);
    const t = G.stats.t % 200; return t > 12 && t < 165 ? has(...G.mapN % 3 === 1 ? ['num', 'end'] : ['end', 'num']) : '';   // в кампании пластинка играет где-то в глубине этажа, потом ненадолго смолкает
  }
  start(n) {
    this.now = n; const a = this.G.audio, e = this.el ||= Object.assign(document.createElement('audio'), { preload: 'auto', loop: true }); if (!this.g) { const c = a.c; this.g = c.createGain(); this.g.gain.value = 0; this.f = c.createBiquadFilter(); this.f.type = 'lowpass'; c.createMediaElementSource(e).connect(this.f).connect(this.g).connect(a.lim); e.preservesPitch = false; }
    const o = OWN[n]; e.src = this.by[n]?.url || `assets/snd/mus/${o[(this.G.state === 'desk' ? 0 : this.G.mapN || 0) % o.length]}.mp3`; e.play().catch(() => { this.now = ''; this.wait = 3; });
  }
  tick(dt) {
    const { G } = this, a = G.audio; if (!a.on || (this.wait = (this.wait || 0) - dt) > 0) return; const w = this.want(), H = G.haunt, D = G.director; if (w !== this.now) { this.k = this.now ? Math.max(0, this.k - dt / 1.6) : 0; if (this.k <= 0) { if (w) this.start(w); else if (this.now) { this.el.pause(); this.now = ''; } } } else this.k = Math.min(1, this.k + dt / 3); if (!this.g) return;
    // чем он ближе, тем ниже и медленнее играет пластинка. Погоня или тишина перед ударом: музыки нет
    const play = G.state === 'play', calm = G.peace || !play, d = !calm && H.m && H.st !== 'away' ? Math.hypot(H.m.x - G.p.x, H.m.z - G.p.z) : 99, bad = !calm && (H.hunting || G.alarm || G.boss?.on || D?.lull || D?.busy || G.dark || G.lightsOut), camp = play && !G.level?.def.lim, rate = clamp(.62 + d * .028, .62, 1);
    this.el.playbackRate += (rate - this.el.playbackRate) * Math.min(1, dt * 1.5); this.f.frequency.setTargetAtTime(G.state === 'pause' ? 700 : camp ? 2600 : 16000, a.c.currentTime, .4); this.g.gain.setTargetAtTime(bad ? 0 : this.k * (G.set.musV ?? .6) * (camp ? .62 : .8), a.c.currentTime, bad ? .08 : .5);
  }
}
