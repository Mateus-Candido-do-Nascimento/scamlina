"""
Laboratório de segurança — "Painel de Cotas" fictício da Glina (Hacklab Glina 2026, desafio 10).

Um sistema comum (login, painel admin, envio de documentos, banco SQLite e a rotina que grava
no ledger de teste). Roda em dois modos:

    MODO=vulneravel  -> falhas DEIXADAS DE PROPÓSITO para a demonstração (V1..V7)
    MODO=seguro      -> mesmas telas, com as correções

Só rode na sua máquina, com dados inventados. Nunca exponha o modo vulnerável na internet.

    python app.py                 (modo seguro, porta 5000)
    MODO=vulneravel python app.py (modo vulnerável)
"""
import collections
import hashlib
import json
import os
import pathlib
import secrets
import sqlite3
import sys
import threading
import time
import uuid

from flask import Flask, abort, g, jsonify, redirect, render_template_string, request, send_from_directory, session
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

AQUI = pathlib.Path(__file__).resolve().parent

SENHAS_FRACAS = {"123456", "12345678", "admin", "admin123", "senha", "senha123", "glina123", "qwerty", "password"}
TIPOS_PERMITIDOS = {".pdf": b"%PDF", ".png": b"\x89PNG", ".jpg": b"\xff\xd8\xff", ".jpeg": b"\xff\xd8\xff"}

BASE = """<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Painel de Cotas ({{ modo }})</title>
<style>body{font:16px system-ui;margin:2rem;max-width:900px}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px}
.modo{padding:4px 10px;border-radius:8px;color:#fff;background:{{ '#b3261e' if modo=='vulneravel' else '#1d7a4a' }}}</style></head>
<body><p><b>Painel de Cotas Glina (fictício)</b> <span class="modo">modo {{ modo }}</span>
{% if usuario %} · {{ usuario['email'] }} ({{ usuario['papel'] }}) · <a href="/sair">sair</a>{% endif %}</p>{{ corpo|safe }}</body></html>"""

LOGIN = """<h1>Entrar</h1>{% if erro %}<p style="color:#b3261e">{{ erro }}</p>{% endif %}
<form method="post"><input type="hidden" name="csrf" value="{{ csrf }}">
<p><input name="email" placeholder="e-mail"></p><p><input name="senha" type="password" placeholder="senha"></p><button>Entrar</button></form>"""

PAINEL_ADMIN = """<h1>Investidores</h1><table><tr><th>ID</th><th>Nome</th><th>Apelido</th><th>Cotas</th></tr>
{% for i in investidores %}<tr><td>{{ i['id'] }}</td><td>{{ i['nome'] }}</td>
<td>{% if vulneravel %}{{ i['apelido']|safe }}{% else %}{{ i['apelido'] }}{% endif %}</td><td>{{ i['cotas'] }}</td></tr>{% endfor %}</table>
<h2>Emitir cotas no ledger de teste</h2><form method="post" action="/admin/emitir"><input type="hidden" name="csrf" value="{{ csrf }}">
<input name="investidor_id" placeholder="ID"> <input name="cotas" placeholder="cotas"> <button>Gravar no ledger</button></form>
<p>Blocos no ledger: {{ blocos }} · cadeia íntegra: {{ integra }}</p>"""

PAINEL_INV = """<h1>Olá, {{ inv['nome'] }}</h1><p>Você tem {{ inv['cotas'] }} cotas GLN-USD.</p>
<form method="post" action="/perfil"><input type="hidden" name="csrf" value="{{ csrf }}">Apelido: <input name="apelido" value="{{ inv['apelido'] }}"> <button>Salvar</button></form>
<h2>Enviar documento</h2><form method="post" action="/documentos" enctype="multipart/form-data"><input type="hidden" name="csrf" value="{{ csrf }}">
<input type="file" name="arquivo"> <button>Enviar</button></form>"""


class LimiteDeRequisicoes:
    """Janela deslizante em memória, por IP e por regra. (Em produção: Redis ou o WAF/CDN.)"""

    def __init__(self):
        self.batidas = collections.defaultdict(collections.deque)
        self.trava = threading.Lock()

    def permitir(self, chave: str, maximo: int, janela_s: float) -> bool:
        agora = time.monotonic()
        with self.trava:
            fila = self.batidas[chave]
            while fila and agora - fila[0] > janela_s:
                fila.popleft()
            if len(fila) >= maximo:
                return False
            fila.append(agora)
            return True


class Ledger:
    """Simula a 'rede de teste': blocos encadeados por hash, só acrescenta."""

    def __init__(self, caminho: pathlib.Path):
        self.caminho = caminho
        self.trava = threading.Lock()
        if not caminho.exists():
            caminho.write_text("[]", encoding="utf-8")

    def blocos(self):
        return json.loads(self.caminho.read_text(encoding="utf-8"))

    def gravar(self, dados: dict) -> dict:
        with self.trava:
            cadeia = self.blocos()
            anterior = cadeia[-1]["hash"] if cadeia else "0" * 64
            bloco = {"n": len(cadeia), "dados": dados, "anterior": anterior, "ts": int(time.time())}
            bloco["hash"] = hashlib.sha256(json.dumps(bloco, sort_keys=True).encode()).hexdigest()
            cadeia.append(bloco)
            self.caminho.write_text(json.dumps(cadeia, indent=1), encoding="utf-8")
            return bloco

    def integra(self) -> bool:
        anterior = "0" * 64
        for b in self.blocos():
            copia = {k: v for k, v in b.items() if k != "hash"}
            if b["anterior"] != anterior or hashlib.sha256(json.dumps(copia, sort_keys=True).encode()).hexdigest() != b["hash"]:
                return False
            anterior = b["hash"]
        return True


def create_app(modo: str | None = None, pasta_dados: str | os.PathLike | None = None, **config) -> Flask:
    modo = (modo or os.environ.get("MODO", "seguro")).lower()
    vulneravel = modo == "vulneravel"
    dados = pathlib.Path(pasta_dados or AQUI / "instance")
    dados.mkdir(parents=True, exist_ok=True)
    (dados / "uploads").mkdir(exist_ok=True)

    app = Flask(__name__)
    app.config.update(MODO=modo, ALERTAS=[], LIMITE_LOGIN=(5, 60), LIMITE_GLOBAL=(100, 10), LIMIAR_INCIDENTE=5)
    app.config.update(config)

    if vulneravel:
        # V2: segredo fixo no código -> qualquer um que leia o repositório forja sessões.
        app.secret_key = "glina-dev-123"
    else:
        # Segredo vem do ambiente; se faltar, gera um aleatório (sessões caem ao reiniciar, mas nada vaza).
        app.secret_key = os.environ.get("SECRET_KEY") or secrets.token_hex(32)
        app.config.update(
            MAX_CONTENT_LENGTH=2 * 1024 * 1024,
            SESSION_COOKIE_HTTPONLY=True,
            SESSION_COOKIE_SAMESITE="Strict",
            SESSION_COOKIE_SECURE=os.environ.get("COOKIE_SEGURO", "0") == "1",
            PERMANENT_SESSION_LIFETIME=1800,
        )

    banco = dados / "painel.db"
    ledger = Ledger(dados / "ledger_teste.json")
    cadeia = None
    if app.config.get("BLOCKCHAIN") or os.environ.get("BLOCKCHAIN") == "1":
        # Blockchain EVM local com o contrato CotaGLN (ver blockchain/cadeia.py)
        sys.path.insert(0, str(AQUI.parent / "blockchain"))
        from cadeia import Cadeia, RecusadoPeloContrato  # noqa: E402
        cadeia = Cadeia()
        app.config["RECUSADO"] = RecusadoPeloContrato
    limite = LimiteDeRequisicoes()
    falhas_por_ip = collections.defaultdict(collections.deque)
    log_incidentes = dados / "incidentes.log"

    # ------------------------------------------------------------------ banco
    def conectar():
        if "db" not in g:
            g.db = sqlite3.connect(banco)
            g.db.row_factory = sqlite3.Row
        return g.db

    @app.teardown_appcontext
    def fechar(_):
        db = g.pop("db", None)
        if db:
            db.close()

    def iniciar_banco():
        db = sqlite3.connect(banco)
        db.executescript("""
            DROP TABLE IF EXISTS usuarios; DROP TABLE IF EXISTS investidores; DROP TABLE IF EXISTS documentos;
            CREATE TABLE usuarios(id INTEGER PRIMARY KEY, email TEXT UNIQUE, senha TEXT, papel TEXT);
            CREATE TABLE investidores(id INTEGER PRIMARY KEY, usuario_id INTEGER, nome TEXT, cpf TEXT, apelido TEXT, cotas REAL);
            CREATE TABLE documentos(id INTEGER PRIMARY KEY, usuario_id INTEGER, arquivo TEXT);
        """)
        senha_admin = app.config.get("ADMIN_SENHA") or os.environ.get("ADMIN_SENHA")
        if vulneravel:
            # V2: senha fraca e guardada em texto puro.
            usuarios = [("admin@glina.test", "admin123", "admin"), ("ana@glina.test", "ana2026", "investidor"),
                        ("bruno@glina.test", "bruno2026", "investidor")]
        else:
            if not senha_admin:
                senha_admin = secrets.token_urlsafe(16)
                print(f"[lab] senha do admin gerada para esta execução: {senha_admin}", file=sys.stderr)
            h = generate_password_hash
            usuarios = [("admin@glina.test", h(senha_admin), "admin"),
                        ("ana@glina.test", h(app.config.get("SENHA_ANA", "Ana-cotas-2026!")), "investidor"),
                        ("bruno@glina.test", h(app.config.get("SENHA_BRUNO", "Bruno-cotas-2026!")), "investidor")]
        db.executemany("INSERT INTO usuarios(email, senha, papel) VALUES (?,?,?)", usuarios)
        db.executemany("INSERT INTO investidores(usuario_id, nome, cpf, apelido, cotas) VALUES (?,?,?,?,?)",
                       [(2, "Ana Teste", "000.111.222-33", "ana", 12.5), (3, "Bruno Teste", "999.888.777-66", "bruno", 40.0)])
        db.commit()
        db.close()

    iniciar_banco()

    # ------------------------------------------------------------------ incidentes
    def registrar_suspeita(tipo: str, detalhe: str):
        ip = request.remote_addr or "?"
        evento = {"ts": time.strftime("%Y-%m-%d %H:%M:%S"), "ip": ip, "tipo": tipo, "detalhe": detalhe[:200]}
        with open(log_incidentes, "a", encoding="utf-8") as f:
            f.write(json.dumps(evento, ensure_ascii=False) + "\n")
        fila = falhas_por_ip[ip]
        agora = time.monotonic()
        fila.append(agora)
        while fila and agora - fila[0] > 300:
            fila.popleft()
        if len(fila) == app.config["LIMIAR_INCIDENTE"]:
            alerta = {"ip": ip, "eventos_5min": len(fila), "ultimo": tipo}
            app.config["ALERTAS"].append(alerta)
            print(f"[ALERTA DE INCIDENTE] {alerta}", file=sys.stderr)  # aqui entraria e-mail/Slack/PagerDuty

    # ------------------------------------------------------------------ proteções globais (modo seguro)
    @app.before_request
    def protecoes():
        if vulneravel or request.path == "/saude":
            return
        maximo, janela = app.config["LIMITE_GLOBAL"]
        if not limite.permitir("global:" + (request.remote_addr or "?"), maximo, janela):
            registrar_suspeita("excesso_requisicoes", request.path)
            return jsonify(erro="Muitas requisições. Tente de novo em alguns segundos."), 429
        if request.method == "POST":
            if not session.get("csrf") or request.form.get("csrf") != session.get("csrf"):
                registrar_suspeita("csrf_invalido", request.path)
                abort(400)

    @app.after_request
    def cabecalhos(resp):
        if not vulneravel:
            resp.headers["Content-Security-Policy"] = "default-src 'self'; script-src 'none'; object-src 'none'; frame-ancestors 'none'"
            resp.headers["X-Content-Type-Options"] = "nosniff"
            resp.headers["X-Frame-Options"] = "DENY"
            resp.headers["Referrer-Policy"] = "no-referrer"
        return resp

    def csrf_token():
        if "csrf" not in session:
            session["csrf"] = secrets.token_urlsafe(24)
        return session["csrf"]

    def usuario_atual():
        uid = session.get("uid")
        if not uid:
            return None
        return conectar().execute("SELECT * FROM usuarios WHERE id = ?", (uid,)).fetchone()

    def pagina(corpo_tpl, **ctx):
        corpo = render_template_string(corpo_tpl, csrf=csrf_token(), vulneravel=vulneravel, **ctx)
        return render_template_string(BASE, corpo=corpo, modo=modo, usuario=usuario_atual())

    # ------------------------------------------------------------------ rotas
    @app.get("/saude")
    def saude():
        return jsonify(ok=True, modo=modo)

    @app.route("/", methods=["GET"])
    def inicio():
        return redirect("/painel" if session.get("uid") else "/login")

    @app.route("/login", methods=["GET", "POST"])
    def login():
        if request.method == "GET":
            return pagina(LOGIN, erro=None)
        email, senha = request.form.get("email", ""), request.form.get("senha", "")
        db = conectar()
        if vulneravel:
            # V1: SQL montado com texto do usuário -> SQL injection.  V6: sem limite de tentativas.
            sql = f"SELECT * FROM usuarios WHERE email = '{email}' AND senha = '{senha}'"
            try:
                u = db.execute(sql).fetchone()
            except sqlite3.Error as e:
                return pagina(LOGIN, erro=f"Erro no banco: {e}"), 500  # e ainda vaza o erro
        else:
            maximo, janela = app.config["LIMITE_LOGIN"]
            if not limite.permitir("login:" + (request.remote_addr or "?"), maximo, janela):
                registrar_suspeita("forca_bruta_login", email)
                return pagina(LOGIN, erro="Muitas tentativas. Aguarde um minuto."), 429
            if any(t in email for t in ("'", "--", ";", "/*")):
                registrar_suspeita("tentativa_sql_injection", email)
            u = db.execute("SELECT * FROM usuarios WHERE email = ?", (email,)).fetchone()
            if u and not check_password_hash(u["senha"], senha):
                u = None
        if not u:
            if not vulneravel:
                registrar_suspeita("login_falhou", email)
            return pagina(LOGIN, erro="E-mail ou senha inválidos."), 401
        session.clear()  # nova sessão a cada login (evita fixação de sessão)
        session["uid"] = u["id"]
        session["csrf"] = secrets.token_urlsafe(24)  # token CSRF novo junto com a sessão nova
        session.permanent = not vulneravel
        return redirect("/painel")

    @app.get("/sair")
    def sair():
        session.clear()
        return redirect("/login")

    @app.get("/painel")
    def painel():
        u = usuario_atual()
        if not u:
            return redirect("/login")
        db = conectar()
        if u["papel"] == "admin":
            return pagina(PAINEL_ADMIN, investidores=db.execute("SELECT * FROM investidores").fetchall(),
                          blocos=len(ledger.blocos()), integra=ledger.integra())
        inv = db.execute("SELECT * FROM investidores WHERE usuario_id = ?", (u["id"],)).fetchone()
        return pagina(PAINEL_INV, inv=inv)

    @app.post("/perfil")
    def perfil():
        u = usuario_atual()
        if not u:
            abort(401)
        apelido = request.form.get("apelido", "")
        if not vulneravel:
            apelido = apelido.strip()[:40]  # validação de entrada (o escape fica no template)
        conectar().execute("UPDATE investidores SET apelido = ? WHERE usuario_id = ?", (apelido, u["id"]))
        conectar().commit()
        return redirect("/painel")

    @app.get("/api/investidores/<int:inv_id>")
    def api_investidor(inv_id):
        u = usuario_atual()
        if not u:
            abort(401)
        inv = conectar().execute("SELECT * FROM investidores WHERE id = ?", (inv_id,)).fetchone()
        if not inv:
            abort(404)
        # V5 (IDOR): no modo vulnerável qualquer usuário logado lê CPF e saldo de qualquer investidor.
        if not vulneravel and u["papel"] != "admin" and inv["usuario_id"] != u["id"]:
            registrar_suspeita("acesso_indevido_idor", f"usuario {u['id']} tentou investidor {inv_id}")
            abort(404)  # 404 em vez de 403: não confirma que o ID existe
        return jsonify(dict(inv))

    @app.post("/documentos")
    def documentos():
        u = usuario_atual()
        if not u:
            abort(401)
        f = request.files.get("arquivo")
        if not f or not f.filename:
            abort(400)
        if vulneravel:
            # V4: aceita qualquer arquivo, com o nome que vier (inclusive ../ e .html com script).
            nome = f.filename
        else:
            ext = pathlib.Path(f.filename).suffix.lower()
            inicio = f.stream.read(8)
            f.stream.seek(0)
            if ext not in TIPOS_PERMITIDOS or not inicio.startswith(TIPOS_PERMITIDOS[ext]):
                registrar_suspeita("upload_bloqueado", f.filename)
                return jsonify(erro="Envie PDF, PNG ou JPG."), 415
            nome = uuid.uuid4().hex + ext  # nunca usa o nome do usuário no disco
            secure_filename(nome)
        destino = (dados / "uploads" / nome)
        destino.parent.mkdir(parents=True, exist_ok=True)
        f.save(destino)
        conectar().execute("INSERT INTO documentos(usuario_id, arquivo) VALUES (?,?)", (u["id"], nome))
        conectar().commit()
        return jsonify(ok=True, arquivo=nome, url=f"/documentos/{nome}")

    @app.get("/documentos/<path:nome>")
    def ver_documento(nome):
        u = usuario_atual()
        if not u:
            abort(401)
        if vulneravel:
            return send_from_directory(dados / "uploads", nome)  # servido inline: .html vira página com script
        doc = conectar().execute("SELECT * FROM documentos WHERE arquivo = ?", (nome,)).fetchone()
        if not doc or (doc["usuario_id"] != u["id"] and u["papel"] != "admin"):
            abort(404)
        return send_from_directory(dados / "uploads", nome, as_attachment=True)

    @app.post("/admin/emitir")
    def emitir():
        u = usuario_atual()
        if not u or u["papel"] != "admin":
            abort(403)
        inv_id, cotas = request.form.get("investidor_id", ""), request.form.get("cotas", "")
        if vulneravel:
            # V7: grava no ledger o que vier, sem validar (negativo, absurdo, investidor inexistente).
            if cadeia:
                return gravar_na_cadeia(inv_id, cotas, u)
            bloco = ledger.gravar({"investidor": inv_id, "cotas": cotas, "por": u["email"]})
            return jsonify(ok=True, bloco=bloco)
        try:
            inv_id_i, cotas_f = int(inv_id), float(cotas)
        except ValueError:
            return jsonify(erro="Dados inválidos."), 400
        db = conectar()
        if not (0 < cotas_f <= 10_000) or not db.execute("SELECT 1 FROM investidores WHERE id = ?", (inv_id_i,)).fetchone():
            registrar_suspeita("emissao_invalida", f"{inv_id}:{cotas}")
            return jsonify(erro="Emissão recusada: valor fora do limite ou investidor inexistente."), 422
        if cadeia:
            resp = gravar_na_cadeia(inv_id_i, cotas_f, u)
            if resp.status_code != 200:
                return resp
        db.execute("UPDATE investidores SET cotas = cotas + ? WHERE id = ?", (cotas_f, inv_id_i))
        db.commit()
        if cadeia:
            return resp
        bloco = ledger.gravar({"investidor": inv_id_i, "cotas": cotas_f, "por": u["email"]})
        return jsonify(ok=True, bloco=bloco)

    def gravar_na_cadeia(inv_id, cotas, u):
        """Grava a emissão no contrato CotaGLN. O contrato é a segunda camada: recusa o que viola as regras."""
        carteira = cadeia.carteira_do_investidor(inv_id) if str(inv_id).lstrip("-").isdigit() else None
        try:
            if carteira is None:
                raise app.config["RECUSADO"]("InvestidorNaoVerificado")
            recibo = cadeia.emitir(carteira, float(cotas))
        except (ValueError, app.config["RECUSADO"]) as e:
            if not vulneravel:
                registrar_suspeita("emissao_recusada_pelo_contrato", f"{inv_id}:{cotas}:{e}")
            return jsonify(erro=f"O contrato recusou: {e}"), 422
        return jsonify(ok=True, onchain={"bloco": recibo.blockNumber, "tx": recibo.transactionHash.hex(),
                                         "carteira": carteira, "saldo_onchain": cadeia.saldo(carteira)})

    app.ledger = ledger
    app.cadeia = cadeia
    return app


if __name__ == "__main__":
    aplicacao = create_app()
    if aplicacao.config["MODO"] == "vulneravel":
        print("ATENÇÃO: modo VULNERÁVEL. Só em 127.0.0.1, com dados fictícios.", file=sys.stderr)
    aplicacao.run(host="127.0.0.1", port=int(os.environ.get("PORTA", 5000)), threaded=True)
