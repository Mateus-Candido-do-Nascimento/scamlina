// Logo SCAN -> SCAM, versão pós-quântica.
// A lupa passa sobre o N e, ampliado, ele se revela um M (a verificação que descobre a fraude).
// Dentro da lente, uma grade de pontos: o reticulado (lattice) da criptografia pós-quântica ML-DSA,
// que assina o registro oficial. Em volta, uma órbita com um qubit: a ameaça que a assinatura já previne.
//   node marca/gerar.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const D = dirname(fileURLToPath(import.meta.url));
const CX = 560, CY = 160, R = 104, ZOOM = 1.14, W = 760;
const N = 'M508 240 V80 L612 240 V80';            // o N de SCAN
const M = 'M508 240 V80 L560 176 L612 80 V240';   // o M reaproveita as hastes do N

function reticulado(cor, opac) {
  let s = '';
  for (let y = CY - R; y <= CY + R; y += 18)
    for (let x = CX - R + ((y - CY + R) / 18 % 2 ? 9 : 0); x <= CX + R; x += 18)
      s += `<circle cx="${x}" cy="${y}" r="2.6"/>`;
  return `<g fill="${cor}" fill-opacity="${opac}">${s}</g>`;
}

function defs(p, t) {
  return `<defs>
<clipPath id="${p}dentro"><circle cx="${CX}" cy="${CY}" r="${R - 8}"/></clipPath>
<linearGradient id="${p}aro" gradientUnits="userSpaceOnUse" x1="${CX - R}" y1="${CY - R}" x2="${CX + R}" y2="${CY + R}"><stop offset="0" stop-color="${t.aro1}"/><stop offset="1" stop-color="${t.aro2}"/></linearGradient>
<linearGradient id="${p}m" gradientUnits="userSpaceOnUse" x1="508" y1="80" x2="612" y2="240"><stop offset="0" stop-color="${t.m1}"/><stop offset="1" stop-color="${t.m2}"/></linearGradient>
<radialGradient id="${p}vidro" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="${t.vidro1}"/><stop offset="1" stop-color="${t.vidro2}"/></radialGradient>
<filter id="${p}brilho" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>`;
}

// órbita: metade de trás antes da lente, metade da frente depois
function orbita(p, t, frente) {
  const rx = R + 40, ry = (R + 40) * 0.32;
  const arco = frente ? `M${CX - rx} ${CY} A${rx} ${ry} 0 0 0 ${CX + rx} ${CY}` : `M${CX - rx} ${CY} A${rx} ${ry} 0 0 1 ${CX + rx} ${CY}`;
  const qubit = frente ? `<circle cx="${CX + rx * 0.62}" cy="${CY + ry * 0.78}" r="10" fill="${t.qubit}" filter="url(#${p}brilho)"/><circle cx="${CX + rx * 0.62}" cy="${CY + ry * 0.78}" r="4" fill="#fff"/>` : '';
  return `<g transform="rotate(-24 ${CX} ${CY})"><path d="${arco}" fill="none" stroke="url(#${p}aro)" stroke-width="5" stroke-linecap="round" stroke-opacity="${frente ? 0.95 : 0.4}"/>${qubit}</g>`;
}

function lupa(p, t) {
  const z = `translate(${CX} ${CY}) scale(${ZOOM}) translate(-${CX} -${CY})`;
  return `${orbita(p, t, false)}
<path d="M638 238 L694 294" stroke="url(#${p}aro)" stroke-width="32" stroke-linecap="round"/>
<circle cx="${CX}" cy="${CY}" r="${R}" fill="url(#${p}vidro)"/>
<g clip-path="url(#${p}dentro)">
 ${reticulado(t.grade, t.gradeOp)}
 <g transform="${z}" fill="none" stroke-linejoin="round" stroke-linecap="round">
  <path d="${N}" stroke="${t.fantasma}" stroke-width="22"/>
  <path d="${M}" stroke="${t.m1}" stroke-width="30" stroke-opacity=".35" filter="url(#${p}brilho)"/>
  <path d="${M}" stroke="url(#${p}m)" stroke-width="22"/>
 </g>
</g>
<circle cx="${CX}" cy="${CY}" r="${R}" fill="none" stroke="url(#${p}aro)" stroke-width="14"/>
<path d="M490 120 A80 80 0 0 1 528 88" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="6" stroke-linecap="round"/>
${orbita(p, t, true)}`;
}

const CLARO = { fundo: '#f4f2ed', texto: '#241f1b', aro1: '#b8956a', aro2: '#be9983', vidro1: '#fffdf9', vidro2: '#ece6dc',
  m1: '#c0675b', m2: '#9e5047', fantasma: '#241f1b1c', grade: '#a0805a', gradeOp: 0.55, qubit: '#be9983' };
const ESCURO = { fundo: '#1c1815', texto: '#f2efe7', aro1: '#e0c39a', aro2: '#c99a87', vidro1: '#3a322b', vidro2: '#1f1a16',
  m1: '#f2b2a6', m2: '#e07f70', fantasma: '#f2efe722', grade: '#cfaf85', gradeOp: 0.5, qubit: '#f2b2a6' };

function logo(p, t, semFundo = false) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 320" width="${W}" height="320" role="img" aria-label="SCAN, SCAM">
${defs(p, t)}${semFundo ? '' : `<rect width="${W}" height="320" fill="${t.fundo}"/>`}
<g fill="none" stroke="${t.texto}" stroke-width="28" stroke-linejoin="round" stroke-linecap="round">
 <path d="M128 98 C120 82 104 80 86 80 C62 80 46 94 46 118 C46 142 64 150 88 158 C114 166 132 176 132 202 C132 226 114 240 88 240 C66 240 50 232 42 214"/>
 <path transform="translate(18 0)" d="M300 112 A80 80 0 1 0 300 208"/>
 <path transform="translate(20 0)" d="M322 240 L381 80 L440 240 M344 184 H418"/>
</g>
<g transform="translate(24 0)">${lupa(p, t)}</g>
</svg>`;
}

function icone(p = 'i') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="ScamLina">
${defs(p, ESCURO)}<radialGradient id="${p}fundo" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#3a2f27"/><stop offset="1" stop-color="#16120f"/></radialGradient>
<rect width="512" height="512" rx="116" fill="url(#${p}fundo)"/>
<g transform="translate(240 236) scale(1.42) translate(-${CX} -${CY})">${lupa(p, ESCURO)}</g></svg>`;
}

const claro = logo('c', CLARO), escuro = logo('e', ESCURO);
// sem fundo: o texto usa currentColor e se adapta ao tema claro/escuro do site
const marca = logo('tb', { ...CLARO, texto: 'currentColor' }, true).replace('viewBox="0 0 760 320" width="760" height="320"', 'viewBox="28 40 720 280"');
const marcaEscura = logo('ce', ESCURO, true).replace('viewBox="0 0 760 320" width="760" height="320"', 'viewBox="28 40 720 280"');
for (const [nome, svg] of [['scanm-claro', claro], ['scanm-escuro', escuro], ['scanm-icone', icone()], ['scanm-marca', marca], ['scanm-marca-escura', marcaEscura]])
  writeFileSync(join(D, nome + '.svg'), svg);
writeFileSync(join(D, 'previa.html'), `<!doctype html><style>body{margin:0;background:#eae6dc;width:${W}px}svg{display:block}.i{display:flex;gap:24px;padding:24px}.i svg{width:200px;height:200px}.i svg.p{width:48px;height:48px}</style>${claro}${escuro}<div class="i">${icone('x')}${icone('y').replace('<svg ', '<svg class="p" ')}</div>`);
console.log('logo gerado em', D);
