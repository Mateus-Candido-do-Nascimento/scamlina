# Relatório do laboratório de segurança

## Sistema testado

- **"Painel de Cotas Glina"**, criado pelo próprio time para o desafio (`laboratorio/app.py`), versão 1.0, Python 3.13 + Flask 3.1.3 + SQLite.
- Componentes: login, painel do admin, painel do investidor, envio de documentos, API de investidores e a **rotina que grava no ledger de teste** (blocos encadeados por SHA-256, simulando a rede de teste).
- Ambiente: só a máquina do time (`127.0.0.1`), com dados inventados (Ana Teste, Bruno Teste, CPFs fictícios). Nenhum sistema da Glina ou de terceiros foi testado.
- **As falhas V1 a V7 foram deixadas de propósito** no `MODO=vulneravel` para a demonstração. O `MODO=seguro` é o mesmo código, com as correções.

## Falhas por gravidade

| # | Falha | Gravidade | O que um invasor consegue | Demonstração (teste) | Correção |
|---|---|---|---|---|---|
| V1 | **SQL injection no login** | Crítica | Entrar como **admin sem senha** (`' OR papel='admin' --`) e emitir cotas falsas no ledger. "Basta fazer o sistema escrever a mentira." | `test_v1_sql_injection_no_login` | Consulta parametrizada (`?`), verificação de hash da senha, registro da tentativa como incidente |
| V2 | **Segredo no código + senhas em texto puro + senha fraca** | Crítica | Quem lê o repositório pega o `SECRET_KEY` e **forja o cookie de admin**. Quem vaza o banco leva todas as senhas. | `test_v2_segredo_no_codigo_permite_forjar_sessao`, `test_v2_senhas_em_texto_puro` | `SECRET_KEY` vem do ambiente (ou é aleatório), senhas com hash (scrypt via Werkzeug), senha do admin fora do código, `.gitignore` de segredos |
| V7 | **Ledger grava qualquer coisa** | Alta | Gravar emissão negativa, absurda ou para investidor inexistente: registro financeiro adulterado "com carimbo de blockchain". | `test_v7_ledger_aceita_emissao_absurda` | Validação de tipo e de faixa (0 < cotas ≤ 10.000), investidor precisa existir, autor gravado no bloco, verificação de integridade da cadeia (`test_ledger_detecta_adulteracao`) |
| V5 | **IDOR na API** | Alta | Qualquer investidor logado lê **CPF e saldo de qualquer outro** trocando o número na URL. | `test_v5_idor_le_cpf_de_outro_investidor` | Checagem de dono ou admin. Responde 404 (não confirma que o ID existe). Tentativa registrada |
| V3 | **XSS armazenado** no apelido | Alta | Script roda **no navegador do admin** quando ele abre o painel (roubo de sessão, ações em nome dele). | `test_v3_xss_armazenado_no_painel_do_admin` | Escape automático (sem `\|safe`), limite de tamanho, CSP `script-src 'none'` |
| V4 | **Upload sem validação** | Alta | Enviar `.html` com script (XSS servido pelo próprio domínio) e **escrever fora da pasta** (`../`). | `test_v4_upload_de_html_malicioso`, `test_v4_upload_com_path_traversal` | Lista de tipos permitidos + checagem dos bytes iniciais, nome aleatório (UUID), limite de 2 MB, download como anexo, `nosniff`, dono do documento verificado |
| V6 | **Sem limite de requisições** | Média/Alta | Força bruta de senha ilimitada e sobrecarga (DoS) sem custo. | `test_v6_forca_bruta_sem_limite_e_alerta_de_incidente`, `test_v6_sobrecarga_servico_continua_de_pe`, `carga.py` | Limite por IP (login: 5/min, geral: 100 a cada 10 s), resposta 429 barata, `/saude` isento, **alerta de incidente** após 5 eventos suspeitos em 5 min |

## Segunda camada: o contrato na blockchain

Com `BLOCKCHAIN=1`, a emissão vai para o contrato `CotaGLN`, implantado numa EVM local (py-evm). O contrato aplica as regras sozinho, então mesmo um painel invadido não consegue tudo:

| Ataque | Painel vulnerável sem contrato | Com contrato | Teste |
|---|---|---|---|
| Admin via SQL injection emite 5.000 cotas | grava | **grava on-chain** (dentro das regras). Por isso o painel também precisa estar seguro | `test_invasao_do_painel_grava_mentira_na_blockchain` |
| Emitir 1.000.000 cotas | grava | **recusado**: `ValorForaDoLimite` | `test_contrato_recusa_emissao_absurda_mesmo_com_painel_vulneravel` |
| Chave de outra carteira tenta emitir | n/a | **recusado**: `SoEmissor` | `test_contrato_regras_diretas` |
| Emitir para carteira sem cadastro | grava | **recusado**: `InvestidorNaoVerificado` | `test_contrato_regras_diretas` |
| Chave do sistema roubada, emissões repetidas | ilimitado | **teto diário**: `LimiteDiarioExcedido`. Depois, `trocarEmissor` desliga a chave antiga | `test_contrato_regras_diretas` |
| Trocar o registro oficial por versão adulterada ou antiga | n/a | hash diferente do ancorado, e `VersaoAntiga` / `SoDono` | `test_registro_oficial_ancorado_na_blockchain` |

## Defesas de base (modo seguro)

- **Limite de requisições** contra força bruta e sobrecarga
- **Validação de entrada** (apelido, emissão de cotas, upload)
- **Segredos fora do código** (`SECRET_KEY`, `ADMIN_SENHA` por variável de ambiente, chave do registro em `.gitignore`)
- **Senhas e sessões:**
  - hash scrypt
  - sessão nova a cada login (contra fixação de sessão)
  - cookie `HttpOnly` e `SameSite=Strict` (`Secure` com `COOKIE_SEGURO=1`)
  - expiração de 30 min
  - **token CSRF** em todo POST
- **Cabeçalhos:** CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`
- **Monitoramento:** `incidentes.log` (JSON por linha) + `[ALERTA DE INCIDENTE]` quando o mesmo IP gera 5 eventos suspeitos em 5 minutos. Esse é o gatilho do minuto 0 do protocolo de 30 minutos.

## Resultados

```
pytest laboratorio/tests  ->  33 passed
  (12 testes x 2 modos + 3 x 2 da blockchain + regras do contrato + âncora + integridade do ledger;
   no modo vulnerável cada ataque FUNCIONA, no seguro cada ataque FALHA)
```

Teste de sobrecarga real (`carga.py`, 1.500 requisições, 40 threads, na cópia local):

| Modo | Atendidas | Barradas (429) | /saude depois |
|---|---|---|---|
| vulnerável | 1.500 | 0 | 200 |
| seguro | 100 | 1.400 | 200 |

**Leitura honesta:** nessa escala o modo vulnerável também não caiu. A diferença é que, nele, cada requisição chega à aplicação e ao banco, de modo que um atacante maior ou mais lento derruba o serviço. No seguro, o excesso é descartado antes de tocar no banco e gera alerta. Um DDoS de verdade precisa de proteção na borda (CDN/WAF). O limite na aplicação é a última camada, não a única.

## Limitações

- A blockchain é uma EVM local (py-evm) em memória, não uma testnet pública. O ledger em arquivo continua como modo sem blockchain.
- O limitador e o contador de incidentes ficam em memória. Com vários servidores, seria preciso Redis ou o WAF.
- O alerta de incidente sai no log e no console. A integração com e-mail, Slack ou PagerDuty é o próximo passo.
- Não foi feito teste com ferramentas automáticas (OWASP ZAP), só os ataques escritos à mão nos testes.
