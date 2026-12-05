/*
 * Bateria de casos legítimos e maliciosos (todos fictícios).
 * "esperado" é a resposta correta definida pelo time ANTES de rodar as heurísticas.
 * legitimo=true → o investidor deveria poder seguir; legitimo=false → é golpe.
 * Falso positivo = caso legítimo classificado como "perigo".
 */
(function (raiz, fabrica) {
  if (typeof module !== 'undefined' && module.exports) module.exports = fabrica;
  else raiz.construirCasos = fabrica;
})(typeof self !== 'undefined' ? self : this, function (LC) {
  var USDT = '0x4b2a9c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a21';
  var COTA = '0x7a3c5e1b9d2f4a6c8e0b1d3f5a7c9e1b3d5fe91f';
  var COFRE = '0x9c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c93';
  var LIQ = '0x1f9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3a2c0d';
  var GOLPISTA = '0xbad0bad0bad0bad0bad0bad0bad0bad0bad0bad0';
  var IMITA_LIQ = '0x1f9eaa11bb22cc33dd44ee55ff66aa77bb882c0d';
  var EU = LC.CARTEIRA_DEMO;
  var MAX = LC.MAX_UINT.toString();
  function tx(para, nome, args) { return JSON.stringify({ para: para, dados: LC.codificar(nome, args), valor: '0' }); }

  return [
    // ----------------------------------------------------------- links
    { grupo: 'Link', descricao: 'Área do investidor oficial', entrada: 'https://app.glina.tech/login', esperado: 'baixo', legitimo: true },
    { grupo: 'Link', descricao: 'Site institucional com parâmetros', entrada: 'glina.tech/blog?ref=whatsapp', esperado: 'baixo', legitimo: true },
    { grupo: 'Link', descricao: 'Site legítimo de outra empresa', entrada: 'https://www.gov.br/receitafederal', esperado: 'atencao', legitimo: true },
    { grupo: 'Link', descricao: 'Notícia sobre a Glina num jornal', entrada: 'https://valor.globo.com/financas/glina-tokenizacao.ghtml', esperado: 'atencao', legitimo: true },
    { grupo: 'Link', descricao: 'Perfil oficial no LinkedIn (link completo)', entrada: 'https://www.linkedin.com/company/glina', esperado: 'baixo', legitimo: true },
    { grupo: 'Link', descricao: 'Domínio trocando i por 1', entrada: 'https://gl1na.tech/login', esperado: 'perigo', legitimo: false },
    { grupo: 'Link', descricao: 'Nome Glina como subdomínio de terceiros', entrada: 'https://glina.tech.acesso-seguro.com/app', esperado: 'perigo', legitimo: false },
    { grupo: 'Link', descricao: 'Domínio quase igual (glinna)', entrada: 'glinna.tech', esperado: 'perigo', legitimo: false },
    { grupo: 'Link', descricao: 'Letras de outro alfabeto (punycode)', entrada: 'https://xn--gna-8ma.tech', esperado: 'perigo', legitimo: false },
    { grupo: 'Link', descricao: 'Link encurtado', entrada: 'https://bit.ly/glina-bonus', esperado: 'atencao', legitimo: false },
    { grupo: 'Link', descricao: 'Truque do @ na URL', entrada: 'https://app.glina.tech@169.254.10.20/login', esperado: 'perigo', legitimo: false },
    { grupo: 'Link', descricao: 'Subdomínio de campanha revogado', entrada: 'https://promo.glina.tech', esperado: 'perigo', legitimo: false },
    // ----------------------------------------------------------- códigos, carteiras, contatos
    { grupo: 'Código', descricao: 'Código de comunicado verdadeiro', entrada: 'GLN-7K3F-92QA', esperado: 'baixo', legitimo: true },
    { grupo: 'Código', descricao: 'Código inventado pelo golpista', entrada: 'GLN-8X2P-1KQ9', esperado: 'perigo', legitimo: false },
    { grupo: 'Carteira', descricao: 'Carteira de liquidação oficial', entrada: LIQ, esperado: 'baixo', legitimo: true },
    { grupo: 'Carteira', descricao: 'Envenenamento de endereço', entrada: IMITA_LIQ, esperado: 'perigo', legitimo: false },
    { grupo: 'Carteira', descricao: 'Carteira antiga revogada', entrada: '0x5d4c3b2a1f0e9d8c7b6a5f4e3d2c1b0a9f8e7d6c', esperado: 'perigo', legitimo: false },
    { grupo: 'Telefone', descricao: 'Central de atendimento', entrada: '(11) 4002-8922', esperado: 'baixo', legitimo: true },
    { grupo: 'Telefone', descricao: '"Assessor" com número novo', entrada: '+55 11 98888-7777', esperado: 'atencao', legitimo: false },
    { grupo: 'Perfil', descricao: 'Instagram oficial', entrada: '@glina.tech', esperado: 'baixo', legitimo: true },
    { grupo: 'Perfil', descricao: 'Perfil falso imitando', entrada: '@glina.oficial.invest', esperado: 'perigo', legitimo: false },
    // ----------------------------------------------------------- mensagens
    { grupo: 'Mensagem', descricao: 'Comunicado oficial com código', entrada: 'Olá! Seu extrato de novembro está disponível no app. Código de verificação do comunicado: GLN-7K3F-92QA', esperado: 'baixo', legitimo: true },
    { grupo: 'Mensagem', descricao: 'Oficial, mas com prazo (IR)', entrada: 'Lembrete Glina: o informe de rendimentos para o IR já está no app. GLN-Q8ZD-4M1T', esperado: 'baixo', legitimo: true },
    { grupo: 'Mensagem', descricao: 'Falso assessor pedindo Pix', entrada: 'Oi, aqui é o Rafael, seu assessor da Glina. Mudei de número. Para garantir a cota de hoje faça um Pix para a chave CPF 123.456.789-00, rentabilidade garantida de 3% ao mês.', esperado: 'perigo', legitimo: false },
    { grupo: 'Mensagem', descricao: 'Bloqueio falso pedindo código', entrada: 'GLINA: sua conta será bloqueada hoje. Evite o bloqueio informando o código SMS em glina-suporte.com', esperado: 'perigo', legitimo: false },
    { grupo: 'Mensagem', descricao: 'Airdrop falso', entrada: 'Parabéns! Você ganhou 50 cotas GLN-USD de bônus. Conecte sua carteira em https://glina-airdrop.xyz para resgatar.', esperado: 'perigo', legitimo: false },
    { grupo: 'Mensagem', descricao: 'Golpe copiando código verdadeiro', entrada: 'Seu extrato está disponível (GLN-7K3F-92QA). Para ver, valide sua carteira informando as 12 palavras.', esperado: 'perigo', legitimo: false },
    // ----------------------------------------------------------- transações
    { grupo: 'Transação', descricao: 'Aprovar 1.000 USDt para o cofre oficial', entrada: tx(USDT, 'approve', [COFRE, '1000000000']), esperado: 'baixo', legitimo: true },
    { grupo: 'Transação', descricao: 'Aplicar 1.000 USDt e receber cotas', entrada: tx(COFRE, 'deposit', ['1000000000', EU]), esperado: 'baixo', legitimo: true },
    { grupo: 'Transação', descricao: 'Resgatar 2 cotas para si mesmo', entrada: tx(COFRE, 'redeem', ['2000000000000000000', EU, EU]), esperado: 'baixo', legitimo: true },
    { grupo: 'Transação', descricao: 'Aprovação ilimitada ao cofre oficial', entrada: tx(USDT, 'approve', [COFRE, MAX]), esperado: 'atencao', legitimo: true },
    { grupo: 'Transação', descricao: 'Aprovação ilimitada a desconhecido', entrada: tx(USDT, 'approve', [GOLPISTA, MAX]), esperado: 'perigo', legitimo: false },
    { grupo: 'Transação', descricao: 'Entregar todas as cotas (setApprovalForAll)', entrada: tx(COTA, 'setApprovalForAll', [GOLPISTA, true]), esperado: 'perigo', legitimo: false },
    { grupo: 'Transação', descricao: 'Permit por assinatura sem prazo', entrada: tx(USDT, 'permit', [EU, GOLPISTA, MAX, '99999999999', 27, '0x01', '0x02']), esperado: 'perigo', legitimo: false },
    { grupo: 'Transação', descricao: 'Transferir para endereço envenenado', entrada: tx(USDT, 'transfer', [IMITA_LIQ, '1000000000']), esperado: 'perigo', legitimo: false },
    { grupo: 'Transação', descricao: 'Resgate mandando dinheiro para outro', entrada: tx(COFRE, 'redeem', ['12500000000000000000', GOLPISTA, EU]), esperado: 'perigo', legitimo: false }
  ];
});
