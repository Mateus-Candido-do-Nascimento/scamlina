"""Assina o registro oficial com ECDSA P-256 e gera verificador/registro_assinado.js.

Uso:
    python ferramentas/assinar_registro.py

A chave privada fica em ferramentas/.chave_privada.pem (fora do Git, ver .gitignore).
Se ela não existir, é criada. Em produção, a chave ficaria num cofre (HSM/KMS) e
só o time de segurança assinaria o registro.
"""
import base64
import json
import pathlib

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature

RAIZ = pathlib.Path(__file__).resolve().parent.parent
CHAVE = RAIZ / "ferramentas" / ".chave_privada.pem"
ENTRADA = RAIZ / "ferramentas" / "registro_oficial.json"
SAIDA = RAIZ / "verificador" / "registro_assinado.js"


def b64url(n: int) -> str:
    return base64.urlsafe_b64encode(n.to_bytes(32, "big")).rstrip(b"=").decode()


def carregar_ou_criar_chave() -> ec.EllipticCurvePrivateKey:
    if CHAVE.exists():
        return serialization.load_pem_private_key(CHAVE.read_bytes(), password=None)
    chave = ec.generate_private_key(ec.SECP256R1())
    CHAVE.write_bytes(
        chave.private_bytes(
            serialization.Encoding.PEM,
            serialization.PrivateFormat.PKCS8,
            serialization.NoEncryption(),
        )
    )
    print(f"Nova chave privada criada em {CHAVE} (NÃO vai para o Git)")
    return chave


def main() -> None:
    chave = carregar_ou_criar_chave()
    # Forma canônica: JSON compacto, chaves ordenadas. É exatamente esse texto que é assinado.
    conteudo = json.dumps(json.loads(ENTRADA.read_text(encoding="utf-8")), ensure_ascii=False,
                          sort_keys=True, separators=(",", ":"))
    der = chave.sign(conteudo.encode("utf-8"), ec.ECDSA(hashes.SHA256()))
    r, s = decode_dss_signature(der)
    assinatura = base64.b64encode(r.to_bytes(32, "big") + s.to_bytes(32, "big")).decode()
    pub = chave.public_key().public_numbers()
    jwk = {"kty": "EC", "crv": "P-256", "x": b64url(pub.x), "y": b64url(pub.y), "ext": True}
    js = (
        "// Gerado por ferramentas/assinar_registro.py — não edite à mão.\n"
        "// Qualquer alteração no conteúdo invalida a assinatura (o verificador mostra isso).\n"
        "var REGISTRO_ASSINADO = " + json.dumps(
            {"conteudo": conteudo, "assinatura": assinatura, "chave_publica": jwk, "algoritmo": "ECDSA P-256 / SHA-256"},
            ensure_ascii=False, indent=2) + ";\n"
        "if (typeof module !== 'undefined') module.exports = REGISTRO_ASSINADO;\n"
    )
    SAIDA.write_text(js, encoding="utf-8")
    print(f"Registro assinado gravado em {SAIDA}")


if __name__ == "__main__":
    main()
