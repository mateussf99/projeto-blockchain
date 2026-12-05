const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const PAPEL = { Nenhum: 0, Fabricante: 1, Distribuidor: 2, Farmacia: 3 };
const ETAPA = { Cadastrada: 0, SaiuDaFabrica: 1, ChegouDistribuidor: 2, ChegouFarmacia: 3, Vendida: 4 };

describe("RastreioMedicamentos", function () {
  async function implantar() {
    const [admin, fabricante, distribuidor, farmacia, estranho, outroFabricante] = await ethers.getSigners();
    const contrato = await ethers.deployContract("RastreioMedicamentos");

    await contrato.registrarParticipante(fabricante.address, PAPEL.Fabricante, "Lab");
    await contrato.registrarParticipante(distribuidor.address, PAPEL.Distribuidor, "Distrib");
    await contrato.registrarParticipante(farmacia.address, PAPEL.Farmacia, "Farmácia");
    await contrato.registrarParticipante(outroFabricante.address, PAPEL.Fabricante, "Outro Lab");

    await contrato.connect(fabricante).cadastrarLote("L1", "Dipirona", 2_000_000_000);
    await contrato.connect(fabricante).cadastrarCaixa("CX1", "L1");

    return { contrato, admin, fabricante, distribuidor, farmacia, estranho, outroFabricante };
  }

  describe("Rastreamento", function () {
    it("percorre o caminho completo fábrica → distribuidor → farmácia → venda", async function () {
      const { contrato, fabricante, distribuidor, farmacia } = await loadFixture(implantar);

      await contrato.connect(fabricante).registrarSaidaFabrica("CX1");
      await contrato.connect(distribuidor).registrarChegadaDistribuidor("CX1");
      await contrato.connect(farmacia).registrarChegadaFarmacia("CX1");
      await contrato.connect(farmacia).registrarVenda("CX1");

      const info = await contrato.verificarCaixa("CX1");
      expect(info.original).to.equal(true);
      expect(info.etapaAtual).to.equal(ETAPA.Vendida);

      const historico = await contrato.historicoCaixa("CX1");
      expect(historico.map((evento) => Number(evento.etapa))).to.deep.equal([
        ETAPA.Cadastrada,
        ETAPA.SaiuDaFabrica,
        ETAPA.ChegouDistribuidor,
        ETAPA.ChegouFarmacia,
        ETAPA.Vendida,
      ]);
      expect(historico[2].ator).to.equal(distribuidor.address);
    });

    it("identifica caixa falsificada (código não cadastrado)", async function () {
      const { contrato } = await loadFixture(implantar);
      const info = await contrato.verificarCaixa("FALSA-123");
      expect(info.original).to.equal(false);
    });

    it("não permite pular etapas", async function () {
      const { contrato, farmacia } = await loadFixture(implantar);
      await expect(contrato.connect(farmacia).registrarChegadaFarmacia("CX1")).to.be.revertedWith(
        'Etapa fora de ordem: a caixa está em "cadastrada" e não pode ir para "chegou na farmácia".'
      );
    });

    it("não permite código de caixa duplicado", async function () {
      const { contrato, fabricante } = await loadFixture(implantar);
      await expect(contrato.connect(fabricante).cadastrarCaixa("CX1", "L1")).to.be.revertedWith(
        "Já existe uma caixa com esse código."
      );
    });
  });

  describe("Recolhimento de lote", function () {
    it("bloqueia qualquer movimentação de lote recolhido", async function () {
      const { contrato, fabricante, distribuidor } = await loadFixture(implantar);
      await contrato.connect(fabricante).registrarSaidaFabrica("CX1");
      await contrato.connect(fabricante).recolherLote("L1", "Contaminação");

      await expect(contrato.connect(distribuidor).registrarChegadaDistribuidor("CX1")).to.be.revertedWith(
        "LOTE RECOLHIDO: movimentação bloqueada. Motivo: Contaminação"
      );
      await expect(contrato.connect(fabricante).cadastrarCaixa("CX2", "L1")).to.be.revertedWith(
        "LOTE RECOLHIDO: movimentação bloqueada. Motivo: Contaminação"
      );

      const info = await contrato.verificarCaixa("CX1");
      expect(info.recolhido).to.equal(true);
    });

    it("apenas o fabricante do lote ou o admin podem recolher", async function () {
      const { contrato, admin, outroFabricante } = await loadFixture(implantar);
      await expect(contrato.connect(outroFabricante).recolherLote("L1", "x")).to.be.revertedWith(
        "Só o fabricante do lote ou o admin podem recolher este lote."
      );
      await expect(contrato.connect(admin).recolherLote("L1", "Ordem da Anvisa")).to.emit(contrato, "LoteRecolhido");
    });
  });

  describe("Participantes", function () {
    it("não permite que um papel registre a etapa de outro", async function () {
      const { contrato, fabricante, distribuidor, estranho } = await loadFixture(implantar);
      await contrato.connect(fabricante).registrarSaidaFabrica("CX1");
      await expect(contrato.connect(estranho).registrarChegadaDistribuidor("CX1")).to.be.revertedWith(
        "Sua conta não está cadastrada como distribuidor."
      );
      await expect(contrato.connect(distribuidor).cadastrarLote("L9", "X", 0)).to.be.revertedWith(
        "Sua conta não está cadastrada como fabricante."
      );
    });

    it("apenas o admin cadastra participantes", async function () {
      const { contrato, estranho } = await loadFixture(implantar);
      await expect(
        contrato.connect(estranho).registrarParticipante(estranho.address, PAPEL.Fabricante, "Pirata")
      ).to.be.revertedWith("Apenas o admin pode fazer isso.");
    });

    it("valida endereço, nome e a conta do admin", async function () {
      const { contrato, admin, estranho } = await loadFixture(implantar);
      await expect(
        contrato.registrarParticipante(ethers.ZeroAddress, PAPEL.Fabricante, "X")
      ).to.be.revertedWith("Endereço inválido.");
      await expect(contrato.registrarParticipante(admin.address, PAPEL.Fabricante, "X")).to.be.revertedWith(
        "A conta do admin não pode ser cadastrada como participante."
      );
      await expect(contrato.registrarParticipante(estranho.address, PAPEL.Farmacia, "")).to.be.revertedWith(
        "Informe o nome da empresa."
      );
    });

    it("lista os participantes cadastrados", async function () {
      const { contrato, fabricante, farmacia } = await loadFixture(implantar);
      const [contas, dados] = await contrato.listarParticipantes();
      expect(contas).to.have.length(4);
      expect(contas[0]).to.equal(fabricante.address);
      expect(dados[2].nome).to.equal("Farmácia");
      expect(dados[2].papel).to.equal(PAPEL.Farmacia);
      expect(contas[2]).to.equal(farmacia.address);
    });

    it("descadastra um participante sem duplicar a lista", async function () {
      const { contrato, distribuidor } = await loadFixture(implantar);
      await contrato.registrarParticipante(distribuidor.address, PAPEL.Nenhum, "");

      const [contas, dados] = await contrato.listarParticipantes();
      expect(contas).to.have.length(4);
      expect(dados[1].papel).to.equal(PAPEL.Nenhum);
      await expect(contrato.connect(distribuidor).registrarChegadaDistribuidor("CX1")).to.be.revertedWith(
        "Sua conta não está cadastrada como distribuidor."
      );
    });
  });
});
