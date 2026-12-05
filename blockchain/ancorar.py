"""Implanta o CotaGLN na blockchain EVM local, ancora o hash do registro oficial assinado
e grava um retrato da cadeia em verificador/ancora_onchain.js (mostrado no topo do verificador).

    python blockchain/ancorar.py
"""
import json
import pathlib
import sys

AQUI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from cadeia import Cadeia  # noqa: E402

RAIZ = AQUI.parent
ra = (RAIZ / "verificador" / "registro_assinado.js").read_text(encoding="utf-8")
registro = json.loads(ra[ra.index("{"):ra.rindex("}") + 1])
versao = json.loads(registro["conteudo"])["versao"]

c = Cadeia()
c.emitir(c.ana, 12.5)
c.emitir(c.bruno, 40)
recibo, h = c.ancorar_registro(registro["conteudo"], versao)
assert c.hash_ancorado() == h

blocos = []
for n in range(c.w3.eth.block_number, max(-1, c.w3.eth.block_number - 6), -1):
    b = c.w3.eth.get_block(n)
    blocos.append({"numero": n, "hash": b.hash.hex(), "txs": len(b.transactions)})

ancora = {
    "rede": "EVM local (py-evm) · rede de teste do laboratório",
    "chain_id": c.w3.eth.chain_id,
    "contrato": c.contrato.address,
    "funcao": "ancorarRegistro(bytes32,uint256)",
    "hash_registro": h,
    "versao": versao,
    "bloco": recibo.blockNumber,
    "tx": recibo.transactionHash.hex(),
    "total_emitido": c.contrato.functions.totalEmitido().call() / 10**18,
    "blocos": blocos,
}
(RAIZ / "verificador" / "ancora_onchain.js").write_text(
    "// Gerado por blockchain/ancorar.py: retrato da âncora do registro na blockchain do laboratório.\n"
    "var ANCORA_ONCHAIN = " + json.dumps(ancora, indent=2) + ";\n"
    "if (typeof module !== 'undefined') module.exports = ANCORA_ONCHAIN;\n", encoding="utf-8")
print(json.dumps({k: v for k, v in ancora.items() if k != "blocos"}, indent=2))
