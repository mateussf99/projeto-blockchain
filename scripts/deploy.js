// Faz o deploy do contrato na rede local e registra os participantes de exemplo.
// Contas do Hardhat: #0 admin, #1 fabricante, #2 distribuidor, #3 farmácia.
const fs = require("fs");
const path = require("path");
const hre = require("hardhat");

const PAPEL = { Fabricante: 1, Distribuidor: 2, Farmacia: 3 };
const CAMINHO_CONFIG = path.join(__dirname, "..", "frontend", "contrato.json");

async function main() {
  const [admin, fabricante, distribuidor, farmacia] = await hre.ethers.getSigners();

  const contrato = await hre.ethers.deployContract("RastreioMedicamentos");
  await contrato.waitForDeployment();
  const endereco = await contrato.getAddress();
  console.log("Contrato implantado em:", endereco);

  const participantes = [
    [fabricante.address, PAPEL.Fabricante, "Laboratório Saúde S.A."],
    [distribuidor.address, PAPEL.Distribuidor, "Distribuidora RápidaMed"],
    [farmacia.address, PAPEL.Farmacia, "Farmácia Bem Estar"],
  ];
  for (const [conta, papel, nome] of participantes) {
    await (await contrato.registrarParticipante(conta, papel, nome)).wait();
  }

  console.log("Participantes registrados:");
  console.log("  Admin        ", admin.address);
  console.log("  Fabricante   ", fabricante.address);
  console.log("  Distribuidor ", distribuidor.address);
  console.log("  Farmácia     ", farmacia.address);

  // Salva endereço + ABI para o frontend usar
  const artefato = await hre.artifacts.readArtifact("RastreioMedicamentos");
  const config = {
    endereco,
    rpc: "http://127.0.0.1:8545",
    contas: {
      admin: admin.address,
      fabricante: fabricante.address,
      distribuidor: distribuidor.address,
      farmacia: farmacia.address,
    },
    abi: artefato.abi,
  };
  fs.writeFileSync(CAMINHO_CONFIG, JSON.stringify(config, null, 2));
  console.log("Configuração do frontend salva em frontend/contrato.json");
}

main().catch((erro) => {
  console.error(erro);
  process.exitCode = 1;
});
