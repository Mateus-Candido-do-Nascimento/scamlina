# Textos para colar em "Meu projeto" (hacklabglina.com/times)

## Nome do projeto
ScamLina

## Resumo (curto)
ScamLina: o verificador antigolpe pronto para a era pós-quântica. O investidor cola o que recebeu (link, código do comunicado, carteira, telefone, @perfil, mensagem ou transação) e em 10 segundos sabe se é oficial. A conferência é feita contra um registro da empresa com assinatura híbrida: ECDSA + ML-DSA-65, o padrão pós-quântico do NIST. Assim, nem quem quebrar a ECDSA com um computador quântico consegue fabricar um comunicado "oficial". Antes de assinar, o ScamLina traduz a transação em português. O contrato Solidity da cota roda numa EVM dentro do navegador, com explorador e console para tentar burlar as regras. E um laboratório prova, com testes, que as falhas do sistema que grava no ledger foram fechadas.

## Detalhes do projeto
**Problema:** golpistas imitam a empresa (domínios parecidos, perfis falsos, falso assessor), e o golpe mais caro em cripto é a permissão assinada sem entender. Ninguém precisa quebrar a blockchain: basta invadir o sistema comum que escreve nela.

**O momento atual:** em 04/12/2026 a Hyperliquid anunciou que vai propor, no 1º trimestre de 2027, a troca do ECDSA da sua rede por assinatura pós-quântica, depois de alertas de agências de segurança dos EUA. Polygon e BNB Chain também aceleram a transição. Todo verificador antigolpe depende de uma assinatura digital, e quase todas usam ECDSA. Quando um computador quântico quebrar a ECDSA (algoritmo de Shor), quem tiver a chave da empresa fabrica comunicados "oficiais" perfeitos, e o verificador passa a confirmar o golpe. **O golpe do futuro é falsificar a assinatura oficial.**

**Solução:**
1. **Verificador:** registro oficial com assinatura híbrida, ECDSA P-256 + ML-DSA-65 (pós-quântica, FIPS 204), conferida no navegador. Heurísticas contra imitação de domínio, punycode, link encurtado, envenenamento de endereço, código inventado, perfil falso e frases de golpe. Resultado OFICIAL / NÃO RECONHECIDO / REVOGADO com risco baixo/atenção/perigo.
2. **Antes de assinar:** decodifica approve, permit, setApprovalForAll, transfer, deposit e redeem de cotas. Alerta de autorização ilimitada, endereço desconhecido e dinheiro indo para outra carteira. Simulação de saldo antes e depois e resumo em português.
3. **Contrato Solidity CotaGLN em EVM real:** roda no navegador (ethereumjs, pílula Blockchain, estilo Etherscan, com o console "tente burlar o contrato") e no laboratório (py-evm). Regras de emissão no próprio contrato (segunda camada de defesa) e hash do registro oficial ancorado on-chain, conferido pelo verificador.
4. **Pós-quântico (pílula própria):** o registro já é assinado com ECDSA + ML-DSA-65 e só vale se as duas conferirem. A pílula traz a linha do tempo do momento atual (CNSA 2.0, FIPS 203/204/205 do NIST, anúncio da Hyperliquid) e uma **simulação do ataque quântico**: com a ECDSA forjada, um verificador comum diria "OFICIAL" para a carteira do golpista, e o ScamLina recusa o registro, porque a ML-DSA, conferida de verdade no navegador, não bate. Também mostra quais carteiras já expuseram a chave pública na cadeia.
5. **Laboratório (Flask):** painel fictício com modo vulnerável e seguro. Falhas: SQL injection, segredo no código, senhas em texto puro, IDOR, XSS, upload malicioso, path traversal, falta de limite de requisições e ledger sem validação. As correções incluem consultas parametrizadas, hash de senha, segredos no ambiente, CSRF, CSP, validação, limite de requisições e alerta de incidente.
6. **Protocolo:** 3 passos para o investidor + roteiro dos primeiros 30 minutos de um golpe.

**Resultados medidos:** 35/36 acertos na bateria de casos, 21/21 golpes detectados, 0 falsos positivos. 33/33 testes do laboratório e da blockchain em Python, mais 15/15 em JavaScript (EVM no navegador e verificador) (cada ataque funciona no vulnerável e falha no seguro, e o contrato recusa o que o painel deixou passar). Teste de sobrecarga: 1.400 de 1.500 requisições barradas, serviço de pé.

Cenário e dados 100% fictícios. Testes só na cópia local do time.

## Uso de IA
O código, os testes e os rascunhos dos documentos foram gerados com o Claude (Anthropic), que também executou os testes e produziu os números apresentados. O participante escolheu o desafio, definiu o escopo e deu as direções do projeto (incluindo blockchain local, identidade visual e a parte pós-quântica). O vídeo foi gravado pelo Claude dirigindo o próprio site num navegador, só com legendas. Nenhum dado pessoal real foi usado no cenário.

## Vídeo pitch
Arquivo pronto: `video/scamlina-pitch.mp4` (1min31s, 1280×720, legendado, sem narração). Para o formulário, suba no YouTube como "não listado" e cole o link. Regravar: `npm run video`.

### Roteiro (11 cenas)
- **0:00 · Gancho.** A mensagem do falso assessor chega no celular: "Isso é mesmo da Glina?"
- **0:06 · Verificar.** A mensagem colada dá PERIGO; o link `gl1na.tech` não é reconhecido; o código verdadeiro dá OFICIAL.
- **0:29 · Antes de assinar.** Aprovação ilimitada a um endereço desconhecido: NÃO ASSINE.
- **0:39 · Momento atual.** Hyperliquid e a troca do ECDSA: o golpe do futuro é falsificar a assinatura oficial.
- **0:48 · Simulação quântica.** Verificador só com ECDSA diz OFICIAL; o ScamLina recusa (ML-DSA-65 não confere).
- **1:00 · Blockchain.** Painel invadido manda emitir 20.000 cotas e o contrato recusa.
- **1:10 · Números.** 35/36 acertos, 21/21 golpes, 0 falsos positivos.
- **1:17 · Laboratório.** 33 testes: cada ataque passa no vulnerável e falha no seguro.
- **1:24 · Fecho.** Logo e "Confira antes de agir. Entenda antes de assinar."
