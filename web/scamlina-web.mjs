// ScamLina no navegador: uma EVM de verdade (ethereumjs) executando o bytecode compilado do CotaGLN.sol,
// mais verificação pós-quântica ML-DSA-65 (FIPS 204) do registro oficial.
// Empacotado com esbuild em verificador/vendor/scamlina-web.js  (npm run build)
import { createEVM } from '@ethereumjs/evm';
import { Address, hexToBytes, bytesToHex } from '@ethereumjs/util';
import { keccak_256 } from '@noble/hashes/sha3.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';

const enc = new TextEncoder();
const kec = (s) => keccak_256(typeof s === 'string' ? enc.encode(s) : s);
const hex = (b) => bytesToHex(b);
const UNIDADE = 10n ** 18n;

// ---------- ABI mínima (todos os tipos do CotaGLN são estáticos) ----------
const assinatura = (item) => `${item.name}(${item.inputs.map((i) => i.type).join(',')})`;
const palavra = (tipo, v) => {
  const b = new Uint8Array(32);
  if (tipo === 'address') b.set(hexToBytes(v), 12);
  else if (tipo === 'bool') b[31] = v ? 1 : 0;
  else if (tipo === 'bytes32') b.set(hexToBytes(v.startsWith('0x') ? v : '0x' + v));
  else { let n = BigInt(v); for (let i = 31; i >= 0; i--) { b[i] = Number(n & 255n); n >>= 8n; } }
  return b;
};
const lerPalavra = (tipo, b) => {
  if (tipo === 'address') return '0x' + hex(b.slice(12)).slice(2);
  if (tipo === 'bool') return b[31] === 1;
  if (tipo === 'bytes32') return hex(b);
  let n = 0n; for (const x of b) n = (n << 8n) | BigInt(x); return n;
};
const juntar = (...partes) => { const t = new Uint8Array(partes.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of partes) { t.set(p, o); o += p.length; } return t; };

class Abi {
  constructor(abi) {
    this.abi = abi;
    this.fn = {}; this.porSeletor = {}; this.erros = {}; this.eventos = {};
    for (const it of abi) {
      if (it.type === 'function') { const s = hex(kec(assinatura(it)).slice(0, 4)); it.seletor = s; this.fn[it.name] = it; this.porSeletor[s] = it; }
      if (it.type === 'error') this.erros[hex(kec(assinatura(it)).slice(0, 4))] = it;
      if (it.type === 'event') this.eventos[hex(kec(assinatura(it)))] = it;
    }
  }
  codificar(nome, args) {
    const f = this.fn[nome];
    return juntar(hexToBytes(f.seletor), ...f.inputs.map((inp, i) => palavra(inp.type, args[i])));
  }
  decodificarChamada(dados) {
    const f = this.porSeletor[hex(dados.slice(0, 4))];
    if (!f) return null;
    const args = {}; f.inputs.forEach((inp, i) => { args[inp.name] = lerPalavra(inp.type, dados.slice(4 + 32 * i, 36 + 32 * i)); });
    return { funcao: f.name, args };
  }
  decodificarErro(ret) {
    if (!ret || ret.length < 4) return null;
    const e = this.erros[hex(ret.slice(0, 4))];
    if (!e) return null;
    const args = {}; e.inputs.forEach((inp, i) => { args[inp.name] = lerPalavra(inp.type, ret.slice(4 + 32 * i, 36 + 32 * i)); });
    return { erro: e.name, args };
  }
  decodificarLog([, topicos, dados]) {
    const ev = this.eventos[hex(topicos[0])];
    if (!ev) return null;
    const args = {}; let t = 1, d = 0;
    for (const inp of ev.inputs) args[inp.name] = inp.indexed ? lerPalavra(inp.type, topicos[t++]) : lerPalavra(inp.type, dados.slice(32 * d, 32 * ++d));
    return { evento: ev.name, args };
  }
}

// ---------- A cadeia ----------
const CONTAS = {
  dono: '0x7e5f4552091a69125d5dfcb7b8c2659029395bdf',
  emissor: '0x2b5ad5c4795c026514f8317c7a215e218dccd6cf',
  ana: '0x6813eb9362372eef6200f3b1dbc3f819671cba69',
  bruno: '0x1eff47bc3a10a45d4b230b5d10e37751fe6aa718',
  atacante: '0xe1ab8145f7e55dc933d51a18c793f901a3a0b276',
};
export const ROTULOS = { [CONTAS.dono]: 'Conselho (dono)', [CONTAS.emissor]: 'Sistema (emissor)', [CONTAS.ana]: 'Ana Teste', [CONTAS.bruno]: 'Bruno Teste', [CONTAS.atacante]: 'Atacante' };

export class CadeiaWeb {
  constructor(artefato) {
    this.abi = new Abi(artefato.abi);
    this.bytecode = hexToBytes(artefato.bytecode);
    this.contas = CONTAS;
    this.blocos = []; this.txs = []; this.ouvintes = [];
    this.nonces = {}; this.relogio = 1764892800; // 05/12/2025 00:00 UTC, avança 12 s por bloco
  }
  aoMinerar(fn) { this.ouvintes.push(fn); }

  async iniciar() {
    this.evm = await createEVM();
    this._minerar([], 'gênese');
    await this.implantar();
    await this.enviar('dono', 'verificarInvestidor', [CONTAS.ana, true]);
    await this.enviar('dono', 'verificarInvestidor', [CONTAS.bruno, true]);
    await this.enviar('emissor', 'emitir', [CONTAS.ana, 125n * UNIDADE / 10n]);
    await this.enviar('emissor', 'emitir', [CONTAS.bruno, 40n * UNIDADE]);
    return this;
  }

  _hashTx(de, dados) {
    const n = this.nonces[de] = (this.nonces[de] ?? -1) + 1;
    return hex(kec(juntar(hexToBytes(de), palavra('uint256', n), dados, palavra('uint256', this.blocos.length))));
  }

  _minerar(txs, extra = '') {
    const numero = this.blocos.length;
    const pai = numero ? this.blocos[numero - 1].hash : '0x' + '0'.repeat(64);
    this.relogio += 12;
    const raizTx = hex(kec(enc.encode(txs.map((t) => t.hash).join('') + extra)));
    const hash = hex(kec(juntar(hexToBytes(pai), palavra('uint256', numero), palavra('uint256', this.relogio), hexToBytes(raizTx))));
    const bloco = { numero, hash, pai, ts: this.relogio, raizTx, txs: txs.map((t) => t.hash), gas: txs.reduce((s, t) => s + t.gas, 0) };
    txs.forEach((t) => { t.bloco = numero; t.hashBloco = hash; });
    this.blocos.push(bloco); this.txs.push(...txs);
    this.ouvintes.forEach((fn) => fn(bloco, txs));
    return bloco;
  }

  async implantar() {
    const dados = juntar(this.bytecode, palavra('address', CONTAS.emissor));
    const r = await this.evm.runCall({ caller: new Address(hexToBytes(CONTAS.dono)), data: dados, gasLimit: 8_000_000n });
    this.endereco = r.createdAddress.toString();
    const tx = { hash: this._hashTx(CONTAS.dono, dados), de: CONTAS.dono, para: null, funcao: 'deploy CotaGLN', args: { emissor: CONTAS.emissor },
      status: r.execResult.exceptionError ? 'falhou' : 'sucesso', gas: Number(r.execResult.executionGasUsed), eventos: [], erro: null };
    this._minerar([tx]);
    return tx;
  }

  async enviar(quem, funcao, args) {
    const de = CONTAS[quem] ?? quem;
    const dados = this.abi.codificar(funcao, args);
    const r = await this.evm.runCall({ caller: new Address(hexToBytes(de)), to: new Address(hexToBytes(this.endereco)), data: dados, gasLimit: 1_000_000n });
    const falhou = !!r.execResult.exceptionError;
    const tx = {
      hash: this._hashTx(de, dados), de, para: this.endereco, funcao, args: this.abi.decodificarChamada(dados).args, dadosHex: hex(dados),
      status: falhou ? 'falhou' : 'sucesso', gas: Number(r.execResult.executionGasUsed),
      eventos: falhou ? [] : (r.execResult.logs || []).map((l) => this.abi.decodificarLog(l)).filter(Boolean),
      erro: falhou ? (this.abi.decodificarErro(r.execResult.returnValue) || { erro: String(r.execResult.exceptionError.error || 'revert'), args: {} }) : null,
    };
    this._minerar([tx]);
    return tx;
  }

  async ler(funcao, args = []) {
    const r = await this.evm.runCall({ caller: new Address(hexToBytes(CONTAS.dono)), to: new Address(hexToBytes(this.endereco)), data: this.abi.codificar(funcao, args), gasLimit: 1_000_000n, skipBalance: true });
    const f = this.abi.fn[funcao];
    return f.outputs.length && f.outputs[0].type !== 'string' ? lerPalavra(f.outputs[0].type, r.execResult.returnValue.slice(0, 32)) : r.execResult.returnValue;
  }

  // Quem já assinou transação expôs a chave pública na cadeia: alvo de um futuro ataque quântico (Shor).
  chavesExpostas() {
    const vistos = {};
    for (const t of this.txs) vistos[t.de] = (vistos[t.de] || 0) + 1;
    return Object.values(CONTAS).map((a) => ({ endereco: a, rotulo: ROTULOS[a], txs: vistos[a] || 0, exposta: !!vistos[a] }));
  }
}

// ---------- Pós-quântico ----------
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export function verificarPQ(conteudo, assinaturaB64, chavePublicaB64) {
  try { return ml_dsa65.verify(b64(assinaturaB64), enc.encode(conteudo), b64(chavePublicaB64)); } catch { return false; }
}
export const sha256Hex = (s) => hex(sha256(enc.encode(s))).slice(2);
export const UNIDADE_COTA = UNIDADE;
