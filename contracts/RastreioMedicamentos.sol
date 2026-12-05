// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Rastreabilidade de Medicamentos
/// @notice Rastreia cada caixa de medicamento da fábrica até a farmácia.
///         O admin (quem fez o deploy) cadastra as empresas participantes.
///         Fabricante, distribuidor e farmácia gravam eventos; qualquer pessoa consulta.
///         Lotes recolhidos ficam bloqueados para qualquer movimentação.
/// @dev As mensagens de erro são textos em português, para aparecerem legíveis
///      no MetaMask, no Etherscan e nos testes.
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
    address[] private contasCadastradas;          // para o admin listar as empresas
    mapping(address => bool) private jaCadastrada;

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
    // Modificadores
    // ---------------------------------------------------------------------

    modifier apenasAdmin() {
        if (msg.sender != admin) revert(unicode"Apenas o admin pode fazer isso.");
        _;
    }

    modifier apenasPapel(Papel p) {
        if (participantes[msg.sender].papel != p) {
            revert(string.concat(unicode"Sua conta não está cadastrada como ", _nomePapel(p), "."));
        }
        _;
    }

    constructor() {
        admin = msg.sender;
    }

    // ---------------------------------------------------------------------
    // Administração
    // ---------------------------------------------------------------------

    /// @notice Admin cadastra (ou altera) uma empresa: fabricante, distribuidor ou farmácia.
    ///         Para descadastrar, use o papel Nenhum.
    function registrarParticipante(address conta, Papel papel, string calldata nome) external apenasAdmin {
        if (conta == address(0)) revert(unicode"Endereço inválido.");
        if (conta == admin) revert(unicode"A conta do admin não pode ser cadastrada como participante.");
        if (papel != Papel.Nenhum && bytes(nome).length == 0) revert(unicode"Informe o nome da empresa.");

        participantes[conta] = Participante(papel, nome);
        if (!jaCadastrada[conta]) {
            jaCadastrada[conta] = true;
            contasCadastradas.push(conta);
        }
        emit ParticipanteRegistrado(conta, papel, nome);
    }

    /// @notice Lista todas as contas que já foram cadastradas (inclusive as descadastradas, com papel Nenhum).
    function listarParticipantes() external view returns (address[] memory contas, Participante[] memory dados) {
        contas = contasCadastradas;
        dados = new Participante[](contas.length);
        for (uint256 i = 0; i < contas.length; i++) {
            dados[i] = participantes[contas[i]];
        }
    }

    // ---------------------------------------------------------------------
    // Fabricante
    // ---------------------------------------------------------------------

    function cadastrarLote(string calldata loteId, string calldata medicamento, uint256 validade)
        external
        apenasPapel(Papel.Fabricante)
    {
        if (bytes(loteId).length == 0) revert(unicode"Informe o ID do lote.");
        if (lotes[loteId].existe) revert(unicode"Já existe um lote com esse ID.");
        lotes[loteId] = Lote(true, medicamento, msg.sender, validade, false, "");
        emit LoteCadastrado(loteId, medicamento, msg.sender);
    }

    /// @notice Cadastra uma caixa com código único (impresso na embalagem).
    function cadastrarCaixa(string calldata codigo, string calldata loteId)
        external
        apenasPapel(Papel.Fabricante)
    {
        Lote storage lote = lotes[loteId];
        if (!lote.existe) revert(unicode"Lote não encontrado.");
        if (lote.fabricante != msg.sender) revert(unicode"Este lote pertence a outro fabricante.");
        _exigirNaoRecolhido(lote);
        if (bytes(codigo).length == 0) revert(unicode"Informe o código da caixa.");
        if (caixas[codigo].existe) revert(unicode"Já existe uma caixa com esse código.");

        caixas[codigo] = Caixa(true, loteId, Etapa.Cadastrada);
        caixasDoLote[loteId].push(codigo);
        historico[codigo].push(Evento(Etapa.Cadastrada, msg.sender, block.timestamp));
        emit CaixaCadastrada(codigo, loteId);
    }

    /// @notice Fabricante (dono do lote) ou admin recolhe um lote: todas as caixas ficam bloqueadas.
    function recolherLote(string calldata loteId, string calldata motivo) external {
        Lote storage lote = lotes[loteId];
        if (!lote.existe) revert(unicode"Lote não encontrado.");
        if (msg.sender != admin && msg.sender != lote.fabricante) {
            revert(unicode"Só o fabricante do lote ou o admin podem recolher este lote.");
        }
        if (lote.recolhido) revert(unicode"Este lote já foi recolhido.");
        lote.recolhido = true;
        lote.motivoRecolhimento = motivo;
        emit LoteRecolhido(loteId, motivo);
    }

    // ---------------------------------------------------------------------
    // Movimentação (registro de cada etapa)
    // ---------------------------------------------------------------------

    function registrarSaidaFabrica(string calldata codigo) external apenasPapel(Papel.Fabricante) {
        Caixa storage c = _caixaValida(codigo);
        if (lotes[c.loteId].fabricante != msg.sender) revert(unicode"Este lote pertence a outro fabricante.");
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
        if (!c.existe) revert(unicode"Caixa não encontrada (possível falsificação).");
        _exigirNaoRecolhido(lotes[c.loteId]);
    }

    function _exigirNaoRecolhido(Lote storage lote) private view {
        if (lote.recolhido) {
            revert(string.concat(unicode"LOTE RECOLHIDO: movimentação bloqueada. Motivo: ", lote.motivoRecolhimento));
        }
    }

    function _avancar(string calldata codigo, Caixa storage c, Etapa nova) private {
        // As etapas precisam acontecer exatamente em ordem.
        if (uint8(nova) != uint8(c.etapaAtual) + 1) {
            revert(
                string.concat(
                    unicode"Etapa fora de ordem: a caixa está em \"",
                    _nomeEtapa(c.etapaAtual),
                    unicode"\" e não pode ir para \"",
                    _nomeEtapa(nova),
                    "\"."
                )
            );
        }
        c.etapaAtual = nova;
        historico[codigo].push(Evento(nova, msg.sender, block.timestamp));
        emit EtapaRegistrada(codigo, nova, msg.sender);
    }

    function _nomePapel(Papel p) private pure returns (string memory) {
        if (p == Papel.Fabricante) return "fabricante";
        if (p == Papel.Distribuidor) return "distribuidor";
        if (p == Papel.Farmacia) return unicode"farmácia";
        return "participante";
    }

    function _nomeEtapa(Etapa e) private pure returns (string memory) {
        if (e == Etapa.Cadastrada) return "cadastrada";
        if (e == Etapa.SaiuDaFabrica) return unicode"saiu da fábrica";
        if (e == Etapa.ChegouDistribuidor) return "chegou no distribuidor";
        if (e == Etapa.ChegouFarmacia) return unicode"chegou na farmácia";
        return "vendida";
    }
}
