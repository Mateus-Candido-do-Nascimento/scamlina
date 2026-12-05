"""Blockchain EVM local (py-evm via eth-tester) com o contrato CotaGLN implantado.

É uma rede de teste de verdade (mesma máquina virtual do Ethereum), só que rodando
em memória na sua máquina: blocos, transações, gás, eventos e reverts reais.
Contas: [0] dono/conselho · [1] emissor (o sistema) · [2] Ana · [3] Bruno · [9] atacante.
"""
import hashlib
import os
import pathlib

import solcx
from web3 import EthereumTesterProvider, Web3

class RecusadoPeloContrato(Exception):
    """O contrato reverteu a transação (regra violada). A mensagem é o nome do erro Solidity."""


AQUI = pathlib.Path(__file__).resolve().parent
VERSAO_SOLC = "0.8.24"


def compilar():
    if os.environ.get("SOLCX_BINARY_PATH"):
        pathlib.Path(os.environ["SOLCX_BINARY_PATH"]).mkdir(parents=True, exist_ok=True)
    if VERSAO_SOLC not in [str(v) for v in solcx.get_installed_solc_versions()]:
        solcx.install_solc(VERSAO_SOLC)
    saida = solcx.compile_files([str(AQUI / "CotaGLN.sol")], output_values=["abi", "bin"], solc_version=VERSAO_SOLC)
    contrato = next(v for k, v in saida.items() if k.endswith(":CotaGLN"))
    return contrato["abi"], contrato["bin"]


class Cadeia:
    def __init__(self):
        self.w3 = Web3(EthereumTesterProvider())
        c = self.w3.eth.accounts
        self.dono, self.emissor, self.ana, self.bruno, self.atacante = c[0], c[1], c[2], c[3], c[9]
        abi, bytecode = compilar()
        fabrica = self.w3.eth.contract(abi=abi, bytecode=bytecode)
        tx = fabrica.constructor(self.emissor).transact({"from": self.dono})
        self.recibo_deploy = self.w3.eth.wait_for_transaction_receipt(tx)
        self.contrato = self.w3.eth.contract(address=self.recibo_deploy.contractAddress, abi=abi)
        for inv in (self.ana, self.bruno):
            self._tx(self.contrato.functions.verificarInvestidor(inv, True), self.dono)

    def _tx(self, chamada, de):
        try:
            h = chamada.transact({"from": de})
        except Exception as e:  # revert do contrato (o tipo varia conforme o provedor)
            raise RecusadoPeloContrato(self._nome_do_erro(e)) from e
        return self.w3.eth.wait_for_transaction_receipt(h)

    def _nome_do_erro(self, e) -> str:
        texto = repr(e)
        erros = {}
        for item in self.contrato.abi if hasattr(self, "contrato") else []:
            if item.get("type") == "error":
                assinatura = f"{item['name']}({','.join(i['type'] for i in item['inputs'])})"
                erros[Web3.keccak(text=assinatura)[:4]] = item["name"]
        visto, atual = set(), e
        while atual is not None and id(atual) not in visto:  # procura os bytes do revert na cadeia de exceções
            visto.add(id(atual))
            for arg in getattr(atual, "args", ()):
                if isinstance(arg, (bytes, bytearray)) and bytes(arg[:4]) in erros:
                    return erros[bytes(arg[:4])]
            atual = atual.__cause__ or atual.__context__
        return "revert (" + texto[:60] + ")"

    def carteira_do_investidor(self, investidor_id: int):
        return {1: self.ana, 2: self.bruno}.get(int(investidor_id))

    def emitir(self, para, cotas: float, de=None):
        """Grava a emissão on-chain. Lança ContractLogicError se o contrato recusar."""
        wei = int(round(float(cotas) * 10**18))
        if wei < 0:
            raise RecusadoPeloContrato("ValorNegativo (uint256 não aceita: a transação nem é montada)")
        return self._tx(self.contrato.functions.emitir(para, wei), de or self.emissor)

    def saldo(self, carteira) -> float:
        return self.contrato.functions.saldo(carteira).call() / 10**18

    def ancorar_registro(self, conteudo: str, versao: int):
        h = hashlib.sha256(conteudo.encode("utf-8")).digest()
        return self._tx(self.contrato.functions.ancorarRegistro(h, versao), self.dono), h.hex()

    def hash_ancorado(self) -> str:
        return self.contrato.functions.hashRegistro().call().hex()

    def eventos_emissao(self):
        return [dict(para=e.args.para, cotas=e.args.cotas / 10**18, bloco=e.blockNumber)
                for e in self.contrato.events.Emissao().get_logs(from_block=0)]


__all__ = ["Cadeia", "RecusadoPeloContrato"]
