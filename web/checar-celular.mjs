// Confere o site em tela de celular (390 px): mede se algo vaza para fora da tela e tira prints de cada aba.
//   node web/checar-celular.mjs file:///.../verificador/index.html <pasta_dos_prints>
import { chromium } from 'playwright-core';
const nav = await chromium.launch({ channel: 'msedge' });
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pg = await ctx.newPage();
for (const v of ['verificar', 'assinar', 'quantico', 'explorador', 'resultados', 'protocolo', 'registro']) {
  await pg.goto(process.argv[2] + '#' + v); await pg.waitForTimeout(2500);
  const r = await pg.evaluate(() => {
    const W = document.documentElement.clientWidth, largos = [];
    for (const el of document.querySelectorAll('body *')) { const b = el.getBoundingClientRect(); if (b.width && b.right > W + 1 && el.offsetParent !== null) largos.push(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '') + ' →' + Math.round(b.right)); }
    return { W, scroll: document.documentElement.scrollWidth, largos: largos.slice(0, 8) };
  });
  console.log(v, JSON.stringify(r));
  await pg.screenshot({ path: process.argv[3] + '/mv-' + v + '.png', fullPage: true });
}
await nav.close();
