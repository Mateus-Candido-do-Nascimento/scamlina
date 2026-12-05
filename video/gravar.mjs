// Grava o vídeo pitch do ScamLina dirigindo o próprio site num navegador real (Edge via Playwright).
// Sem narração: só legendas. A página é renderizada em 960×540 com escala 1,33 (sai em 1280×720),
// para o texto ficar legível no player e no celular. Cada cena tem duração fixa e curta.
//   npm run video        (precisa de playwright-core e ffmpeg-static instalados)
import { chromium } from 'playwright-core';
import ffmpeg from 'ffmpeg-static';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const TMP = join(AQUI, '.tmp');
rmSync(TMP, { recursive: true, force: true }); mkdirSync(join(TMP, 'q'), { recursive: true });
const SITE = pathToFileURL(join(AQUI, '..', 'verificador', 'index.html')).href;
const LAB = pathToFileURL(join(AQUI, 'laboratorio.html')).href;
const MARCA = readFileSync(join(AQUI, '..', 'marca', 'scanm-marca-escura.svg'), 'utf8').split(String.fromCharCode(10)).join('');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- página do laboratório: saída real do pytest ----------
const linhas = readFileSync(join(AQUI, 'pytest-saida.txt'), 'utf8').trim().split('\n');
writeFileSync(join(AQUI, 'laboratorio.html'), `<!doctype html><meta charset="utf-8"><title>Laboratório</title>
<link href="https://fonts.googleapis.com/css2?family=Exo+2:wght@700&family=Inter:wght@400;600&display=swap" rel="stylesheet">
<style>body{margin:0;background:#241f1b;color:#f2efe7;font:15px Inter,sans-serif;padding:26px 34px}h1{font:700 30px "Exo 2";margin:0 0 4px}p{color:#c0b8ab;margin:0 0 14px}
.t{background:#16120f;border:1px solid #3c352d;border-radius:14px;padding:14px 18px;font:12px/1.6 "Cascadia Mono",Consolas,monospace;height:236px;overflow:hidden}
.l{opacity:0;transition:opacity .2s}.l.v{opacity:1}.ok{color:#5fd39a}.vul{color:#f5c04e}.seg{color:#5fd39a}.cmd{color:#cfaf85}
.fim{display:flex;gap:14px;align-items:center;margin-top:16px;opacity:0;transition:opacity .4s}.fim.v{opacity:1}.fim b{font:700 44px "Exo 2";color:#5fd39a;white-space:nowrap}.fim span{font-size:17px;color:#f2efe7}</style>
<h1>Laboratório: vulnerável × seguro</h1><p>Painel fictício em Flask + contrato Solidity. Cada ataque precisa funcionar no vulnerável e falhar no seguro.</p>
<div class="t" id="t"><div class="l v cmd">$ pytest laboratorio/tests -v</div>${linhas.map((l) => `<div class="l">${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/\[vulneravel\]/, '<span class="vul">[vulneravel]</span>').replace(/\[seguro\]/, '<span class="seg">[seguro]</span>')
  .replace(/PASSED/, '<span class="ok">PASSED</span>')}</div>`).join('')}</div>
<div class="fim" id="fim"><b>33 passed</b><span>7 ataques reais · 0 passam no modo seguro · o contrato barra o que o painel deixou passar</span></div>
<script>let i=0;const ls=[...document.querySelectorAll('.l')];const it=setInterval(()=>{if(i<ls.length){ls[i++].classList.add('v');const t=document.getElementById('t');t.scrollTop=t.scrollHeight}else{clearInterval(it);document.getElementById('fim').classList.add('v')}},110)</script>`);

// ---------- efeitos na página ----------
async function prepararPagina(p) {
  await p.addStyleTag({ content: `#leg{position:fixed;left:0;right:0;bottom:0;z-index:99;background:rgba(18,15,12,.94);border-top:2px solid #cfaf85;color:#fff;font:600 19px/1.35 Inter,sans-serif;padding:12px 40px 14px;text-align:center;transition:opacity .25s}
  #leg:empty{opacity:0}.topbar{position:static!important}#cur{opacity:0}#cur.on{opacity:1}#leg b{color:#f5c04e;font-weight:700}
  #cur{position:fixed;z-index:100;width:24px;height:24px;border-radius:50%;border:3px solid #f5c04e;background:rgba(245,192,78,.25);left:480px;top:270px;transform:translate(-50%,-50%);transition:left .5s cubic-bezier(.3,.7,.2,1),top .5s cubic-bezier(.3,.7,.2,1);pointer-events:none;box-shadow:0 0 0 4px rgba(0,0,0,.25)}
  #cur.click{animation:cl .45s}@keyframes cl{40%{transform:translate(-50%,-50%) scale(2.1);background:rgba(245,192,78,.6)}}
  #capa{position:fixed;inset:0;z-index:98;background:radial-gradient(circle at 50% 35%,#3a2f27,#16120f);display:grid;place-content:center;justify-items:center;text-align:center;color:#f4f2ed;gap:14px;transition:opacity .5s;padding:30px}
  #capa svg{width:420px;height:auto}#capa h1{font:700 44px/1.1 "Exo 2",sans-serif;margin:0}#capa h2{font:600 22px Inter,sans-serif;margin:0;color:#e6d8c6}#capa p{font:15px Inter;color:#c0b8ab;margin:0}
  .zap{width:520px;text-align:left;background:#1f1a16;border:1px solid #3c352d;border-radius:20px;padding:16px 18px;box-shadow:0 20px 50px rgba(0,0,0,.45)}
  .zap .de{display:flex;gap:10px;align-items:center;font:600 14px Inter;color:#c0b8ab;margin-bottom:10px}.zap .de i{width:34px;height:34px;border-radius:50%;background:#4a4238;display:grid;place-items:center;font-style:normal}
  .zap .bolha{background:#2f3a31;color:#f2efe7;border-radius:4px 16px 16px 16px;padding:12px 14px;font:17px/1.45 Inter}.zap .bolha small{display:block;text-align:right;color:#a6c6af;font-size:12px;margin-top:4px}
  .zap .bolha{animation:chega .6s cubic-bezier(.2,.8,.2,1)}@keyframes chega{from{opacity:0;transform:translateY(16px)}}` });
  await p.evaluate(() => { for (const id of ['leg', 'cur']) if (!document.getElementById(id)) { const d = document.createElement('div'); d.id = id; document.body.append(d); } });
}
const legenda = (p, t) => p.evaluate((t) => { document.getElementById('leg').innerHTML = t; }, t);
const capa = (p, html) => p.evaluate((html) => { let c = document.getElementById('capa'); if (!c) { c = document.createElement('div'); c.id = 'capa'; document.body.append(c); }
  c.style.opacity = 1; c.innerHTML = html; const u = document.getElementById('cur'); if (u) u.classList.remove('on'); }, html);
const tirarCapa = (p) => p.evaluate(() => { const c = document.getElementById('capa'); if (c) { c.style.opacity = 0; setTimeout(() => c.remove(), 550); } });
async function clicar(p, sel) {
  const el = await p.waitForSelector(sel, { state: 'visible' });
  await el.scrollIntoViewIfNeeded();
  const b = await el.boundingBox();
  await p.evaluate(([x, y]) => { const c = document.getElementById('cur'); c.classList.add('on'); c.style.left = x + 'px'; c.style.top = y + 'px'; }, [b.x + b.width / 2, b.y + b.height / 2]);
  await espera(600);
  await p.evaluate(() => { const c = document.getElementById('cur'); c.classList.remove('click'); void c.offsetWidth; c.classList.add('click'); });
  await el.click();
}
// rola até o elemento; 'topo' deixa o elemento logo abaixo do topo, acima da faixa de legenda
const rolar = (p, sel, onde = 'center') => p.evaluate(([s, o]) => {
  const el = document.querySelector(s); if (!el) return; const r = el.getBoundingClientRect();
  const y = o === 'topo' ? scrollY + r.top - 16 : scrollY + r.top - (innerHeight - 70 - r.height) / 2;
  scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
}, [sel, onde]).then(() => espera(800));
const aba = async (p, h) => { await rolar(p, '.abas', 'center'); await clicar(p, `.abas a[href="#${h}"]`); await espera(1200); };

const GOLPE = 'Oi, aqui é o Rafael, seu assessor da Glina. Mudei de número. Para garantir a cota de hoje faça um Pix para a chave CPF 123.456.789-00, rentabilidade garantida de 3% ao mês.';

// ---------- roteiro (ms = duração da cena) ----------
const CENAS = [
  { id: '00-gancho', ms: 6000, legenda: 'Chegou no seu celular. <b>É golpe?</b>',
    acao: async (p) => { await capa(p, `<div class="zap"><div class="de"><i>?</i>Número desconhecido · “Rafael, assessor Glina”</div><div class="bolha">${GOLPE}<small>09:41</small></div></div><h1>Isso é mesmo da Glina?</h1>`); } },
  { id: '01-golpe', ms: 9000, legenda: 'Cole a mensagem no ScamLina: <b>PERIGO</b>. Pix para pessoa física e ganho garantido.',
    acao: async (p) => { await tirarCapa(p); await espera(1500); await rolar(p, '#v-verificar .grade', 'topo'); await p.fill('#entrada', ''); await clicar(p, '#entrada'); await p.fill('#entrada', GOLPE); await espera(400); await clicar(p, '#conferir'); } },
  { id: '02-link', ms: 8000, legenda: '“gl<b>1</b>na.tech” troca o i pelo número 1. O registro oficial não reconhece.',
    acao: async (p) => { await p.fill('#entrada', ''); await clicar(p, '#entrada'); await p.type('#entrada', 'https://gl1na.tech/login', { delay: 55 }); await clicar(p, '#conferir'); } },
  { id: '03-oficial', ms: 6000, legenda: 'Código de um comunicado verdadeiro: <b>OFICIAL</b>, conferido no registro assinado.',
    acao: async (p) => { await clicar(p, '#exemplos .chip:nth-of-type(3)'); } },
  { id: '04-assinar', ms: 10000, legenda: 'Antes de assinar: autorização <b>ILIMITADA</b> para um endereço desconhecido. Não assine.',
    prep: (p) => aba(p, 'assinar'), acao: async (p) => {
      const v = await p.$eval('#txex', (s) => [...s.options].find((o) => /ilimitada a desconhecido/i.test(o.text)).value);
      await clicar(p, '#txex'); await p.selectOption('#txex', v); await espera(900); await rolar(p, '#txres', 'topo'); await espera(3800); await rolar(p, '#txres .motivos', 'center'); } },
  { id: '05-momento', ms: 9000, legenda: 'Dez/2026: a Hyperliquid propõe trocar o ECDSA por assinatura pós-quântica. <b>O golpe do futuro é falsificar a assinatura oficial.</b>',
    prep: (p) => aba(p, 'quantico'), acao: async (p) => { await espera(2600); await rolar(p, '#v-quantico .tempo', 'center'); } },
  { id: '06-simulacao', ms: 12000, legenda: 'ECDSA quebrada: o verificador comum diz <b>OFICIAL</b> para o golpista. O ScamLina confere a ML-DSA-65 e <b>recusa</b>.',
    acao: async (p) => { await rolar(p, '#qsim', 'center'); await clicar(p, '#qsim'); await espera(1200); await rolar(p, '#qres', 'topo'); await espera(4500); await rolar(p, '#qres .grade', 'center'); } },
  { id: '07-contrato', ms: 10000, legenda: 'Contrato Solidity numa EVM no navegador. Painel invadido manda emitir 20.000 cotas: <b>o contrato recusa</b>.',
    prep: async (p) => { await aba(p, 'explorador'); await rolar(p, '#ataques', 'topo'); }, acao: async (p) => { await clicar(p, '#ataques [data-a="limite"]'); await espera(1500); await rolar(p, '#txresultado', 'topo'); } },
  { id: '08-numeros', ms: 6500, legenda: '<b>35/36</b> acertos · <b>21/21</b> golpes detectados · <b>0</b> falsos positivos.',
    prep: async (p) => { await rolar(p, '#resultados', 'topo'); await espera(400); }, acao: async () => {} },
  { id: '09-lab', ms: 7500, legenda: 'Do lado da empresa: cada ataque funciona no modo vulnerável e é <b>bloqueado no seguro</b>.',
    prep: async (p) => { await p.goto(LAB); await prepararPagina(p); await pulso(); }, acao: async () => {} },
  { id: '10-fim', ms: 6000, legenda: '',
    acao: async (p) => { await capa(p, `${MARCA}<h2>Confira antes de agir. Entenda antes de assinar.</h2><p>Pronto para a era pós-quântica · mateus-candido-do-nascimento.github.io/scamlina</p>`); } },
];

// ---------- gravação ----------
const nav = await chromium.launch({ channel: 'msedge' });
const ctx = await nav.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 4 / 3, colorScheme: 'dark', locale: 'pt-BR' });
const pg = await ctx.newPage();
pg.setDefaultTimeout(20000);
await pg.goto(SITE);
await prepararPagina(pg);
await pg.waitForFunction(() => /ao vivo/.test(document.getElementById('evmstatus')?.textContent || ''), null, { timeout: 30000 });
await capa(pg, '');
await espera(800);
console.log('EVM pronta, gravando');
// Captura pelo DevTools (screencast): cada quadro novo é salvo com o horário em que apareceu.
const cdp = await ctx.newCDPSession(pg);
const quadros = []; let t0 = 0;
cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
  const arq = join(TMP, 'q', String(quadros.length).padStart(6, '0') + '.jpg');
  writeFileSync(arq, Buffer.from(data, 'base64')); quadros.push({ arq, t: Date.now() - t0 });
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
t0 = Date.now();
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1280, maxHeight: 720, everyNthFrame: 1 });
// um sinal invisível que muda a cada 100 ms garante quadros mesmo com a tela parada
var pulso = (p = pg) => p.evaluate(() => { const d = document.createElement('i'); d.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:.01;z-index:101'; document.body.append(d); setInterval(() => { d.style.background = d.style.background ? '' : '#000'; }, 100); });
await pulso();
await espera(200);
for (const c of CENAS) {
  const inicio = Date.now() - t0;
  if (c.prep) await c.prep(pg);
  await legenda(pg, c.legenda); await c.acao(pg);
  const falta = inicio + c.ms - (Date.now() - t0); if (falta > 0) await espera(falta);
  console.log(c.id, (inicio / 1000).toFixed(1), 's →', ((Date.now() - t0) / 1000).toFixed(1), 's');
}
await espera(1200);
const total = Date.now() - t0;
await cdp.send('Page.stopScreencast').catch(() => {});
await ctx.close(); await nav.close();
console.log(quadros.length, 'quadros capturados');

// ---------- montagem ----------
const caminho = (a) => a.split('\\').join('/');
const lista = quadros.map((q, i) => `file '${caminho(q.arq)}'\nduration ${(((quadros[i + 1]?.t ?? total) - q.t) / 1000).toFixed(3)}`).join('\n') +
  `\nfile '${caminho(quadros.at(-1).arq)}'\n`;
writeFileSync(join(TMP, 'quadros.txt'), lista);
const saida = join(AQUI, 'scamlina-pitch.mp4');
execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(TMP, 'quadros.txt'),
  '-vf', 'scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=0x241f1b,fps=30,format=yuv420p',
  '-t', String(total / 1000), '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-an', '-movflags', '+faststart', saida], { stdio: ['ignore', 'ignore', 'inherit'] });
console.log('vídeo pronto:', saida, (total / 1000).toFixed(1) + ' s');
