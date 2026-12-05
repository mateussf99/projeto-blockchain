// Faz o deploy do contrato. Quem faz o deploy vira o ADMIN do contrato.
//   npm run deploy           -> rede local
//   npm run deploy:sepolia   -> Sepolia
//
// As empresas (fabricante, distribuidor e farmácia) NÃO são cadastradas aqui:
// o admin cadastra cada uma pela página, conectado com o MetaMask.
const hre = require("hardhat");
const { infoRede, salvar } = require("./deployments");
const { ErroDoScript, executar } = require("./erros");

const { ethers, network } = hre;
const REDE = network.name;

async function principal() {
  const info = infoRede(REDE);
  const [admin] = await ethers.getSigners();

  if (!admin) {
    throw new ErroDoScript(
      "Nenhuma conta de admin configurada. Coloque a chave privada da conta admin em ADMIN_PRIVATE_KEY " +
        "no arquivo .env (copie o .env.example se ainda não tiver o .env)."
    );
  }

  console.log(`Rede:  ${info.nome}`);
  console.log(`Admin: ${admin.address}`);

  await garantirSaldo(admin);

  console.log("\nImplantando o contrato...");
  const contrato = await ethers.deployContract("RastreioMedicamentos");
  await contrato.waitForDeployment();
  const endereco = await contrato.getAddress();
  const blocoDeploy = (await contrato.deploymentTransaction().wait()).blockNumber;
  console.log(`✔ Contrato implantado em ${endereco}`);

  // Salva endereço + ABI para o frontend usar
  const artefato = await hre.artifacts.readArtifact("RastreioMedicamentos");
  const arquivo = salvar(REDE, {
    rede: REDE,
    nomeRede: info.nome,
    chainId: info.chainId,
    rpc: info.rpc,
    explorador: info.explorador,
    endereco,
    blocoDeploy,
    admin: admin.address,
    abi: artefato.abi,
  });
  console.log(`✔ Configuração salva em ${arquivo}`);
  if (info.explorador) console.log(`  Ver no Etherscan: ${info.explorador}/address/${endereco}`);

  console.log("\nPróximos passos:");
  if (REDE === "localhost") {
    console.log("  • (opcional) npm run seed      -> cadastra empresas e caixas de exemplo");
    console.log("  • npm run frontend             -> abre a página em http://localhost:3000");
  } else {
    console.log(`  • npm run frontend:${REDE}     -> abre a página em http://localhost:3000`);
  }
  console.log(`  • No MetaMask, conecte com a conta admin (${admin.address}) e cadastre as empresas.`);
}

async function garantirSaldo(admin) {
  const saldo = await ethers.provider.getBalance(admin);

  if (REDE === "localhost") {
    // Na rede local, uma chave vinda do .env começa sem ETH: o próprio nó deposita ETH fictício.
    if (saldo < ethers.parseEther("10")) {
      await ethers.provider.send("hardhat_setBalance", [admin.address, ethers.toQuantity(ethers.parseEther("10000"))]);
      console.log("Saldo:  10000 ETH fictícios (depositados pelo nó local)");
      return;
    }
  } else if (saldo === 0n) {
    throw new ErroDoScript(
      `A conta admin ${admin.address} está sem ETH na ${infoRede(REDE).nome}. ` +
        "Peça ETH de teste num faucet (ex.: https://cloud.google.com/application/web3/faucet/ethereum/sepolia) e tente de novo."
    );
  }
  console.log(`Saldo: ${ethers.formatEther(saldo)} ETH`);
}

executar(principal, REDE);
