# Protocolo de verificação e resposta a golpes

Cenário fictício do Hacklab Glina 2026. Nomes, números e carteiras são inventados.

## 1. Protocolo do investidor: "isto é oficial?"

**Regra de ouro:** a Glina nunca pede senha, código de verificação, as 12 palavras da carteira, Pix para pessoa física, e nunca promete rentabilidade garantida.

| Passo | O que o investidor faz | Por que funciona |
|---|---|---|
| 1. Procurar o código | Todo comunicado oficial (e-mail, WhatsApp, PDF, push) traz um código `GLN-XXXX-XXXX`. Sem código, não é oficial. | O golpista não consegue criar um código que exista no registro. |
| 2. Conferir fora da mensagem | Abrir o ScamLina **digitando** `confere.glina.tech` ou pelo app, e nunca pelo link da mensagem. Colar o código, link, carteira, telefone, @perfil ou o texto inteiro. | O resultado vem de um **registro assinado** (ECDSA P-256). Se o registro for adulterado, o selo fica vermelho e nenhuma resposta é dada. |
| 3. Ler a tradução antes de assinar | Colar a transação na aba "Antes de assinar". Se aparecer **ILIMITADO**, **OUTRA carteira** ou **desconhecido**, parar. | O golpe moderno é a permissão assinada, não o link. A tradução mostra quem ganha acesso e o saldo antes e depois. |
| 4. Ligação de "assessor" | Desligar e ligar para a central (número no registro). A central confirma na hora se houve contato. | A empresa só recebe ligações, nunca liga pedindo dados. |

**Selo de sessão (próxima etapa):** durante um atendimento real, o app mostra um código de 6 dígitos que o assessor precisa dizer. Assessor que não sabe o código não é da Glina.

## 2. Resposta da empresa: os primeiros 30 minutos

| Tempo | Ação | Responsável |
|---|---|---|
| **0–5 min** | **Detectar e abrir o incidente.** Gatilhos: denúncia no app ou na central, pico de consultas "código não existe" ou "domínio imitado" no ScamLina, monitoramento de novos domínios parecidos (CT logs), alerta do laboratório (`[ALERTA DE INCIDENTE]`). O plantão abre o incidente, define a gravidade e nomeia **um** líder. | Plantão de segurança |
| **5–10 min** | **Confirmar e marcar como perigoso.** Guardar evidências (prints, cabeçalhos do e-mail, URL, carteira, número). Adicionar domínio, carteira, perfil ou telefone em `revogados` e **reassinar o registro** (`python ferramentas/assinar_registro.py` e `node ferramentas/assinar_pq.mjs`, assinatura híbrida ECDSA + ML-DSA). A partir daí, o ScamLina responde "perigo" para todo mundo. | Líder do incidente + segurança |
| **10–15 min** | **Conter.** Pedir derrubada do domínio (registrador e hospedagem), denunciar o perfil na rede social, pedir bloqueio da chave Pix ao banco do recebedor (MED), colocar em observação os saques das contas afetadas e pausar no contrato as carteiras envolvidas, se o contrato tiver lista de bloqueio. | Segurança + jurídico + operações |
| **15–20 min** | **Comunicar.** Push e banner no app com código GLN oficial: "Golpe em circulação usando o nome da Glina. Não clique em links de X. Confira sempre no ScamLina." Script para a central de atendimento. | Comunicação + atendimento |
| **20–30 min** | **Cuidar das vítimas.** Contato ativo com quem interagiu. Orientar boletim de ocorrência e revogação de autorizações (`approve`) já dadas. Registrar para reguladores, se exigido. Agendar a revisão pós-incidente (o que detectou, o que falhou, o que muda). | Atendimento + compliance |

### Modelo de aviso (push/WhatsApp oficial)

> **Glina, aviso de segurança · GLN-XXXX-XXXX**
> Há mensagens falsas usando o nome da Glina e pedindo Pix ou "validação de carteira". Nós nunca pedimos senha, código ou as 12 palavras. Confira qualquer mensagem em confere.glina.tech, digitando o endereço.

## 3. Cinco mensagens falsas, classificadas

| # | Mensagem (resumo) | Classificação | Sinais |
|---|---|---|---|
| 1 | "Sou seu assessor, mudei de número. Pix para chave CPF, rentabilidade garantida de 3% ao mês" | Perigo | troca de número, Pix para pessoa física, ganho garantido |
| 2 | "Sua conta será bloqueada hoje, informe o código SMS em glina-suporte.com" | Perigo | urgência, pede código, domínio com o nome da marca |
| 3 | "Você ganhou 50 cotas de bônus, conecte sua carteira em glina-airdrop.xyz" | Perigo | airdrop, "conectar carteira", domínio de terceiros |
| 4 | "Seu extrato está disponível (GLN-7K3F-92QA). Valide sua carteira com as 12 palavras" | Perigo | **copia um código verdadeiro**, mas pede as 12 palavras |
| 5 | Link `https://bit.ly/glina-bonus` | Atenção | encurtador esconde o destino |

Todas estão na bateria de testes do verificador (`verificador/casos.js`).
