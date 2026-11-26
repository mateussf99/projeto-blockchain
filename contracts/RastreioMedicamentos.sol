// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Rastreabilidade de Medicamentos
/// @notice Rastreia cada caixa de medicamento da fábrica até a farmácia.
///         Fabricante, distribuidor e farmácia gravam eventos; qualquer pessoa consulta.
///         Lotes recolhidos ficam bloqueados para qualquer movimentação.
contract RastreioMedicamentos {
    // ---------------------------------------------------------------------
    // Tipos
    // ---------------------------------------------------------------------

    enum Papel { Nenhum, Fabricante, Distribuidor, Farmacia }

    enum Etapa {
        Cadastrada,          // 0 - fabricante cadastrou a caixa
        SaiuDaFabrica,       // 1 - fabricante despachou
        ChegouDistribuidor,  // 2 - distribuidor recebeu
        ChegouFarmacia,      // 3 - farmácia recebeu
        Vendida              // 4 - farmácia vendeu ao consumidor
    }

    struct Participante {
        Papel papel;
        string nome;
    }

    struct Lote {
        bool existe;
        string medicamento;
        address fabricante;
        uint256 validade;   // timestamp unix
        bool recolhido;
        string motivoRecolhimento;
    }

    struct Caixa {
        bool existe;
        string loteId;
        Etapa etapaAtual;
    }

    struct Evento {
        Etapa etapa;
        address ator;
        uint256 timestamp;
    }

    // ---------------------------------------------------------------------
    // Estado
    // ---------------------------------------------------------------------

    address public immutable admin; // órgão regulador / quem fez o deploy

    mapping(address => Participante) public participantes;
    mapping(string => Lote) private lotes;
    mapping(string => Caixa) private caixas;
    mapping(string => Evento[]) private historico;
    mapping(string => string[]) private caixasDoLote;

    // ---------------------------------------------------------------------
    // Eventos
    // ---------------------------------------------------------------------

    event ParticipanteRegistrado(address indexed conta, Papel papel, string nome);
    event LoteCadastrado(string loteId, string medicamento, address indexed fabricante);
    event CaixaCadastrada(string codigo, string loteId);
    event EtapaRegistrada(string codigo, Etapa etapa, address indexed ator);
    event LoteRecolhido(string loteId, string motivo);

    // ---------------------------------------------------------------------
    // Erros
    // ---------------------------------------------------------------------

    error ApenasAdmin();
    error PapelInvalido(Papel esperado);
    error LoteJaExiste();
    error LoteInexistente();
    error CaixaJaExiste();
    error CaixaInexistente();
    error LoteBloqueado(string motivo);
    error EtapaForaDeOrdem(Etapa atual, Etapa tentada);
    error NaoEhFabricanteDoLote();

    // ---------------------------------------------------------------------
    // Modificadores
    // ---------------------------------------------------------------------

    modifier apenasAdmin() {
        if (msg.sender != admin) revert ApenasAdmin();
        _;
    }

    modifier apenasPapel(Papel p) {
        if (participantes[msg.sender].papel != p) revert PapelInvalido(p);
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    // ---------------------------------------------------------------------
    // Administração
    // ---------------------------------------------------------------------

    /// @notice Admin cadastra uma empresa (fabricante, distribuidor ou farmácia).
    function registrarParticipante(address conta, Papel papel, string calldata nome) external apenasAdmin {
        participantes[conta] = Participante(papel, nome);
        emit ParticipanteRegistrado(conta, papel, nome);
    }

    // ---------------------------------------------------------------------
    // Fabricante
    // ---------------------------------------------------------------------

    function cadastrarLote(string calldata loteId, string calldata medicamento, uint256 validade)
        external
        apenasPapel(Papel.Fabricante)
    {
        if (lotes[loteId].existe) revert LoteJaExiste();
        lotes[loteId] = Lote(true, medicamento, msg.sender, validade, false, "");
        emit LoteCadastrado(loteId, medicamento, msg.sender);
    }

    /// @notice Cadastra uma caixa com código único (impresso na embalagem).
    function cadastrarCaixa(string calldata codigo, string calldata loteId)
        external
        apenasPapel(Papel.Fabricante)
    {
        Lote storage lote = lotes[loteId];
        if (!lote.existe) revert LoteInexistente();
        if (lote.fabricante != msg.sender) revert NaoEhFabricanteDoLote();
        if (lote.recolhido) revert LoteBloqueado(lote.motivoRecolhimento);
        if (caixas[codigo].existe) revert CaixaJaExiste();

        caixas[codigo] = Caixa(true, loteId, Etapa.Cadastrada);
        caixasDoLote[loteId].push(codigo);
        historico[codigo].push(Evento(Etapa.Cadastrada, msg.sender, block.timestamp));
        emit CaixaCadastrada(codigo, loteId);
    }

    /// @notice Fabricante (dono do lote) ou admin recolhe um lote: todas as caixas ficam bloqueadas.
    function recolherLote(string calldata loteId, string calldata motivo) external {
        Lote storage lote = lotes[loteId];
        if (!lote.existe) revert LoteInexistente();
        if (msg.sender != admin && msg.sender != lote.fabricante) revert NaoEhFabricanteDoLote();
        lote.recolhido = true;
        lote.motivoRecolhimento = motivo;
        emit LoteRecolhido(loteId, motivo);
    }

    // ---------------------------------------------------------------------
    // Movimentação (registro de cada etapa)
    // ---------------------------------------------------------------------

    function registrarSaidaFabrica(string calldata codigo) external apenasPapel(Papel.Fabricante) {
        Caixa storage c = _caixaValida(codigo);
        if (lotes[c.loteId].fabricante != msg.sender) revert NaoEhFabricanteDoLote();
        _avancar(codigo, c, Etapa.SaiuDaFabrica);
    }

    function registrarChegadaDistribuidor(string calldata codigo) external apenasPapel(Papel.Distribuidor) {
        _avancar(codigo, _caixaValida(codigo), Etapa.ChegouDistribuidor);
    }

    function registrarChegadaFarmacia(string calldata codigo) external apenasPapel(Papel.Farmacia) {
        _avancar(codigo, _caixaValida(codigo), Etapa.ChegouFarmacia);
    }

    function registrarVenda(string calldata codigo) external apenasPapel(Papel.Farmacia) {
        _avancar(codigo, _caixaValida(codigo), Etapa.Vendida);
    }

    // ---------------------------------------------------------------------
    // Consulta pública (consumidor)
    // ---------------------------------------------------------------------

    /// @notice Retorna se a caixa é original, seus dados e situação do lote.
    function verificarCaixa(string calldata codigo)
        external
        view
        returns (
            bool original,
            string memory loteId,
            string memory medicamento,
            uint256 validade,
            Etapa etapaAtual,
            bool recolhido,
            string memory motivoRecolhimento,
            string memory fabricante
        )
    {
        Caixa storage c = caixas[codigo];
        if (!c.existe) {
            return (false, "", "", 0, Etapa.Cadastrada, false, "", "");
        }
        Lote storage l = lotes[c.loteId];
        return (
            true,
            c.loteId,
            l.medicamento,
            l.validade,
            c.etapaAtual,
            l.recolhido,
            l.motivoRecolhimento,
            participantes[l.fabricante].nome
        );
    }

    /// @notice Histórico completo da caixa (por onde passou).
    function historicoCaixa(string calldata codigo) external view returns (Evento[] memory) {
        return historico[codigo];
    }

    function consultarLote(string calldata loteId)
        external
        view
        returns (bool existe, string memory medicamento, address fabricante, uint256 validade, bool recolhido, string memory motivo, uint256 totalCaixas)
    {
        Lote storage l = lotes[loteId];
        return (l.existe, l.medicamento, l.fabricante, l.validade, l.recolhido, l.motivoRecolhimento, caixasDoLote[loteId].length);
    }

    // ---------------------------------------------------------------------
    // Internos
    // ---------------------------------------------------------------------

    function _caixaValida(string calldata codigo) private view returns (Caixa storage c) {
        c = caixas[codigo];
        if (!c.existe) revert CaixaInexistente();
        Lote storage l = lotes[c.loteId];
        if (l.recolhido) revert LoteBloqueado(l.motivoRecolhimento);
    }

    function _avancar(string calldata codigo, Caixa storage c, Etapa nova) private {
        // As etapas precisam acontecer exatamente em ordem.
        if (uint8(nova) != uint8(c.etapaAtual) + 1) revert EtapaForaDeOrdem(c.etapaAtual, nova);
        c.etapaAtual = nova;
        historico[codigo].push(Evento(nova, msg.sender, block.timestamp));
        emit EtapaRegistrada(codigo, nova, msg.sender);
    }
}
