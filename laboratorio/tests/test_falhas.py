"""
Cada teste roda o MESMO ataque nos dois modos:
  - modo vulnerável: o ataque precisa FUNCIONAR (prova que a falha existe e qual o impacto);
  - modo seguro: o ataque precisa FALHAR (prova que a porta fechou).
"""
import io
import json
import pathlib
import sys

import pytest
from flask.sessions import SecureCookieSessionInterface

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from app import create_app  # noqa: E402

SENHA_ADMIN = "Admin-lab-forte-2026!"
SENHAS = {
    "vulneravel": {"admin@glina.test": "admin123", "ana@glina.test": "ana2026"},
    "seguro": {"admin@glina.test": SENHA_ADMIN, "ana@glina.test": "Ana-cotas-2026!"},
}


@pytest.fixture(params=["vulneravel", "seguro"])
def lab(request, tmp_path):
    app = create_app(request.param, pasta_dados=tmp_path / "dados", ADMIN_SENHA=SENHA_ADMIN, TESTING=True)
    return app, request.param, tmp_path


def csrf(cliente):
    cliente.get("/login")
    with cliente.session_transaction() as s:
        return s.get("csrf", "")


def entrar(cliente, modo, email):
    return cliente.post("/login", data={"email": email, "senha": SENHAS[modo][email], "csrf": csrf(cliente)})


def token_atual(cliente):
    with cliente.session_transaction() as s:
        return s.get("csrf", "")


# --------------------------------------------------------------------------- V1
def test_v1_sql_injection_no_login(lab):
    app, modo, _ = lab
    c = app.test_client()
    r = c.post("/login", data={"email": "' OR papel='admin' --", "senha": "qualquer", "csrf": csrf(c)})
    if modo == "vulneravel":
        assert r.status_code == 302, "a injeção deveria entrar sem senha"
        assert b"Emitir cotas" in c.get("/painel").data  # entrou como ADMIN
    else:
        assert r.status_code == 401
        assert any(json.loads(l)["tipo"] == "tentativa_sql_injection"
                   for l in (pathlib.Path(app.ledger.caminho).parent / "incidentes.log").read_text(encoding="utf-8").splitlines())


# --------------------------------------------------------------------------- V2
def test_v2_senhas_em_texto_puro(lab):
    app, modo, tmp = lab
    import sqlite3
    senha = sqlite3.connect(tmp / "dados" / "painel.db").execute(
        "SELECT senha FROM usuarios WHERE email='admin@glina.test'").fetchone()[0]
    if modo == "vulneravel":
        assert senha == "admin123"  # vazou o banco = vazou a senha
    else:
        assert senha.startswith(("scrypt:", "pbkdf2:")) and SENHA_ADMIN not in senha


def test_v2_segredo_no_codigo_permite_forjar_sessao(lab):
    """Quem lê o repositório e acha o SECRET_KEY consegue fabricar um cookie de admin."""
    app, modo, _ = lab
    falso = Flaskzinho("glina-dev-123")
    cookie = SecureCookieSessionInterface().get_signing_serializer(falso).dumps({"uid": 1})
    c = app.test_client()
    c.set_cookie("session", cookie)
    r = c.get("/painel")
    if modo == "vulneravel":
        assert b"Emitir cotas" in r.data
    else:
        assert r.status_code == 302 and "/login" in r.headers["Location"]


class Flaskzinho:
    def __init__(self, chave):
        self.secret_key = chave
        self.config = {"SECRET_KEY_FALLBACKS": None}


# --------------------------------------------------------------------------- V3
def test_v3_xss_armazenado_no_painel_do_admin(lab):
    app, modo, _ = lab
    ana = app.test_client()
    entrar(ana, modo, "ana@glina.test")
    ana.post("/perfil", data={"apelido": "<script>roubar()</script>", "csrf": token_atual(ana)})
    admin = app.test_client()
    entrar(admin, modo, "admin@glina.test")
    r = admin.get("/painel")
    if modo == "vulneravel":
        assert b"<script>roubar()</script>" in r.data  # roda no navegador do admin
    else:
        assert b"<script>roubar()</script>" not in r.data
        assert b"&lt;script&gt;" in r.data
        assert "script-src 'none'" in r.headers["Content-Security-Policy"]


# --------------------------------------------------------------------------- V4
def test_v4_upload_de_html_malicioso(lab):
    app, modo, _ = lab
    c = app.test_client()
    entrar(c, modo, "ana@glina.test")
    r = c.post("/documentos", data={"csrf": token_atual(c), "arquivo": (io.BytesIO(b"<script>alert(1)</script>"), "rg.html")},
               content_type="multipart/form-data")
    if modo == "vulneravel":
        assert r.status_code == 200
        ver = c.get(r.get_json()["url"])
        assert ver.mimetype == "text/html" and b"<script>" in ver.data
    else:
        assert r.status_code == 415


def test_v4_upload_com_path_traversal(lab):
    app, modo, tmp = lab
    c = app.test_client()
    entrar(c, modo, "ana@glina.test")
    c.post("/documentos", data={"csrf": token_atual(c), "arquivo": (io.BytesIO(b"%PDF-1.4 sobrescrito"), "../fora.pdf")},
           content_type="multipart/form-data")
    escapou = (tmp / "dados" / "fora.pdf").exists()
    assert escapou if modo == "vulneravel" else not escapou


def test_v4_upload_legitimo_continua_funcionando(lab):
    app, modo, _ = lab
    c = app.test_client()
    entrar(c, modo, "ana@glina.test")
    r = c.post("/documentos", data={"csrf": token_atual(c), "arquivo": (io.BytesIO(b"%PDF-1.4 rg"), "rg.pdf")},
               content_type="multipart/form-data")
    assert r.status_code == 200


# --------------------------------------------------------------------------- V5
def test_v5_idor_le_cpf_de_outro_investidor(lab):
    app, modo, _ = lab
    c = app.test_client()
    entrar(c, modo, "ana@glina.test")
    r = c.get("/api/investidores/2")  # Bruno
    if modo == "vulneravel":
        assert r.status_code == 200 and r.get_json()["cpf"] == "999.888.777-66"
    else:
        assert r.status_code == 404
        assert c.get("/api/investidores/1").status_code == 200  # o próprio continua acessível


# --------------------------------------------------------------------------- V6
def test_v6_forca_bruta_sem_limite_e_alerta_de_incidente(lab):
    app, modo, _ = lab
    c = app.test_client()
    codigos = [c.post("/login", data={"email": "admin@glina.test", "senha": f"chute{i}", "csrf": csrf(c)}).status_code
               for i in range(12)]
    if modo == "vulneravel":
        assert 429 not in codigos  # dá para tentar milhões de senhas
    else:
        assert codigos[:5] == [401] * 5 and 429 in codigos
        assert app.config["ALERTAS"], "deveria disparar alerta de incidente"


def test_v6_sobrecarga_servico_continua_de_pe(lab):
    """Teste de sobrecarga (DoS) na própria cópia: 400 requisições seguidas."""
    app, modo, _ = lab
    c = app.test_client()
    codigos = [c.get("/login").status_code for _ in range(400)]
    if modo == "vulneravel":
        assert 429 not in codigos
    else:
        assert codigos.count(429) >= 250  # o excesso é barrado cedo, sem tocar no banco
        assert c.get("/saude").status_code == 200  # verificação de saúde segue respondendo


# --------------------------------------------------------------------------- V7
def test_v7_ledger_aceita_emissao_absurda(lab):
    app, modo, _ = lab
    c = app.test_client()
    entrar(c, modo, "admin@glina.test")
    r = c.post("/admin/emitir", data={"investidor_id": "1", "cotas": "-1000000", "csrf": token_atual(c)})
    if modo == "vulneravel":
        assert r.status_code == 200 and app.ledger.blocos()[-1]["dados"]["cotas"] == "-1000000"
    else:
        assert r.status_code == 422 and app.ledger.blocos() == []
        ok = c.post("/admin/emitir", data={"investidor_id": "1", "cotas": "10", "csrf": token_atual(c)})
        assert ok.status_code == 200 and app.ledger.integra()


# --------------------------------------------------------------------------- base
def test_csrf_obrigatorio_no_modo_seguro(lab):
    app, modo, _ = lab
    c = app.test_client()
    entrar(c, modo, "ana@glina.test")
    r = c.post("/perfil", data={"apelido": "sem token"})
    assert r.status_code == (302 if modo == "vulneravel" else 400)


def test_ledger_detecta_adulteracao(tmp_path):
    app = create_app("seguro", pasta_dados=tmp_path, ADMIN_SENHA=SENHA_ADMIN)
    app.ledger.gravar({"investidor": 1, "cotas": 5})
    app.ledger.gravar({"investidor": 2, "cotas": 7})
    assert app.ledger.integra()
    cadeia = app.ledger.blocos()
    cadeia[0]["dados"]["cotas"] = 5000
    app.ledger.caminho.write_text(json.dumps(cadeia))
    assert not app.ledger.integra()
