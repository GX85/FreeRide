// Заставки: снятые в движке ролики с голосом. Загрузка: лифт едет, внутри игрок и Болт, снизу советы.
const P = (t, v, clip, d = 4.4) => ({ t, v, clip, d });
export const SCENES = {
  intro: () => [
    P('Третья ночь подряд. Ты всё ещё играешь.', 'st1', 'game', 5),
    P('В три часа игра зависла. На экране вышла ошибка двести один.', 'st2', 'error', 5.4),
    P('Потом под креслом пропал пол.', 'st28', 'fall', 6), P('Очнулся ты уже внутри.', 'st3', 'wake', 4.8),
    P('Лифт шёл вниз. Эти стены ты уже видел. На экране.', 'st4', 'ride', 6),
    P('Это твоя игра. Только кнопки «Выход» в ней больше нет.', 'st5', 'hall', 5),
    P('Твоё сохранение я порвал. Двадцать четыре обрывка, на них код.', 'st6', 'him', 6),
    P('Меня держат семь роутеров. Перезагрузи все, и выйдешь. Если добежишь.', 'st7', 'face', 5.6),
  ],
  gave: () => [P('Вот и правильно. Играй.', 'st8', 'him', 4), P('Теперь ты играешь всегда.', 'st9', 'game', 5)],
  good: () => [P('Код подошёл.', 'st11', 'ride', 3.6), P('Лифт пошёл вверх. Впервые за всю игру.', 'st12', 'ride', 4.6), P('Утро. Твоя комната. Тихо.', 'st13', 'morning', 6), P('Экран погас. Ты встал из-за стола.', 'st14', 'morning', 5)],
  bad: () => [P('Код подошёл.', 'st11', 'ride', 3.6), P('Лифт пошёл вверх. Впервые за всю игру.', 'st12', 'ride', 4.6), P('Утро. Твоя комната. Тихо.', 'st13', 'morning', 5), P('Только вышел из игры ты не один.', 'st15', 'guest', 6)],
  ch1: () => [P('Глава 1. Лифт вниз', 'st21', 'ch1')], ch2: () => [P('Глава 2. Гости не уезжают', 'st22', 'ch2')], ch3: () => [P('Глава 3. Мокрые этажи', 'st23', 'ch3')], ch4: () => [P('Глава 4. Чёрная дверь', 'st24', 'ch4')],
  twist: () => [P('Код подошёл. Но лифт поехал не наверх.', 'st16', 'ride', 5)],
  ch5: () => [P('Глава 5. Переписанные кнопки', 'st25', 'ch5')], ch6: () => [P('Глава 6. Под землёй', 'st26', 'ch6')], ch7: () => [P('Глава 7. Дно', 'st27', 'ch7')],
  true: () => [P('Все страницы у тебя. Ты вспомнил, кто запустил игру.', 'st17', 'game', 5), P('Значит, держать тебя я больше не могу.', 'st18', 'him', 4.6), P('Выходи. По-настоящему.', 'st19', 'morning', 6)],
};
// что нарисовано на найденном куске: история одной строкой на этаж
import { PAGES } from './floors2.js';
export const LORE = ['Это мой дом. Он под твоим.', 'Я долго ждал на лавочке.', 'Дом улетел. Я держал верёвочку.', 'Мама стирала меня. Я не отстирался.', 'Суп был из всех.', 'Лифт меня прищемил. Поэтому я длинный.', 'В каждой комнате лежит один и тот же дядя.', 'На день рождения никто не пришёл. Потом пришли. Потом не ушли.', 'Они танцевали. Я держал их за ниточки.', 'Папа забыл меня в машине.', 'Я стоял с ними в витрине. Никто не заметил.', 'В кино показывали, как ты играешь.', 'Я умею не дышать. Смотри.', 'Меня лечили водой. Семь дней.', 'Это не планета. Это глаз.', 'Тут плывут все, кого не нашли.', 'Я кричал в трубе. Меня слышно до сих пор.', 'Внизу ещё один я. Больше.', 'Меня нарисовали тут. На бумаге я был добрый.', 'Про тебя написано до конца. Конец плохой.', 'Поезд возил моих друзей. Он всё ещё возит.', 'Я сделал двери сам. Чтобы ты приходил.', 'Во всех окнах я. Помаши.', 'Последний кусочек. Не уезжай. Пожалуйста.', ...PAGES];
const TIPS = [
  'Цель за мебелью? Повернись к ней лицом: дотянуться можно и через стол.', 'Красные стрелки на полу ведут к цели. Крест на карте: ближайшее дело.', 'Слышишь его рядом? Присядь: пригнувшись, ты почти не шумишь.', 'Брось банку или бутылку, и он пойдёт на звук.',
  'Шкаф спасает, только если он не видел, как ты туда залез.', 'Огнетушитель сбивает его с ног. Береги на крайний случай.', 'Двери можно закрывать за собой. Он откроет, но потеряет секунды.', 'Роутер держит его здесь. Не хватает инженерии? Ищи учебник, он на том же уровне.',
  'Рация ловит несколько волн. На третьей кое-кто говорит с тобой.', 'Батарея садится. Гаси фонарь там, где светло.', 'Очки навыков дают за каждый уровень и за роутеры. Трать их между этажами или клавишей K.', 'Не смотри в телевизоры долго: он смотрит в ответ.',
  'В каждой главе он охотится по-своему. Послушай, что он скажет первым делом.', 'Слепой идёт на звук. Брось банку подальше и замри.', 'Идёт по следам? Вода смывает их, а круг его путает.',
  'Лифт поедет, только когда задание закончено и находка у тебя.', 'Кассета отматывает смерть назад. Подбирай все.', 'Он схватил? Жми E изо всех сил, вырвешься. Выстрел в упор освободит сразу.', 'Выстрел гонит его прочь в любой главе. Патронов мало, не трать зря.', 'В погоне держись поворотов и дверей. Потеряет из виду и отстанет.',
];
const $ = id => document.getElementById(id), src = c => `assets/vid/${c}.mp4`;
export class Cut {
  constructor(v, cap, audio, set) { this.v = v; this.cap = cap; this.a = audio; this.set = set; this.on = null; this.tip = Math.random() * TIPS.length | 0; }
  play(name, who, flash) {                // вернётся, когда досмотрели или пропустили
    return new Promise(done => {
      const pages = SCENES[name](who), v = this.v, me = this.on = { skip: 0 }; let i = -1, t0 = 0, snd; for (const q of pages) this.a.load1('l_' + q.v);
      const end = () => { snd?.stop?.(); v.pause(); this.on = null; this.cap.textContent = ''; flash ? flash(done) : done(); };
      const next = now => {
        if (++i >= pages.length || me.skip > 1) return end(); const q = pages[i]; t0 = now; me.skip = 0; v.loop = true;
        if (v.dataset.c !== q.clip) { v.dataset.c = q.clip; v.onerror = () => { if (v.dataset.f !== q.clip) { v.dataset.f = q.clip; v.src = src('ride'); Promise.resolve(v.play()).catch(() => {}); } }; v.src = src(q.clip); } v.currentTime = 0; Promise.resolve(v.play()).catch(() => {}); { const X = { game: ['click', .5], error: ['click', 1.6], fall: ['creak1', 2.2], wake: ['gasp1', 1.4], guest: ['rattle', .8], face: ['ceramic', .8], him: ['tack', 1] }[q.clip], A = this.a; if (X && this.last !== q) { this.last = q; A.play(X[0], { dry: 1, g: X[1], dur: 4 }); if (q.clip === 'fall') { A.play('slam2', { dry: 1, g: 1.8, delay: 1.7, rate: .6 }); A.play('gasp2', { dry: 1, g: 1.4, delay: 2 }); A.play('wind', { dry: 1, g: 2.2, delay: 2.4, dur: 3, rate: 1.7 }); A.play('roar3', { dry: 1, g: .5, delay: 2.4, rate: .45, dur: 3 }); } } } if (!this.set.shake) v.animate([{ opacity: 0, transform: 'scale(1.05)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)' });
        this.cap.textContent = q.t; this.cap.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 600, easing: 'ease-out' }); snd?.stop?.(); snd = this.a.play('l_' + q.v, { dry: 1, g: 1.1, wet: .25, delay: .45 });
        const n = new Image(); void n; if (pages[i + 1] && pages[i + 1].clip !== q.clip) fetch(src(pages[i + 1].clip)).catch(() => {});
      };
      const f = now => { if (this.on !== me) return; if (!t0 || me.skip) { next(now); if (this.on !== me) return; } const q = pages[i]; if ((now - t0) / 1000 > Math.max(q.d, (this.a.b['l_' + q.v]?.duration || 0) + 1.1)) next(now); if (this.on === me) requestAnimationFrame(f); }; requestAnimationFrame(f);
    });
  }
  skip(all) { if (this.on) this.on.skip = all ? 2 : 1; }
  // загрузка: ролик крутится сам, поэтому не замирает, пока строится этаж
  ride(v, n, name, k) {
    if (this.rn !== n) { this.rn = n; this.snow(v); this.next(); clearInterval(this.ti); this.ti = setInterval(() => { if (!$('load').classList.contains('on')) { clearInterval(this.ti); return; } this.next(); }, 4600); }
    $('lb').firstElementChild.style.transform = `scaleX(${k})`;
  }
  snow(c) { const g = c.getContext('2d'), im = g.createImageData(c.width, c.height), d = im.data, W = c.width, H = c.height; let t = 0; clearInterval(this.sn); const f = () => { if (!$('load').classList.contains('on') && t > 30) return clearInterval(this.sn); t++; const b = (t * 2.3) % (H + 50) - 25; for (let y = 0, i = 0; y < H; y++) { const l = (Math.abs(y - b) < 12 ? 62 : 24) * (.8 + .2 * Math.sin(y * .9 + t)); for (let x = 0; x < W; x++, i += 4) { const v = Math.random() * l; d[i] = v; d[i + 1] = v * 1.02; d[i + 2] = v * .96; d[i + 3] = 255; } } g.putImageData(im, 0, 0); }; f(); this.sn = setInterval(f, 70); }
  next() { const e = $('lh'); e.classList.add('off'); setTimeout(() => { e.textContent = TIPS[this.tip = (this.tip + 1) % TIPS.length]; e.classList.remove('off'); }, 380); }
}
