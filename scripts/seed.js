// Popula a blockchain local com dados de exemplo para demonstração.
const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

const CAMINHO_CONFIG = path.join(__dirname, "..", "frontend", "contrato.json");

async function enviar(tx) {
  await (await tx).wait();
}

async function main() {
  const config = JSON.parse(fs.readFileSync(CAMINHO_CONFIG, "utf8"));
  const [, fabricante, distribuidor, farmacia] = await hre.ethers.getSigners();
  const contrato = await hre.ethers.getContractAt("RastreioMedicamentos", config.endereco);

  const fab = contrato.connect(fabricante);
  const dist = contrato.connect(distribuidor);
  const farm = contrato.connect(farmacia);
  const umAno = Math.floor(Date.now() / 1000) + 365 * 24 * 3600;

  // Lote normal: uma caixa percorre toda a cadeia
  await enviar(fab.cadastrarLote("LOTE-2026-001", "Dipirona 500mg", umAno));
  for (const codigo of ["CX-0001", "CX-0002", "CX-0003"]) {
    await enviar(fab.cadastrarCaixa(codigo, "LOTE-2026-001"));
  }
  await enviar(fab.registrarSaidaFabrica("CX-0001"));
  await enviar(dist.registrarChegadaDistribuidor("CX-0001"));
  await enviar(farm.registrarChegadaFarmacia("CX-0001"));
  await enviar(farm.registrarVenda("CX-0001"));
  await enviar(fab.registrarSaidaFabrica("CX-0002"));

  // Lote recolhido
  await enviar(fab.cadastrarLote("LOTE-2026-002", "Amoxicilina 500mg", umAno));
  await enviar(fab.cadastrarCaixa("CX-0100", "LOTE-2026-002"));
  await enviar(fab.registrarSaidaFabrica("CX-0100"));
  await enviar(fab.recolherLote("LOTE-2026-002", "Contaminação detectada no controle de qualidade"));

  console.log("Dados de exemplo criados:");
  console.log("  CX-0001  -> caminho completo até a venda");
  console.log("  CX-0002  -> saiu da fábrica");
  console.log("  CX-0003  -> apenas cadastrada");
  console.log("  CX-0100  -> lote RECOLHIDO (bloqueado)");
  console.log("  CX-9999  -> não existe (falsificada)");
}

main().catch((erro) => {
  console.error(erro);
  process.exitCode = 1;
});
