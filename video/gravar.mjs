// Grava o vídeo pitch do ScamLina dirigindo o próprio site num navegador real (Edge via Playwright),
// com narração em pt-BR (voz do Windows), legendas e cursor visível. Junta tudo com ffmpeg.
//   npm run video        (precisa de playwright-core e ffmpeg-static instalados)
import { chromium } from 'playwright-core';
import ffmpeg from 'ffmpeg-static';
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const TMP = join(AQUI, '.tmp');
rmSync(TMP, { recursive: true, force: true }); mkdirSync(join(TMP, 'voz'), { recursive: true });
const SITE = pathToFileURL(join(AQUI, '..', 'verificador', 'index.html')).href;
const LAB = pathToFileURL(join(AQUI, 'laboratorio.html')).href;
const ICONE = readFileSync(join(AQUI, '..', 'marca', 'scanm-icone.svg'), 'utf8');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- página do laboratório: saída real do pytest ----------
const linhas = readFileSync(join(AQUI, 'pytest-saida.txt'), 'utf8').trim().split('\n');
writeFileSync(join(AQUI, 'laboratorio.html'), `<!doctype html><meta charset="utf-8"><title>Laboratório</title>
<link href="https://fonts.googleapis.com/css2?family=Exo+2:wght@700&family=Inter:wght@400;600&display=swap" rel="stylesheet">
<style>body{margin:0;background:#1c1815;color:#f2efe7;font:15px Inter,sans-serif;padding:34px 48px}h1{font:700 30px "Exo 2";margin:0 0 4px}p{color:#c0b8ab;margin:0 0 18px}
.t{background:#120f0d;border:1px solid #3c352d;border-radius:14px;padding:18px 22px;font:13px/1.65 "Cascadia Mono",Consolas,monospace;height:470px;overflow:hidden}
.l{opacity:0;transition:opacity .25s}.l.v{opacity:1}.ok{color:#a6c6af}.vul{color:#e0c785}.seg{color:#a6c6af}.fim{color:#a6c6af;font-weight:700}.cmd{color:#cfaf85}</style>
<h1>Laboratório: modo vulnerável × modo seguro</h1><p>Painel fictício em Flask + contrato Solidity. Cada ataque precisa funcionar no vulnerável e falhar no seguro.</p>
<div class="t" id="t"><div class="l v cmd">$ pytest laboratorio/tests -v</div>${linhas.map((l) => `<div class="l">${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/\[vulneravel\]/, '<span class="vul">[vulneravel]</span>').replace(/\[seguro\]/, '<span class="seg">[seguro]</span>')
  .replace(/PASSED/, '<span class="ok">PASSED</span>').replace(/(=+ .*passed.* =+)/, '<span class="fim">$1</span>')}</div>`).join('')}</div>
<script>let i=0;const ls=[...document.querySelectorAll('.l')];setInterval(()=>{if(i<ls.length){ls[i++].classList.add('v');const t=document.getElementById('t');t.scrollTop=t.scrollHeight}},330)</script>`);

// ---------- roteiro ----------
const CENAS = [
  { id: '00-capa', legenda: 'Golpista: “sou seu assessor, mudei de número, faz um Pix”. Como saber se é mesmo da Glina?',
    fala: 'Você recebe uma mensagem: sou seu assessor da Glina, mudei de número, faz um Pix. Como saber se é verdade? Este é o ScamLina, do desafio dez do Hacklab Glina.',
    acao: async (p) => { await capa(p, 'Não caia no golpe nem deixe invadir', 'Hacklab Glina 2026 · Desafio 10'); } },
  { id: '01-link', legenda: 'Cole o que recebeu. “gl1na.tech” troca o i pelo número 1: perigo.',
    fala: 'Cole qualquer coisa que recebeu. Este link troca o i pelo número um. O ScamLina compara com o registro oficial, assinado pela empresa, e marca perigo.',
    acao: async (p) => { await tirarCapa(p); await p.fill('#entrada', ''); await clicar(p, '#entrada'); await p.type('#entrada', 'https://gl1na.tech/login', { delay: 70 }); await clicar(p, '#conferir'); } },
  { id: '02-codigo', legenda: 'Código verdadeiro: OFICIAL. Mensagem do falso assessor: PERIGO, com a explicação em português.',
    fala: 'Um código de comunicado verdadeiro aparece como oficial. Já a mensagem do falso assessor, com troca de número, Pix para pessoa física e rentabilidade garantida, é perigo. E a explicação vem em português simples.',
    acao: async (p) => { await clicar(p, '#exemplos .chip:nth-child(3)'); await espera(4500); await clicar(p, '#exemplos .chip:nth-child(6)'); await espera(2500); await rolar(p, '#resultado .lina', 'center'); } },
  { id: '03-assinar', legenda: 'Antes de assinar: autorização ILIMITADA para um endereço desconhecido. Não assine.',
    fala: 'Antes de assinar, o ScamLina traduz a transação. Aqui, uma autorização ilimitada para um endereço desconhecido: ele poderia levar todo o saldo depois. Eu não assinaria.',
    acao: async (p) => { await rolar(p, 'body', 'start'); await clicar(p, 'nav a[href="#assinar"]'); await espera(800);
      const v = await p.$eval('#txex', (s) => [...s.options].find((o) => /ilimitada a desconhecido/i.test(o.text)).value);
      await clicar(p, '#txex'); await p.selectOption('#txex', v); await espera(1800); await rolar(p, '#txres table', 'center'); } },
  { id: '04-explorador', legenda: 'Uma EVM de verdade no navegador, executando o contrato Solidity CotaGLN. Cada transação vira um bloco.',
    fala: 'Agora, a blockchain. Uma máquina virtual Ethereum de verdade roda dentro do navegador, executando o contrato Solidity CotaGLN. Cada ação vira uma transação, e cada transação, um bloco encadeado ao anterior.',
    acao: async (p) => { await rolar(p, 'body', 'start'); await clicar(p, 'nav a[href="#explorador"]'); await espera(1500); await rolar(p, '#kpis', 'center'); } },
  { id: '05-ataque', legenda: 'Painel invadido manda emitir 20.000 cotas: o contrato recusa. Atacante também é barrado.',
    fala: 'Imagine que invadiram o painel e mandaram emitir vinte mil cotas. O contrato recusa: valor fora do limite. Um atacante tentando emitir para si mesmo também é barrado. As tentativas ficam registradas na cadeia, em vermelho.',
    acao: async (p) => { await rolar(p, '#ataques', 'center'); await clicar(p, '#ataques [data-a="limite"]'); await espera(4200); await clicar(p, '#ataques [data-a="atacante"]'); await espera(3000); await rolar(p, 'body', 'start'); } },
  { id: '06-quantico', legenda: 'Pós-quântico: o registro já tem dupla assinatura, ECDSA + ML-DSA-65 (FIPS 204).',
    fala: 'E fomos além. Computadores quânticos vão quebrar a assinatura usada hoje pelas carteiras. A Hyperliquid anunciou que só vai propor a troca em 2027. O ScamLina já assina o registro oficial duas vezes: com a assinatura clássica e com M L D S A sessenta e cinco, o padrão pós-quântico do NIST.',
    acao: async (p) => { await rolar(p, '#quantico', 'start'); await espera(5000); await rolar(p, '#tabexpostas', 'center'); } },
  { id: '07-adulterado', legenda: 'Registro adulterado: as duas assinaturas falham e o hash não bate com a blockchain.',
    fala: 'Se alguém adulterar o registro oficial, as duas assinaturas falham, o hash deixa de bater com o bloco ancorado, e o ScamLina se recusa a responder.',
    acao: async (p) => { await rolar(p, 'body', 'start'); await clicar(p, 'nav a[href="#registro"]'); await espera(900); await rolar(p, '#adulterar', 'center'); await clicar(p, '#adulterar'); await espera(1200); await rolar(p, 'body', 'start'); await espera(3500); await p.click('#restaurar'); } },
  { id: '08-testes', legenda: '35/36 acertos · 21/21 golpes detectados · 0 falsos positivos.',
    fala: 'Medimos tudo: trinta e cinco de trinta e seis acertos, vinte e um de vinte e um golpes detectados, e zero falsos positivos.',
    acao: async (p) => { await clicar(p, 'nav a[href="#testes"]'); await espera(900); await rolar(p, '#metricas', 'center'); } },
  { id: '09-lab', legenda: 'Laboratório: SQL injection, XSS, IDOR, upload malicioso, força bruta. 33 testes, ataque passa no vulnerável e falha no seguro.',
    fala: 'Do lado da empresa, um laboratório com modo vulnerável e modo seguro: injeção de SQL, XSS, acesso a dados de outro investidor, upload malicioso e força bruta. Trinta e três testes provam que cada ataque funciona no vulnerável e falha no seguro.',
    acao: async (p) => { await p.goto(LAB); await prepararPagina(p); } },
  { id: '10-protocolo', legenda: 'Golpe em andamento: detectar, revogar no registro assinado, conter, comunicar, cuidar das vítimas.',
    fala: 'E se o golpe já começou, o protocolo dos primeiros trinta minutos: detectar, revogar no registro assinado, conter, comunicar e cuidar das vítimas.',
    acao: async (p) => { await p.goto(SITE + '#protocolo'); await prepararPagina(p); await espera(2500); await rolar(p, '.tempo', 'center'); } },
  { id: '11-fim', legenda: 'Confira antes de agir. Entenda antes de assinar. Prove que fechou as portas.',
    fala: 'ScamLina: confira antes de agir, entenda antes de assinar, e prove que fechou as portas.',
    acao: async (p) => { await capa(p, 'Confira antes de agir. Entenda antes de assinar.', 'mateus-candido-do-nascimento.github.io/scamlina'); } },
];

// ---------- narração ----------
writeFileSync(join(TMP, 'falas.json'), JSON.stringify(CENAS.map(({ id, fala }) => ({ id, fala }))));
console.log('narrando…');
execFileSync('powershell', ['-NoProfile', '-File', join(AQUI, 'narrar.ps1'), join(TMP, 'falas.json'), join(TMP, 'voz')], { stdio: 'inherit' });
const duracao = (f) => { // percorre os chunks do WAV até achar "data"
  const b = readFileSync(f); const taxa = b.readUInt32LE(28); let o = 12;
  while (o < b.length - 8) { const id = b.toString('ascii', o, o + 4), tam = b.readUInt32LE(o + 4); if (id === 'data') return Math.round(1000 * Math.min(tam, b.length - o - 8) / taxa); o += 8 + tam + (tam % 2); }
  return Math.round(1000 * (b.length - 44) / taxa);
};
for (const c of CENAS) c.ms = duracao(join(TMP, 'voz', c.id + '.wav'));
console.log('falas:', CENAS.map((c) => (c.ms / 1000).toFixed(1)).join(' '), 's');

// ---------- efeitos na página ----------
async function prepararPagina(p) {
  await p.addStyleTag({ content: `#leg{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:99;max-width:1080px;width:max-content;background:rgba(28,24,21,.9);color:#f4f2ed;font:600 21px/1.35 Inter,sans-serif;padding:12px 22px;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.25);text-align:center}
  #cur{position:fixed;z-index:100;width:22px;height:22px;border-radius:50%;border:3px solid #a0805a;background:rgba(160,128,90,.25);left:640px;top:360px;transform:translate(-50%,-50%);transition:left .55s cubic-bezier(.3,.7,.2,1),top .55s cubic-bezier(.3,.7,.2,1);pointer-events:none}
  #cur.click{animation:cl .35s}@keyframes cl{50%{transform:translate(-50%,-50%) scale(1.8);background:rgba(160,128,90,.55)}}
  #capa{position:fixed;inset:0;z-index:98;background:radial-gradient(circle at 50% 40%,#3a2f27,#16120f);display:grid;place-content:center;justify-items:center;text-align:center;color:#f4f2ed;gap:12px;transition:opacity .6s}
  #capa svg{width:150px;height:150px}#capa h1{font:700 52px "Exo 2",sans-serif;margin:8px 0 0}#capa h1 b{color:#cfaf85}#capa h2{font:600 26px Inter,sans-serif;margin:0;color:#e6d8c6}#capa p{font:16px Inter;color:#c0b8ab;margin:0}` });
  await p.evaluate(() => { for (const id of ['leg', 'cur']) if (!document.getElementById(id)) { const d = document.createElement('div'); d.id = id; document.body.append(d); } });
}
const legenda = (p, t) => p.evaluate((t) => { document.getElementById('leg').textContent = t; }, t);
async function capa(p, titulo, sub) {
  await p.evaluate(([svg, titulo, sub]) => { let c = document.getElementById('capa'); if (!c) { c = document.createElement('div'); c.id = 'capa'; document.body.append(c); }
    c.style.opacity = 1; c.innerHTML = svg + '<h1>Scam<b>Lina</b></h1><h2>' + titulo + '</h2><p>' + sub + '</p>'; }, [ICONE, titulo, sub]);
}
const tirarCapa = (p) => p.evaluate(() => { const c = document.getElementById('capa'); if (c) { c.style.opacity = 0; setTimeout(() => c.remove(), 650); } });
async function clicar(p, sel) {
  const el = await p.waitForSelector(sel, { state: 'visible' });
  await el.scrollIntoViewIfNeeded();
  const b = await el.boundingBox();
  await p.evaluate(([x, y]) => { const c = document.getElementById('cur'); c.style.left = x + 'px'; c.style.top = y + 'px'; }, [b.x + b.width / 2, b.y + b.height / 2]);
  await espera(650);
  await p.evaluate(() => { const c = document.getElementById('cur'); c.classList.remove('click'); void c.offsetWidth; c.classList.add('click'); });
  await el.click();
}
const rolar = (p, sel, bloco) => p.evaluate(([s, b]) => document.querySelector(s).scrollIntoView({ behavior: 'smooth', block: b }), [sel, bloco]).then(() => espera(900));

// ---------- gravação ----------
console.log('narração ok, abrindo o Edge…');
const nav = await chromium.launch({ channel: 'msedge' });
console.log('Edge aberto');
const ctx = await nav.newContext({ viewport: { width: 1280, height: 720 }, colorScheme: 'light', locale: 'pt-BR' });
const pg = await ctx.newPage();
pg.setDefaultTimeout(20000);
// Captura da tela pelo DevTools (screencast): cada quadro novo é salvo com o horário em que apareceu.
await pg.goto(SITE);
console.log('site carregado');
await prepararPagina(pg);
await pg.waitForFunction(() => /ao vivo/.test(document.getElementById('evmstatus')?.textContent || ''), null, { timeout: 30000 });
await capa(pg, 'Não caia no golpe nem deixe invadir', 'Hacklab Glina 2026 · Desafio 10');
await espera(800);
console.log('EVM pronta, gravando');
mkdirSync(join(TMP, 'q'));
const cdp = await ctx.newCDPSession(pg);
const quadros = []; let t0 = 0;
cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
  const arq = join(TMP, 'q', String(quadros.length).padStart(6, '0') + '.jpg');
  writeFileSync(arq, Buffer.from(data, 'base64')); quadros.push({ arq, t: Date.now() - t0 });
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
t0 = Date.now();
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 90, maxWidth: 1280, maxHeight: 720, everyNthFrame: 1 });
// um sinal invisível que muda a cada 100 ms garante quadros mesmo com a tela parada
await pg.evaluate(() => { const d = document.createElement('i'); d.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:.01;z-index:101'; document.body.append(d); setInterval(() => { d.style.background = d.style.background ? '' : '#000'; }, 100); });
await espera(300);
for (const c of CENAS) {
  c.inicio = Date.now() - t0;
  if (c.id === '09-lab' || c.id === '10-protocolo') { await c.acao(pg); c.inicio = Date.now() - t0; await legenda(pg, c.legenda); }
  else { await legenda(pg, c.legenda); }
  const fim = c.inicio + c.ms + 900;
  if (c.id !== '09-lab' && c.id !== '10-protocolo') await c.acao(pg);
  const falta = fim - (Date.now() - t0); if (falta > 0) await espera(falta);
  console.log(c.id, 'início', (c.inicio / 1000).toFixed(1), 's, fala', (c.ms / 1000).toFixed(1), 's');
}
await espera(1500);
const total = Date.now() - t0;
await cdp.send('Page.stopScreencast').catch(() => {});
await ctx.close(); await nav.close();
console.log(quadros.length, 'quadros capturados');
const caminho = (a) => a.split('\\').join('/');
const lista = quadros.map((q, i) => `file '${caminho(q.arq)}'\nduration ${(((quadros[i + 1]?.t ?? total) - q.t) / 1000).toFixed(3)}`).join('\n') +
  `\nfile '${caminho(quadros.at(-1).arq)}'\n`;
writeFileSync(join(TMP, 'quadros.txt'), lista);
const webm = join(TMP, 'tela.mp4');
execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(TMP, 'quadros.txt'), '-vf', 'scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=0xf4f2ed,fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', webm], { stdio: ['ignore', 'ignore', 'inherit'] });

// ---------- montagem ----------
const saida = join(AQUI, 'scamlina-pitch.mp4');
const args = ['-y', '-i', webm];
CENAS.forEach((c) => args.push('-i', join(TMP, 'voz', c.id + '.wav')));
const filtros = CENAS.map((c, i) => `[${i + 1}:a]aresample=48000,adelay=${c.inicio}|${c.inicio}[a${i}]`).join(';') +
  ';' + CENAS.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${CENAS.length}:normalize=0,apad[voz]`;
args.push('-filter_complex', filtros, '-map', '0:v', '-map', '[voz]', '-t', String(total / 1000),
  '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', saida);
execFileSync(ffmpeg, args, { stdio: ['ignore', 'ignore', 'inherit'] });
console.log('vídeo pronto:', saida, (total / 1000).toFixed(1) + ' s');
