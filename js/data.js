'use strict';
// Реальные бренды и модели. Характеристики (1–10), цены и цвета выдуманы для баланса игры.
const BIKES = [
  { id: 'kink',  brand: 'Kink',        model: 'Whip',    type: 'bmx', cls: 'BMX, стрит',   price: 0,    color: '#e8e4da', accent: '#e4572e', bg: '#e4572e', s: { speed: 3, accel: 7, spin: 6, susp: 3, pop: 6 } },
  { id: 'haro',  brand: 'Haro',        model: 'Downtown',type: 'bmx', cls: 'BMX, парк',    price: 300,  color: '#2f6fd0', accent: '#ffffff', bg: '#f2b632', s: { speed: 4, accel: 7, spin: 7, susp: 3, pop: 7 } },
  { id: 'cult',  brand: 'Cult',        model: 'Gateway', type: 'bmx', cls: 'BMX, стрит',   price: 550,  color: '#8a1f2d', accent: '#e9c46a', bg: '#c39a55', s: { speed: 4, accel: 8, spin: 9, susp: 3, pop: 8 } },
  { id: 'spec',  brand: 'Specialized', model: 'P.3',     type: 'dj',  cls: 'Дерт-джамп',   price: 900,  color: '#e63323', accent: '#111111', bg: '#17706f', s: { speed: 6, accel: 7, spin: 8, susp: 5, pop: 8 } },
  { id: 'canyon',brand: 'Canyon',      model: 'Torque',  type: 'dh',  cls: 'Фрирайд',      price: 1400, color: '#3f8f7f', accent: '#f4d35e', bg: '#ee6f57', s: { speed: 7, accel: 6, spin: 7, susp: 7, pop: 7 } },
  { id: 'yt',    brand: 'YT',          model: 'Tues',    type: 'dh',  cls: 'Даунхилл',     price: 2000, color: '#24272b', accent: '#7ad8e8', bg: '#35b2c6', s: { speed: 8, accel: 6, spin: 7, susp: 9, pop: 6 } },
  { id: 'trek',  brand: 'Trek',        model: 'Session', type: 'dh',  cls: 'Даунхилл',     price: 2700, color: '#c81d2b', accent: '#ffffff', bg: '#7d8c90', s: { speed: 9, accel: 7, spin: 6, susp: 9, pop: 7 } },
  { id: 'sc',    brand: 'Santa Cruz',  model: 'V10',     type: 'dh',  cls: 'Даунхилл',     price: 3500, color: '#f2b51d', accent: '#1c3f94', bg: '#1b52a4', s: { speed: 10, accel: 8, spin: 7, susp: 10, pop: 7 } },
];
// В каждом слоте одна активная деталь: это выбор стиля, а не «лучше/хуже».
const SLOTS = [
  { id: 'drive', name: 'Трансмиссия', parts: [
    { id: 'shimano', brand: 'Shimano', price: 250, text: 'Скорость +2', add: { speed: 2 } },
    { id: 'sram', brand: 'SRAM', price: 250, text: 'Разгон +2', add: { accel: 2 } }] },
  { id: 'tyre', name: 'Резина', parts: [
    { id: 'maxxis', brand: 'Maxxis', price: 300, text: 'Прощает кривые приземления', angle: .16 },
    { id: 'conti', brand: 'Continental', price: 300, text: 'Скорость +1, разгон +1', add: { speed: 1, accel: 1 } }] },
  { id: 'cockpit', name: 'Руль и грипсы', parts: [
    { id: 'renthal', brand: 'Renthal', price: 350, text: 'Вращение +2', add: { spin: 2 } },
    { id: 'odi', brand: 'ODI', price: 350, text: 'Прыжок +2', add: { pop: 2 } }] },
  { id: 'gear', name: 'Экипировка', parts: [
    { id: 'tld', brand: 'Troy Lee Designs', price: 450, text: 'Ещё одна попытка', life: 1 },
    { id: 'fox', brand: 'Fox Racing', price: 450, text: 'Держит жёсткие удары, +3', add: { susp: 3 } }] },
];
const STATS = { speed: 'Скорость', accel: 'Разгон', spin: 'Вращение', susp: 'Подвеска', pop: 'Прыжок' };
const TRICKS = {
  bar:  { name: 'Барспин', dur: .5, pts: 250 },
  whip: { name: 'Тейлвип', dur: .68, pts: 400 },
  sup:  { name: 'Супермен', hold: true, pts: 450 },
  noh:  { name: 'Без рук', hold: true, pts: 300 },
};
const TRACKS = [
  { id: 'forest', name: 'Туманный лес', text: 'Столы, волны и мягкие приземления', seed: 7, parts: 22, mix: ['table','roll','table','drop','table','roll'], medals: [6000, 18000, 40000] },
  { id: 'canyon', name: 'Красный каньон', text: 'Провалы и большие дропы', seed: 21, parts: 26, mix: ['gap','drop','table','gap','roll','drop'], medals: [10000, 35000, 80000] },
  { id: 'city', name: 'Ночной док', text: 'Плотный ритм, трамплин за трамплином', seed: 40, parts: 32, mix: ['table','table','gap','table','roll','gap'], medals: [16000, 50000, 120000] },
];
