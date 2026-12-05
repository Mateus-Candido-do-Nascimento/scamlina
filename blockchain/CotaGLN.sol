// SPDX-License-Identifier: MIT
// Hacklab Glina 2026 · Desafio 10 · contrato fictício para rede de teste.
pragma solidity 0.8.24;

/// @title Cota tokenizada GLN-USD (fictícia) com regras de emissão no próprio contrato
/// @notice Segunda camada de defesa: mesmo que o painel seja invadido, o contrato recusa
///         emissões fora das regras. E guarda o hash do registro oficial assinado,
///         para qualquer pessoa conferir se o registro que está vendo é o publicado.
contract CotaGLN {
    string public constant nome = "Cota GLN-USD (teste)";
    uint8 public constant decimais = 18;
    uint256 public constant LIMITE_POR_EMISSAO = 10_000 ether; // 10.000 cotas
    uint256 public constant LIMITE_POR_DIA = 50_000 ether;

    address public dono;      // conselho / multisig (fictício)
    address public emissor;   // carteira do sistema que grava as emissões
    bool public pausado;

    mapping(address => uint256) public saldo;
    mapping(address => bool) public verificado; // investidor passou pelo cadastro (KYC)
    uint256 public totalEmitido;
    mapping(uint256 => uint256) public emitidoNoDia;

    bytes32 public hashRegistro;   // SHA-256 do registro oficial assinado
    uint256 public versaoRegistro;

    event Emissao(address indexed para, uint256 cotas, address indexed por);
    event InvestidorVerificado(address indexed investidor, bool status);
    event RegistroAncorado(bytes32 hash, uint256 versao);
    event Pausa(bool pausado);

    error SoDono();
    error SoEmissor();
    error ContratoPausado();
    error InvestidorNaoVerificado(address para);
    error ValorForaDoLimite(uint256 cotas, uint256 limite);
    error LimiteDiarioExcedido(uint256 jaEmitido, uint256 pedido);
    error VersaoAntiga(uint256 atual, uint256 pedida);

    modifier soDono() { if (msg.sender != dono) revert SoDono(); _; }

    constructor(address emissor_) {
        dono = msg.sender;
        emissor = emissor_;
    }

    function verificarInvestidor(address investidor, bool status) external soDono {
        verificado[investidor] = status;
        emit InvestidorVerificado(investidor, status);
    }

    function pausar(bool p) external soDono {
        pausado = p;
        emit Pausa(p);
    }

    function trocarEmissor(address novo) external soDono {
        emissor = novo; // resposta a incidente: chave do sistema comprometida
    }

    function emitir(address para, uint256 cotas) external {
        if (msg.sender != emissor) revert SoEmissor();
        if (pausado) revert ContratoPausado();
        if (!verificado[para]) revert InvestidorNaoVerificado(para);
        if (cotas == 0 || cotas > LIMITE_POR_EMISSAO) revert ValorForaDoLimite(cotas, LIMITE_POR_EMISSAO);
        uint256 dia = block.timestamp / 1 days;
        if (emitidoNoDia[dia] + cotas > LIMITE_POR_DIA) revert LimiteDiarioExcedido(emitidoNoDia[dia], cotas);
        emitidoNoDia[dia] += cotas;
        saldo[para] += cotas;
        totalEmitido += cotas;
        emit Emissao(para, cotas, msg.sender);
    }

    function ancorarRegistro(bytes32 hash, uint256 versao) external soDono {
        if (versao <= versaoRegistro) revert VersaoAntiga(versaoRegistro, versao);
        hashRegistro = hash;
        versaoRegistro = versao;
        emit RegistroAncorado(hash, versao);
    }
}
