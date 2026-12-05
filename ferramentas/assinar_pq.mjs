// Segunda assinatura do registro oficial, pós-quântica: ML-DSA-65 (FIPS 204, reticulados).
// O verificador só aceita o registro se a ECDSA P-256 E a ML-DSA-65 conferirem (assinatura híbrida):
// hoje a ECDSA protege; quando um computador quântico quebrar a ECDSA (algoritmo de Shor), a ML-DSA continua valendo.
//   python ferramentas/assinar_registro.py && node ferramentas/assinar_pq.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';

const SEMENTE = new URL('./.chave_pq.semente', import.meta.url);   // segredo: fica fora do git
const ALVO = new URL('../verificador/registro_assinado.js', import.meta.url);

if (!existsSync(SEMENTE)) writeFileSync(SEMENTE, randomBytes(32).toString('hex'));
const { publicKey, secretKey } = ml_dsa65.keygen(Buffer.from(readFileSync(SEMENTE, 'utf8').trim(), 'hex'));

const js = readFileSync(ALVO, 'utf8');
const reg = JSON.parse(js.slice(js.indexOf('{'), js.lastIndexOf('}') + 1));
const msg = new TextEncoder().encode(reg.conteudo);
const sig = ml_dsa65.sign(msg, secretKey);
if (!ml_dsa65.verify(sig, msg, publicKey)) throw new Error('assinatura PQ não conferiu');

Object.assign(reg, {
  algoritmo_pq: 'ML-DSA-65 (FIPS 204)',
  assinatura_pq: Buffer.from(sig).toString('base64'),
  chave_publica_pq: Buffer.from(publicKey).toString('base64'),
});
const cabecalho = js.slice(0, js.indexOf('var REGISTRO_ASSINADO'));
const rodape = js.slice(js.lastIndexOf('}') + 1);
writeFileSync(ALVO, cabecalho + 'var REGISTRO_ASSINADO = ' + JSON.stringify(reg, null, 2) + rodape);
console.log(`ML-DSA-65: assinatura ${sig.length} bytes, chave pública ${publicKey.length} bytes`);
