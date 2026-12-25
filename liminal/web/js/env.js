import * as THREE from 'three';
import { MTEX } from './pack.js';
// Телефон или нет: от этого зависят текстуры, качество и управление. ?mob в адресе включает телефонный режим на компьютере.
export const MOB = matchMedia('(pointer:coarse)').matches || /[?&]mob\b/.test(location.search);
const tl = new THREE.TextureLoader(); let pk = null;
// Картинка по имени: на компьютере обычный файл, на телефоне кусок общего пакета
export async function texture(path) {
  const r = MOB && MTEX[path]; if (!r) return tl.loadAsync('assets/' + path);
  pk ||= fetch('assets/m.bin').then(a => a.arrayBuffer()); const im = await createImageBitmap(new Blob([new Uint8Array(await pk, r[0], r[1])], { type: 'image/webp' })), c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); im.close?.(); return new THREE.CanvasTexture(c);
}
