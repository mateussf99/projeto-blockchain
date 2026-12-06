const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

describe("Regras de negócio e integração do rastreio", function () {
  async function cenario() {
    const [admin, fab, outroFab, dist, farm, consumidor] = await ethers.getSigners();
    const c = await ethers.deployContract("RastreioMedicamentos");
    for (const [conta, papel, nome] of [[fab, 1, "Laboratório"], [outroFab, 1, "Outro"], [dist, 2, "Distribuidora"], [farm, 3, "Farmácia"]]) {
      await c.registrarParticipante(conta.address, papel, nome);
    }
    await c.connect(fab).cadastrarLote("L1", "Dipirona", 2000000000);
    await c.connect(fab).cadastrarCaixa("C1", "L1");
    return { c, admin, fab, outroFab, dist, farm, consumidor };
  }

  it("expõe os dados do lote e da caixa, e consultas desconhecidas são vazias", async function () {
    const { c, fab, consumidor } = await loadFixture(cenario);
    const lote = await c.connect(consumidor).consultarLote("L1");
    expect([lote.existe, lote.medicamento, lote.fabricante, lote.validade, lote.recolhido, lote.totalCaixas])
      .to.deep.equal([true, "Dipirona", fab.address, 2000000000n, false, 1n]);
    const caixa = await c.connect(consumidor).verificarCaixa("C1");
    expect([caixa.original, caixa.loteId, caixa.medicamento, caixa.fabricante, caixa.etapaAtual])
      .to.deep.equal([true, "L1", "Dipirona", "Laboratório", 0n]);
    expect((await c.consultarLote("inexistente")).existe).to.equal(false);
    expect((await c.verificarCaixa("inexistente")).original).to.equal(false);
    expect(await c.historicoCaixa("inexistente")).to.have.length(0);
  });

  it("rejeita lotes duplicados, inexistentes e ações de outro fabricante", async function () {
    const { c, fab, outroFab } = await loadFixture(cenario);
    await expect(c.connect(fab).cadastrarLote("L1", "Outro", 1)).to.be.revertedWith("Já existe um lote com esse ID.");
    await expect(c.connect(fab).cadastrarCaixa("C2", "ausente")).to.be.revertedWith("Lote não encontrado.");
    await expect(c.connect(outroFab).cadastrarCaixa("C2", "L1")).to.be.revertedWith("Este lote pertence a outro fabricante.");
    await expect(c.connect(outroFab).registrarSaidaFabrica("C1")).to.be.revertedWith("Este lote pertence a outro fabricante.");
    await expect(c.connect(fab).recolherLote("ausente", "motivo")).to.be.revertedWith("Lote não encontrado.");
  });

  it("verifica papéis e caixas inexistentes em todas as movimentações", async function () {
    const { c, fab, dist, farm, consumidor } = await loadFixture(cenario);
    for (const [ator, metodo, papel] of [
      [fab, "registrarSaidaFabrica", "fabricante"],
      [dist, "registrarChegadaDistribuidor", "distribuidor"],
      [farm, "registrarChegadaFarmacia", "farmácia"],
      [farm, "registrarVenda", "farmácia"],
    ]) {
      await expect(c.connect(consumidor)[metodo]("C1")).to.be.revertedWith(`Sua conta não está cadastrada como ${papel}.`);
      await expect(c.connect(ator)[metodo]("ausente")).to.be.revertedWith("Caixa não encontrada (possível falsificação).");
    }
  });

  it("registra eventos, atores e horários na sequência e preserva o histórico após rejeições", async function () {
    const { c, fab, dist, farm } = await loadFixture(cenario);
    const passos = [
      [fab, "registrarSaidaFabrica", "saiu da fábrica"],
      [dist, "registrarChegadaDistribuidor", "chegou no distribuidor"],
      [farm, "registrarChegadaFarmacia", "chegou na farmácia"],
      [farm, "registrarVenda", "vendida"],
    ];
    await expect(c.connect(farm).registrarVenda("C1")).to.be.revertedWith(
      'Etapa fora de ordem: a caixa está em "cadastrada" e não pode ir para "vendida".'
    );
    for (const [indice, [ator, metodo, nomeEtapa]] of passos.entries()) {
      const etapa = indice + 1;
      const tx = await c.connect(ator)[metodo]("C1");
      await expect(tx).to.emit(c, "EtapaRegistrada").withArgs("C1", etapa, ator.address);
      const bloco = await ethers.provider.getBlock((await tx.wait()).blockNumber);
      const historico = await c.historicoCaixa("C1");
      expect(historico[etapa].ator).to.equal(ator.address);
      expect(historico[etapa].timestamp).to.equal(BigInt(bloco.timestamp));
      await expect(c.connect(ator)[metodo]("C1")).to.be.revertedWith(
        `Etapa fora de ordem: a caixa está em "${nomeEtapa}" e não pode ir para "${nomeEtapa}".`
      );
    }
    expect(await c.historicoCaixa("C1")).to.have.length(5);
  });

  it("recolhimento afeta todas as caixas do lote, mas não outros lotes", async function () {
    const { c, fab, dist, admin } = await loadFixture(cenario);
    await c.connect(fab).cadastrarCaixa("C2", "L1");
    await c.connect(fab).cadastrarLote("L2", "Outro", 2000000000);
    await c.connect(fab).cadastrarCaixa("C3", "L2");
    await c.connect(fab).registrarSaidaFabrica("C2");
    await expect(c.connect(admin).recolherLote("L1", "Contaminação"))
      .to.emit(c, "LoteRecolhido").withArgs("L1", "Contaminação");
    for (const codigo of ["C1", "C2"]) {
      const info = await c.verificarCaixa(codigo);
      expect(info.recolhido).to.equal(true);
      expect(info.motivoRecolhimento).to.equal("Contaminação");
    }
    await expect(c.connect(fab).registrarSaidaFabrica("C1")).to.be.revertedWith("LOTE RECOLHIDO: movimentação bloqueada. Motivo: Contaminação");
    await expect(c.connect(dist).registrarChegadaDistribuidor("C2")).to.be.revertedWith("LOTE RECOLHIDO: movimentação bloqueada. Motivo: Contaminação");
    await c.connect(fab).registrarSaidaFabrica("C3");
    expect((await c.verificarCaixa("C3")).recolhido).to.equal(false);
    expect((await c.consultarLote("L1")).totalCaixas).to.equal(2);
  });

  // Expectativas a decidir/implementar: não representam garantias atuais do contrato.
  it.skip("rejeita identificadores, nomes e motivos vazios no contrato");
  it.skip("impede a comercialização de medicamentos vencidos");
  it.skip("impede alterar o motivo de um lote já recolhido");
});
