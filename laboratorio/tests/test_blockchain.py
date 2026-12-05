"""
Laboratório + blockchain EVM local (contrato CotaGLN em py-evm).

Mostra as duas camadas:
  1) se o PAINEL é invadido (modo vulnerável), o invasor consegue gravar a mentira na blockchain,
     dentro das regras do contrato. "Basta fazer o sistema escrever a mentira."
  2) o CONTRATO recusa o que viola as regras, mesmo com o painel invadido (limite, carteira
     não verificada, quem não é o emissor). E a empresa troca a chave comprometida.
"""
import hashlib
import pathlib
import sys

import pytest

RAIZ = pathlib.Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(RAIZ / "laboratorio"))
sys.path.insert(0, str(RAIZ / "blockchain"))
from app import create_app  # noqa: E402
from cadeia import RecusadoPeloContrato  # noqa: E402
from test_falhas import SENHA_ADMIN, csrf, entrar, token_atual  # noqa: E402


@pytest.fixture(params=["vulneravel", "seguro"])
def lab(request, tmp_path):
    app = create_app(request.param, pasta_dados=tmp_path, ADMIN_SENHA=SENHA_ADMIN, TESTING=True, BLOCKCHAIN=True)
    return app, request.param


def test_invasao_do_painel_grava_mentira_na_blockchain(lab):
    app, modo = lab
    c = app.test_client()
    c.post("/login", data={"email": "' OR papel='admin' --", "senha": "x", "csrf": csrf(c)})
    r = c.post("/admin/emitir", data={"investidor_id": "1", "cotas": "5000", "csrf": token_atual(c)})
    saldo = app.cadeia.saldo(app.cadeia.ana)
    if modo == "vulneravel":
        assert r.status_code == 200 and saldo == 5000.0  # 5.000 cotas falsas, on-chain, com evento Emissao
        assert app.cadeia.eventos_emissao()[-1]["cotas"] == 5000.0
    else:
        assert r.status_code in (302, 400, 403) and saldo == 0.0  # SQLi barrada: nada chega à cadeia


def test_contrato_recusa_emissao_absurda_mesmo_com_painel_vulneravel(lab):
    app, modo = lab
    c = app.test_client()
    entrar(c, modo, "admin@glina.test")
    r = c.post("/admin/emitir", data={"investidor_id": "1", "cotas": "1000000", "csrf": token_atual(c)})
    assert r.status_code == 422
    if modo == "vulneravel":
        assert "ValorForaDoLimite" in r.get_json()["erro"]  # quem barrou foi o CONTRATO
    assert app.cadeia.saldo(app.cadeia.ana) == 0.0


def test_emissao_legitima_chega_na_blockchain(lab):
    app, modo = lab
    c = app.test_client()
    entrar(c, modo, "admin@glina.test")
    r = c.post("/admin/emitir", data={"investidor_id": "2", "cotas": "25", "csrf": token_atual(c)})
    assert r.status_code == 200
    assert r.get_json()["onchain"]["saldo_onchain"] == 25.0
    assert app.cadeia.saldo(app.cadeia.bruno) == 25.0


def test_contrato_regras_diretas():
    app = create_app("seguro", pasta_dados=pathlib.Path(__file__).parent / ".tmp_cadeia", ADMIN_SENHA=SENHA_ADMIN, BLOCKCHAIN=True)
    cad = app.cadeia
    with pytest.raises(RecusadoPeloContrato, match="SoEmissor"):
        cad.emitir(cad.ana, 10, de=cad.atacante)          # chave que não é do sistema
    with pytest.raises(RecusadoPeloContrato, match="InvestidorNaoVerificado"):
        cad.emitir(cad.atacante, 10)                       # carteira sem cadastro
    cad.emitir(cad.ana, 10_000)
    cad.emitir(cad.ana, 10_000)
    cad.emitir(cad.ana, 10_000)
    cad.emitir(cad.ana, 10_000)
    cad.emitir(cad.ana, 10_000)
    with pytest.raises(RecusadoPeloContrato, match="LimiteDiarioExcedido"):
        cad.emitir(cad.ana, 1)                             # teto diário segura o estrago de uma chave roubada
    # resposta a incidente: o conselho troca a chave do emissor comprometida
    cad._tx(cad.contrato.functions.trocarEmissor(cad.dono), cad.dono)
    with pytest.raises(RecusadoPeloContrato, match="SoEmissor"):
        cad.emitir(cad.bruno, 1)                           # a chave antiga parou de funcionar


def test_registro_oficial_ancorado_na_blockchain():
    app = create_app("seguro", pasta_dados=pathlib.Path(__file__).parent / ".tmp_cadeia", ADMIN_SENHA=SENHA_ADMIN, BLOCKCHAIN=True)
    cad = app.cadeia
    ra = (RAIZ / "verificador" / "registro_assinado.js").read_text(encoding="utf-8")
    import json
    conteudo = json.loads(ra[ra.index("{"):ra.rindex("}") + 1])["conteudo"]
    _, h = cad.ancorar_registro(conteudo, 3)
    assert cad.hash_ancorado() == hashlib.sha256(conteudo.encode()).hexdigest() == h
    adulterado = conteudo.replace("0x1f9e8d", "0x1f9e8e")
    assert hashlib.sha256(adulterado.encode()).hexdigest() != cad.hash_ancorado()
    with pytest.raises(RecusadoPeloContrato, match="VersaoAntiga"):
        cad.ancorar_registro(adulterado, 2)                # ninguém volta o registro para uma versão antiga
    with pytest.raises(RecusadoPeloContrato, match="SoDono"):
        cad._tx(cad.contrato.functions.ancorarRegistro(b"\x00" * 32, 9), cad.atacante)
