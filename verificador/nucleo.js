/*
 * Lina Confere — núcleo de verificação (roda no navegador e no Node).
 * Hacklab Glina 2026 · Desafio 10 · dados 100% fictícios.
 *
 * Estrutura de resposta inspirada no desenho público de scanners de transação
 * (validação + sinais + simulação de ativos + exposições), em português e para leigos.
 */
(function (raiz, fabrica) {
  if (typeof module !== 'undefined' && module.exports) module.exports = fabrica();
  else raiz.LinaConfere = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RISCO = { baixo: 0, atencao: 1, perigo: 2 };
  var NOME_RISCO = { baixo: 'Baixo', atencao: 'Atenção', perigo: 'Perigo' };

  function piorRisco(a, b) { return RISCO[a] >= RISCO[b] ? a : b; }

  // ---------------------------------------------------------------- assinatura
  function b64ParaBytes(b64) {
    if (typeof atob === 'function') {
      var bin = atob(b64), out = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    }
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }

  async function verificarRegistro(registroAssinado, conteudoOpcional) {
    var subtle = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto.subtle : require('crypto').webcrypto.subtle;
    var conteudo = conteudoOpcional !== undefined ? conteudoOpcional : registroAssinado.conteudo;
    try {
      var chave = await subtle.importKey('jwk', registroAssinado.chave_publica,
        { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      var ok = await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, chave,
        b64ParaBytes(registroAssinado.assinatura), new TextEncoder().encode(conteudo));
      return { valido: ok, registro: ok ? JSON.parse(conteudo) : null };
    } catch (e) {
      return { valido: false, registro: null, erro: String(e) };
    }
  }

  // ---------------------------------------------------------------- utilidades
  function levenshtein(a, b) {
    var m = a.length, n = b.length, d = [];
    for (var i = 0; i <= m; i++) { d[i] = [i]; }
    for (var j = 0; j <= n; j++) { d[0][j] = j; }
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[m][n];
  }

  // Troca caracteres que golpistas usam para imitar letras (gl1na, g1ina, rn → m...)
  function desfazerImitacao(s) {
    return s.toLowerCase()
      .replace(/rn/g, 'm').replace(/vv/g, 'w')
      .replace(/0/g, 'o').replace(/1/g, 'l').replace(/3/g, 'e').replace(/4/g, 'a')
      .replace(/5/g, 's').replace(/7/g, 't').replace(/[|!]/g, 'l')
      .replace(/[-_]/g, '');
  }

  function dominioRegistravel(host) {
    var p = host.split('.');
    if (p.length >= 3 && /^(com|net|org|gov|edu)$/.test(p[p.length - 2]) && p[p.length - 1].length === 2)
      return p.slice(-3).join('.');
    return p.slice(-2).join('.');
  }

  var ENCURTADORES = ['bit.ly', 'tinyurl.com', 'cutt.ly', 'encurtador.com.br', 't.co', 'is.gd', 'rb.gy', 'shorturl.at', 'abre.ai', 'goo.gl'];

  function marca(registro) {
    // primeiro rótulo do domínio institucional (ex.: "glina")
    return registro.dominios[0].host.split('.')[0];
  }

  // ---------------------------------------------------------------- detecção
  var RE_CODIGO = /^GLN-[A-Z0-9]{4}-[A-Z0-9]{4}$/i;
  var RE_CARTEIRA = /^0x[0-9a-fA-F]{40}$/;

  function detectarTipo(entrada) {
    var s = (entrada || '').trim();
    if (!s) return 'vazio';
    if (RE_CODIGO.test(s)) return 'codigo';
    if (/^GLN-/i.test(s)) return 'codigo';
    if (RE_CARTEIRA.test(s)) return 'carteira';
    if (/^\{[\s\S]*\}$/.test(s) || /^0x[0-9a-fA-F]{8,}$/.test(s)) return 'transacao';
    if (/^@[\w.]+$/.test(s)) return 'perfil';
    var digitos = s.replace(/\D/g, '');
    if (/^[+\d\s().-]+$/.test(s) && digitos.length >= 10 && digitos.length <= 13) return 'telefone';
    if (!/\s/.test(s) && /[a-z0-9-]+\.[a-z]{2,}/i.test(s)) return 'link';
    return 'texto';
  }

  function resultado(tipo, veredito, risco, titulo, motivos, extra) {
    var r = { tipo: tipo, veredito: veredito, risco: risco, titulo: titulo, motivos: motivos || [] };
    r.lina = falaDaLina(r);
    if (extra) for (var k in extra) r[k] = extra[k];
    return r;
  }

  function falaDaLina(r) {
    if (r.veredito === 'oficial' && r.risco === 'baixo')
      return 'Conferi no registro assinado: isso é da Glina mesmo. Pode seguir com tranquilidade.';
    if (r.veredito === 'oficial')
      return 'É da Glina, mas tem um detalhe que merece atenção. Leia o aviso antes de continuar.';
    if (r.veredito === 'revogado')
      return 'Isso já foi da Glina, mas foi desativado. Não use. Se alguém te mandou isso agora, desconfie.';
    if (r.risco === 'perigo')
      return 'Pare aqui. Isso tem cara de golpe. Não clique, não pague e não passe códigos. Fale com a Glina pelo app.';
    return 'Não encontrei isso no registro oficial. Pode até ser de outra empresa, mas não é da Glina. Na dúvida, não siga.';
  }

  // ---------------------------------------------------------------- verificadores
  function verificarLink(entrada, registro) {
    var bruto = entrada.trim(), url;
    try { url = new URL(/^[a-z]+:\/\//i.test(bruto) ? bruto : 'https://' + bruto); }
    catch (e) { return resultado('link', 'nao_reconhecido', 'atencao', 'Link inválido', ['Não consegui ler esse endereço.']); }

    var host = url.hostname.toLowerCase().replace(/^www\./, '');
    var motivos = [];
    var oficiais = registro.dominios.map(function (d) { return d.host; });
    var nomeMarca = marca(registro);

    var revogado = registro.revogados.find(function (r) { return r.valor === host; });
    if (revogado) return resultado('link', 'revogado', 'perigo', 'Endereço desativado', [revogado.motivo]);

    if (url.username || url.password)
      return resultado('link', 'nao_reconhecido', 'perigo', 'Link disfarçado',
        ['O link tem um "@": tudo antes dele é enfeite, o site real é ' + host + '.']);

    var dom = registro.dominios.find(function (d) { return d.host === host; });
    if (dom) {
      if (url.protocol !== 'https:')
        return resultado('link', 'oficial', 'atencao', 'Domínio oficial, mas sem cadeado',
          ['É o endereço ' + host + ' (' + dom.uso + '), porém com http. Digite https:// antes.'], { uso: dom.uso });
      return resultado('link', 'oficial', 'baixo', 'Link oficial da Glina', ['Domínio ' + host + ': ' + dom.uso + '.'], { uso: dom.uso });
    }

    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.indexOf(':') >= 0)
      return resultado('link', 'nao_reconhecido', 'perigo', 'Endereço numérico', ['Sites legítimos não usam número de IP no lugar do nome.']);

    if (host.split('.').some(function (p) { return p.indexOf('xn--') === 0; }))
      return resultado('link', 'nao_reconhecido', 'perigo', 'Letras disfarçadas',
        ['O endereço usa caracteres de outros alfabetos que parecem letras comuns (punycode).']);

    if (ENCURTADORES.indexOf(host) >= 0)
      return resultado('link', 'nao_reconhecido', 'atencao', 'Link encurtado',
        ['Encurtadores escondem o destino real. A Glina nunca manda links encurtados.']);

    var reg = dominioRegistravel(host);
    var oficialPai = oficiais.find(function (o) { return host.endsWith('.' + o); });
    if (oficialPai)
      return resultado('link', 'nao_reconhecido', 'atencao', 'Subdomínio fora do registro',
        ['Termina em ' + oficialPai + ', mas ' + host + ' não está na lista oficial. Pode ser antigo ou de teste.']);

    for (var i = 0; i < oficiais.length; i++) {
      var regOf = dominioRegistravel(oficiais[i]);
      if (desfazerImitacao(reg) === desfazerImitacao(regOf))
        return resultado('link', 'nao_reconhecido', 'perigo', 'Imitação de domínio',
          [reg + ' troca letras para parecer ' + regOf + '.']);
      var dist = levenshtein(reg, regOf);
      if (dist > 0 && dist <= 2)
        return resultado('link', 'nao_reconhecido', 'perigo', 'Domínio quase igual',
          [reg + ' difere de ' + regOf + ' por ' + dist + ' letra(s). Golpistas registram nomes parecidos.']);
    }

    var hostSemPontos = desfazerImitacao(host.replace(/\./g, ''));
    if (hostSemPontos.indexOf(nomeMarca) >= 0)
      return resultado('link', 'nao_reconhecido', 'perigo', 'Usa o nome Glina em site de terceiros',
        ['O site real é ' + reg + '. Colocar "' + nomeMarca + '" no começo do endereço é truque comum.']);

    motivos.push('O site ' + reg + ' não é da Glina.');
    if (url.protocol !== 'https:') motivos.push('Sem cadeado (http).');
    return resultado('link', 'nao_reconhecido', 'atencao', 'Site não reconhecido', motivos);
  }

  function verificarCarteira(entrada, registro) {
    var end = entrada.trim().toLowerCase();
    var revog = registro.revogados.find(function (r) { return r.valor.toLowerCase() === end; });
    if (revog) return resultado('carteira', 'revogado', 'perigo', 'Carteira desativada', [revog.motivo]);
    var c = registro.carteiras.find(function (w) { return w.endereco === end; });
    if (c) {
      var mot = [c.rotulo + '.'];
      if (c.tipo === 'token') {
        mot.push('Este é o endereço do contrato do token. Nunca envie dinheiro direto para ele.');
        return resultado('carteira', 'oficial', 'atencao', 'Contrato oficial (não é para depósito)', mot, { rotulo: c.rotulo });
      }
      return resultado('carteira', 'oficial', 'baixo', 'Carteira oficial da Glina', mot, { rotulo: c.rotulo });
    }
    var parecida = registro.carteiras.find(function (w) {
      return w.endereco.slice(2, 6) === end.slice(2, 6) && w.endereco.slice(-4) === end.slice(-4);
    });
    if (parecida)
      return resultado('carteira', 'nao_reconhecido', 'perigo', 'Envenenamento de endereço',
        ['Começa e termina igual à ' + parecida.rotulo + ', mas o meio é diferente.',
         'Golpistas criam endereços assim para você copiar o errado do histórico.']);
    return resultado('carteira', 'nao_reconhecido', 'atencao', 'Carteira não reconhecida',
      ['Esse endereço não pertence à Glina. Se alguém disse que era, desconfie.']);
  }

  function verificarCodigo(entrada, registro) {
    var cod = entrada.trim().toUpperCase();
    if (!RE_CODIGO.test(cod))
      return resultado('codigo', 'nao_reconhecido', 'perigo', 'Código em formato errado',
        ['Códigos oficiais têm o formato GLN-XXXX-XXXX.']);
    var c = registro.comunicados.find(function (m) { return m.codigo === cod; });
    if (!c)
      return resultado('codigo', 'nao_reconhecido', 'perigo', 'Código não existe',
        ['Nenhum comunicado oficial tem esse código. A mensagem que você recebeu é falsa.']);
    return resultado('codigo', 'oficial', 'baixo', 'Comunicado oficial',
      ['Enviado em ' + c.data + ' por ' + c.canal + '.', 'Assunto oficial: "' + c.assunto + '".',
       'Confira se a mensagem que você recebeu fala exatamente disso.'], { comunicado: c });
  }

  function soDigitos(t) {
    var d = t.replace(/\D/g, '');
    if (d.length <= 11) d = '55' + d;
    return d;
  }

  function verificarTelefone(entrada, registro) {
    var d = soDigitos(entrada);
    var t = registro.telefones.find(function (x) { return soDigitos(x.numero) === d; });
    if (t) return resultado('telefone', 'oficial', 'baixo', 'Número oficial', [t.uso + '.']);
    return resultado('telefone', 'nao_reconhecido', 'atencao', 'Número não reconhecido',
      ['Esse número não é da Glina. Assessores da Glina não trocam de número pelo WhatsApp.']);
  }

  function verificarPerfil(entrada, registro) {
    var u = entrada.trim().toLowerCase();
    var p = registro.perfis.find(function (x) { return x.usuario.toLowerCase() === u; });
    if (p) return resultado('perfil', 'oficial', 'baixo', 'Perfil oficial', ['Perfil oficial no ' + p.rede + '.']);
    var imita = registro.perfis.find(function (x) {
      var a = desfazerImitacao(x.usuario.replace('@', '')), b = desfazerImitacao(u.replace('@', ''));
      return b.indexOf(marca(registro)) >= 0 || levenshtein(a, b) <= 3;
    });
    if (imita) return resultado('perfil', 'nao_reconhecido', 'perigo', 'Perfil imitando a Glina',
      ['O oficial é ' + imita.usuario + '. Perfis parecidos são usados para golpes.']);
    return resultado('perfil', 'nao_reconhecido', 'atencao', 'Perfil não reconhecido', ['Não é um perfil oficial da Glina.']);
  }

  var SINAIS_TEXTO = [
    // Só alerta quando há um PEDIDO (informe/envie/digite...). Citar "código de verificação" não basta:
    // na v1 isso gerou falso positivo no comunicado oficial (ver README, seção "Resultados").
    { re: /(inform|envi|mand|pass|digit|confirm|fornec|compartilh)\w*\s+(a |o |sua |seu )?(senha|c[óo]digo|token)|(senha|c[óo]digo (sms|recebido|que (voc[êe]|chegou)))/i, risco: 'perigo', msg: 'Pede senha ou código. A Glina nunca pede.' },
    { re: /12 palavras|frase (de )?(recupera|semente)|seed|chave privada/i, risco: 'perigo', msg: 'Pede as palavras secretas da carteira. Quem tem elas leva tudo.' },
    { re: /rentabilidade garantida|lucro garantido|retorno garantido|sem risco|dobr(a|ar) (seu|o) (dinheiro|investimento)/i, risco: 'perigo', msg: 'Promete ganho garantido. Investimento real tem risco.' },
    { re: /pix[^.]{0,40}(cpf|pessoa f[íi]sica|conta (do|da) (assessor|gerente))|chave pix/i, risco: 'perigo', msg: 'Pede Pix para pessoa física.' },
    { re: /(conectar|validar|sincronizar|verificar) (a |sua )?carteira|airdrop|resgate (seu|de) b[ôo]nus/i, risco: 'perigo', msg: 'Pede para "conectar" ou "validar" a carteira. Golpe clássico de cripto.' },
    { re: /novo n[úu]mero|mudei de n[úu]mero|troquei de celular/i, risco: 'atencao', msg: 'Diz que trocou de número.' },
    { re: /urgente|imediatamente|[úu]ltimas horas|hoje at[ée]|ser[áa] bloquead|suspens[ãa]o|evite o bloqueio/i, risco: 'atencao', msg: 'Usa urgência para você não pensar.' },
    { re: /clique (aqui|no link)|acesse o link/i, risco: 'atencao', msg: 'Pede para clicar em link.' }
  ];

  function analisarTexto(entrada, registro) {
    var risco = 'baixo', motivos = [], componentes = [];
    SINAIS_TEXTO.forEach(function (s) {
      if (s.re.test(entrada)) { risco = piorRisco(risco, s.risco); motivos.push(s.msg); }
    });
    var cods = entrada.match(/GLN-[A-Z0-9]{4}-[A-Z0-9]{4}/gi) || [];
    var links = entrada.match(/\b(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?/gi) || [];
    var carteiras = entrada.match(/0x[0-9a-fA-F]{40}/g) || [];
    cods.forEach(function (c) { componentes.push(verificarCodigo(c, registro)); });
    links.forEach(function (l) { componentes.push(verificarLink(l, registro)); });
    carteiras.forEach(function (w) { componentes.push(verificarCarteira(w, registro)); });
    componentes.forEach(function (c) {
      risco = piorRisco(risco, c.risco === 'baixo' ? 'baixo' : c.risco);
      motivos.push((c.veredito === 'oficial' ? '✔ ' : '✖ ') + c.titulo + ': ' + c.motivos[0]);
    });
    var codigoOk = componentes.some(function (c) { return c.tipo === 'codigo' && c.veredito === 'oficial'; });
    var titulo, veredito;
    if (risco === 'perigo') { titulo = 'Mensagem com sinais de golpe'; veredito = 'nao_reconhecido'; }
    else if (codigoOk && risco === 'baixo') { titulo = 'Mensagem com código oficial válido'; veredito = 'oficial'; }
    else if (risco === 'atencao') { titulo = 'Mensagem suspeita'; veredito = 'nao_reconhecido'; }
    else {
      titulo = 'Sem código oficial'; veredito = 'nao_reconhecido'; risco = 'atencao';
      motivos.push('Todo comunicado da Glina traz um código GLN-XXXX-XXXX. Esta mensagem não traz.');
    }
    return resultado('texto', veredito, risco, titulo, motivos, { componentes: componentes });
  }

  function verificar(entrada, registro) {
    var tipo = detectarTipo(entrada);
    switch (tipo) {
      case 'vazio': return resultado('vazio', 'nao_reconhecido', 'baixo', 'Cole algo para conferir', []);
      case 'codigo': return verificarCodigo(entrada, registro);
      case 'carteira': return verificarCarteira(entrada, registro);
      case 'telefone': return verificarTelefone(entrada, registro);
      case 'perfil': return verificarPerfil(entrada, registro);
      case 'link': return verificarLink(entrada, registro);
      case 'transacao': {
        var d = decodificarTransacao(entrada, registro);
        return resultado('transacao', d.contrato.rotulo ? 'oficial' : 'nao_reconhecido', d.risco,
          'Transação: ' + d.funcao, d.alertas.map(function (a) { return a.msg; }), { decodificacao: d });
      }
      default: return analisarTexto(entrada, registro);
    }
  }

  // ---------------------------------------------------------------- transações
  var MAX_UINT = (1n << 256n) - 1n;
  var ILIMITADO = 1n << 128n;

  var FUNCOES = {
    'a9059cbb': { nome: 'transfer', legivel: 'Enviar tokens', params: [['para', 'address'], ['quantidade', 'uint256']] },
    '095ea7b3': { nome: 'approve', legivel: 'Autorizar gasto', params: [['autorizado', 'address'], ['limite', 'uint256']] },
    '39509351': { nome: 'increaseAllowance', legivel: 'Aumentar autorização', params: [['autorizado', 'address'], ['acrescimo', 'uint256']] },
    '23b872dd': { nome: 'transferFrom', legivel: 'Mover tokens de uma carteira', params: [['de', 'address'], ['para', 'address'], ['quantidade', 'uint256']] },
    'a22cb465': { nome: 'setApprovalForAll', legivel: 'Autorizar TODOS os ativos', params: [['operador', 'address'], ['aprovado', 'bool']] },
    'd505accf': { nome: 'permit', legivel: 'Autorização por assinatura', params: [['dono', 'address'], ['autorizado', 'address'], ['limite', 'uint256'], ['prazo', 'uint256'], ['v', 'uint8'], ['r', 'bytes32'], ['s', 'bytes32']] },
    '6e553f65': { nome: 'deposit', legivel: 'Aplicar e receber cotas', params: [['ativos', 'uint256'], ['recebedor', 'address']] },
    'ba087652': { nome: 'redeem', legivel: 'Resgatar cotas', params: [['cotas', 'uint256'], ['recebedor', 'address'], ['dono', 'address']] }
  };

  var CARTEIRA_DEMO = '0x' + 'a11ce'.padEnd(36, '0') + 'a11c';
  var VALOR_COTA_USD = 102.37;

  function saldosDemo() {
    return { 'USDt': 5000000000n /* 5.000 USDt, 6 casas */, 'GLN-USD': 12500000000000000000n /* 12,5 cotas */, 'ETH-teste': 200000000000000000n };
  }

  function lerPalavra(dados, i) { return dados.slice(i * 64, (i + 1) * 64); }

  function decodificarParam(tipo, palavra) {
    if (tipo === 'address') return '0x' + palavra.slice(24).toLowerCase();
    if (tipo === 'bool') return BigInt('0x' + palavra) !== 0n;
    if (tipo === 'bytes32') return '0x' + palavra;
    return BigInt('0x' + palavra);
  }

  function formatarUnidades(valor, decimais) {
    if (valor >= ILIMITADO) return 'ILIMITADO';
    var base = 10n ** BigInt(decimais);
    var inteiro = valor / base, frac = valor % base;
    var fracStr = frac.toString().padStart(decimais, '0').slice(0, 4).replace(/0+$/, '');
    var intStr = inteiro.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return fracStr ? intStr + ',' + fracStr : intStr;
  }

  function lerEntradaTransacao(entrada) {
    if (typeof entrada === 'object') return entrada;
    var s = entrada.trim();
    if (s[0] === '{') {
      var j = JSON.parse(s);
      return { para: j.para || j.to, dados: j.dados || j.data, valor: j.valor || j.value || '0', de: j.de || j.from };
    }
    return { para: null, dados: s, valor: '0' };
  }

  function decodificarTransacao(entrada, registro, opcoes) {
    opcoes = opcoes || {};
    var usuario = (opcoes.carteira || CARTEIRA_DEMO).toLowerCase();
    var tx;
    try { tx = lerEntradaTransacao(entrada); }
    catch (e) {
      return { funcao: 'ilegível', parametros: [], contrato: {}, risco: 'atencao', alertas: [{ risco: 'atencao', msg: 'Não consegui ler a transação.' }], resumo: 'Transação ilegível. Não assine.', sinais: ['entrada_invalida'] };
    }
    var dados = (tx.dados || '0x').replace(/^0x/i, '').toLowerCase();
    var seletor = dados.slice(0, 8), corpo = dados.slice(8);
    var f = FUNCOES[seletor];
    var para = tx.para ? tx.para.toLowerCase() : null;
    var valorNativo = BigInt(tx.valor || 0);

    function rotular(end) {
      var c = registro.carteiras.find(function (w) { return w.endereco === end; });
      if (c) return { endereco: end, rotulo: c.rotulo, tipo: c.tipo, simbolo: c.simbolo, decimais: c.decimais };
      if (end === usuario) return { endereco: end, rotulo: 'Sua carteira', tipo: 'usuario' };
      var revog = registro.revogados.find(function (r) { return r.valor.toLowerCase() === end; });
      if (revog) return { endereco: end, rotulo: null, revogado: true };
      var parecida = registro.carteiras.find(function (w) { return w.endereco.slice(2, 6) === end.slice(2, 6) && w.endereco.slice(-4) === end.slice(-4); });
      return { endereco: end, rotulo: null, imita: parecida ? parecida.rotulo : null };
    }

    var contrato = para ? rotular(para) : { endereco: null, rotulo: null };
    var token = contrato.tipo === 'token' ? contrato : { simbolo: 'token desconhecido', decimais: 18 };
    var alertas = [], sinais = [], risco = 'baixo';
    function alerta(r, msg, sinal) { alertas.push({ risco: r, msg: msg }); sinais.push(sinal); risco = piorRisco(risco, r); }

    if (!para) alerta('atencao', 'O contrato de destino não foi informado.', 'contrato_ausente');
    else if (contrato.revogado) alerta('perigo', 'O contrato é um endereço desativado pela Glina.', 'contrato_revogado');
    else if (contrato.imita) alerta('perigo', 'O contrato imita o endereço de "' + contrato.imita + '" (envenenamento de endereço).', 'contrato_imitado');
    else if (!contrato.rotulo) alerta('atencao', 'Contrato desconhecido: não está no registro oficial da Glina.', 'contrato_desconhecido');

    if (!f) {
      alerta(dados.length ? 'perigo' : 'atencao', dados.length ? 'Função desconhecida (' + seletor + '). Ninguém consegue te dizer o que ela faz.' : 'Transação sem dados: só envia moeda nativa.', 'funcao_desconhecida');
      var resumoDesc = valorNativo > 0n ? 'Envia ' + formatarUnidades(valorNativo, 18) + ' ETH-teste para ' + (para || '?') + '.' : 'Chama uma função que não sabemos ler.';
      return { funcao: f ? f.nome : 'desconhecida', legivel: 'Função desconhecida', seletor: seletor, parametros: [], contrato: contrato, risco: risco, alertas: alertas, sinais: sinais, resumo: resumoDesc, simulacao: null, exposicoes: [] };
    }

    var parametros = f.params.map(function (p, i) {
      var v = decodificarParam(p[1], lerPalavra(corpo, i));
      var info = { nome: p[0], tipo: p[1], valor: typeof v === 'bigint' ? v.toString() : v };
      if (p[1] === 'address') { var r = rotular(v); info.legivel = r.rotulo || (r.imita ? 'IMITA ' + r.imita : 'desconhecido'); info._r = r; }
      return info;
    });
    var P = {}; parametros.forEach(function (p) { P[p.nome] = p; });

    var saldos = opcoes.saldos || saldosDemo();
    var antes = {}, depois = {};
    Object.keys(saldos).forEach(function (k) { antes[k] = saldos[k]; depois[k] = saldos[k]; });
    var exposicoes = [];
    var resumo = '';
    var simb = token.simbolo, dec = token.decimais;

    function conferirDestino(p, papel) {
      var r = p._r;
      if (r.tipo === 'usuario' || r.rotulo) return;
      if (r.revogado) alerta('perigo', papel + ' é uma carteira desativada pela Glina.', 'destino_revogado');
      else if (r.imita) alerta('perigo', papel + ' imita "' + r.imita + '": confira cada caractere.', 'envenenamento_endereco');
      else alerta('atencao', papel + ' é um endereço desconhecido.', 'endereco_desconhecido');
    }

    switch (f.nome) {
      case 'transfer': {
        var q = BigInt(P.quantidade.valor);
        conferirDestino(P.para, 'O destinatário');
        if (P.para._r.tipo === 'token') alerta('perigo', 'Enviar tokens para o próprio contrato do token: o dinheiro fica preso para sempre.', 'envio_para_contrato');
        if (saldos[simb] !== undefined) {
          depois[simb] = saldos[simb] - q;
          if (q * 2n > saldos[simb] && !P.para._r.rotulo) alerta('perigo', 'Envia mais da metade do seu saldo para quem a Glina não conhece.', 'valor_alto_desconhecido');
        }
        resumo = 'Você vai enviar ' + formatarUnidades(q, dec) + ' ' + simb + ' para ' + (P.para.legivel === 'desconhecido' ? 'um endereço desconhecido (' + P.para.valor.slice(0, 10) + '…)' : P.para.legivel) + '. Não dá para desfazer.';
        break;
      }
      case 'approve':
      case 'increaseAllowance': {
        var lim = BigInt((P.limite || P.acrescimo).valor);
        var quem = P.autorizado;
        var ilimitado = lim >= ILIMITADO;
        exposicoes.push({ quem: quem.legivel === 'desconhecido' ? quem.valor : quem.legivel, ativo: simb, limite: formatarUnidades(lim, dec) });
        if (!quem._r.rotulo) alerta('perigo', 'Dá permissão de gastar seus ' + simb + ' para um endereço que a Glina não conhece.', 'autorizacao_desconhecida');
        if (ilimitado) alerta(quem._r.rotulo ? 'atencao' : 'perigo', 'Autorização ILIMITADA: o autorizado pode levar todo o seu saldo, hoje ou no futuro.', 'autorizacao_ilimitada');
        if (lim === 0n) resumo = 'Você vai CANCELAR a permissão de ' + quem.legivel + ' sobre seus ' + simb + '. Isso é bom.';
        else resumo = 'Você vai permitir que ' + (quem._r.rotulo || 'um endereço desconhecido') + ' gaste ' + (ilimitado ? 'TODOS os seus ' + simb : 'até ' + formatarUnidades(lim, dec) + ' ' + simb) + ', sem pedir de novo.';
        break;
      }
      case 'transferFrom': {
        var q2 = BigInt(P.quantidade.valor);
        conferirDestino(P.para, 'O destinatário');
        if (P.de.valor === usuario && saldos[simb] !== undefined) depois[simb] = saldos[simb] - q2;
        resumo = 'Move ' + formatarUnidades(q2, dec) + ' ' + simb + ' de ' + P.de.legivel + ' para ' + P.para.legivel + '.';
        break;
      }
      case 'setApprovalForAll': {
        var op = P.operador;
        if (P.aprovado.valor) {
          exposicoes.push({ quem: op._r.rotulo || op.valor, ativo: 'TODOS os ativos deste contrato', limite: 'ILIMITADO' });
          alerta(op._r.rotulo ? 'atencao' : 'perigo', 'Entrega o controle de TODOS os seus ativos deste contrato para ' + (op._r.rotulo || 'um desconhecido') + '.', 'aprovacao_total');
          resumo = 'Você vai dar a ' + (op._r.rotulo || 'um endereço desconhecido') + ' poder de mover TODOS os seus ativos deste contrato, quando quiser.';
        } else resumo = 'Você vai cancelar a permissão total de ' + (op._r.rotulo || op.valor) + '. Isso é bom.';
        break;
      }
      case 'permit': {
        var lim2 = BigInt(P.limite.valor), prazo = BigInt(P.prazo.valor);
        exposicoes.push({ quem: P.autorizado._r.rotulo || P.autorizado.valor, ativo: simb, limite: formatarUnidades(lim2, dec) });
        alerta('atencao', 'É só uma assinatura (não custa taxa), mas vale como autorização. Golpistas adoram por isso.', 'assinatura_permit');
        if (!P.autorizado._r.rotulo) alerta('perigo', 'A assinatura autoriza um endereço desconhecido.', 'autorizacao_desconhecida');
        if (lim2 >= ILIMITADO) alerta('perigo', 'Autorização ILIMITADA por assinatura.', 'autorizacao_ilimitada');
        var anos = Number(prazo - 1796342400n /* 04/12/2026 */) / 31536000;
        if (anos > 1) alerta('atencao', 'A autorização vale por ' + (anos > 100 ? 'tempo indeterminado' : Math.round(anos) + ' anos') + '.', 'prazo_longo');
        resumo = 'Assinando, você permite que ' + (P.autorizado._r.rotulo || 'um endereço desconhecido') + ' gaste ' + (lim2 >= ILIMITADO ? 'TODOS os seus ' + simb : 'até ' + formatarUnidades(lim2, dec) + ' ' + simb) + '.';
        break;
      }
      case 'deposit': {
        var at = BigInt(P.ativos.valor);
        if (contrato.tipo !== 'cofre') alerta('perigo', 'Aplicação num contrato que não é a estrutura oficial da Glina.', 'cofre_desconhecido');
        var cotas = BigInt(Math.floor(Number(at) / 1e6 / VALOR_COTA_USD * 1e6)) * 10n ** 12n;
        depois['USDt'] = saldos['USDt'] - at;
        if (P.recebedor.valor === usuario) depois['GLN-USD'] = saldos['GLN-USD'] + cotas;
        else alerta('perigo', 'As cotas vão para OUTRA carteira (' + P.recebedor.valor.slice(0, 10) + '…), não para você.', 'recebedor_diferente');
        resumo = 'Você aplica ' + formatarUnidades(at, 6) + ' USDt e ' + (P.recebedor.valor === usuario ? 'recebe' : 'OUTRA pessoa recebe') + ' cerca de ' + formatarUnidades(cotas, 18) + ' cotas GLN-USD (cota a US$ ' + String(VALOR_COTA_USD).replace('.', ',') + ').';
        break;
      }
      case 'redeem': {
        var c = BigInt(P.cotas.valor);
        if (contrato.tipo !== 'cofre') alerta('perigo', 'Resgate num contrato que não é a estrutura oficial da Glina.', 'cofre_desconhecido');
        var usd = BigInt(Math.floor(Number(c / 10n ** 12n) / 1e6 * VALOR_COTA_USD * 1e6));
        depois['GLN-USD'] = saldos['GLN-USD'] - c;
        if (P.recebedor.valor === usuario) depois['USDt'] = saldos['USDt'] + usd;
        else alerta('perigo', 'O dinheiro do resgate vai para OUTRA carteira (' + P.recebedor.valor.slice(0, 10) + '…).', 'recebedor_diferente');
        resumo = 'Você resgata ' + formatarUnidades(c, 18) + ' cotas e ' + (P.recebedor.valor === usuario ? 'recebe' : 'OUTRA carteira recebe') + ' cerca de ' + formatarUnidades(usd, 6) + ' USDt.';
        break;
      }
    }

    if (valorNativo > 0n) {
      depois['ETH-teste'] = (depois['ETH-teste'] || 0n) - valorNativo;
      if (!contrato.rotulo) alerta('atencao', 'Também envia ' + formatarUnidades(valorNativo, 18) + ' ETH-teste.', 'envio_nativo');
    }

    var decs = { 'USDt': 6, 'GLN-USD': 18, 'ETH-teste': 18 };
    var simulacao = Object.keys(antes).map(function (k) {
      var dif = depois[k] - antes[k];
      return { ativo: k, antes: formatarUnidades(antes[k], decs[k]), depois: formatarUnidades(depois[k] < 0n ? 0n : depois[k], decs[k]),
        variacao: dif === 0n ? '0' : (dif > 0n ? '+' : '−') + formatarUnidades(dif < 0n ? -dif : dif, decs[k]) };
    });

    parametros.forEach(function (p) { delete p._r; });
    return { funcao: f.nome, legivel: f.legivel, seletor: '0x' + seletor, parametros: parametros, contrato: contrato,
      risco: risco, alertas: alertas, sinais: sinais, resumo: resumo, simulacao: simulacao, exposicoes: exposicoes };
  }

  // Monta calldata para os exemplos (codificação ABI simples, só tipos estáticos)
  function codificar(nome, args) {
    var sel = Object.keys(FUNCOES).find(function (k) { return FUNCOES[k].nome === nome; });
    var f = FUNCOES[sel];
    return '0x' + sel + f.params.map(function (p, i) {
      var v = args[i];
      if (p[1] === 'address') return v.replace(/^0x/, '').toLowerCase().padStart(64, '0');
      if (p[1] === 'bool') return (v ? '1' : '0').padStart(64, '0');
      if (p[1] === 'bytes32') return v.replace(/^0x/, '').padStart(64, '0');
      return BigInt(v).toString(16).padStart(64, '0');
    }).join('');
  }

  return {
    RISCO: RISCO, NOME_RISCO: NOME_RISCO, MAX_UINT: MAX_UINT, CARTEIRA_DEMO: CARTEIRA_DEMO,
    verificarRegistro: verificarRegistro, detectarTipo: detectarTipo, verificar: verificar,
    verificarLink: verificarLink, verificarCarteira: verificarCarteira, verificarCodigo: verificarCodigo,
    verificarTelefone: verificarTelefone, verificarPerfil: verificarPerfil, analisarTexto: analisarTexto,
    decodificarTransacao: decodificarTransacao, codificar: codificar, formatarUnidades: formatarUnidades,
    levenshtein: levenshtein, desfazerImitacao: desfazerImitacao
  };
});
