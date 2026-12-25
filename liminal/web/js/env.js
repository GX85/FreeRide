import * as THREE from 'three';
import { MTEX } from './pack.js';
// Телефон или нет: от этого зависят текстуры, качество и управление. ?mob в адресе включает телефонный режим на компьютере.
export const MOB = matchMedia('(pointer:coarse)').matches || /[?&]mob\b/.test(location.search);
const tl = new THREE.TextureLoader(); const sheets = [];
// Картинка по имени: на компьютере обычный файл, на телефоне вырезка из общего листа
export async function texture(path) {
  const r = MOB && MTEX[path]; if (!r) return tl.loadAsync('assets/' + path);
  const [k, x, y, w, h] = r, im = await (sheets[k] ||= new THREE.ImageLoader().loadAsync(`assets/m${k}.webp`)), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, x, y, w, h, 0, 0, w, h); return new THREE.CanvasTexture(c);
}
