// Язык игры. Тексты в коде русские; для английского подменяем их на экране (DOM и canvas) по словарю lang_en.js.
import EN from './lang_en.js';
const RU = /[А-Яа-яЁё]/, KEY = 'tlt_lang2', memo = new Map(), norm = s => s.replace(/\s+/g, ' ').trim();
const dict = new Map(), pats = [];
for (const [ru, en] of Object.entries(EN)) {
  const k = norm(ru);
  if (!k.includes('{}') && !k.includes('{n}')) { dict.set(k, en); continue; }
  const esc = k.split(/\{\}|\{n\}/).map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  pats.push({ re: new RegExp('^' + esc.join('([\\s\\S]*?)') + '$'), en, w: esc.join('').length });
}
pats.sort((a, b) => b.w - a.w);
function find(s) {
  if (dict.has(s)) return dict.get(s);
  if (/^[а-яё]/.test(s)) { const v = dict.get(s[0].toUpperCase() + s.slice(1)); if (v) return v[0].toLowerCase() + v.slice(1); }
  for (const p of pats) { const m = p.re.exec(s); if (m) { let i = 1; return p.en.replace(/\{\}|\{n\}/g, () => piece(m[i++] ?? '')); } }
  return null;
}
function piece(s) {
  if (!RU.test(s)) return s;
  const a = /^((?:[✓✔•●○\s]*))([\s\S]*?)(\s*)$/.exec(s), body = norm(a[2]);
  let out = find(body);
  if (out === null) { const e = /^([\s\S]*[^\s])\s*([:;,.!?…]+)$/.exec(body); if (e) { const v = find(e[1]); if (v !== null) out = v + e[2]; } }
  if (out === null) { let parts = body.split(/(?<=[.!?…:])\s+|(\s+[·|]\s+)/).filter(Boolean); if (parts.length < 2) parts = body.split(/(,\s+)/).filter(Boolean); out = parts.length > 1 ? parts.map(piece).join(' ').replace(/ ([,·|])/g, '$1') : body; }
  return a[1] + out + a[3];
}
export let lang = 'ru';
try { lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'ru'; } catch { /* хранилище закрыто */ }
export function tr(s) {
  if (lang !== 'en' || typeof s !== 'string' || !RU.test(s)) return s;
  let v = memo.get(s); if (v === undefined) { v = piece(s); if (memo.size > 4000) memo.clear(); memo.set(s, v); }
  return v;
}
// canvas: вывески, карта, записки
for (const C of [globalThis.CanvasRenderingContext2D, globalThis.OffscreenCanvasRenderingContext2D]) if (C) for (const n of ['fillText', 'strokeText', 'measureText']) {
  const f = C.prototype[n]; C.prototype[n] = function (t, ...a) { return f.call(this, typeof t === 'string' ? tr(t) : t, ...a); };
}
// DOM: переводим всё, что появляется; оригинал помним, чтобы вернуться на русский
const orig = new WeakMap(), ATTR = ['placeholder', 'title', 'aria-label'], SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1 };
function set(node, key, cur, write) {
  let o = orig.get(node); if (!o) orig.set(node, o = {});
  const r = o[key], src = r && cur === r.out ? r.src : cur, out = tr(src);
  o[key] = { src, out }; if (out !== cur) write(out);
}
function walk(n) {
  if (n.nodeType === 3) { if (!SKIP[n.parentNode?.nodeName]) set(n, 't', n.data, v => n.data = v); return; }
  if (n.nodeType !== 1 || SKIP[n.nodeName] || n.id === 'b-lang') return;
  for (const a of ATTR) if (n.hasAttribute(a)) set(n, a, n.getAttribute(a), v => n.setAttribute(a, v));
  for (const c of n.childNodes) walk(c);
}
const btn = document.createElement('button'); btn.id = 'b-lang'; btn.type = 'button';
const label = () => { btn.textContent = lang === 'en' ? 'Language: English. Сменить на русский' : 'Язык: русский. Switch to English'; document.documentElement.lang = lang; };
export function setLang(v) { lang = v; try { localStorage.setItem(KEY, v); } catch { /* ignore */ } memo.clear(); label(); walk(document.body); }
btn.onclick = () => setLang(lang === 'en' ? 'ru' : 'en');
btn.style.cssText = 'position:fixed;right:clamp(26px,6.4vw,110px);bottom:clamp(16px,6vh,64px);z-index:20;padding:10px 0;min-height:44px;background:none;border:0;color:#e8dcc0;font:14px "TLT Mono","PT Mono",monospace;cursor:pointer;text-shadow:0 0 6px #000,0 1px 2px #000';
document.body.append(btn); label();
const menu = document.getElementById('menu'), show = () => btn.hidden = !menu?.classList.contains('on');
if (menu) new MutationObserver(show).observe(menu, { attributes: true, attributeFilter: ['class'] }); show();
new MutationObserver(list => { for (const m of list) { if (m.type === 'childList') m.addedNodes.forEach(walk); else if (m.type === 'characterData') walk(m.target); else if (m.target.id !== 'b-lang' && m.target.hasAttribute(m.attributeName)) set(m.target, m.attributeName, m.target.getAttribute(m.attributeName), v => m.target.setAttribute(m.attributeName, v)); } })
  .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTR });
walk(document.body);
