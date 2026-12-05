"""Teste de sobrecarga na SUA cópia local do laboratório (nunca contra sistemas de terceiros).

    1) em um terminal:  python app.py                  (ou MODO=vulneravel python app.py)
    2) em outro:        python carga.py --n 2000 --threads 50

Mostra quantas requisições passaram, quantas foram barradas (429) e se /saude seguiu respondendo.
"""
import argparse
import collections
import concurrent.futures
import time
import urllib.error
import urllib.request

p = argparse.ArgumentParser()
p.add_argument("--url", default="http://127.0.0.1:5000")
p.add_argument("--n", type=int, default=2000)
p.add_argument("--threads", type=int, default=50)
a = p.parse_args()
if not a.url.startswith(("http://127.0.0.1", "http://localhost")):
    raise SystemExit("Só é permitido testar a cópia local (127.0.0.1/localhost).")


def bater(_):
    try:
        with urllib.request.urlopen(a.url + "/login", timeout=5) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception:
        return "falha"


inicio = time.time()
with concurrent.futures.ThreadPoolExecutor(a.threads) as ex:
    resultados = collections.Counter(ex.map(bater, range(a.n)))
dur = time.time() - inicio
with urllib.request.urlopen(a.url + "/saude", timeout=5) as r:
    saude = r.status
print(f"{a.n} requisições em {dur:.1f}s ({a.n / dur:.0f}/s): {dict(resultados)}")
print(f"/saude depois da carga: {saude} -> serviço {'DE PÉ' if saude == 200 else 'CAIU'}")
