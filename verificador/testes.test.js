// Testes automatizados das heurísticas e da assinatura.  Rodar:  node --test verificador/
const test = require('node:test');
const assert = require('node:assert');
const LC = require('./nucleo.js');
const RA = require('./registro_assinado.js');
const casos = require('./casos.js')(LC);
const registro = JSON.parse(RA.conteudo);

test('assinatura do registro oficial é válida', async () => {
  assert.strictEqual((await LC.verificarRegistro(RA)).valido, true);
});

test('registro adulterado (1 caractere) é rejeitado', async () => {
  const adulterado = RA.conteudo.replace('0x1f9e8d', '0x1f9e8e');
  assert.strictEqual((await LC.verificarRegistro(RA, adulterado)).valido, false);
});

test('nenhum caso legítimo vira "perigo" (falsos positivos = 0)', () => {
  const fp = casos.filter(c => c.legitimo && LC.verificar(c.entrada, registro).risco === 'perigo');
  assert.deepStrictEqual(fp.map(c => c.descricao), []);
});

test('todo golpe recebe pelo menos "atenção"', () => {
  const perdidos = casos.filter(c => !c.legitimo && LC.verificar(c.entrada, registro).risco === 'baixo');
  assert.deepStrictEqual(perdidos.map(c => c.descricao), []);
});

test('acurácia mínima de 95% na bateria de casos', () => {
  const acertos = casos.filter(c => LC.verificar(c.entrada, registro).risco === c.esperado).length;
  assert.ok(acertos / casos.length >= 0.95, `acertos ${acertos}/${casos.length}`);
});

test('detecção automática do tipo de entrada', () => {
  assert.strictEqual(LC.detectarTipo('GLN-7K3F-92QA'), 'codigo');
  assert.strictEqual(LC.detectarTipo('0x1f9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3a2c0d'), 'carteira');
  assert.strictEqual(LC.detectarTipo('(11) 4002-8922'), 'telefone');
  assert.strictEqual(LC.detectarTipo('@glina.tech'), 'perfil');
  assert.strictEqual(LC.detectarTipo('app.glina.tech'), 'link');
  assert.strictEqual(LC.detectarTipo('oi, tudo bem?'), 'texto');
});

test('decodifica approve ilimitado e aponta autorização excessiva', () => {
  const tx = { para: '0x4b2a9c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a21', dados: LC.codificar('approve', ['0xbad0bad0bad0bad0bad0bad0bad0bad0bad0bad0', LC.MAX_UINT.toString()]) };
  const d = LC.decodificarTransacao(tx, registro);
  assert.strictEqual(d.funcao, 'approve');
  assert.strictEqual(d.risco, 'perigo');
  assert.ok(d.sinais.includes('autorizacao_ilimitada'));
  assert.ok(d.sinais.includes('autorizacao_desconhecida'));
  assert.strictEqual(d.exposicoes[0].limite, 'ILIMITADO');
});

test('simulação do depósito: sai USDt, entram cotas', () => {
  const tx = { para: '0x9c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c93', dados: LC.codificar('deposit', ['1000000000', LC.CARTEIRA_DEMO]) };
  const d = LC.decodificarTransacao(tx, registro);
  const usdt = d.simulacao.find(s => s.ativo === 'USDt');
  assert.strictEqual(usdt.depois, '4.000');
  assert.strictEqual(d.risco, 'baixo');
});

test('função desconhecida nunca é "baixo"', () => {
  const d = LC.decodificarTransacao({ para: '0x9c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c93', dados: '0xdeadbeef' + '0'.repeat(64) }, registro);
  assert.notStrictEqual(d.risco, 'baixo');
});
