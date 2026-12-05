// Testes da EVM no navegador: o mesmo bytecode do CotaGLN.sol, as mesmas regras.
//   node --test web/cadeia.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { CadeiaWeb, UNIDADE_COTA as U } from './scamlina-web.mjs';
const COTAGLN = createRequire(import.meta.url)('../verificador/cotagln_artefato.js');

const nova = () => new CadeiaWeb(COTAGLN).iniciar();

test('implanta, verifica investidores e emite como no laboratório', async () => {
  const c = await nova();
  assert.equal(c.blocos.length, 6);
  assert.equal(await c.ler('totalEmitido'), 525n * U / 10n);
  assert.equal(await c.ler('saldo', [c.contas.bruno]), 40n * U);
});
test('contrato recusa emissão acima do limite (ValorForaDoLimite)', async () => {
  const c = await nova();
  const tx = await c.enviar('emissor', 'emitir', [c.contas.ana, 20000n * U]);
  assert.equal(tx.status, 'falhou'); assert.equal(tx.erro.erro, 'ValorForaDoLimite');
});
test('contrato recusa emissor falso (SoEmissor) e investidor sem cadastro', async () => {
  const c = await nova();
  assert.equal((await c.enviar('atacante', 'emitir', [c.contas.atacante, U])).erro.erro, 'SoEmissor');
  assert.equal((await c.enviar('emissor', 'emitir', [c.contas.atacante, U])).erro.erro, 'InvestidorNaoVerificado');
});
test('limite diário e pausa', async () => {
  const c = await nova();
  for (let i = 0; i < 4; i++) assert.equal((await c.enviar('emissor', 'emitir', [c.contas.ana, 10000n * U])).status, 'sucesso');
  assert.equal((await c.enviar('emissor', 'emitir', [c.contas.ana, 10000n * U])).erro.erro, 'LimiteDiarioExcedido');
  await c.enviar('dono', 'pausar', [true]);
  assert.equal((await c.enviar('emissor', 'emitir', [c.contas.ana, U])).erro.erro, 'ContratoPausado');
});
test('ancora hash do registro, recusa versão antiga e emite eventos', async () => {
  const c = await nova();
  const h = '0x' + 'ab'.repeat(32);
  const tx = await c.enviar('dono', 'ancorarRegistro', [h, 3n]);
  assert.equal(tx.eventos[0].evento, 'RegistroAncorado');
  assert.equal(await c.ler('hashRegistro'), h);
  assert.equal((await c.enviar('dono', 'ancorarRegistro', [h, 2n])).erro.erro, 'VersaoAntiga');
});
test('blocos encadeados pelo hash do pai', async () => {
  const c = await nova();
  for (let i = 1; i < c.blocos.length; i++) assert.equal(c.blocos[i].pai, c.blocos[i - 1].hash);
  assert.ok(c.chavesExpostas().find((x) => x.rotulo === 'Ana Teste').exposta === false);
});
