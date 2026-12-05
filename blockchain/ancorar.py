"""Implanta o CotaGLN na blockchain EVM local, ancora o hash do registro oficial assinado
e grava um retrato da cadeia em verificador/ancora_onchain.js (mostrado no topo do verificador).

    python blockchain/ancorar.py
"""
import json
import pathlib
import sys

AQUI = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI))
from cadeia import Cadeia, compilar  # noqa: E402
from web3.logs import DISCARD  # noqa: E402

RAIZ = AQUI.parent

# Artefato compilado (ABI + bytecode): o explorador roda este mesmo bytecode numa EVM dentro do navegador.
abi, bytecode = compilar()
(RAIZ / "verificador" / "cotagln_artefato.js").write_text(
    "// Gerado por blockchain/ancorar.py: CotaGLN.sol compilado com solc 0.8.24.\n"
    "var COTAGLN = " + json.dumps({"solc": "0.8.24", "abi": abi, "bytecode": "0x" + bytecode}) + ";\n"
    "if (typeof module !== 'undefined') module.exports = COTAGLN;\n", encoding="utf-8")
ra = (RAIZ / "verificador" / "registro_assinado.js").read_text(encoding="utf-8")
registro = json.loads(ra[ra.index("{"):ra.rindex("}") + 1])
versao = json.loads(registro["conteudo"])["versao"]

c = Cadeia()
c.emitir(c.ana, 12.5)
c.emitir(c.bruno, 40)
recibo, h = c.ancorar_registro(registro["conteudo"], versao)
assert c.hash_ancorado() == h

ROTULOS = {c.dono: "Conselho (dono)", c.emissor: "Sistema (emissor)", c.ana: "Ana Teste", c.bruno: "Bruno Teste"}
def rotulo(a):
    return ROTULOS.get(a, a)

blocos, transacoes = [], []
for n in range(c.w3.eth.block_number, -1, -1):
    b = c.w3.eth.get_block(n, full_transactions=True)
    blocos.append({"numero": n, "hash": b.hash.hex(), "pai": b.parentHash.hex(), "txs": len(b.transactions),
                   "gas": b.gasUsed, "ts": b.timestamp})
    for tx in b.transactions:
        rc = c.w3.eth.get_transaction_receipt(tx.hash)
        if not tx.get("to"):
            funcao, args = "deploy CotaGLN", {"emissor": rotulo(c.emissor)}
        else:
            fn, a = c.contrato.decode_function_input(tx.get("input") or tx.get("data"))
            funcao = fn.fn_name
            args = {k: (rotulo(v) if isinstance(v, str) and v.startswith("0x") else
                        v.hex() if isinstance(v, (bytes, bytearray)) else
                        (v / 10**18 if k == "cotas" else v)) for k, v in a.items()}
        eventos = [ev.event for ev in c.contrato.events.Emissao().process_receipt(rc, errors=DISCARD)] +                   [ev.event for ev in c.contrato.events.InvestidorVerificado().process_receipt(rc, errors=DISCARD)] +                   [ev.event for ev in c.contrato.events.RegistroAncorado().process_receipt(rc, errors=DISCARD)]
        transacoes.append({"hash": tx.hash.hex(), "bloco": n, "de": rotulo(tx["from"]), "funcao": funcao,
                           "args": args, "status": "sucesso" if rc.status == 1 else "falhou", "gas": rc.gasUsed, "eventos": eventos})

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
    "transacoes": transacoes,
    "verificados": 2,
    "limite_emissao": 10000, "limite_dia": 50000,
}
(RAIZ / "verificador" / "ancora_onchain.js").write_text(
    "// Gerado por blockchain/ancorar.py: retrato da âncora do registro na blockchain do laboratório.\n"
    "var ANCORA_ONCHAIN = " + json.dumps(ancora, indent=2) + ";\n"
    "if (typeof module !== 'undefined') module.exports = ANCORA_ONCHAIN;\n", encoding="utf-8")
print(json.dumps({k: v for k, v in ancora.items() if k != "blocos"}, indent=2))
