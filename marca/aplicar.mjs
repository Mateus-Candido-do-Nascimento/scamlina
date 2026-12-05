// Aplica o ícone de marca/scanm-icone.svg no verificador (topo, explicação, rodapé e favicon).
//   node marca/aplicar.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const ico = readFileSync(new URL('./scanm-icone.svg', import.meta.url), 'utf8').replace(/\n/g, '');
const inner = ico.slice(ico.indexOf('>') + 1, ico.lastIndexOf('</svg>'));
const comPrefixo = (p) => inner.replace(/id="i/g, `id="${p}`).replace(/url\(#i/g, `url(#${p}`);
const f = new URL('../verificador/index.html', import.meta.url);
let h = readFileSync(f, 'utf8'), n = 0;
h = h.replace(/<svg class="logo" viewBox="0 0 (?:64 64|512 512)" aria-hidden="true">[\s\S]*?<\/svg>(?=<span class="wm">|<p>|ScamLina ·|';)/g,
  () => `<svg class="logo" viewBox="0 0 512 512" aria-hidden="true">${comPrefixo('lg' + n++)}</svg>`);
const fav = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${comPrefixo('fv')}</svg>`);
h = h.replace(/<link rel="icon" href="[^"]*">/, `<link rel="icon" href="${fav}">`);
writeFileSync(f, h);
console.log('logos trocados:', n);
