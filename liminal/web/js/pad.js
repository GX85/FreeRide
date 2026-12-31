// Геймпад: ходьба и камера в игре, переход по кнопкам во всех меню, экранная клавиатура, вибрация.
// Раскладка браузера «standard»: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Menu, 10 L3, 11 R3, 12-15 крестовина.
const $ = i => document.getElementById(i);
const NAMES = {
  xbox: { use: 'A', crouch: 'B', ability: 'X', torch: 'Y', meter: 'LB', tp: 'RB', run: 'L3 или LT', throw: 'RT', map: 'View', pause: 'Menu' },
  ps: { use: '✕', crouch: '○', ability: '□', torch: '△', meter: 'L1', tp: 'R1', run: 'L3 или L2', throw: 'R2', map: 'Share', pause: 'Options' },
  keys: { use: 'E', crouch: 'C', ability: 'Q', torch: 'F', meter: 'R', tp: 'T', run: 'Shift', throw: 'G', map: 'Tab', pause: 'Esc' },
};
const LETTERS = [...'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'];
const dead = v => Math.abs(v) < .18 ? 0 : (v - Math.sign(v) * .18) / .82;

export class Pad {
  constructor(G, api) {
    this.G = G; this.api = api; this.on = false; this.prev = []; this.rep = 0; this.dir = ''; this.run = 0; this.held = 0; this.last = performance.now();
    const off = e => { if (e.isTrusted && this.on) this.use(false); };
    addEventListener('keydown', off); addEventListener('pointerdown', off); addEventListener('mousemove', e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) off(e); });
    addEventListener('gamepaddisconnected', () => { if (!this.on) return; this.release(); this.use(false); api.pause(); });
    const tick = now => { requestAnimationFrame(tick); const dt = Math.min(.05, (now - this.last) / 1000); this.last = now; this.poll(now, dt); }; requestAnimationFrame(tick);
  }
  get kind() { return this.on ? this.brand : 'keys'; }
  name(k) { return NAMES[this.kind][k]; }
  get gp() { const a = [...(navigator.getGamepads?.() || [])].filter(g => g && g.connected); return a.find(g => g.mapping === 'standard') || a[0]; }
  use(v) { if (this.on === v) return; this.on = v; document.body.classList.toggle('pad', v); if (!v) { this.closeKeys(); this.release(); } this.api.hints(); }
  release() { if (!this.held) return; const k = this.api.key; k.ax = k.ay = 0; k.ShiftLeft = 0; k.KeyE = 0; this.held = 0; this.run = 0; }
  rumble(power, ms) { if (!this.on || this.G.set.vib === false) return; const v = Math.max(0, Math.min(1, power)); this.gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: v, weakMagnitude: v * .6 })?.catch?.(() => {}); }
  poll(now, dt) {
    const g = this.gp; if (!g) return;
    const b = g.buttons.map(x => x.pressed || x.value > .5), hit = i => b[i] && !this.prev[i], ax = dead(g.axes[0] || 0), ay = dead(g.axes[1] || 0), rx = dead(g.axes[2] || 0), ry = dead(g.axes[3] || 0);
    if (b.some((v, i) => v && !this.prev[i]) || Math.hypot(ax, ay) > .5 || Math.hypot(rx, ry) > .5) { if (!this.on) { this.brand = /054c|sony|dualsense|dualshock|playstation/i.test(g.id) ? 'ps' : 'xbox'; this.use(true); } }
    if (!this.on) { this.prev = b; return; }
    if (this.G.state === 'play') this.play(b, hit, ax, ay, rx, ry, dt); else { this.release(); this.menu(b, hit, ax, ay, now); }
    this.prev = b;
  }
  play(b, hit, ax, ay, rx, ry, dt) {
    const { api, G } = this, k = api.key; this.held = 1;
    k.ax = ax; k.ay = ay; if (hit(10)) this.run = !this.run; if (Math.hypot(ax, ay) < .2) this.run = 0; k.ShiftLeft = this.run || b[6] ? 1 : 0;
    const s = 1500 * dt; api.look(rx * Math.abs(rx) * s, ry * Math.abs(ry) * s * .7);
    if (hit(0)) api.press('KeyE'); k.KeyE = b[0] ? 1 : 0;
    for (const [i, c] of [[1, 'KeyC'], [2, 'KeyQ'], [3, 'KeyF'], [4, 'KeyR'], [5, 'KeyT'], [8, 'Tab'], [9, 'Escape'], [11, 'KeyU'], [13, 'KeyG']]) if (hit(i) && G.state === 'play') api.press(c);
    [14, 12, 15].forEach((i, n) => { if (hit(i)) api.press('Digit' + (n + 1)); });
    if (hit(7)) api.fire();
  }
  // ---------- меню ----------
  items() { const root = $('osk') || document.querySelector('.screen.on'); if (!root) return []; return [...root.querySelectorAll('button,input,select')].filter(e => !e.disabled && e.getClientRects().length); }
  focus(e) { if (!e) return; e.focus({ focusVisible: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  move(dx, dy) {
    const a = this.items(), cur = document.activeElement; if (!a.length) return; if (!a.includes(cur)) return this.focus(a[0]);
    if (dx && /^(range|number)$/.test(cur.type) || dx && cur.tagName === 'SELECT') { if (cur.tagName === 'SELECT') cur.selectedIndex = Math.max(0, Math.min(cur.options.length - 1, cur.selectedIndex + dx)); else dx > 0 ? cur.stepUp() : cur.stepDown(); cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); return; }
    const mid = e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [x, y] = mid(cur); let best, bd = 1e9;
    for (const e of a) { if (e === cur) continue; const [X, Y] = mid(e), along = (X - x) * dx + (Y - y) * dy, side = Math.abs((X - x) * dy) + Math.abs((Y - y) * dx); if (along < 4) continue; const d = along + side * 2.5; if (d < bd) { bd = d; best = e; } }
    this.focus(best || a[(a.indexOf(cur) + (dx + dy > 0 ? 1 : -1) + a.length) % a.length]);
  }
  menu(b, hit, ax, ay, now) {
    const { G } = this, st = G.state; if (st === 'load' || st === 'ride') return;
    if (st === 'cut') { if (hit(0)) this.api.skip(); if (hit(1) || hit(9)) this.api.skip(1); return; }
    const d = b[12] || ay < -.6 ? 'u' : b[13] || ay > .6 ? 'd' : b[14] || ax < -.6 ? 'l' : b[15] || ax > .6 ? 'r' : '';
    if (d && (d !== this.dir || now > this.rep)) { this.rep = now + (d !== this.dir ? 380 : 130); this.move(d === 'l' ? -1 : d === 'r' ? 1 : 0, d === 'u' ? -1 : d === 'd' ? 1 : 0); } this.dir = d;
    const a = this.items(); if (a.length && !a.includes(document.activeElement)) this.focus(a[0]);
    if (hit(0)) { const e = document.activeElement; if (a.includes(e)) e.tagName === 'INPUT' && e.type === 'text' ? this.openKeys(e) : e.tagName === 'INPUT' && e.type === 'number' ? this.api.next() : e.click(); }
    if (hit(1)) $('osk') ? this.type('⌫') : this.api.back();
    if (hit(9)) $('osk') ? this.type('Готово') : st === 'pause' ? this.api.resume() : 0;
  }
  openKeys(input) {
    const w = document.createElement('div'); w.id = 'osk'; this.input = input;
    for (const c of [...LETTERS, '⌫', 'Готово']) { const e = document.createElement('button'); e.textContent = c; if (c.length > 1) e.className = 'w'; e.onclick = () => this.type(c); w.append(e); }
    input.closest('.side').append(w); this.focus(w.firstElementChild);
  }
  type(c) {
    const i = this.input; if (!i) return; if (c === 'Готово') { this.closeKeys(); return this.api.next(); }
    i.value = c === '⌫' ? i.value.slice(0, -1) : (i.value + (i.value ? c.toLowerCase() : c)).slice(0, i.maxLength > 0 ? i.maxLength : 16);
  }
  closeKeys() { $('osk')?.remove(); this.input = null; }
}
