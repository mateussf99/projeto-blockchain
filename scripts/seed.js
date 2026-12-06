// Cria dados de exemplo na rede LOCAL para a demonstração:
//   - cadastra 3 empresas (contas de teste #1, #2 e #3 do Hardhat)
//   - cria lotes e caixas em várias situações
//
//   npm run seed
//
// Na Sepolia não há seed: o admin cadastra as empresas pela página, e cada
// empresa registra as próprias etapas com a carteira dela.
const hre = require("hardhat");
const { ler } = require("./deployments");
const { ErroDoScript, executar } = require("./erros");

const { ethers, network } = hre;
const REDE = network.name;
const PAPEL = { Nenhum: 0, Fabricante: 1, Distribuidor: 2, Farmacia: 3 };

async function enviar(descricao, tx) {
  process.stdout.write(`  ${descricao}... `);
  await (await tx).wait();
  console.log("ok");
}

async function principal() {
  if (REDE !== "localhost") {
    throw new ErroDoScript(
      "O seed só roda na rede local. Na Sepolia, cadastre as empresas e os lotes pela página."
    );
  }

  const config = ler(REDE);
  const [admin] = await ethers.getSigners();
  const contratoAdmin = new ethers.Contract(config.endereco, config.abi, admin);

  if (admin.address.toLowerCase() !== (await contratoAdmin.admin()).toLowerCase()) {
    throw new ErroDoScript(
      "A conta configurada não é o admin deste contrato. Você trocou o ADMIN_PRIVATE_KEY depois do deploy? " +
        "Rode `npm run deploy` de novo."
    );
  }

  // Contas de teste #1, #2 e #3 do nó local (já desbloqueadas; as chaves estão no README)
  const no = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
  const [, fabricante, distribuidor, farmacia] = await no.listAccounts();
  const como = (signer) => new ethers.Contract(config.endereco, config.abi, signer);

  if ((await contratoAdmin.consultarLote("LOTE-2026-001")).existe) {
    console.log("Os dados de exemplo já existem neste contrato. Nada a fazer.");
    return;
  }

  console.log("Cadastrando empresas (como admin):");
  const empresas = [
    [fabricante, PAPEL.Fabricante, "Laboratório Saúde S.A."],
    [distribuidor, PAPEL.Distribuidor, "Distribuidora RápidaMed"],
    [farmacia, PAPEL.Farmacia, "Farmácia Bem Estar"],
  ];
  for (const [conta, papel, nome] of empresas) {
    const atual = await contratoAdmin.participantes(conta.address);
    if (Number(atual.papel) === PAPEL.Nenhum) {
      await enviar(nome, contratoAdmin.registrarParticipante(conta.address, papel, nome));
    }
  }

  const fab = como(fabricante);
  const dist = como(distribuidor);
  const farm = como(farmacia);
  const umAno = Math.floor(Date.now() / 1000) + 365 * 24 * 3600;

  console.log("Criando lotes e caixas:");

  // Lote normal: uma caixa percorre toda a cadeia
  await enviar("Lote LOTE-2026-001", fab.cadastrarLote("LOTE-2026-001", "Dipirona 500mg", umAno));
  for (const codigo of ["CX-0001", "CX-0002", "CX-0003"]) {
    await enviar(`Caixa ${codigo}`, fab.cadastrarCaixa(codigo, "LOTE-2026-001"));
  }
  await enviar("CX-0001 sai da fábrica", fab.registrarSaidaFabrica("CX-0001"));
  await enviar("CX-0001 chega no distribuidor", dist.registrarChegadaDistribuidor("CX-0001"));
  await enviar("CX-0001 chega na farmácia", farm.registrarChegadaFarmacia("CX-0001"));
  await enviar("CX-0001 vendida", farm.registrarVenda("CX-0001"));
  await enviar("CX-0002 sai da fábrica", fab.registrarSaidaFabrica("CX-0002"));

  // Lote recolhido
  await enviar("Lote LOTE-2026-002", fab.cadastrarLote("LOTE-2026-002", "Amoxicilina 500mg", umAno));
  await enviar("Caixa CX-0100", fab.cadastrarCaixa("CX-0100", "LOTE-2026-002"));
  await enviar("CX-0100 sai da fábrica", fab.registrarSaidaFabrica("CX-0100"));
  await enviar(
    "Recolhimento do LOTE-2026-002",
    fab.recolherLote("LOTE-2026-002", "Contaminação detectada no controle de qualidade")
  );

  console.log("\nEmpresas cadastradas (importe estas contas no MetaMask; as chaves estão no README):");
  console.log(`  Fabricante    ${fabricante.address}`);
  console.log(`  Distribuidor  ${distribuidor.address}`);
  console.log(`  Farmácia      ${farmacia.address}`);

  console.log("\nCaixas de exemplo:");
  console.log("  CX-0001  -> caminho completo até a venda");
  console.log("  CX-0002  -> saiu da fábrica");
  console.log("  CX-0003  -> apenas cadastrada");
  console.log("  CX-0100  -> lote RECOLHIDO (bloqueado)");
  console.log("  CX-9999  -> não existe (falsificada)");
}

executar(principal, REDE);
