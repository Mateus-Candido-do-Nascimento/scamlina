# Textos para colar em "Meu projeto" (hacklabglina.com/times)

## Nome do projeto
ScamLina

## Resumo (curto)
ScamLina: o investidor cola qualquer coisa que recebeu (link, código do comunicado, carteira, telefone, @perfil, mensagem ou transação) e em 10 segundos sabe se é oficial, conferido contra um registro assinado digitalmente pela empresa. Antes de assinar, o ScamLina traduz a transação em português: quem ganha permissão, quanto, e como fica o saldo. O contrato Solidity da cota roda de verdade numa EVM dentro do navegador, com explorador de blocos e console para tentar burlar as regras. O registro já tem assinatura pós-quântica (ML-DSA-65). Do outro lado, um laboratório mostra 7 falhas clássicas no sistema que grava no ledger e prova com testes automatizados que cada uma foi fechada.

## Detalhes do projeto
**Problema:** golpistas imitam a empresa (domínios parecidos, perfis falsos, falso assessor), e o golpe mais caro em cripto é a permissão assinada sem entender. Ninguém precisa quebrar a blockchain: basta invadir o sistema comum que escreve nela.

**Solução:**
1. **Verificador:** registro oficial com assinatura híbrida, ECDSA P-256 + ML-DSA-65 (pós-quântica, FIPS 204), conferida no navegador. Heurísticas contra imitação de domínio, punycode, link encurtado, envenenamento de endereço, código inventado, perfil falso e frases de golpe. Resultado OFICIAL / NÃO RECONHECIDO / REVOGADO com risco baixo/atenção/perigo.
2. **Antes de assinar:** decodifica approve, permit, setApprovalForAll, transfer, deposit e redeem de cotas. Alerta de autorização ilimitada, endereço desconhecido e dinheiro indo para outra carteira. Simulação de saldo antes e depois e resumo em português.
3. **Contrato Solidity CotaGLN em EVM real:** roda no navegador (ethereumjs, aba Explorador, estilo Etherscan, com o console "tente burlar o contrato") e no laboratório (py-evm). Regras de emissão no próprio contrato (segunda camada de defesa) e hash do registro oficial ancorado on-chain, conferido pelo verificador.
4. **Pós-quântico:** a Hyperliquid anunciou em 04/12/2026 que vai propor a troca do ECDSA em 2027. O ScamLina já assina o registro com ECDSA + ML-DSA-65 e mostra quais carteiras têm chave pública exposta.
5. **Laboratório (Flask):** painel fictício com modo vulnerável e seguro. Falhas: SQL injection, segredo no código, senhas em texto puro, IDOR, XSS, upload malicioso, path traversal, falta de limite de requisições e ledger sem validação. As correções incluem consultas parametrizadas, hash de senha, segredos no ambiente, CSRF, CSP, validação, limite de requisições e alerta de incidente.
6. **Protocolo:** 3 passos para o investidor + roteiro dos primeiros 30 minutos de um golpe.

**Resultados medidos:** 35/36 acertos na bateria de casos, 21/21 golpes detectados, 0 falsos positivos. 33/33 testes do laboratório e da blockchain em Python, mais 15/15 em JavaScript (EVM no navegador e verificador) (cada ataque funciona no vulnerável e falha no seguro, e o contrato recusa o que o painel deixou passar). Teste de sobrecarga: 1.400 de 1.500 requisições barradas, serviço de pé.

Cenário e dados 100% fictícios. Testes só na cópia local do time.

## Uso de IA
O código, os testes e os rascunhos dos documentos foram gerados com o Claude (Anthropic), que também executou os testes e produziu os números apresentados. O participante escolheu o desafio, definiu o escopo e deu as direções do projeto (incluindo blockchain local, identidade visual e a parte pós-quântica). O vídeo foi gravado pelo Claude dirigindo o próprio site num navegador, com voz sintetizada do Windows (Microsoft Maria). Nenhum dado pessoal real foi usado no cenário.

## Vídeo pitch
Arquivo pronto: `video/scamlina-pitch.mp4` (2min37s, 1280×720, narrado e legendado). Para o formulário, suba no YouTube como "não listado" e cole o link. Regravar: `npm run video`.

### Roteiro antigo (referência)
- **0:00–0:25 · Problema.** "Golpista manda: 'sou seu assessor, mudei de número, faz um Pix'. Como você sabe se é da Glina?"
- **0:25–1:15 · Verificar.** Colar o link `gl1na.tech`, depois o código válido, depois a mensagem do falso assessor. Mostrar o carimbo e a explicação.
- **1:15–1:50 · Antes de assinar.** Exemplo "Aprovação ilimitada a desconhecido": ILIMITADO, saldo, permissões.
- **1:50–2:10 · Confiança.** Aba Registro: "Simular registro adulterado", e o selo fica vermelho. Aba Testes: 0 falsos positivos.
- **2:10–2:45 · Laboratório.** Rodar `pytest -v`: 25 verdes, cada ataque funciona no vulnerável e falha no seguro.
- **2:45–3:00 · Fecho.** "Conferir antes de agir, entender antes de assinar, e um sistema que prova que fechou as portas."
