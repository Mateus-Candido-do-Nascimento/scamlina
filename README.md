# ScamLina

**Hacklab Glina 2026 · Desafio 10: "Não caia no golpe nem deixe invadir"**

**Site:** https://mateus-candido-do-nascimento.github.io/scamlina/ · **Vídeo pitch:** [`video/scamlina-pitch.mp4`](video/scamlina-pitch.mp4) (2min31s, legendado)

> Isso é mesmo da Glina? Confira em 10 segundos, antes de clicar, pagar ou assinar.
> Pronto para a era pós-quântica: o registro oficial é assinado com ECDSA + ML-DSA-65 (NIST FIPS 204).
> E o sistema que escreve na blockchain? Mostramos as portas abertas e provamos, com testes, que fechamos cada uma.

Cenário e dados **100% fictícios**. Nenhum sistema real foi testado. O ScamLina explica e alerta, mas não recomenda investimentos.

## O problema

Golpistas se passam por assessores e pela empresa: perfis falsos, domínios parecidos, PDFs com logo. O golpe mais caro em cripto nem é o link, e sim a **permissão assinada** sem entender. E, do outro lado, ninguém precisa quebrar a blockchain: basta invadir o sistema comum que escreve nela.

**E o próximo golpe já tem data para começar.** Em 04/12/2026 a Hyperliquid anunciou que vai propor, no 1º trimestre de 2027, a troca do ECDSA da sua rede por assinatura pós-quântica ([Cointelegraph Brasil](https://cointelegraph.com.br/news/hyperliquid-post-quantum-technical-proposal-q1-2027)). Todo verificador antigolpe depende de uma assinatura digital, e quase todas usam ECDSA. Quando um computador quântico quebrar a ECDSA, quem tiver a chave da empresa fabrica comunicados "oficiais" perfeitos, e o verificador passa a confirmar o golpe. **O golpe do futuro é falsificar a assinatura oficial.** O ScamLina foi feito para os dois momentos.

## A solução, em cinco partes

### 1. Verificador "ScamLina" (`verificador/`)

Uma caixa só. A pessoa cola **link, código de comunicado `GLN-XXXX-XXXX`, carteira, telefone, @perfil, a mensagem inteira ou uma transação**, e o ScamLina responde **OFICIAL / NÃO RECONHECIDO / REVOGADO**, com risco **baixo / atenção / perigo** e os motivos em português.

- **Registro oficial assinado:** a empresa publica a lista do que é oficial (domínios, telefones, perfis, carteiras, comunicados, revogados) assinada **duas vezes**: **ECDSA P-256** (clássica) e **ML-DSA-65** (pós-quântica, FIPS 204). O navegador confere as duas antes de responder. Se o registro for adulterado, o selo fica vermelho e nada é respondido (há um botão que simula isso).
- **Heurísticas antigolpe:**
  - imitação de domínio (gl1na, glinna, punycode, `glina.tech.golpe.com`, truque do `@`, IP)
  - link encurtado
  - envenenamento de endereço de carteira
  - código inventado
  - perfil imitando a marca
  - frases de golpe (pede senha ou código, 12 palavras, Pix para pessoa física, ganho garantido, "conecte sua carteira", urgência, troca de número)
  - mensagem que **copia um código verdadeiro** mas pede as 12 palavras
- **Antes de assinar:** decodifica transações fictícias (`approve`, `increaseAllowance`, `transfer`, `transferFrom`, `setApprovalForAll`, `permit`, `deposit` e `redeem` de cotas). Mostra **função, parâmetros, contrato**, alerta de **autorização ilimitada**, **endereço desconhecido** e **dinheiro indo para OUTRA carteira**. Também traz a **simulação do saldo antes e depois**, a tabela de **quem ganha permissão** e o resumo em 1 ou 2 frases. A estrutura (validação + sinais + simulação de ativos + exposições) se inspira no desenho público de scanners de transação de mercado.
- **Faixa de blocos ao vivo** no topo (clique num cubo para abrir o bloco no explorador) e veredito em forma de recibo.
- **Testes à vista:** 36 casos legítimos e maliciosos, com acertos, erros e **taxa de falsos positivos** na própria página.

### 2. Laboratório de segurança (`laboratorio/`)

O "Painel de Cotas" fictício, criado pelo time: login, painel do admin, envio de documentos, SQLite e a rotina que grava no ledger de teste (blocos encadeados por hash). O mesmo código roda em `MODO=vulneravel` (7 falhas deixadas **de propósito**) e `MODO=seguro` (corrigido).

**Falhas demonstradas:**
- SQL injection (entrar como admin sem senha)
- segredo no código (forjar cookie de admin) e senhas em texto puro
- ledger sem validação (emitir −1.000.000 cotas)
- IDOR (ler o CPF de outro investidor)
- XSS armazenado
- upload malicioso e path traversal
- falta de limite de requisições (força bruta e DoS)

Cada ataque é um teste automatizado que **passa no vulnerável e é bloqueado no seguro**. Detalhes em [docs/RELATORIO_LABORATORIO.md](docs/RELATORIO_LABORATORIO.md).

### 3. Blockchain de verdade (`blockchain/` e `web/`)

O contrato Solidity **`CotaGLN`** roda em duas EVMs reais:
- **No navegador** (aba **Explorador**): a EVM do ethereumjs executa o mesmo bytecode compilado (solc 0.8.24). A página mostra blocos encadeados pelo hash do pai, transações decodificadas, eventos, o contrato e indicadores, como num Etherscan. Tem também o console **"Tente burlar o contrato"**: painel invadido emitindo 20.000 cotas, atacante emitindo para si, carteira sem cadastro, reancorar registro antigo e pausa de emergência. As tentativas aparecem como blocos vermelhos, com o erro do contrato (`ValorForaDoLimite`, `SoEmissor`…) explicado em português.
- **No laboratório** (Python, py-evm via eth-tester): o painel Flask grava no contrato.

Regras e testes:

- **Regras no próprio contrato** (segunda camada de defesa):
  - só a carteira do sistema emite
  - só para investidor verificado
  - até 10.000 cotas por emissão e 50.000 por dia
  - pausa de emergência
  - troca da chave do emissor em caso de incidente
- **Âncora do registro oficial:** o SHA-256 do registro assinado é gravado no contrato (`ancorarRegistro`), sem permitir voltar para uma versão antiga. O verificador mostra a faixa de blocos e confere se o registro exibido é o mesmo que está on-chain.
- **O laboratório grava no contrato** (`BLOCKCHAIN=1`). Os testes mostram as duas camadas:
  - Com o painel invadido por SQL injection, o invasor **grava 5.000 cotas falsas on-chain** ("basta fazer o sistema escrever a mentira").
  - O **contrato recusa 1.000.000 de cotas** mesmo com o painel vulnerável (`ValorForaDoLimite`).
  - A chave roubada esbarra no **teto diário**, e a empresa **troca o emissor**.

### 4. Pós-quântico (aba própria no site)

Em 04/12/2026 a Hyperliquid anunciou que vai propor, no 1º trimestre de 2027, a troca do seu ECDSA secp256k1 por assinatura resistente a computação quântica ([Cointelegraph Brasil](https://cointelegraph.com.br/news/hyperliquid-post-quantum-technical-proposal-q1-2027)). O ScamLina já faz isso no que controla:
- **Assinatura híbrida do registro oficial:** ECDSA P-256 + **ML-DSA-65** (FIPS 204, reticulados), feita por `ferramentas/assinar_pq.mjs`. O registro só vale se as duas conferirem. Hoje a ECDSA protege. Quando um computador quântico quebrar a ECDSA (algoritmo de Shor), a ML-DSA continua valendo.
- **Simulação do ataque quântico:** com a ECDSA "forjada", um verificador comum diria OFICIAL para a carteira do golpista. O ScamLina confere a ML-DSA de verdade no navegador, ela não bate, e o registro é recusado.
- **Linha do tempo do momento atual:** CNSA 2.0 da NSA (2022, migração até 2035), padrões FIPS 203/204/205 do NIST (ago/2024) e o anúncio da Hyperliquid (dez/2026).
- **Painel de prontidão quântica:** o estado de cada camada (ECDSA, ML-DSA, âncora SHA-256, carteiras EVM) e a lista de **carteiras com chave pública exposta**. Quem já assinou transação publicou a chave na cadeia, e por isso será alvo quando houver computador quântico.
- O logo traz a ideia: dentro da lente há uma grade de pontos (o reticulado da ML-DSA) e, em volta, uma órbita com um qubit.

### 5. Protocolo (`docs/PROTOCOLO.md`)

Protocolo do investidor em 3 passos, roteiro dos **primeiros 30 minutos de um golpe** (detectar, revogar no registro assinado, conter, comunicar, cuidar das vítimas) e 5 mensagens falsas classificadas.

## Como rodar

Requisitos: Python 3.11+ e Node 20+.

```bash
pip install -r requirements.txt

# Verificador (qualquer servidor estático serve)
python -m http.server 8000 -d verificador      # abra http://localhost:8000

# Dependências JS (EVM no navegador, ML-DSA, empacotador)
npm install
npm run build        # gera verificador/vendor/scamlina-web.js
npm test             # EVM no navegador (6) + verificador (9)

# Laboratório: testes (sobem os dois modos sozinhos)
python -m pytest laboratorio/tests -v

# Blockchain local: implantar o contrato e ancorar o registro (atualiza verificador/ancora_onchain.js)
python blockchain/ancorar.py

# Laboratório: rodar na sua máquina (BLOCKCHAIN=1 grava no contrato CotaGLN)
cd laboratorio
python app.py                                  # modo seguro (senha do admin aparece no console)
MODO=vulneravel python app.py                  # modo vulnerável (admin@glina.test / admin123)
python carga.py --n 2000 --threads 50          # teste de sobrecarga na cópia local
```

No Windows (PowerShell): `$env:MODO="vulneravel"; python app.py`.

Para regerar o registro assinado depois de editar `ferramentas/registro_oficial.json`:
```bash
python ferramentas/assinar_registro.py   # ECDSA: cria a chave privada local (fora do Git) e reassina
node ferramentas/assinar_pq.mjs          # ML-DSA-65: segunda assinatura, pós-quântica
python blockchain/ancorar.py             # novo hash ancorado + artefato do contrato
```

Para regravar o vídeo (Edge + ffmpeg; a voz pt-BR do Windows só marca o ritmo das cenas):
```bash
npm run video        # dirige o site, legenda e gera video/scamlina-pitch.mp4 (sem voz; use -- --com-voz para narrar)
```

## Resultados

| O quê | Resultado |
|---|---|
| Bateria do verificador (36 casos) | **35/36 acertos (97,2%)**, **21/21 golpes detectados**, **0/15 falsos positivos** |
| Erro conhecido | Link completo do LinkedIn oficial (`linkedin.com/company/glina`) sai como "atenção": o registro guarda o perfil, não a URL. Próximo passo: reconhecer URLs de perfis oficiais. |
| Falso positivo corrigido durante o desenvolvimento | A v1 marcava como perigo o comunicado oficial que dizia "código de verificação do comunicado". A regra passou a exigir um **pedido** ("informe/envie/digite… a senha/código"). |
| Testes JS (`npm test`) | 15/15: verificador 9/9 e EVM no navegador 6/6 (limite por emissão, emissor falso, KYC, limite diário, pausa, versão antiga, encadeamento) |
| Assinatura híbrida | ECDSA P-256 + ML-DSA-65 conferidas no navegador. Registro adulterado: as duas falham e o hash difere do ancorado |
| Testes do laboratório + blockchain (`pytest`) | 33/33 (cada ataque funciona no vulnerável e falha no seguro; o contrato barra o que o painel deixou passar) |
| Sobrecarga real, 1.500 req / 40 threads | seguro: 100 atendidas, 1.400 barradas (429), `/saude` OK · vulnerável: 1.500 atendidas, todas chegando ao banco |

## O que existe no mercado (e o que fazemos diferente)

- **Verificação de canal:** Revolut e Monzo mostram no app se uma ligação é deles. Há também Meta Verified, remetente verificado no SMS e BIMI no e-mail.
- **Phishing:** Google Safe Browsing, Netcraft e ScamSniffer (cripto).
- **Antes de assinar:** Blockaid (nas grandes carteiras), Rabby, Pocket Universe e Wallet Guard.
- **Treino de segurança:** OWASP Juice Shop, DVWA, ZAP e Burp.

**Diferencial:** uma caixa só para tudo; registro **assinado pela própria empresa** (e não uma lista de terceiros), já com **assinatura pós-quântica**; o contrato rodando de verdade no navegador para qualquer pessoa auditar; linguagem para leigo e foco em **cota tokenizada**; e, no mesmo projeto, o protocolo de resposta e a segurança do sistema que grava no ledger.

## Limitações

- A chave pública é distribuída no mesmo arquivo do registro: o selo detecta alteração do conteúdo, mas não a troca conjunta de conteúdo, chave e assinatura. Em produção, a chave ficaria fixada no app e o hash seria lido direto da rede.
- Os 36 casos de teste foram escritos pelos mesmos autores das regras: medem consistência, não são validação independente.
- A blockchain não é uma testnet pública. A EVM do navegador executa o bytecode de verdade, mas os blocos são montados pelo explorador (hash do pai, número, horário e transações), sem consenso nem assinatura de transação. Próximo passo: implantar o mesmo contrato na Sepolia.
- A ML-DSA-65 roda em JavaScript puro (@noble/post-quantum). As carteiras EVM continuam ECDSA até a rede ter um padrão pós-quântico: o painel mostra o risco, não o resolve.
- Heurísticas são regras escritas à mão. Podem errar com golpes novos, e por isso o veredito final vem sempre do **registro assinado**, não da heurística.
- O decodificador cobre funções padrão (ERC-20, ERC-721, ERC-2612, ERC-4626) com tipos estáticos.
- Saldos da simulação são de uma carteira de demonstração.
- O laboratório usa limitador em memória e só roda local.

## Estrutura

```
verificador/   index.html, nucleo.js (heurísticas + decodificador), casos.js, registro_assinado.js, cotagln_artefato.js, vendor/scamlina-web.js, testes.test.js
web/           scamlina-web.mjs (EVM no navegador + ML-DSA), cadeia.test.mjs
laboratorio/   app.py (modos vulnerável/seguro), tests/test_falhas.py, carga.py
blockchain/    CotaGLN.sol, cadeia.py (EVM local), ancorar.py
ferramentas/   registro_oficial.json, assinar_registro.py (ECDSA), assinar_pq.mjs (ML-DSA-65)
marca/         gerar.mjs, aplicar.mjs, logos SVG
video/         gravar.mjs, narrar.ps1, scamlina-pitch.mp4
docs/          PROTOCOLO.md, RELATORIO_LABORATORIO.md, ENTREGA.md
```

## Fontes e dependências

- Flask 3.1 (BSD-3), cryptography (Apache-2.0/BSD), pytest (MIT), web3.py, eth-tester e py-evm (MIT), py-solc-x (MIT), Solidity 0.8.24 (GPL-3.0, só o compilador)
- @ethereumjs/evm e @ethereumjs/util (MPL-2.0), @noble/post-quantum e @noble/hashes (MIT), esbuild (MIT)
- Vídeo: playwright-core (Apache-2.0) dirigindo o Microsoft Edge, voz Microsoft Maria (Windows), ffmpeg-static (ffmpeg, só ferramenta de montagem)
- FIPS 204 (ML-DSA), NIST · notícia da Hyperliquid: Cointelegraph Brasil, 04/12/2026
- Referências visuais: padrão de exploradores de blocos (Etherscan) e de prévia de assinatura de carteiras (Rabby, Uniswap)
- Fontes Exo 2 e Inter (Google Fonts, OFL)
- Seletores de função dos padrões ERC-20/721/2612/4626 (Ethereum Improvement Proposals)
- OWASP Top 10 (categorias das falhas do laboratório)
- Enunciado do desafio 10 em hacklabglina.com

## Uso de IA

O código, os testes e os rascunhos dos documentos foram gerados com o **Claude (Anthropic)**, que também executou os testes e produziu os números apresentados. O participante escolheu o desafio, definiu o escopo e deu as direções do projeto (incluindo blockchain local, identidade visual e a parte pós-quântica). O vídeo foi gravado pelo Claude dirigindo o próprio site num navegador, só com legendas. Nenhum dado pessoal real foi usado no cenário.

## Licença

MIT. Logo ScamLina próprio (`marca/`).
