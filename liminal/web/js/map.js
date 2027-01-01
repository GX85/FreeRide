// Карты: описания первых 24 уровней (остальные в floors2.js), генерация по сетке 0.5 м, запечка света, навигация.
import { furnish, kindsFor, KIND, box } from './rooms.js';
import { DEFS2 } from './floors2.js';
import { MOB } from './env.js';
import { coreStage } from './core.js';
import { placeSights } from './landmark.js';
import { SHAPES, ROUND, soften, bent } from './shapes.js';
export const CS = 0.5;               // размер клетки, м
export const LT = 2;                 // текселей карты света на клетку
const M = 36;                        // поле вокруг карты, клеток
const LINE = 16;                     // на сколько клеток за краем лежит граница

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1));
  f.pick = a => a[Math.floor(f() * a.length)];
  return f;
}

// gen: lattice (коридоры), halls (залы), open (одно большое пространство)
// scatter: предметы вдоль стен, grid: предметы рядами [имя, шаг X, шаг Z, вероятность]
export const DEFS = [
  { name: 'Корпус «Волна»', act: 1, gen: 'lattice', w: 250, h: 210, step: 30, cw: 6, ch: 2.9, wall: 'paint', floor: 'lino', ceil: 'plaster', lamp: 'tube', col: [1, .93, .74], every: 5.5, dead: .3, fog: .016, rooms: 3, doors: 1, scatter: { bench: 16, plant: 14, cart: 8, chair: 18, gurney: 5 }, line: 'План на стене пока не врёт.' },
  { name: 'Ночной парк', act: 1, gen: 'park', w: 380, h: 330, ch: 4, wall: 'hedge', floor: 'grass', ceil: null, lamp: 'post', col: [1, .72, .4], every: 15, dead: .35, fog: .035, rooms: 3, scatter: { bench: 30 }, grid: ['tree', 13, 13, .55], line: 'Корпус видно с любой точки. Дойти до него нельзя.' },
  { name: 'Дом над полем', act: 1, gen: 'dream', dream: 'house', hill: 2.6, homes: 5, w: 300, h: 280, ch: 3, wall: 'siding', floor: 'path', ceil: null, lamp: 'dome', col: [1, .8, .55], every: 9, dead: 0, fog: .003, rooms: 3, scatter: {}, line: 'Здесь всегда четыре часа дня. Дом висит и ждёт.' },
  { name: 'Прачечная', act: 1, gen: 'wave', w: 320, h: 290, cw: 13, thick: 6, amp: 15, ch: 3.1, wall: 'tile', floor: 'concrete', ceil: 'concrete', lamp: 'tube', col: [.86, 1, .82], every: 7, dead: .45, fog: .03, rooms: 3, scatter: { washer: 60, cart: 16 }, line: 'Простыни мокрые. Их кто-то развесил сегодня.' },
  { name: 'Столовая', act: 1, gen: 'hex', w: 340, h: 300, cell: 30, ch: 4.2, wall: 'paint', floor: 'checker', ceil: 'plaster', lamp: 'tube', col: [1, .9, .68], every: 8, dead: .35, fog: .02, rooms: 3, scatter: { cart: 14, plant: 16, cabinet: 12 }, grid: ['table', 7, 7, .8], line: 'Накрыто на восемьсот человек. Суп ещё горячий.' },
  { name: 'Лифтовая шахта', act: 1, gen: 'star', w: 330, h: 330, rays: 7, cw: 11, core0: 32, ch: 3.4, wall: 'concrete', floor: 'grate', ceil: 'concrete', lamp: 'bulb', col: [1, .62, .34], every: 8, dead: .4, fog: .04, rooms: 3, pit: .55, scatter: { barrel: 20, cabinet: 10 }, line: 'Этажи внизу одинаковые. Все до одного.' },
  { name: 'Отель без окон', act: 2, gen: 'lattice', w: 400, h: 400, step: 30, cw: 6, ch: 2.6, wall: 'wallpaper', floor: 'carpet', ceil: 'acoustic', lamp: 'troffer', col: [1, .8, .5], every: 6, dead: .42, fog: .022, rooms: 4, doors: 1, scatter: { cart: 18, chair: 26, plant: 22, console: 20 }, line: 'Девятьсот дверей. Номер на всех один.' },
  { name: 'Солнечная улица', act: 2, gen: 'dream', dream: 'suburb', hill: 0, homes: 99, w: 360, h: 310, ch: 3, wall: 'siding', floor: 'asphalt', ceil: null, lamp: 'dome', col: [1, .8, .55], every: 9, dead: 0, fog: .003, rooms: 4, scatter: {}, line: 'Шарики надули к вашему приходу. Соседей нет дома.' },
  { name: 'Банкетный зал', act: 2, gen: 'terrace', w: 340, h: 300, ch: 5, wall: 'wallpaper', floor: 'carpet', ceil: 'plaster', lamp: 'bulb', col: [1, .74, .42], every: 9, dead: .45, fog: .024, rooms: 3, scatter: { plant: 24, console: 16 }, steps: 4, round: 'table', line: 'Под одним из столов кто-то сидит.' },
  { name: 'Парковка', act: 2, gen: 'open', w: 390, h: 300, ch: 2.6, wall: 'concrete', floor: 'asphalt', ceil: 'concrete', lamp: 'tube', col: [.85, 1, .8], every: 8, dead: .22, fog: .02, rooms: 4, columns: 14, grid: ['car', 9, 14, .5], line: 'Одна и та же машина. На каждом месте.' },
  { name: 'Торговая галерея', act: 2, gen: 'terrace', w: 380, h: 330, ch: 5, wall: 'panel', floor: 'marble', ceil: 'acoustic', lamp: 'troffer', col: [.95, .95, 1], every: 8, dead: .4, fog: .018, rooms: 4, wide: 1, scatter: { mannequin: 60, bench: 16, plant: 20, shelf: 30 }, up: 'out', steps: 4, line: 'Витрины смотрят. Покупателей нет.' },
  { name: 'Сорок залов', act: 2, gen: 'hex', w: 350, h: 320, cell: 25, ch: 5, wall: 'drape', floor: 'carpet', ceil: 'black', lamp: 'bulb', col: [1, .5, .34], every: 10, dead: .5, fog: .03, rooms: 4, screens: 1, scatter: { console: 10 }, grid: ['seats', 6, 3, .9], line: 'На всех экранах съёмка с вашей камеры.' },
  { name: 'Бассейны', act: 3, gen: 'isles', w: 400, h: 360, ch: 6, wall: 'tile', floor: 'pooltile', ceil: 'tile', lamp: 'troffer', col: [.72, 1, .95], every: 8, dead: .2, fog: .02, rooms: 4, wide: 1, scatter: { bench: 24 }, lake: 1, cw: 9, line: 'Вода по пояс. Тёплая, как человек.' },
  { name: 'Водолечебница', act: 3, gen: 'domes', w: 360, h: 320, ch: 5, wall: 'tile', floor: 'pooltile', ceil: 'plaster', lamp: 'tube', col: [.82, 1, .9], every: 7, dead: .35, fog: .035, rooms: 4, water: .5, scatter: { tub: 40, bench: 14, gurney: 10, cabinet: 12 }, line: 'Ванны набираются. Одна за другой, следом за вами.' },
  { name: 'Под Юпитером', act: 3, gen: 'dream', dream: 'planet', hill: 2.2, homes: 4, w: 340, h: 320, ch: 3, wall: 'siding', floor: 'path', ceil: null, lamp: 'dome', col: [1, .8, .55], every: 9, dead: 0, fog: .003, rooms: 4, scatter: {}, line: 'Небо нарисовано. Юпитер настоящий. Он ближе, чем вчера.' },
  { name: 'Коллектор', act: 3, gen: 'worm', w: 360, h: 320, cw: 10, ch: 3.6, wall: 'concrete', floor: 'concrete', ceil: 'concrete', lamp: 'bulb', col: [1, .7, .4], every: 11, dead: .5, fog: .045, rooms: 4, flood: 1, scatter: { barrel: 26, pipe: 40 }, water: .4, line: 'Течение тянет к краю. Не слушайте его.' },
  { name: 'Аквапарк', act: 3, gen: 'canal', w: 400, h: 360, rows: 4, cw: 26, bank: 13, ch: 9, wall: 'tile', floor: 'pooltile', ceil: 'panel', lamp: 'troffer', col: [.8, 1, 1], every: 11, dead: .35, fog: .022, rooms: 4, wide: 1, water: .85, scatter: { bench: 24, plant: 16 }, grid: ['slide', 26, 26, .6], line: 'Горки выходят не туда, куда входят.' },
  { name: 'Насосная', act: 3, gen: 'isles', w: 340, h: 320, cw: 8, count: 60, ch: 8, wall: 'concrete', floor: 'grate', ceil: 'concrete', lamp: 'bulb', col: [1, .66, .36], every: 10, dead: .45, fog: .04, rooms: 4, pit: .7, scatter: { pump: 30, barrel: 18, pipe: 30 }, line: 'Воду откачали. Лучше бы не откачивали.' },
  { name: 'Лаборатория', act: 4, gen: 'lattice', w: 320, h: 270, step: 28, cw: 6, ch: 2.8, wall: 'panel', floor: 'lino', ceil: 'acoustic', lamp: 'troffer', col: [.92, .98, 1], every: 5, dead: .3, fog: .012, rooms: 4, doors: 1, scatter: { gurney: 14, desk: 26, cabinet: 26 }, line: 'Они изучали этаж ниже. Он уже был построен.' },
  { name: 'Архив', act: 4, gen: 'star', w: 380, h: 380, rays: 9, cw: 15, core0: 40, ch: 5, wall: 'concrete', floor: 'concrete', ceil: 'concrete', lamp: 'bulb', col: [1, .82, .55], every: 9, dead: .45, fog: .028, rooms: 4, scatter: { desk: 34, cabinet: 24 }, grid: ['rack', 8, 9, .62], line: 'На вас есть папка. Толстая.' },
  { name: 'Метро «Типовая»', act: 4, gen: 'ring', w: 420, h: 400, ch: 4.5, wall: 'marble', floor: 'marble', ceil: 'plaster', lamp: 'troffer', col: [1, .94, .8], every: 7, dead: .16, fog: .016, rooms: 4, wide: 1, columns: 12, scatter: { bench: 44, console: 10 }, cw: 14, band: 20, core0: 58, line: 'Следующая станция «Типовая». И следующая тоже.' },
  { name: 'Чёрная дверь', act: 4, gen: 'dream', dream: 'door', hill: .35, homes: 0, w: 340, h: 340, ch: 3, wall: 'siding', floor: 'path', ceil: null, lamp: 'dome', col: [1, .8, .55], every: 9, dead: 0, fog: .003, rooms: 5, scatter: {}, line: 'Поле ровное. Двери чёрные. Куда выходят, туда и входят.' },
  { name: 'Микрорайон', act: 4, gen: 'blocks', w: 440, h: 420, ch: 26, wall: 'facade', floor: 'asphalt', ceil: 'concrete', lamp: 'post', col: [1, .7, .42], every: 14, dead: .4, fog: .022, rooms: 5, scatter: { bench: 40, car: 26 }, line: 'Вместо неба бетон. В тёмных окнах кто-то стоит.' },
  { name: 'Эталон', act: 4, gen: 'lattice', w: 440, h: 440, step: 22, cw: 6, ch: 2.7, wall: 'plaster', floor: 'white', ceil: 'white', lamp: 'troffer', col: [1, 1, 1], every: 4.5, dead: .06, fog: .008, rooms: 5, doors: 1, scatter: {}, line: '6000 × 3000 × 2700. Расхождений нет.' },
  ...DEFS2,
];

// Режим «Лиминал»: дома и поляны без конца. Номера с LIM и выше, за лифтом всегда следующая местность.
export const LIM = 1000;
const LD = (name, dream, hill, homes, line) => ({ name, act: 1, gen: 'dream', dream, hill, homes, lim: 1, w: 320, h: 300, ch: 3, wall: 'siding', floor: dream === 'suburb' ? 'asphalt' : 'path', ceil: null, lamp: 'dome', col: [1, .8, .55], every: 9, dead: 0, fog: .006, rooms: 9, scatter: {}, line });
export const LIMINAL = [
  LD('Улица без конца', 'suburb', 0, 99, 'Все дома одинаковые. В каждом горит свет, и никого нет.'),
  LD('Поляны', 'house', 2.6, 24, 'Четыре часа дня. Дома стоят на траве и ждут, когда ты отвернёшься.'),
  LD('Дальние дворы', 'suburb', 1.1, 99, 'Здесь ты уже был. Только качели тогда не качались.'),
  LD('Тихий холм', 'house', 4, 18, 'Двери открыты. Чайник тёплый. Хозяев не было много лет.'),
  LD('Снежный посёлок', 'snow', 1.5, 30, 'Снег идёт вверх. Следы у крыльца свежие, и они твои.'),
  LD('Ночные дворы', 'moon', 1.6, 30, 'Луна не двигается. Кровати стоят прямо на траве.'),
  LD('Красное поле', 'red', 2.4, 14, 'Трава тёплая. Небо цвета закрытых глаз.'),
  LD('Дома под Юпитером', 'planet', 2.2, 20, 'Окна смотрят в небо. Небо смотрит в окна.'),
  LD('Поле дверей', 'door', .35, 16, 'Двери стоят без домов. Некоторые дома стоят без дверей.'),
  LD('Праздничный квартал', 'suburb', 0, 99, 'Шарики на месте. Торт нарезан. Гостей нет.'),
  LD('Зимняя поляна', 'snow', 3.2, 12, 'Так тихо, что слышно, как он думает.'),
  LD('Последняя деревня', 'house', 1.2, 36, 'Здесь горят все окна. Ни одно не твоё.'),
];
// Режим «Дримкор». core выбирает предметы, sky небо, hue перекрашивает поверхности (стены, пол, потолок)
export const CORE = 2000;
const CD = (core, name, dream, hill, homes, line, o = {}) => ({ ...LD(name, dream, hill, homes, line), w: 260, h: 240, rooms: 6, core, sky: core, hue: { f: { suburb: [1.5, 1.3, 1.9], house: [4.2, 3.2, 1.5], door: [6, 6, 7] }[dream] }, ...o }), CH1 = { act: 1, gen: 'halls', lim: 1, scatter: {}, dead: 0, fog: .006, rooms: 5, col: [1, 1, 1], lamp: 'troffer' };
export const DREAMCORE = [
  CD('hills', 'Самые зелёные холмы', 'house', 3.4, 0, 'Ты видел это место на заставке. Трава настоящая.'),
  CD('pastel', 'Улица без соседей', 'suburb', 0, 99, 'Сегодня суббота. Здесь всегда суббота.'),
  { ...CH1, core: 'pool', name: 'Бирюзовые бассейны', w: 300, h: 260, min: 48, ch: 6, wall: 'white', floor: 'pooltile', ceil: 'white', every: 7, wide: 1, water: .8, col: [.86, 1, 1], hue: { w: [.62, 1.25, 1.3], f: [.7, 1.5, 1.55], c: [1.1, 1.2, 1.2] }, line: 'Вода тёплая. Плавки не нужны, никто не смотрит.' },
  CD('pink', 'Розовый вечер', 'house', 2.8, 6, 'Солнце село час назад и передумало.'),
  CD('play', 'Детская площадка', 'house', .8, 0, 'Все ушли домой ужинать. Ты можешь ещё поиграть.'),
  { ...CH1, core: 'cloud', name: 'Комната облаков', w: 270, h: 240, min: 38, ch: 3.4, wall: 'cloud', floor: 'grass', ceil: 'cloud', every: 6, hue: { f: [1.5, 4.4, .7] }, line: 'Небо нарисовали на стенах. Траву постелили.' },
  CD('rainbow', 'Радуга над полем', 'house', 2.2, 4, 'Дойти до конца радуги можно. Вот он.'),
  CD('heaven', 'Двери над облаками', 'door', 1.4, 0, 'Под ногами мягко. Вниз лучше не думать.', { homes: 0 }),
  CD('eyes', 'Небо с глазами', 'house', 2.4, 5, 'Они добрые. Они просто смотрят.'),
  { ...CH1, core: 'mall', name: 'Торговый центр, 1996', w: 300, h: 260, min: 52, ch: 5.6, wall: 'white', floor: 'candy', ceil: 'white', every: 7, wide: 1, col: [1, .95, 1], hue: { w: [1.35, .72, 1.12], c: [1.1, 1.05, 1.25] }, scatter: { bench: 24, plant: 40 }, line: 'Фонтан выключили в 1998. Музыку забыли.' },
];
// Глава «Ниже дна»: десять уровней под последним этажом, у каждого своя форма. Номера с NIZ, сохранения кампании не сдвигаются.
export const NIZ = 1500; const NZ = { act: 4, lim: 1, niz: 1, dead: .3, fog: .022, rooms: 4, scatter: {} };
export const BELOW = [
  { ...NZ, name: 'Стадион', gen: 'terrace', w: 420, h: 360, up: 'out', steps: 8, rise: 1.28, round: 'seats', ch: 12, wall: 'concrete', floor: 'concrete', ceil: 'black', lamp: 'troffer', col: [.82, .92, 1], every: 11, scatter: { bench: 20, barrel: 20, 'one:metal_trash_can': 20 }, line: 'Трибуны полные. Матч закончился давно.' },
  { ...NZ, name: 'Планетарий', gen: 'domes', w: 400, h: 380, ch: 11, low: 2.7, count: 90, wall: 'black', floor: 'carpet', ceil: 'black', lamp: 'bulb', col: [.62, .7, 1], every: 10, scatter: { console: 20, chair: 40, 'one:ArmChair_01': 20 }, line: 'Звёзды двигаются, только когда моргаешь.' },
  { ...NZ, name: 'Кольцевая', gen: 'ring', w: 440, h: 420, cw: 20, band: 24, core0: 70, ch: 5, wall: 'tile', floor: 'concrete', ceil: 'concrete', lamp: 'tube', col: [1, .8, .5], every: 11, scatter: { car: 22, cart: 14, barrel: 20 }, line: 'Съезда нет. Ты уже проезжал этот знак.' },
  { ...NZ, name: 'Водохранилище', gen: 'isles', lake: 1, w: 420, h: 380, cw: 8, ch: 13, count: 60, wall: 'concrete', floor: 'concrete', ceil: 'concrete', lamp: 'bulb', col: [1, .78, .5], every: 12, fog: .03, scatter: { barrel: 30, pump: 16 }, line: 'Вода стоит сто лет. Внизу кто-то ходит.' },
  { ...NZ, name: 'Раковина', gen: 'spiral', w: 440, h: 440, cw: 9, thick: 3, core0: 40, holes: 22, ch: 3.4, wall: 'white', floor: 'lino', ceil: 'white', lamp: 'tube', col: [.9, 1, .96], every: 8, scatter: { chair: 30, gurney: 16, plant: 20 }, line: 'Коридор один. Он закручивается внутрь.' },
  { ...NZ, name: 'Дворы-колодцы', gen: 'court', w: 380, h: 340, min: 52, cw: 8, ch: 3, wall: 'plaster', floor: 'concrete', ceil: 'plaster', lamp: 'bulb', col: [1, .74, .44], every: 8, yard: ['tree', 'tree', '#swingset', '#sandbox', 'bench', '#climb'], scatter: { bench: 20, 'one:metal_trash_can': 24, plant: 16 }, line: 'Небо размером с форточку. В нём темно.' },
  { ...NZ, name: 'Кишечник', gen: 'worm', w: 380, h: 350, cw: 12, count: 60, water: .25, ch: 5, wall: 'drape', floor: 'carpet', ceil: 'black', lamp: 'bulb', col: [1, .34, .22], every: 10, fog: .034, scatter: { 'one:ArmChair_01': 20, console: 16 }, line: 'Стены тёплые. Они сжимаются на вдохе.' },
  { ...NZ, name: 'Гора дверей', gen: 'terrace', w: 380, h: 360, steps: 8, rise: 1.28, round: 'console', ch: 13, wall: 'wallpaper', floor: 'carpet', ceil: 'plaster', lamp: 'bulb', col: [1, .7, .4], every: 9, doors: 1, scatter: { plant: 24, 'one:vintage_grandfather_clock_01': 14 }, line: 'Наверху горит свет. Там тебя ждут.' },
  { ...NZ, name: 'Склад над пустотой', gen: 'isles', w: 420, h: 390, cw: 7, ch: 15, count: 70, wall: 'concrete', floor: 'grate', ceil: 'black', lamp: 'troffer', col: [1, .9, .7], every: 10, scatter: { rack: 40, barrel: 20, cart: 20 }, line: 'Упавшие ящики до сих пор летят.' },
  { ...NZ, name: 'Собор', gen: 'domes', w: 420, h: 400, ch: 15, low: 4, count: 70, pit: .18, wall: 'marble', floor: 'marble', ceil: 'plaster', lamp: 'bulb', col: [1, .62, .34], every: 10, wide: 1, scatter: { bench: 50, statue: 30 }, line: 'Молятся не тебе. Тобой.' },
];
// Карты больше: стороны растут, мебель и дома добавляются по площади.
const BIG = { lattice: 2.4, halls: 2.35, park: 2.3, open: 2.35, blocks: 2.2, dream: 2.3, maze: 1.9, nest: 2.1, train: 2.1, cells: 2.1, caves: 2.2, bridge: 2.1, ring: 1.75, terrace: 1.55, court: 1.9, isles: 1.9, worm: 2.2, spiral: 1.45, domes: 2, hex: 1.9, wave: 1.9, star: 1.75, canal: 1.75 };
// в совместной игре телефон и компьютер обязаны получить одну карту: для неё размер телефонный
export const SIZE = { co: 0 }; const grow = (d, cap) => { const k = Math.min(BIG[d.gen], cap / Math.max(d.w, d.h)), sc = {}; for (const s in d.scatter) sc[s] = Math.round(d.scatter[s] * k * k); return { w: Math.round(d.w * k), h: Math.round(d.h * k), scatter: sc, ...(d.homes ? { homes: d.homes < 90 ? Math.round(d.homes * k * k) : d.homes } : {}) }; };
for (const d of [...DEFS, ...LIMINAL, ...DREAMCORE, ...BELOW]) { d.co = grow(d, 720); Object.assign(d, grow(d, MOB ? 720 : 960)); d.rooms += 3; if (d.gen !== 'dream') d.dead = Math.min(.66, d.dead + .14); }
// номер уровня, как его видит игрок: в каждом режиме счёт с единицы
export const lvl = n => 'Уровень ' + ((n >= CORE ? n - CORE : n >= NIZ ? n - NIZ : n >= LIM ? n - LIM : n) + 1);
export const defFor = n => { const d = defOf(n); return SIZE.co && d.co ? { ...d, ...d.co, scatter: { ...d.co.scatter } } : d; };
function defOf(n) {            // после последней карты спуск не кончается
  if (n >= CORE) { const k = n - CORE, d = DREAMCORE[k % DREAMCORE.length]; return { ...d, n }; }
  if (n >= NIZ) return { ...BELOW[(n - NIZ) % BELOW.length], n };
  if (n >= LIM) { const k = n - LIM; return { ...LIMINAL[k % LIMINAL.length], n, name: LIMINAL[k % LIMINAL.length].name + (k >= LIMINAL.length ? `, ${Math.floor(k / LIMINAL.length) + 1}` : '') }; }
  const N = DEFS.length, base = DEFS[n % N], loop = Math.floor(n / N);
  if (!loop) return { ...base, n };
  let skin = DEFS[(n * 7 + 3) % N]; if (base.gen === 'dream' || skin.gen === 'dream') skin = base;
  return { ...base, n, name: `${base.name}, минус ${loop}`, wall: skin.wall === 'facade' || skin.wall === 'hedge' ? base.wall : skin.wall, col: skin.col, dead: Math.min(.75, base.dead + .1 * loop), rooms: Math.min(9, base.rooms + loop), line: 'Этого этажа нет ни в одном плане.' };
}

export const HOME = [[.92, .55, .62], [.52, .70, .88], [.95, .84, .52], [.60, .84, .66], [.80, .66, .90], [.96, .68, .48], [.90, .90, .86]];

const GONE = { elements: new Array(16).fill(0), isMatrix4: true, toArray(a, o = 0) { for (let i = 0; i < 16; i++) a[o + i] = 0; return a; } };
export class Level {
  constructor(def, seed) {
    this.def = def; this.lat = def.gen === 'lattice' || def.gen === 'nest'; this.tight = ['maze', 'train', 'cells', 'caves', 'bridge', 'worm', 'spiral', 'isles', 'domes', 'hex', 'wave', 'star', 'canal'].includes(def.gen); this.r = rng(seed * 7919 + def.n * 104729 + 17);
    const W = this.W = def.w + M * 2, H = this.H = def.h + M * 2, n = W * H;
    this.open = new Uint8Array(n); this.zone = new Uint8Array(n); this.blk = new Uint8Array(n);
    this.fy = new Float32Array(n); this.cy = new Float32Array(n).fill(def.ch);
    this.lamps = []; this.props = []; this.doors = []; this.rooms = []; this.leaves = []; this.stubs = []; this.screens = []; this.swing = []; this.side = []; this.gates = []; this.shut = new Uint8Array(n);
    this.hasWater = false; this.waterY = -.14;
    ({ lattice: () => this.lattice(), halls: () => this.halls(), open: () => this.openField(), park: () => this.park(), blocks: () => this.blocks(), dream: () => this.dream(), maze: () => this.maze(), nest: () => this.nest(), train: () => this.train(), cells: () => this.cells(), caves: () => this.caves(), bridge: () => this.bridge() })[def.gen]?.() ?? SHAPES[def.gen]?.(this);
    this.connect();
    this.placeStart(); this.placeRooms(); this.connect(); this.border(); this.sideRooms(); placeSights(this); this.scatter(); if (def.gen === 'dream') this.dreamStage(); else if (def.core) coreStage(this, k => { for (let n = 300; n--;) { const x = this.r.int(M + 3, W - M - 3), z = this.r.int(M + 3, H - M - 3); if (Math.hypot(x * CS - this.start.x, z * CS - this.start.z) > 7 && this.area(x - k, z - k, x + k, z + k, (a, b) => this.isOpen(a, b) && this.zone[this.i(a, b)] === 0 && !this.blk[this.i(a, b)] && this.fy[this.i(a, b)] > -.1)) return [(x + .5) * CS, (z + .5) * CS]; } }); this.placeDoors();
    this.line = { x0: (M - LINE) * CS, z0: (M - LINE) * CS, x1: (W - M + LINE) * CS, z1: (H - M + LINE) * CS };
    if (ROUND.has(def.gen)) soften(this);
    this.buildNav();
  }
  i(x, z) { return z * this.W + x; }
  in(x, z) { return x >= 0 && z >= 0 && x < this.W && z < this.H; }
  isOpen(x, z) { return this.in(x, z) && this.open[z * this.W + x] === 1; }
  carve(x0, z0, x1, z1, o = {}) {
    x0 = Math.max(1, x0); z0 = Math.max(1, z0); x1 = Math.min(this.W - 2, x1); z1 = Math.min(this.H - 2, z1);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const i = this.i(x, z); if (o.keep && this.open[i]) continue;
      this.open[i] = 1; if (o.zone !== undefined) this.zone[i] = o.zone; if (o.ch) this.cy[i] = o.ch; if (o.fy !== undefined) this.fy[i] = o.fy; if (o.blk) this.blk[i] = 1;
    }
  }
  fill(x0, z0, x1, z1) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) this.open[this.i(x, z)] = 0; }
  lamp(x, z, o = {}) {
    const d = this.def, r = this.r;
    const h = o.h ?? (d.lamp === 'post' ? 3.6 : d.lamp === 'bulb' ? Math.min(d.ch - .5, 4.2) : Math.min(d.ch, 9));
    const dim = d.gen !== 'dream' && !d.lim, dead = dim ? Math.min(.9, Math.max(.84, d.dead + .4)) : d.dead; let g = r() < dead ? -1 : r() < (dim ? .55 : .2) ? 1 + (r() < .5 ? 0 : 1) : 0; if (o.g !== undefined) g = o.g;
    this.lamps.push({ x: x * CS, z: z * CS, h, g, rot: o.rot || 0, kind: o.kind || d.lamp, pw: (o.pw || 1) * (d.ch > 3.5 && d.lamp !== 'post' ? Math.min(4.5, d.ch / 2.6) : 1) * (d.lamp === 'post' ? 2.6 : 1) });
  }

  // ---------- генераторы ----------
  lattice() {
    const { def: d, r } = this, st = d.step, cw = d.cw, nx = Math.floor((d.w - cw) / st) + 1, nz = Math.floor((d.h - cw) / st) + 1;
    const X = i => M + i * st, Z = j => M + j * st, seen = new Set(['0,0']), edges = [], all = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (i + 1 < nx) all.push([i, j, i + 1, j]); if (j + 1 < nz) all.push([i, j, i, j + 1]); }
    const stack = [[0, 0]];
    while (stack.length) {                // остовное дерево, чтобы всё было связано
      const [i, j] = stack[stack.length - 1];
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [i + a, j + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < nx && b < nz && !seen.has(a + ',' + b));
      if (!nb.length) { stack.pop(); continue; }
      const [a, b] = r.pick(nb); seen.add(a + ',' + b); edges.push([i, j, a, b]); stack.push([a, b]);
    }
    for (const e of all) if (r() < .5) edges.push(e);
    const fy = d.flood ? -.75 : 0; if (d.flood) { this.hasWater = true; this.waterY = -.2; }
    const done = new Set();
    for (const [a, b, c, e] of edges) {
      const i0 = Math.min(a, c), i1 = Math.max(a, c), j0 = Math.min(b, e), j1 = Math.max(b, e), k = [i0, j0, i1, j1].join(); if (done.has(k)) continue; done.add(k);
      this.carve(X(i0), Z(j0), X(i1) + cw - 1, Z(j1) + cw - 1, { zone: 0 });
      const horiz = i1 > i0, len = st * CS, k2 = Math.max(1, Math.round(len / d.every));
      for (let q = 0; q < k2; q++) { const t = (q + .5) / k2 * st + cw / 2; this.lamp(horiz ? X(i0) + t : X(i0) + cw / 2, horiz ? Z(j0) + cw / 2 : Z(j0) + t, { rot: horiz ? 0 : 1 }); }
    }
    if (d.flood) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {  // русло посередине, бортики по краям
      for (let z = Z(j) - st; z < Z(j) + st; z++) for (let x = X(i) - st; x < X(i) + st; x++) if (this.isOpen(x, z)) {
        let near = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (!this.isOpen(x + a, z + b)) near = 1; if (!near) this.fy[this.i(x, z)] = fy;
      }
    }
    const b = st - cw;                     // внутри кварталов: залы и комнаты
    for (let i = 0; i + 1 < nx; i++) for (let j = 0; j + 1 < nz; j++) {
      const x0 = X(i) + cw, z0 = Z(j) + cw, q = r();
      if (d.wall === 'plaster' && d.act === 4) { this.blocksFree(x0, z0, b); continue; }
      if (q < .2 && b > 14) {              // зал на весь квартал
        const big = { x0: x0 + 1, z0: z0 + 1, x1: x0 + b - 2, z1: z0 + b - 2 };
        this.carve(big.x0, big.z0, big.x1, big.z1, { zone: 0, ch: d.ch + .6 });
        this.doorway(x0 + (b >> 1), z0, 0, -1, 4); this.doorway(x0 + (b >> 1), z0 + b - 1, 0, 1, 4);
        for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) this.lamp(big.x0 + b * (.25 + a * .45), big.z0 + b * (.25 + c * .45), { h: d.ch + .6 });
        if (b > 18) for (const [a, c] of [[.33, .33], [.66, .33], [.33, .66], [.66, .66]]) { const px = x0 + Math.round(b * a), pz = z0 + Math.round(b * c); this.fill(px, pz, px + 1, pz + 1); }
        this.leaves.push(big);
      } else this.blocksFree(x0, z0, b);
    }
  }
  blocksFree(x0, z0, b) { (this.free ||= []).push({ x0, z0, b }); }
  doorway(x, z, dx, dz, w) {               // пробить проём шириной w через стену
    const a = -(w >> 1), px = dz ? 1 : 0, pz = dx ? 1 : 0;
    for (let k = 0; k < w; k++) for (let t = -1; t <= 1; t++) { const X = x + px * (a + k) + dx * t, Z = z + pz * (a + k) + dz * t; if (this.in(X, Z)) { const i = this.i(X, Z); if (!this.open[i]) { this.open[i] = 1; this.zone[i] = 0; this.cy[i] = Math.min(this.def.ch, 2.4); this.fy[i] = 0; } } }
  }
  halls() {
    const { def: d, r } = this, L = [], min = d.min;
    const split = (x0, z0, x1, z1, k) => {
      const w = x1 - x0, h = z1 - z0;
      if ((w < min * 2 && h < min * 2) || (k > 2 && w < min * 2.6 && h < min * 2.6 && r() < .3)) return L.push({ x0, z0, x1, z1 });
      if (w > h ? w >= min * 2 : h < min * 2) { const c = x0 + r.int(min, w - min); split(x0, z0, c, z1, k + 1); split(c, z0, x1, z1, k + 1); }
      else { const c = z0 + r.int(min, h - min); split(x0, z0, x1, c, k + 1); split(x0, c, x1, z1, k + 1); }
    };
    split(M, M, M + d.w, M + d.h, 0);
    for (const l of L) {
      const w = l.x1 - l.x0, h = l.z1 - l.z0, big = Math.min(w, h) > min * 1.15;
      l.ch = big ? d.ch * (d.ch > 4 ? 1 : 1.15) : Math.max(2.5, d.ch * (.62 + r() * .3));
      this.carve(l.x0 + 1, l.z0 + 1, l.x1 - 1, l.z1 - 1, { zone: 0, ch: l.ch });
      l.kind = '';
      if (d.water && r() < d.water && w > 22 && h > 22) this.basin(l);
      else if (d.pit && r() < d.pit && w > 30 && h > 30) this.pit(l);
      const sx = Math.max(1, Math.round(w * CS / d.every)), sz = Math.max(1, Math.round(h * CS / d.every));
      for (let a = 0; a < sx; a++) for (let c = 0; c < sz; c++) this.lamp(l.x0 + (a + .5) * w / sx, l.z0 + (c + .5) * h / sz, { h: d.lamp === 'bulb' ? Math.min(l.ch - .5, 4.2) : l.ch, rot: w > h ? 0 : 1 });
      const cs = d.columns || (big && !l.kind ? 16 : 0);
      if (cs) for (let x = l.x0 + cs; x < l.x1 - 6; x += cs) for (let z = l.z0 + cs; z < l.z1 - 6; z += cs) this.fill(x, z, x + 1, z + 1);
      if (d.screens && w > 24) this.screens.push({ x: (l.x0 + w / 2) * CS, z: (l.z0 + 1.08) * CS, w: Math.min(9, w * CS * .6), h: Math.min(4, l.ch * .7) });
      this.leaves.push({ x0: l.x0 + 1, z0: l.z0 + 1, x1: l.x1 - 1, z1: l.z1 - 1, kind: l.kind });
    }
    for (let a = 0; a < L.length; a++) for (let c = a + 1; c < L.length; c++) {   // проёмы между соседями
      const A = L[a], B = L[c], ww = d.wide ? r.int(6, 14) : r.int(4, 7);
      const vert = A.x1 === B.x0 || B.x1 === A.x0, hor = A.z1 === B.z0 || B.z1 === A.z0;
      if (vert) { const z0 = Math.max(A.z0, B.z0), z1 = Math.min(A.z1, B.z1); if (z1 - z0 > ww + 6) this.gate(A.x1 === B.x0 ? A.x1 : A.x0, r.int(z0 + 3 + (ww >> 1), z1 - 3 - (ww >> 1)), 1, 0, ww); }
      else if (hor) { const x0 = Math.max(A.x0, B.x0), x1 = Math.min(A.x1, B.x1); if (x1 - x0 > ww + 6) this.gate(r.int(x0 + 3 + (ww >> 1), x1 - 3 - (ww >> 1)), A.z1 === B.z0 ? A.z1 : A.z0, 0, 1, ww); }
    }
  }
  gate(x, z, dx, dz, w) {
    if (!this.def.wide && this.r() < .6) { w = 4; this.gates.push({ x, z, dx, dz }); }
    const h = Math.min(this.def.ch * .8, this.def.wide ? 3 : 2.4), a = -(w >> 1);
    for (let k = 0; k < w; k++) { const X = x + (dz ? a + k : 0), Z = z + (dx ? a + k : 0), i = this.i(X, Z); this.open[i] = 1; this.fy[i] = 0; this.cy[i] = h; this.blk[i] = 0; }
  }
  basin(l) {
    const m = 6; this.hasWater = true; l.kind = 'water';
    for (let z = l.z0 + m; z <= l.z1 - m; z++) for (let x = l.x0 + m; x <= l.x1 - m; x++) { const i = this.i(x, z), s = Math.min(x - l.x0 - m, l.x1 - m - x, z - l.z0 - m, l.z1 - m - z), q = Math.min(x - l.x0 - m, 14); this.fy[i] = -.25 - Math.min(q, s < 1 ? 5 : 14) * .17; }
  }
  pit(l) {
    const m = 8; l.kind = 'pit';
    for (let z = l.z0 + m; z <= l.z1 - m; z++) for (let x = l.x0 + m; x <= l.x1 - m; x++) { const i = this.i(x, z); this.fy[i] = -38; this.blk[i] = 1; }
    this.pits = (this.pits || []); this.pits.push({ x0: (l.x0 + m) * CS, z0: (l.z0 + m) * CS, x1: (l.x1 - m + 1) * CS, z1: (l.z1 - m + 1) * CS });
  }
  openField() {
    const d = this.def; this.carve(M, M, M + d.w - 1, M + d.h - 1, { zone: 0 });
    for (let x = M + 10; x < M + d.w - 6; x += d.columns) for (let z = M + 10; z < M + d.h - 6; z += d.columns) this.fill(x, z, x + 1, z + 1);
    const e = Math.round(d.every / CS); for (let x = M + 6; x < M + d.w; x += e) for (let z = M + 6; z < M + d.h; z += e >> 1) this.lamp(x, z, { rot: 0 });
    for (let k = 0; k < 14; k++) { const x = this.r.int(M + 12, M + d.w - 50), z = this.r.int(M + 12, M + d.h - 50); this.r() < .5 ? this.fill(x, z, x + this.r.int(12, 40), z) : this.fill(x, z, x, z + this.r.int(12, 40)); }
    this.leaves.push({ x0: M, z0: M, x1: M + d.w - 1, z1: M + d.h - 1, kind: '' });
  }
  park() {
    const { def: d, r } = this; this.carve(M, M, M + d.w - 1, M + d.h - 1, { zone: 2 });
    const path = (x0, z0, x1, z1) => this.carve(x0, z0, x1, z1, { zone: 0 });
    const s = 54; for (let x = M + 24; x < M + d.w - 10; x += s) path(x, M, x + 5, M + d.h - 1); for (let z = M + 24; z < M + d.h - 10; z += s) path(M, z, M + d.w - 1, z + 5);
    for (let k = 0; k < 46; k++) { const x = r.int(M + 4, M + d.w - 30), z = r.int(M + 4, M + d.h - 30), a = r() < .5, len = r.int(12, 34); for (let q = 0; q < len; q++) for (let t = 0; t < 3; t++) { const i = this.i(x + (a ? q : t), z + (a ? t : q)); if (this.zone[i] === 2) this.open[i] = 0; } }
    const e = Math.round(d.every / CS); for (let x = M + 24; x < M + d.w - 10; x += s) for (let z = M + 10; z < M + d.h; z += e) this.lamp(x - .6, z); for (let z = M + 24; z < M + d.h - 10; z += s) for (let x = M + 18; x < M + d.w; x += e) this.lamp(x, z - .6);
    this.leaves.push({ x0: M, z0: M, x1: M + d.w - 1, z1: M + d.h - 1, kind: '' });
  }
  // ---------- сны: поле, улица, планета, дверь ----------
  dream() {
    const { def: d, r } = this, x1 = M + d.w - 1, z1 = M + d.h - 1; this.carve(M, M, x1, z1, { zone: 2 }); this.leaves.push({ x0: M, z0: M, x1, z1, kind: '' }); this.homes = [];
    if (d.dream === 'suburb') { this.carve(M + d.w / 2 - 6 | 0, 1, M + d.w / 2 + 5 | 0, this.H - 2, { zone: 0 }); for (let z = M + 32; z < z1 - 20; z += 78) { this.carve(1, z, this.W - 2, z + 11, { zone: 0 }); for (const a of [z - 6, z + 14]) for (let x = 1; x < this.W - 1; x++) for (let k = 0; k < 3; k++) { const i = this.i(x, a + k); if (this.zone[i] !== 0) { this.open[i] = 1; this.zone[i] = 10; } } } return; }
    if (d.dream === 'door') return; const wig = (t, s) => Math.sin(t * .021 + s) * 26 + Math.sin(t * .057 + s * 2.3) * 7, s = r() * 6;
    for (const [v, c, q] of [[0, .5, s], [1, .36, s + 2], [1, .74, s + 4]]) for (let t = 1; t < (v ? this.W : this.H) - 1; t++) { const o = Math.round(c * (v ? this.H : this.W) + wig(t, q)); for (let k = -2; k <= 2; k++) { const X = v ? t : o + k, Z = v ? o + k : t; if (this.in(X, Z)) { const i = this.i(X, Z); this.open[i] = 1; this.zone[i] = 0; } } }
  }
  dreamStage() {
    const { def: d, r } = this, free = (x, z, k) => { const X = Math.floor(x / CS), Z = Math.floor(z / CS); return this.area(X - k, Z - k, X + k, Z + k, (a, b) => this.isOpen(a, b) && this.zone[this.i(a, b)] === 2 && !this.blk[this.i(a, b)]); };
    this.flat = [...this.rooms.map(o => [o.x, o.z, 7]), [this.start.x, this.start.z, 6], ...this.homes.map(h => [h.x, h.z, 8])]; this.mono = []; this.pylons = []; this.floats = []; this.bunch = []; this.swings = [];
    const spot = (k, n = 400, pad = 8) => { for (; n--;) { const x = r.int(M + pad, this.W - M - pad) * CS, z = r.int(M + pad, this.H - M - pad) * CS; if (free(x, z, k) && Math.hypot(x - this.start.x, z - this.start.z) > 9) return [x, z]; } };
    const lone = ({ house: ['ArmChair_01', 'vintage_grandfather_clock_01', 'Television_01', 'GothicBed_01', 'Rockingchair_01', '#bath', 'chinese_console_table', 'ornate_mirror_01'], suburb: ['plastic_monobloc_chair_01', 'Television_01', 'painted_wooden_bench', 'vintage_suitcase'], moon: ['GothicBed_01', 'vintage_day_bed', 'old_bed_frame', 'painted_wooden_nightstand', 'desk_lamp_arm_01', 'GothicBed_01'], snow: ['painted_wooden_bench', 'wheelchair_01', 'painted_wooden_chair_01', 'vintage_suitcase', 'rubber_boots', 'wooden_ladder'], red: ['marble_bust_01', 'painted_wooden_chair_01', 'bull_head', 'ornate_mirror_01', 'vintage_grandfather_clock_01', '#bath'], planet: ['SchoolDesk_01', 'SchoolChair_01', 'Television_01', 'vintage_day_bed', 'wheelchair_01', 'standing_chalkboard_01'], door: ['painted_wooden_chair_01', 'wall_clock', 'ArmChair_01'] })[d.dream];
    for (let k = 0; k < (d.dream === 'door' ? 16 : 44); k++) { const a = spot(3); if (!a) continue; const m = r.pick(lone); this.props.push({ p: m[0] === '#' ? m : 'one:' + m, x: a[0], z: a[1], r: r() * 6.28 }); this.block(a[0], a[1], /Bed|bed/.test(m) ? .9 : .35); }
    if (d.lim) {                              // всё это можно потрогать
      const touch = ['ArmChair_01', 'sofa_02', 'painted_wooden_bench', 'boombox', 'Television_01', 'cardboard_box_01', 'vintage_suitcase', 'metal_trash_can', 'wooden_bucket_01', 'rubber_duck_toy', 'pot_enamel_01', 'Rockingchair_01', 'plastic_monobloc_chair_01', 'vintage_grandfather_clock_01', 'ornate_mirror_01', 'standing_chalkboard_01', 'desk_lamp_arm_01', 'GothicBed_01', '#bath', 'fire_alarm'];
      for (let k = 0; k < (d.core ? 40 : 150); k++) { const a = spot(2); if (!a) continue; const m = touch[k % touch.length]; this.props.push({ p: m[0] === '#' ? m : 'one:' + m, x: a[0], z: a[1], r: r() * 6.28 }); this.block(a[0], a[1], /Bed/.test(m) ? .9 : .35); }
    }
    if (d.core) coreStage(this, spot);
    if (d.dream === 'door' && !d.core) { for (let k = 0; k < 26; k++) { const a = spot(5); if (a && this.mono.every(m => Math.hypot(m.x - a[0], m.z - a[1]) > 14)) this.mono.push({ x: a[0], z: a[1], r: r() * 6.28 }); } }
    if (d.dream === 'house' || d.dream === 'red') { for (let k = 0; k < 9; k++) { const a = spot(1, 400, -8); if (a) this.floats.push({ x: a[0], z: a[1], y: 15 + r() * 17, r: r() * 6, s: .8 + r() * .5 }); } for (let k = 0; k < 3; k++) { const a = spot(6); if (a) { this.swings.push({ x: a[0], z: a[1], r: r() * 3 }); this.flat.push([a[0], a[1], 3]); } } }
    if (d.dream === 'planet' || d.dream === 'snow') for (const [c, v] of [[.22, 0], [.66, 1]]) for (let t = 24, q = []; t < (v ? this.H : this.W); t += 78) { let x = (v ? c * this.W : t) * CS, z = (v ? t : c * this.H) * CS; for (let k = 0; k < 12 && !free(x, z, 6); k++) v ? x += 3 : z += 3; if (!free(x, z, 6)) continue; q.push(this.pylons.push({ x, z, v, prev: q.at(-1) }) - 1); for (const a of [-2.4, 2.4]) for (const b of [-2.4, 2.4]) this.block(x + a, z + b, .3); }
    for (let k = 0; k < ({ suburb: 60, house: 14 }[d.dream] || 0); k++) { const a = spot(1); if (a) this.bunch.push({ x: a[0], z: a[1], n: r.int(1, 5), s: r() * 99 }); }
    if (d.dream === 'suburb') for (let k = 0; k < 40; k++) { const a = spot(3); if (a) { this.props.push({ p: 'tree', x: a[0], z: a[1], r: r() * 6, s: .9 + r() * .6 }); this.block(a[0], a[1], .3); } }
  }
  gy(x, z) {                               // высота холмов; у домов и номеров земля ровная
    const d = this.def; if (d.gen !== 'dream') return 0; const w = this.W * CS, h = this.H * CS, ex = Math.max(0, -x, x - w), ez = Math.max(0, -z, z - h), e = Math.hypot(ex, ez), s = a => { a = Math.min(1, Math.max(0, a)); return a * a * (3 - 2 * a); };
    let y = d.hill * (Math.sin(x * .045 + 1) * Math.cos(z * .038) + .6 * Math.sin(x * .021 - z * .027 + 2) + .3 * Math.sin((x + z) * .083)); if (e > 0) y += s(e / 150) * ({ house: 15, planet: 17, suburb: 5, door: 0, moon: 11, snow: 13, red: 24 }[d.dream]) * (.55 + .45 * Math.sin(x * .011 + z * .017 + 1)) ; if (!y) return 0;
    for (const f of this.flat || []) { const q = Math.hypot(f[0] - x, f[1] - z); if (q < f[2] * 2.4 + 6) y *= s((q - f[2]) / (f[2] * 1.4 + 6)); if (!y) return 0; } return y;
  }
  tint(x, z) { let b = null, m = 9; for (const h of this.homes || []) { const q = Math.max(Math.abs(h.x - x), Math.abs(h.z - z) * 1.2); if (q < m) { m = q; b = h; } } return b ? HOME[b.c] : [.86, .84, .78]; }
  blocks() {
    const { def: d, r } = this; this.carve(M, M, M + d.w - 1, M + d.h - 1, { zone: 0 });
    if (d.bp) { const [px, pz, bw, bh] = d.bp; for (let x = M + 18; x < M + d.w - bw - 8; x += px) for (let z = M + 16; z < M + d.h - bh - 8; z += pz) if (r() < .84) this.fill(x, z, x + bw, z + bh); }
    else for (let x = M + 26; x < M + d.w - 40; x += 74) for (let z = M + 26; z < M + d.h - 40; z += 62) { const a = r() < .5; a ? this.fill(x, z, x + 50, z + 20) : this.fill(x + 10, z - 8, x + 30, z + 40); }
    const e = Math.round(d.every / CS); for (let x = M + 14; x < M + d.w; x += e) for (let z = M + 14; z < M + d.h; z += e) if (this.isOpen(x, z)) this.lamp(x, z);
    this.leaves.push({ x0: M, z0: M, x1: M + d.w - 1, z1: M + d.h - 1, kind: '' });
  }

  // ---------- планировки нижних этажей ----------
  yards(n, s, ch) {                        // площадки: на них встают лифт и номера
    const { def: d, r } = this, got = []; for (let k = 0; k < 900 && got.length < n; k++) { const x = r.int(M + 4, M + d.w - s - 5), z = r.int(M + 4, M + d.h - s - 5); if (got.some(g => Math.hypot(g[0] - x, g[1] - z) < s * 1.9)) continue; got.push([x, z]); this.carve(x, z, x + s, z + s, { zone: 0, ch }); const q = s >> 2; for (const [a, b] of [[q, q], [s - q, s - q]]) this.lamp(x + a, z + b); } return got;
  }
  whole() { const d = this.def; this.leaves.push({ x0: M, z0: M, x1: M + d.w - 1, z1: M + d.h - 1, kind: '' }); }
  strip(x0, z0, x1, z1, o = {}) {          // полоса пола с лампами по середине
    const { def: d } = this; this.carve(x0, z0, x1, z1, { zone: 0, ...o }); const v = z1 - z0 > x1 - x0, len = (v ? z1 - z0 : x1 - x0) + 1, k = Math.max(1, Math.round(len * CS / d.every)); for (let q = 0; q < k; q++) { const t = (q + .5) / k * len; this.lamp(v ? (x0 + x1 + 1) / 2 : x0 + t, v ? z0 + t : (z0 + z1 + 1) / 2, { rot: v ? 1 : 0, h: o.ch && d.lamp !== 'bulb' ? o.ch : undefined }); }
  }
  maze() {                                 // лабиринт с тонкими стенами, лишние проходы, чтобы не было тупика под погоню
    const { def: d, r } = this, st = d.step, cw = d.cw, nx = Math.floor((d.w - cw) / st) + 1, nz = Math.floor((d.h - cw) / st) + 1, seen = new Uint8Array(nx * nz), X = i => M + i * st, Z = j => M + j * st, stack = [[0, 0]]; seen[0] = 1;
    const cut = (a, b, c, e) => this.carve(X(Math.min(a, c)), Z(Math.min(b, e)), X(Math.max(a, c)) + cw - 1, Z(Math.max(b, e)) + cw - 1, { zone: 0 });
    while (stack.length) { const [i, j] = stack.at(-1), nb = [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < nx && b < nz && !seen[b * nx + a]); if (!nb.length) { stack.pop(); continue; } const [a, b] = r.pick(nb); seen[b * nx + a] = 1; cut(i, j, a, b); stack.push([a, b]); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { if (i + 1 < nx && r() < .2) cut(i, j, i + 1, j); if (j + 1 < nz && r() < .2) cut(i, j, i, j + 1); }
    const e = Math.max(1, Math.round(d.every / CS / st)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if ((i + j * 2) % (e + 1) === 0) this.lamp(X(i) + (d.lamp === 'post' ? .8 : cw / 2), Z(j) + (d.lamp === 'post' ? .8 : cw / 2));
    this.yards(16, 28); this.whole();
  }
  nest() {                                 // кольцо в кольце, между кольцами комнаты, в середине зал
    const { def: d, r } = this, c = d.cw, p = c + d.band, b = d.band; let k = 0;
    for (; ; k++) {
      const x0 = M + k * p, z0 = M + k * p, x1 = M + d.w - 1 - k * p, z1 = M + d.h - 1 - k * p; if (Math.min(x1 - x0, z1 - z0) < p * 2 + 26) { this.carve(x0, z0, x1, z1, { zone: 0, ch: d.ch + 1.4 }); for (let x = x0 + 8; x < x1; x += 14) for (let z = z0 + 8; z < z1; z += 14) this.lamp(x, z, { h: d.lamp === 'bulb' ? undefined : d.ch + 1.4 }); this.leaves.push({ x0, z0, x1, z1, kind: '' }); break; }
      this.strip(x0, z0, x1, z0 + c - 1); this.strip(x0, z1 - c + 1, x1, z1); this.strip(x0, z0, x0 + c - 1, z1); this.strip(x1 - c + 1, z0, x1, z1);
      for (const [v, lo, hi] of [[0, x0 + p, x1 - p], [1, z0 + p, z1 - p]]) for (const far of [0, 1]) { const n = Math.max(1, Math.round((hi - lo) / 150)); for (let q = 0; q < n; q++) { const t = r.int(Math.round(lo + (hi - lo) * q / n) + 3, Math.round(lo + (hi - lo) * (q + 1) / n) - 9), u = far ? (v ? x1 : z1) - p : (v ? x0 : z0) + c - 1; v ? this.strip(u, t, u + b + 1, t + 5) : this.strip(t, u, t + 5, u + b + 1); } }
      const xa = x0 + c, xb = x1 - c - b + 1, za = z0 + c, zb = z1 - c - b + 1; for (let x = xa; x <= xb; x += b) { this.blocksFree(x, za, b); this.blocksFree(x, zb, b); } for (let z = za + b; z < zb - b + 1; z += b) { this.blocksFree(xa, z, b); this.blocksFree(xb, z, b); }
    }
  }
  train() {                                // платформа, состав, платформа, состав
    const { def: d, r } = this, P = d.plat, C = d.car, per = P + C + 2, len = 46; let z = M;
    for (; z + P <= M + d.h; z += per) {
      this.strip(M, z, M + d.w - 1, z + P - 1); this.leaves.push({ x0: M, z0: z, x1: M + d.w - 1, z1: z + P - 1, kind: '' }); if (z + per + P > M + d.h) break;
      const t = z + P + 1, off = r.int(0, 14); for (let x = M + 4 + off; x + len < M + d.w - 4; x += len + 2) {
        this.strip(x, t, x + len - 1, t + C - 1, { ch: 2.5 }); if (x + len * 2 + 2 < M + d.w - 4) this.carve(x + len, t + (C >> 1) - 2, x + len + 1, t + (C >> 1) + 1, { zone: 0, ch: 2.2 });
        for (const e of [8, len - 12]) for (const s of [t - 1, t + C]) if (r() < .72) this.carve(x + e, s, x + e + 3, s, { zone: 0, ch: 2.2 });
        for (const e of [16, 22, 28]) for (const s of [0, 1]) if (r() < d.stay[1]) this.props.push({ p: d.stay[0], x: (x + e) * CS, z: (t + (s ? C : 0)) * CS + (s ? -.3 : .3), r: s ? Math.PI : 0 });
      }
    }
  }
  cells() {                                // коридоры, по бокам одинаковые камеры, поперёк проходы
    const { def: d, r } = this, c = d.cw, D = d.deep, W0 = d.cell, per = c + 2 * D + 3; for (let z = M + D + 1; z + c + D < M + d.h; z += per) {
      this.strip(M, z, M + d.w - 1, z + c - 1); for (let x = M + 1; x + W0 < M + d.w; x += W0 + 1) for (const s of [0, 1]) { const a = s ? z + c + 1 : z - 1 - D, m = x + (W0 >> 1); this.carve(x, a, x + W0 - 1, a + D - 1, { zone: 0, ch: Math.min(d.ch, 2.8) }); this.carve(m - 2, s ? z + c : z - 1, m + 1, s ? z + c : z - 1, { zone: 0, ch: 2.3 }); if (r() < d.stay[1]) this.props.push({ p: d.stay[0], x: (x + 1.1) * CS, z: (a + D / 2 + (s ? .8 : -.8)) * CS, r: s ? Math.PI : 0 }); if (r() < .14) this.lamp(m, a + D / 2, { h: Math.min(d.ch, 2.8) - (d.lamp === 'bulb' ? .5 : 0) }); }
    }
    for (let x = M + 30; x < M + d.w - 12; x += 96) this.strip(x, M, x + 9, M + d.h - 1); const y = this.yards(18, 30, d.ch + .8); for (const [x, z] of y) this.leaves.push({ x0: x, z0: z, x1: x + 30, z1: z + 30, kind: '' }); this.props = this.props.filter(p => !y.some(([x, z]) => p.x > (x - 3) * CS && p.x < (x + 33) * CS && p.z > (z - 3) * CS && p.z < (z + 33) * CS));
  }
  caves() {                                // клеточный автомат на крупной сетке, край сглажен
    const { def: d, r } = this, q = 5, w = Math.ceil(d.w / q) + 1, h = Math.ceil(d.h / q) + 1; let a = Float32Array.from({ length: w * h }, () => r() < .43 ? 0 : 1);
    const at = (A, x, z) => x < 1 || z < 1 || x >= w - 1 || z >= h - 1 ? 0 : A[z * w + x]; for (let k = 0; k < 5; k++) { const b = new Float32Array(w * h); for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { let s = 0; for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) s += at(a, x + e, z + f); b[z * w + x] = s >= 5 ? 1 : 0; } a = b; }
    const n = Float32Array.from({ length: w * h }, () => r()), mix = (A, x, z) => { const X = Math.floor(x), Z = Math.floor(z), u = x - X, v = z - Z; return (at(A, X, Z) * (1 - u) + at(A, X + 1, Z) * u) * (1 - v) + (at(A, X, Z + 1) * (1 - u) + at(A, X + 1, Z + 1) * u) * v; };
    for (let z = 0; z < d.h; z++) for (let x = 0; x < d.w; x++) if (mix(a, x / q, z / q) > .5) { const i = this.i(M + x, M + z); this.open[i] = 1; this.cy[i] = 2.6 + Math.round(mix(n, x / 15, z / 15) * (d.ch - 2.6) * 2) / 2; }
    for (let k = 0; k < 9; k++) { const v = k % 2, t = r.int(20, (v ? d.w : d.h) - 26); v ? this.carve(M + t, M + 6, M + t + 6, M + d.h - 7, { zone: 0, ch: 3, keep: 1 }) : this.carve(M + 6, M + t, M + d.w - 7, M + t + 6, { zone: 0, ch: 3, keep: 1 }); }   // штреки связывают пещеры
    const e = Math.round(d.every / CS); for (let x = M + 6; x < M + d.w; x += e) for (let z = M + 6; z < M + d.h; z += e) { const X = x + r.int(-5, 5), Z = z + r.int(-5, 5); if (this.isOpen(X, Z)) this.lamp(X, Z, { h: Math.min(this.cy[this.i(X, Z)] - .4, 4) }); }
    this.yards(15, 26, 4.6); this.whole();
  }
  bridge() {                               // площадки над провалом и мостки между ними
    const { def: d, r } = this, st = d.step, P = d.plat, c = d.cw, nx = Math.floor((d.w - P) / st) + 1, nz = Math.floor((d.h - P) / st) + 1, x1 = M + (nx - 1) * st + P - 1, z1 = M + (nz - 1) * st + P - 1, X = i => M + i * st, Z = j => M + j * st, flat = (a, b, e, f) => { for (let z = b; z <= f; z++) for (let x = a; x <= e; x++) { const i = this.i(x, z); this.fy[i] = 0; this.blk[i] = 0; } };
    this.carve(M, M, x1, z1, { zone: 0, fy: -38, blk: 1 }); this.pits = [{ x0: M * CS, z0: M * CS, x1: (x1 + 1) * CS, z1: (z1 + 1) * CS }];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = X(i), z = Z(j); flat(x, z, x + P - 1, z + P - 1); this.leaves.push({ x0: x, z0: z, x1: x + P - 1, z1: z + P - 1, kind: '' }); for (const [a, b] of [[.25, .25], [.75, .75], [.25, .75], [.75, .25]]) this.lamp(x + P * a, z + P * b, { pw: 1.7 }); for (const [a, b] of [[2, 2], [P - 3, P - 3]]) if (r() < d.stay[1]) this.props.push({ p: d.stay[0], x: (x + a) * CS, z: (z + b) * CS, r: r() * 6 });
      const m = (P - c) >> 1, on = (q, v) => q && (v || r() < .55); if (on(i + 1 < nx, j % 2 === 0 || i % 2 === 1)) { flat(x + P - 1, z + m, x + st, z + m + c - 1); this.lamp(x + P + (st - P) / 2, z + P / 2); } if (on(j + 1 < nz, i === 0 || i === nx - 1)) { flat(x + m, z + P - 1, x + m + c - 1, z + st); this.lamp(x + P / 2, z + P + (st - P) / 2); }
    }
  }

  // ---------- общие шаги ----------
  connect() {                              // оставить одну связную область, лишнее замуровать
    const { W, H } = this, c = new Int32Array(W * H).fill(-1); let best = -1, bs = 0, id = 0; const q = new Int32Array(W * H);
    for (let s = 0; s < W * H; s++) if (this.open[s] && !this.blk[s] && c[s] < 0) {
      let a = 0, b = 0; q[b++] = s; c[s] = id;
      while (a < b) { const i = q[a++]; for (const n of [i - 1, i + 1, i - W, i + W]) if (this.open[n] && !this.blk[n] && c[n] < 0) { c[n] = id; q[b++] = n; } }
      if (b > bs) { bs = b; best = id; } id++;
    }
    for (let i = 0; i < W * H; i++) if (this.open[i] && !this.blk[i] && c[i] !== best) this.open[i] = 0;
    this.lamps = this.lamps.filter(l => this.isOpen(Math.floor(l.x / CS), Math.floor(l.z / CS)));
    this.rooms = this.rooms.filter(o => this.isOpen(Math.floor(o.x / CS), Math.floor(o.z / CS)));
  }
  area(x0, z0, x1, z1, f) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (!f(x, z)) return false; return true; }
  placeStart() {                           // лифт: ниша 2 × 2 м, вырезанная в стене или своя кабина
    const { r } = this, cand = [], e = this.tight ? 3 : 0;
    for (let k = 0; k < 9000 && cand.length < 60; k++) {
      const x = r.int(M + 8, this.W - M - 9), z = r.int(M + 8, this.H - M - 9), [dx, dz] = r.pick([[0, 1], [0, -1], [1, 0], [-1, 0]]);
      const at = (a, b) => [x + dx * b + (dz ? a : 0), z + dz * b + (dx ? a : 0)];
      let ok = true; for (let a = -3 - e; a <= 2 + e && ok; a++) for (let b = -6 - e; b <= 5 + e && ok; b++) { const [X, Z] = at(a, b), i = this.i(X, Z), o = this.isOpen(X, Z) && !this.blk[i] && this.fy[i] === 0; if (b < 0 ? (this.lat ? this.isOpen(X, Z) : !o) : !o) ok = false; }
      if (ok) cand.push([x, z, dx, dz]);
    }
    const [x, z, dx, dz] = cand[0] || [M + 8, M + 8, 0, 1], at = (a, b) => [x + dx * b + (dz ? a : 0), z + dz * b + (dx ? a : 0)];
    for (let a = -3; a <= 2; a++) for (let b = -6; b <= -1; b++) { const [X, Z] = at(a, b); this.open[this.i(X, Z)] = 0; }
    for (let a = -2; a <= 1; a++) for (let b = -5; b <= -1; b++) { const [X, Z] = at(a, b), i = this.i(X, Z); this.open[i] = 1; this.zone[i] = 3; this.cy[i] = 2.35; this.fy[i] = 0; this.blk[i] = 0; }
    const c = [0, 0]; for (let a = -2; a <= 1; a++) for (let b = -5; b <= -1; b++) { const p = at(a, b); c[0] += p[0] + .5; c[1] += p[1] + .5; }
    this.start = { x: c[0] / 20 * CS, z: c[1] / 20 * CS, dx, dz }; this.start.gx = this.start.x + dx * 1.35; this.start.gz = this.start.z + dz * 1.35;
    this.lamps.push({ x: this.start.x, z: this.start.z, h: 2.33, g: 3, rot: 0, kind: 'troffer', pw: .55 });
  }
  placeRooms() {                           // номера 214: ровно 6 × 3 м
    const { r, def: d } = this, got = [], L = 12, Wd = 6, need = d.rooms, sx = this.start.x / CS, sz = this.start.z / CS;
    const tryAt = (x, z, dx, dz, lat, wet) => {     // x,z: клетка стены с дверью; комната уходит в (dx,dz)
      const at = (a, b) => [x + dx * b + (dz ? a : 0), z + dz * b + (dx ? a : 0)];
      const e = this.tight ? 2 : 0; for (let a = -4 - e; a <= 4 + e; a++) for (let b = lat ? 0 : -4 - e; b <= L + 1 + e; b++) { const [X, Z] = at(a, b); if (!this.in(X, Z) || X < M || Z < M || X >= this.W - M || Z >= this.H - M) return false; const i = this.i(X, Z), o = this.open[i]; if (lat ? o : (!o || this.blk[i] || (this.fy[i] !== 0 && !(wet && this.fy[i] > -2)) || this.zone[i] === 3 || this.zone[i] === 1 || (d.gen === 'dream' && this.zone[i] !== 2))) return false; }
      if (lat) for (let a = -1; a <= 1; a++) { const [X, Z] = at(a, -1); if (!this.isOpen(X, Z) || this.fy[this.i(X, Z)] !== 0) return false; }
      return at;
    };
    const minD = [70, 48, 30, 18, 10];
    for (const md of minD) for (let k = 0; k < 14000 && got.length < need; k++) {
      const x = r.int(M + 4, this.W - M - 5), z = r.int(M + 4, this.H - M - 5), [dx, dz] = r.pick([[0, 1], [0, -1], [1, 0], [-1, 0]]), lat = this.lat;
      if (Math.hypot(x - sx, z - sz) < md * 1.1 || got.some(g => Math.hypot(g.cx - x, g.cz - z) < md * 1.6)) continue;
      const at = tryAt(x, z, dx, dz, lat, md < 40); if (!at) continue;
      if (!lat) for (let a = -4; a <= 3; a++) for (let b = 0; b <= L + 1; b++) { const [X, Z] = at(a, b); this.open[this.i(X, Z)] = 0; }
      for (let a = -3; a <= 2; a++) for (let b = 1; b <= L; b++) { const [X, Z] = at(a, b), i = this.i(X, Z); this.open[i] = 1; this.zone[i] = 1; this.cy[i] = 2.7; this.fy[i] = 0; this.blk[i] = 0; }
      for (let a = -2; a <= 1; a++) { const [X, Z] = at(a, 0), i = this.i(X, Z); this.open[i] = 1; this.zone[i] = 1; this.cy[i] = 2.15; this.fy[i] = 0; this.blk[i] = 0; }
      const P = (a, b) => { const X = x + dx * b + (dz ? a : 0) + (dz ? 0 : .5) + (dz ? 0 : 0), Z = z + dz * b + (dx ? a : 0) + (dx ? 0 : .5); return [(dz ? X : X) * CS, (dx ? Z : Z) * CS]; };
      const [mx, mz] = P(0, L / 2 + .5 * (dx + dz)), room = { cx: x, cz: z, x: mx, z: mz, dx, dz, done: false };
      const [ex, ez] = P(0, dx + dz > 0 ? L + 1 : L); room.wx = ex; room.wz = ez;      // дальняя стена, которую надо испортить
      const [oX, oZ] = P(0, -2.5); room.ox = oX; room.oz = oZ;
      const rot = Math.atan2(dx, dz), side = (a, b) => P(a, b + .5);
      const put = (p, a, b, ry) => { const [X, Z] = side(a, b); this.props.push({ p, x: X, z: Z, r: rot + ry, room: 1 }); };
      put('bed', -1.85, 8.6, 0); put('night', -2.35, 5.4, Math.PI / 2); put('chair', 1.9, 4.4, -Math.PI / 2); put('ward', 2.1, 9.4, -Math.PI / 2);
      this.lamps.push({ x: mx, z: mz, h: 2.68, g: 3, rot: dx ? 0 : 1, kind: 'dome', pw: .5 });
      room.idx = got.length; got.push(room);
    }
    this.rooms = got;
  }
  border() {                               // выходы за край: там стоит граница
    const { r, W, H, def: d } = this;
    if (['open', 'park', 'blocks', 'dream'].includes(d.gen)) {
      for (let z = 6; z < H - 6; z++) for (let x = 6; x < W - 6; x++) if (x < M || z < M || x >= W - M || z >= H - M) { const i = this.i(x, z); this.open[i] = 1; this.zone[i] = d.gen === 'park' || d.gen === 'dream' ? 2 : 0; }
      return;
    }
    let n = 0;
    for (let k = 0; k < 4000 && n < 12; k++) {
      const s = r.int(0, 3), v = s < 2, t = r.int(M + 6, (v ? H : W) - M - 12), inX = v ? (s ? W - M - 3 : M + 2) : t, inZ = v ? t : (s === 3 ? H - M - 3 : M + 2);
      if (!this.area(v ? inX : t - 1, v ? t - 1 : inZ, v ? inX : t + 6, v ? t + 6 : inZ, (x, z) => this.isOpen(x, z) && this.zone[this.i(x, z)] === 0 && !this.blk[this.i(x, z)] && this.fy[this.i(x, z)] > -1)) continue;
      if (this.stubs.some(o => o.s === s && Math.abs(o.t - t) < 40)) continue;
      const o = { zone: 0, ch: Math.min(d.ch, 3), fy: 0, keep: 1 };
      if (s === 0) this.carve(6, t, M + 3, t + 5, o); if (s === 1) this.carve(W - M - 4, t, W - 7, t + 5, o); if (s === 2) this.carve(t, 6, t + 5, M + 3, o); if (s === 3) this.carve(t, H - M - 4, t + 5, H - 7, o);
      this.stubs.push({ s, t, x: (v ? (s ? W - M - 2 : M + 2) : t + 3) * CS, z: (v ? t + 3 : (s === 3 ? H - M - 2 : M + 2)) * CS }); n++;
    }
  }
  solid(p, x, z, r) {                      // след сканированной модели, повёрнутый вместе с ней
    const b = box(p.startsWith('one:') ? p.slice(4) : p), c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)), w = (b[3] - b[0]) / 2, d = (b[5] - b[2]) / 2, hx = Math.max(.1, w * c + d * s - .12), hz = Math.max(.1, w * s + d * c - .12); for (let Z = Math.floor((z - hz) / CS); Z <= Math.floor((z + hz) / CS); Z++) for (let X = Math.floor((x - hx) / CS); X <= Math.floor((x + hx) / CS); X++) if (this.in(X, Z)) this.blk[this.i(X, Z)] = 1;
  }
  block(x, z, rad) { const a = Math.floor((x - rad) / CS), b = Math.floor((x + rad) / CS), c = Math.floor((z - rad) / CS), e = Math.floor((z + rad) / CS); for (let Z = c; Z <= e; Z++) for (let X = a; X <= b; X++) if (this.in(X, Z)) this.blk[this.i(X, Z)] = 1; }
  scatter() {
    const { r, def: d } = this, RAD = { car: 1.3, tree: .3, table: .55, round: .9, rack: .5, seats: 0, sheet: 0, slide: 1.2, tub: .6, washer: .35, pump: .7, bench: .3, plant: .2, cabinet: .3, console: .3, desk: .5, barrel: .25, gurney: .4, cart: .35, shelf: .35, chair: .2, mannequin: .2, pipe: .15, ward: .5, case: .5, crib: .5, statue: .3, server: .5, green: .25 }, scan = p => p[0] === '#' || p.startsWith('one:');
    for (const p of this.props) this.block(p.x, p.z, p.p === 'bed' ? .55 : p.p === 'ward' ? .35 : .15);
    const clear = (x, z, m) => this.rooms.every(o => Math.hypot(o.ox - x, o.oz - z) > 2.4) && Math.hypot(this.start.gx - x, this.start.gz - z) > m;
    if (d.grid) for (const l of this.leaves) {
      const [p, sx, sz, pr, gr] = d.grid; if (l.kind === 'pit' || (l.kind === 'water' && p !== 'slide')) continue;
      const rot = gr !== undefined ? gr : p === 'seats' ? 0 : p === 'car' ? 0 : null; let i = 0;
      for (let z = l.z0 + 5; z < l.z1 - 4; z += sz) for (let x = l.x0 + 5; x < l.x1 - 4; x += sx) {
        i++; if (r() > pr || !clear(x * CS, z * CS, 5)) continue; if (p === 'car' && Math.floor((z - l.z0) / sz) % 2) continue; if (p === 'tree' && this.zone[this.i(x, z)] !== 2) continue;
        const k = p === 'car' || p === 'slide' ? 4 : 2; if (!this.area(x - k, z - k, x + k, z + k, (a, b) => this.isOpen(a, b) && this.zone[this.i(a, b)] !== 1 && !this.blk[this.i(a, b)])) continue;
        const X = (x + .5) * CS, Z = (z + .5) * CS; this.props.push({ p, x: X, z: Z, r: rot ?? (p === 'rack' || p === 'sheet' ? (i % 7 === 0 ? Math.PI / 2 : 0) : r() * 6.28), s: p === 'tree' ? .8 + r() * .7 : 1 }); if (p === 'case') for (const y of [.12, .55, .98, 1.42]) if (r() < .85) this.props.push({ p: '#books', x: X, z: Z, y, r: rot ?? 0, s: .92 }); scan(p) ? this.solid(p, X, Z, this.props.at(-1).r) : this.block(X, Z, RAD[p] || 0);
      }
    }
    if (d.yard) for (const [x0, z0, x1, z1] of this.yards2 || []) { const N = [...d.yard].sort(() => r() - .5), got = []; for (const p of N.slice(0, 2 + r.int(0, 3))) for (let k = 0; k < 30; k++) { const x = r.int(x0 + 5, x1 - 5), z = r.int(z0 + 5, z1 - 5); if (got.some(g => Math.hypot(g[0] - x, g[1] - z) < 10) || !clear(x * CS, z * CS, 5) || !this.area(x - 4, z - 4, x + 4, z + 4, (a, b) => this.isOpen(a, b) && !this.blk[this.i(a, b)] && this.zone[this.i(a, b)] !== 1)) continue; const o = { p, x: x * CS, z: z * CS, r: r() * 6.28, s: 1 }; got.push([x, z]); this.props.push(o); this.solid(p, o.x, o.z, o.r); break; } }
    for (const [p, n] of Object.entries({ ward: 22, ...d.scatter })) for (let k = 0, c = 0; k < n * 60 && c < n; k++) {
      const x = r.int(M + 1, this.W - M - 2), z = r.int(M + 1, this.H - M - 2), i = this.i(x, z); if (!this.open[i] || this.blk[i] || this.zone[i] === 1 || this.zone[i] === 3 || this.fy[i] < -.01 || (this.fy[i] > .01 && this.fy[i] % 1.28 > .01)) continue;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !this.isOpen(x + a, z + b)); if (nb.length !== 1) continue; const [a, b] = nb[0];
      if (!this.isOpen(x + b, z + a) || !this.isOpen(x - b, z - a) || this.isOpen(x + a + b, z + b + a) || this.isOpen(x + a - b, z + b - a) || !this.isOpen(x - a * 5, z - b * 5)) continue;
      const rad = RAD[p] ?? (scan(p) ? Math.max(.1, (box(p.replace('one:', ''))[5] - box(p.replace('one:', ''))[2]) / 2) : .3), off = .27 - Math.max(.05, rad), X = (x + .5) * CS + a * off, Z = (z + .5) * CS + b * off; if (!clear(X, Z, 2.5)) continue;
      this.props.push({ p, x: X, z: Z, r: Math.atan2(-a, -b) + (p === 'mannequin' ? (r() < .75 ? Math.PI : 0) : p === 'cart' ? Math.PI / 2 : 0), s: 1 }); scan(p) ? this.solid(p, X, Z, this.props.at(-1).r) : this.block(X, Z, rad); c++;
    }
    const OUT = ['dream', 'park', 'blocks'].includes(d.gen), SETS = d.core ? [['sofa_02', 'television_02', 'potted_plant_01'], ['round_wooden_table_01', 'plastic_monobloc_chair_01', 'plastic_monobloc_chair_01'], ['ArmChair_01', 'vintage_suitcase', 'rubber_duck_toy'], ['painted_wooden_bench', 'potted_plant_01', 'boombox'], ['Rockingchair_01', 'potted_plant_02', 'rubber_duck_toy'], ['dining_table', 'painted_wooden_chair_01', 'painted_wooden_chair_01']] : OUT ? [['painted_wooden_bench', 'potted_plant_01', 'metal_trash_can'], ['round_wooden_table_01', 'plastic_monobloc_chair_01', 'plastic_monobloc_chair_01'], ['sofa_02', 'television_02', 'coffee_table_round_01'], ['ArmChair_01', 'vintage_suitcase', 'cardboard_box_01'], ['old_bed_frame', 'painted_wooden_nightstand', 'trashbag'], ['Rockingchair_01', 'wooden_bucket_01', 'potted_plant_02'], ['dining_table', 'painted_wooden_chair_01', 'painted_wooden_chair_01'], ['wheelchair_01', 'vintage_suitcase', 'vintage_suitcase']]
      : [['metal_office_desk', 'SchoolChair_01', 'cardboard_box_01'], ['Barrel_01', 'barrel_03', 'trashbag'], ['worn_metal_rack', 'cardboard_box_01', 'cardboard_box_01'], ['old_bed_frame', 'wheelchair_01', 'trashbag'], ['sofa_02', 'television_02', 'potted_plant_01'], ['dining_table', 'painted_wooden_chair_01', 'painted_wooden_chair_01'], ['industrial_storage_cart', 'metal_tool_chest', 'wooden_bucket_01'], ['painted_wooden_bench', 'metal_trash_can', 'vintage_suitcase']], want = Math.min(MOB || SIZE.co ? 30 : 150, this.W * this.H / (OUT ? 3600 : 5200) | 0);
    for (let k = 0, c = 0; k < want * 40 && c < want; k++) {
      const x = r.int(M + 6, this.W - M - 7), z = r.int(M + 6, this.H - M - 7), y0 = this.fy[this.i(x, z)]; if (y0 < -.01 || !this.area(x - 6, z - 6, x + 6, z + 6, (a, b) => { const i = this.i(a, b); return this.open[i] && !this.blk[i] && (this.zone[i] === 0 || this.zone[i] === 2) && this.fy[i] === y0; })) continue;
      const X = (x + .5) * CS, Z = (z + .5) * CS; if (!clear(X, Z, 5)) continue; const T = SETS[r.int(0, SETS.length - 1)], t = r() * 6.28; const R0 = n => { const b = box(n); return Math.hypot(b[3] - b[0], b[5] - b[2]) / 2; }; T.forEach((n, i) => { const a = t + i * 2.4, q = i ? R0(T[0]) + R0(n) + .08 + r() * .25 : 0, px = X + Math.cos(a) * q, pz = Z + Math.sin(a) * q, o = { p: 'one:' + n, x: px, z: pz, r: i ? Math.atan2(X - px, Z - pz) + (r() - .5) * .5 : t, s: 1 }; this.props.push(o); this.solid(o.p, px, pz, o.r); }); c++;
    }
    this.props = this.props.filter(p => this.isOpen(Math.floor(p.x / CS), Math.floor(p.z / CS)));
  }
  // комнаты за дверями: в глухих кварталах и коробками внутри залов
  sideRooms() {
    const { def: d, r } = this, kinds = kindsFor(d), solid = (x0, z0, x1, z1) => this.area(x0, z0, x1, z1, (x, z) => !this.open[this.i(x, z)]), hall0 = (x, z) => this.isOpen(x, z) && this.zone[this.i(x, z)] === 0 && !this.blk[this.i(x, z)] && this.fy[this.i(x, z)] > -.01; let last = '', hallOk = hall0;
    const make = (x0, z0, x1, z1, sides) => {           // внутренность комнаты, стена толщиной в клетку
      const opt = []; for (const [a, b] of sides) for (let t = 1; t <= (a ? z1 - z0 : x1 - x0) - 2; t++) { const wx = a ? (a > 0 ? x1 + 1 : x0 - 1) : x0 + t, wz = a ? z0 + t : (b > 0 ? z1 + 1 : z0 - 1); let ok = 1; for (let k = 0; k < 2; k++) for (let e = 1; e <= (d.flood ? 2 : 3); e++) if (!hallOk(wx + (a ? 0 : k) + a * e, wz + (a ? k : 0) + b * e)) ok = 0; for (const k of [-1, 2]) if (!hallOk(wx + (a ? 0 : k) + a, wz + (a ? k : 0) + b)) ok = 0; if (ok) opt.push([wx, wz, -a, -b]); }
      if (!opt.length) return false; const [wx, wz, a, b] = r.pick(opt); let kind = r.pick(kinds); if (kind === last && kinds.length > 2) kind = r.pick(kinds); last = kind; const z = KIND[kind].z, h = Math.min(2.65, d.ch);
      this.carve(x0, z0, x1, z1, { zone: z, ch: h, fy: 0 }); const cells = [], path = []; for (let k = 0; k < 2; k++) { const X = wx + (a ? 0 : k), Z = wz + (a ? k : 0), i = this.i(X, Z); this.open[i] = 1; this.zone[i] = z; this.cy[i] = 2.15; this.fy[i] = 0; this.shut[i] = 1; cells.push(i); for (const e of [-1, 0, 1]) path.push(this.i(X + a * e, Z + b * e)); }
      const R = { x0: x0 * CS, z0: z0 * CS, x1: (x1 + 1) * CS, z1: (z1 + 1) * CS, kind }, cx = (wx + (a ? .5 : 1)) * CS, cz = (wz + (a ? 1 : .5)) * CS, D = { x: cx - a * CS / 2, z: cz - b * CS / 2, a, b, cells, path, room: this.side.length, open: 0, to: 0, n: 200 + this.swing.length % 98 };
      const kx = cx + a * (CS / 2 + .65) - R.x0, kz = cz + b * (CS / 2 + .65) - R.z0, keep = [kx - .68, kz - .68, kx + .68, kz + .68], F = furnish(kind, R.x1 - R.x0, R.z1 - R.z0, keep, r); R.items = F.items; R.door = this.swing.length; R.cx = (R.x0 + R.x1) / 2; R.cz = (R.z0 + R.z1) / 2;
      for (const s of F.solid) for (let Z = z0; Z <= z1; Z++) for (let X = x0; X <= x1; X++) { const px = (X + .5) * CS - R.x0, pz = (Z + .5) * CS - R.z0; if (px > s[0] + .05 && px < s[2] - .05 && pz > s[1] + .05 && pz < s[3] - .05) this.blk[this.i(X, Z)] = 1; }
      this.side.push(R); this.swing.push(D); this.lamps.push({ x: R.cx, z: R.cz, h: h - .02, g: kind === 'corner' ? -1 : r() < .16 ? -1 : r() < .2 ? 2 : 3, rot: 0, kind: 'dome', pw: 1.15 }); return true;
    };
    for (const { x0, z0, b } of this.free || []) {
      if (!solid(x0 + 1, z0 + 1, x0 + b - 2, z0 + b - 2)) continue; const cut = b > 20 ? (b - 4) / 2 | 0 : 0, q = r();
      const X = cut && q < .8 ? [[x0 + 1, x0 + cut], [x0 + b - 1 - cut, x0 + b - 2]] : [[x0 + 1, x0 + b - 2]], Z = cut && (q < .55 || q >= .8) ? [[z0 + 1, z0 + cut], [z0 + b - 1 - cut, z0 + b - 2]] : cut ? [[z0 + 1, z0 + b - 2]] : [[z0 + 1, z0 + (b >> 1) - 1], [z0 + (b >> 1) + 1, z0 + b - 2]];
      X.forEach(([a, c], i) => Z.forEach(([e, f], j) => { if (d.act !== 4 && r() < .12) return; const s = []; if (i === 0) s.push([-1, 0]); if (i === X.length - 1) s.push([1, 0]); if (j === 0) s.push([0, -1]); if (j === Z.length - 1) s.push([0, 1]); make(a, e, c, f, s); }));
    }
    if (d.gen === 'dream' && d.homes) {                 // домики: 8 на 6 метров, внутри настоящая комната
      const ok2 = (x, z) => this.isOpen(x, z) && this.zone[this.i(x, z)] === 2 && !this.blk[this.i(x, z)], home = (x, z, b) => {
        if (!this.area(x - 3, z - 3, x + 18, z + 14, ok2) || Math.hypot((x + 8) * CS - this.start.x, (z + 6) * CS - this.start.z) < 13) return; for (let Z = z; Z < z + 12; Z++) for (let X = x; X < x + 16; X++) this.open[this.i(X, Z)] = 0;
        hallOk = ok2; make(x + 1, z + 1, x + 14, z + 10, [[0, b]]); hallOk = hall0; const D = this.swing.at(-1), dx = Math.floor(D.x / CS); this.homes.push({ x: (x + 8) * CS, z: (z + 6) * CS, b, dx: D.x, c: r.int(0, 6), eye: r() < .14 ? r.int(0, 2) : -1 });
        for (let k = 0; k < 40; k++) { const Z = b > 0 ? z + 12 + k : z - 1 - k; let hit = 0; for (const X of [dx - 1, dx]) { const i = this.i(X, Z); if (!this.isOpen(X, Z) || this.zone[i] !== 2) hit = 1; else this.zone[i] = 10; } if (hit || d.dream !== 'suburb' && k > 3) break; } };
      if (d.dream === 'suburb') for (let z = M + 32; z < M + d.h - 20; z += 78) for (let x = M + 4; x < M + d.w - 20; x += 27) { home(x + r.int(0, 3), z - 26 + r.int(0, 2), 1); home(x + r.int(0, 3), z + 26 - r.int(0, 2), -1); }
      else for (let k = 0; k < 900 && this.homes.length < d.homes; k++) home(r.int(M + 8, this.W - M - 26), r.int(M + 8, this.H - M - 24), r() < .5 ? 1 : -1);
    }
    if (['halls', 'open', 'caves', 'cells', 'maze', 'train', 'ring', 'terrace', 'court'].includes(d.gen)) for (let k = 0, n = 0; k < 6500 && n < 60; k++) {
      const w = r.int(8, 12), h = r.int(8, 11), x = r.int(M + 8, this.W - M - w - 9), z = r.int(M + 8, this.H - M - h - 9); let c0 = 0; if (Math.hypot(x * CS - this.start.x, z * CS - this.start.z) < 14 || this.rooms.some(o => Math.hypot(o.ox - x * CS, o.oz - z * CS) < 10) || !(d.columns ? this.area(x - 4, z - 4, x + w + 3, z + h + 3, (X, Z) => hallOk(X, Z) || (!this.isOpen(X, Z) && c0++ < 14)) : this.area(x - 5, z - 5, x + w + 4, z + h + 4, hallOk))) continue;
      const hold = []; for (let Z = z - 1; Z <= z + h; Z++) for (let X = x - 1; X <= x + w; X++) { const i = this.i(X, Z); hold.push([i, this.open[i]]); this.open[i] = 0; }
      if (make(x, z, x + w - 1, z + h - 1, [[1, 0], [-1, 0], [0, 1], [0, -1]])) { n++; this.lamps = this.lamps.filter(l => !(l.kind !== 'dome' && l.x > (x - 1) * CS && l.x < (x + w + 1) * CS && l.z > (z - 1) * CS && l.z < (z + h + 1) * CS)); } else for (const [i, v] of hold) this.open[i] = v;
    }
    for (const g of this.gates) {                       // распашные двери между залами
      const cells = [], path = []; let ok = 1; for (let k = -2; k < 2; k++) { const X = g.x + (g.dz ? k : 0), Z = g.z + (g.dx ? k : 0), i = this.i(X, Z); if (!this.open[i]) ok = 0; cells.push(i); for (const e of [-1, 1]) if (!hallOk(X + g.dx * e, Z + g.dz * e)) ok = 0; } if (!ok) continue;
      for (const i of cells) this.shut[i] = 1; this.swing.push({ x: (g.x + (g.dx ? .5 : 0)) * CS, z: (g.z + (g.dz ? .5 : 0)) * CS, a: g.dx, b: g.dz, cells, path, dbl: 1, open: 0, to: 0, top: this.cy[cells[0]], n: 0 });
    }
  }
  placeDoors() {                           // фальшивые двери вдоль коридоров
    if (!this.def.doors) return; const { r, W, H } = this;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const v = a !== 0;
      for (let u = M; u < (v ? W : H) - M; u++) for (let t = M + 1, run = 0; t < (v ? H : W) - M; t++) {
        const x = v ? u : t, z = v ? t : u, ok = this.isOpen(x, z) && this.zone[this.i(x, z)] === 0 && !this.isOpen(x + a, z + b) && !this.isOpen(x + 2 * a, z + 2 * b) && !this.blk[this.i(x, z)];
        run = ok ? run + 1 : 0; if (run === 8) { this.doors.push({ x: (v ? u + (a > 0 ? 1 : 0) : t - 2) * CS, z: (v ? t - 2 : u + (b > 0 ? 1 : 0)) * CS, a, b, n: r() < .12 ? 214 : 200 + this.doors.length % 98 }); run = 0; }
      }
    }
    if (this.swing.length) this.doors = this.doors.filter(o => this.swing.every(s => Math.abs(s.x - o.x) > 1.3 || Math.abs(s.z - o.z) > 1.3)); this.doors.forEach(o => { o.fake = 1; });
    for (const o of this.rooms) this.doors.push({ x: o.cx * CS + (o.dx < 0 ? CS : 0), z: o.cz * CS + (o.dz < 0 ? CS : 0), plate: 1, a: o.dx, b: o.dz, n: 214 });
  }

  // ---------- навигация ----------
  buildNav() {
    const { W, H } = this, w = this.walk = new Uint8Array(W * H);
    for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) { const i = this.i(x, z); if (!this.open[i] || this.blk[i]) continue; if (this.open[i - 1] & this.open[i + 1] & this.open[i - W] & this.open[i + W]) w[i] = 1; }
    for (const s of this.swing) for (const k of s.path) if (this.open[k] && !this.blk[k]) w[k] = 1;
    this.q = new Int32Array(W * H);
    if (this.tight) { const f = this.field(this.start.gx, this.start.gz, null, 32000); this.rooms = this.rooms.filter(o => { const k = this.nearWalk(o.wx - o.dx * 1.5, o.wz - o.dz * 1.5); return k >= 0 && f[k] >= 0; }); }   // номер, до которого не дойти, в задание не попадёт
  }
  // мебель попадает в карту дорог: стрелки, Болт и ERROR 201 обходят шкафы, а не идут сквозь них
  furnish() {
    if (!this.obb) return 0; const { W, H, start: s } = this, was = this.walk = this.walk0 ||= this.walk, old = this.field(s.gx, s.gz, null, 30000), w = this.walk = was.slice(); let n = 0;
    for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) { const i = z * W + x; if (!w[i]) continue; const X = (x + .5) * CS, Z = (z + .5) * CS; if (this.obb.has(Math.floor(X / 2) + ',' + Math.floor(Z / 2)) && this.push(X, Z, .33, this.floorAt(X, Z))) { w[i] = 0; n++; } }
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = this.i(Math.floor(s.gx / CS) + a, Math.floor(s.gz / CS) + b); if (was[i]) w[i] = 1; }
    const f = this.field(s.gx, s.gz, null, 30000); for (let i = 0; i < w.length; i++) if (w[i] && f[i] < 0 && old[i] >= 0) w[i] = 0;    // карманы за мебелью никому не нужны
    return n;
  }
  field(tx, tz, out, max = 400) {          // расстояние до цели для всех клеток рядом
    const { W, walk, q } = this; out ||= new Int16Array(W * this.H); out.fill(-1);
    const s = this.nearWalk(tx, tz); if (s < 0) return out; let a = 0, b = 0; q[b++] = s; out[s] = 0;
    while (a < b) { const i = q[a++], d = out[i] + 1; if (d > max) break; for (const n of [i - 1, i + 1, i - W, i + W]) if (walk[n] && out[n] < 0) { out[n] = d; q[b++] = n; } }
    return out;
  }
  nearWalk(x, z) { const cx = Math.floor(x / CS), cz = Math.floor(z / CS); for (let k = 0; k < 8; k++) for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) if (Math.max(Math.abs(a), Math.abs(b)) === k && this.in(cx + a, cz + b) && this.walk[this.i(cx + a, cz + b)]) return this.i(cx + a, cz + b); return -1; }
  descend(f, x, z) {                       // направление к цели по полю
    const i = this.nearWalk(x, z); if (i < 0 || f[i] < 0) return null; const { W } = this; let c = i;
    for (let k = 0; k < 5; k++) { let best = c; for (const n of [c - 1, c + 1, c - W, c + W, c - 1 - W, c + 1 - W, c - 1 + W, c + 1 + W]) if (f[n] >= 0 && f[n] < f[best]) best = n; if (best === c) break; c = best; }
    const X = (c % W + .5) * CS, Z = (Math.floor(c / W) + .5) * CS; if (this.los(x, z, X, Z)) return [X, Z];
    let best = i; for (const n of [i - 1, i + 1, i - W, i + W]) if (f[n] >= 0 && f[n] < f[best]) best = n; return [(best % W + .5) * CS, (Math.floor(best / W) + .5) * CS];
  }
  los(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / .2); for (let k = 1; k < n; k++) if (!this.clearAt(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n)) return false; return true;
  }
  ray(x, z, dx, dz, max = 60) { for (let t = 0; t < max; t += .04) if (!this.clearAt(x + dx * t, z + dz * t)) return t; return max; }
  floorAt(x, z) { const X = Math.floor(x / CS), Z = Math.floor(z / CS), g = this.def.gen === 'dream' ? this.gy(x, z) : 0; return this.in(X, Z) ? this.fy[this.i(X, Z)] + g : g; }
  zoneAt(x, z) { const X = Math.floor(x / CS), Z = Math.floor(z / CS); return this.in(X, Z) ? this.zone[this.i(X, Z)] : 0; }
  ceilAt(x, z) { const X = Math.floor(x / CS), Z = Math.floor(z / CS); return this.in(X, Z) ? this.cy[this.i(X, Z)] : 3; }
  solidAt(x, z) { const X = Math.floor(x / CS), Z = Math.floor(z / CS); if (!this.in(X, Z)) return true; const i = this.i(X, Z); return !this.open[i] || this.blk[i] === 1 || this.shut[i] === 1; }
  clearAt(x, z) { const X = Math.floor(x / CS), Z = Math.floor(z / CS); if (!this.in(X, Z)) return false; const i = this.i(X, Z); return this.open[i] === 1 && !this.shut[i]; }
  hit(x, z, rad) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (this.solidAt(x + a * rad, z + b * rad)) return true; return false; }
  // твёрдые тела вещей: коробка модели, повёрнутая вместе с ней. Сетка .5 м такого не видит
  body(o, b, s = 1, thin) { const B = this.obb ||= new Map(), c = Math.cos(o.r), q = Math.sin(o.r), k = thin ? .28 : 1, lx = (b.min.x + b.max.x) / 2 * s, lz = (b.min.z + b.max.z) / 2 * s, e = { o, lx, lz, hx: (b.max.x - b.min.x) / 2 * s * k, hz: (b.max.z - b.min.z) / 2 * s * k, y: o.y }, R = Math.hypot(e.hx, e.hz) + .5, x = o.x + lx * c + lz * q, z = o.z - lx * q + lz * c; for (let a = Math.floor((x - R) / 2); a <= Math.floor((x + R) / 2); a++) for (let d = Math.floor((z - R) / 2); d <= Math.floor((z + R) / 2); d++) { const k2 = a + ',' + d; (B.get(k2) || B.set(k2, []).get(k2)).push(e); } }
  unblock(x, z, R) {                       // убрать вещи, стоящие поперёк прохода
    let n = 0; const y = this.floorAt(x, z); for (let g = 0; g < 6; g++) { let hit = null; for (const e of this.obb?.get(Math.floor(x / 2) + ',' + Math.floor(z / 2)) || []) { const o = e.o; if (o.dead || Math.abs(e.y - y) > 1.4) continue; const c = Math.cos(o.r), q = Math.sin(o.r), dx = x - o.x, dz = z - o.z, u = dx * c - dz * q - e.lx, v = dx * q + dz * c - e.lz; if (Math.hypot(Math.max(0, Math.abs(u) - e.hx), Math.max(0, Math.abs(v) - e.hz)) < R) { hit = o; break; } }
      if (!hit) break; hit.dead = 1; n++; if (hit.o) hit.o.visible = false; else for (const [m, i] of hit.im || []) { m.setMatrixAt(i, GONE); m.instanceMatrix.needsUpdate = true; } } return n;
  }
  push(x, z, R, y = 0) {                   // выталкивает круг из вещей, null: не касается
    let hit = 0; if (this.obb) for (let n = 0; n < 4; n++) { let any = 0; for (const e of this.obb.get(Math.floor(x / 2) + ',' + Math.floor(z / 2)) || []) { const o = e.o; if (o.dead || o.wait > 0 || Math.abs(e.y - y) > 1.4) continue; const c = Math.cos(o.r), q = Math.sin(o.r), dx = x - o.x, dz = z - o.z, u = dx * c - dz * q - e.lx, v = dx * q + dz * c - e.lz; if (Math.abs(u) >= e.hx + R || Math.abs(v) >= e.hz + R) continue; const cu = Math.max(-e.hx, Math.min(e.hx, u)), cv = Math.max(-e.hz, Math.min(e.hz, v)); let a = u - cu, b = v - cv, d = Math.hypot(a, b); if (d >= R - 1e-4) continue; if (d > 1e-5) { a *= (R - d) / d; b *= (R - d) / d; } else { const pu = e.hx - Math.abs(u), pv = e.hz - Math.abs(v); a = pu < pv ? (u < 0 ? -1 : 1) * (pu + R) : 0; b = pu < pv ? 0 : (v < 0 ? -1 : 1) * (pv + R); } x += a * c + b * q; z += -a * q + b * c; any = hit = 1; } if (!any) break; }
    return hit ? [x, z] : null;
  }
  wallAt(x, z, R) { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (!this.clearAt(x + a * R, z + b * R)) return true; return false; }
  freeNear(x, z, R) { for (let d = .2; d < 6; d += .2) for (let a = 0; a < 16; a++) { const X = x + Math.cos(a * .3927) * d, Z = z + Math.sin(a * .3927) * d; if (!this.hit(X, Z, R)) return [X, Z]; } return null; }
  edgeDist(x, z) { const l = this.line; return Math.min(x - l.x0, z - l.z0, l.x1 - x, l.z1 - z); }
  randomSpot(x, z, a, b) { for (let k = 0; k < 400; k++) { const t = Math.random() * 6.283, d = a + Math.random() * (b - a), X = x + Math.cos(t) * d, Z = z + Math.sin(t) * d, cx = Math.floor(X / CS), cz = Math.floor(Z / CS); if (this.in(cx, cz) && this.walk[this.i(cx, cz)] && this.edgeDist(X, Z) > 9 && this.zone[this.i(cx, cz)] !== 1 && this.zone[this.i(cx, cz)] < 3) return [X, Z]; } return null; }

  // ---------- запечка света ----------
  bake() {
    const { W, H } = this, open = this.open.map((v, i) => v && !this.shut[i] ? 1 : 0), w = W * LT, h = H * LT, ts = CS / LT, A = new Float32Array(w * h * 4), B = new Float32Array(w * h * 4);
    for (const l of this.lamps) {
      if (l.g < 0) continue; const R = l.kind === 'post' ? 15 : Math.min(17, 8 + l.h * .9), F = 9 * l.pw, dy = Math.max(1, l.h - 1), y2 = dy * dy;
      const x0 = Math.max(0, Math.floor((l.x - R) / ts)), x1 = Math.min(w - 1, Math.floor((l.x + R) / ts)), z0 = Math.max(0, Math.floor((l.z - R) / ts)), z1 = Math.min(h - 1, Math.floor((l.z + R) / ts));
      const lx = l.x / CS, lz = l.z / CS;
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const cx = (x + .5) / LT, cz = (z + .5) / LT; if (!open[Math.floor(cz) * W + Math.floor(cx)]) continue;
        const dx = (lx - cx) * CS, dz = (lz - cz) * CS, d2 = dx * dx + dz * dz; if (d2 > R * R) continue;
        const D = Math.sqrt(d2), n = Math.ceil(D / CS * 1.35); let vis = 1;
        for (let k = 1; k < n; k++) { const t = k / n; if (!open[Math.floor(cz + (lz - cz) * t) * W + Math.floor(cx + (lx - cx) * t)]) { vis = 0; break; } }
        if (!vis) continue; const e = 1 - d2 / (R * R), I = F * e * e / (d2 + y2), len = Math.sqrt(d2 + y2), o = (z * w + x) * 4;
        A[o + l.g] += I; B[o] += I * dx / len; B[o + 1] += I * dz / len;
      }
    }
    { let s = 0, c = 0; for (let z = 1; z < H - 1; z += 2) for (let x = 1; x < W - 1; x += 2) { const i = z * W + x; if (!open[i] || (this.walk && !this.walk[i]) || this.fy[i] < -1) continue; const o = (z * LT * w + x * LT) * 4; s += Math.min(2, A[o] + A[o + 1] + A[o + 2] + A[o + 3]); c++; } const k = Math.max(1, Math.min(3.4, (this.def.lit || .3) / Math.max(.02, s / Math.max(1, c)))); this.gain = k; if (k > 1) for (let i = 0; i < A.length; i++) { A[i] *= k; B[i] *= k; } }
    const cell = new Float32Array(W * H); let sum = 0, cnt = 0;
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (open[z * W + x]) { const o = ((z * LT) * w + x * LT) * 4, t = A[o] + A[o + 1] + A[o + 2] + A[o + 3]; cell[z * W + x] = t; sum += t; cnt++; }
    this.meanLight = sum / Math.max(1, cnt);
    let cur = cell.slice(), nxt = new Float32Array(W * H);          // отскок: свет растекается по открытым клеткам
    for (let k = 0; k < 26; k++) { for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) { const i = z * W + x; if (!open[i]) continue; let s = cur[i], c = 1; if (open[i - 1]) { s += cur[i - 1]; c++; } if (open[i + 1]) { s += cur[i + 1]; c++; } if (open[i - W]) { s += cur[i - W]; c++; } if (open[i + W]) { s += cur[i + W]; c++; } nxt[i] = s / c * .985 + cell[i] * .012; } [cur, nxt] = [nxt, cur]; }
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
      const o = (z * w + x) * 4, i = Math.floor(z / LT) * W + Math.floor(x / LT); if (!open[i]) continue; const t = A[o] + A[o + 1] + A[o + 2] + A[o + 3] + 1e-4; B[o] /= t; B[o + 1] /= t; B[o + 2] = cur[i];
      let c = 0, a = 0; for (let b = -2; b <= 2; b += 2) for (let e = -2; e <= 2; e += 2) { const X = Math.floor((x + e) / LT), Z = Math.floor((z + b) / LT); c++; a += X >= 0 && Z >= 0 && X < W && Z < H ? open[Z * W + X] : 0; } B[o + 3] = a / c + (this.def.gen === 'dream' && (this.zone[i] === 2 || this.zone[i] === 0 || this.zone[i] === 10) ? 2 : 0);
    }
    for (let pass = 0; pass < 2; pass++) for (const T of [A, B]) {   // растянуть свет в стены, чтобы не было чёрной каймы
      const src = T.slice(); for (let z = 1; z < h - 1; z++) for (let x = 1; x < w - 1; x++) { const o = (z * w + x) * 4; if (open[Math.floor(z / LT) * W + Math.floor(x / LT)]) continue; let c = 0; const s = [0, 0, 0, 0]; for (const n of [o - 4, o + 4, o - w * 4, o + w * 4]) if (src[n] + src[n + 1] + src[n + 2] + src[n + 3] !== 0) { c++; for (let k = 0; k < 4; k++) s[k] += src[n + k]; } if (c) for (let k = 0; k < 4; k++) T[o + k] = s[k] / c; }
    }
    this.lm = { A, B, w, h, ts }; return this.lm;
  }
  lightAt(x, z, G) { const { A, B, w, h, ts } = this.lm, X = Math.min(w - 1, Math.max(0, Math.floor(x / ts))), Z = Math.min(h - 1, Math.max(0, Math.floor(z / ts))), o = (Z * w + X) * 4; return A[o] * G[0] + A[o + 1] * G[1] + A[o + 2] * G[2] + A[o + 3] * G[3] + B[o + 2] * .3 * G[0]; }
}
