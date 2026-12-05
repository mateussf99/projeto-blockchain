// Lê e grava o resultado do deploy de cada rede em deployments/<rede>.json.
// O frontend usa esse arquivo para saber o endereço do contrato e a ABI.
const fs = require("fs");
const path = require("path");
const { ErroDoScript } = require("./erros");

const PASTA = path.join(__dirname, "..", "deployments");

/** Dados de cada rede que o frontend precisa conhecer. */
const REDES = {
  localhost: {
    nome: "Local (Hardhat)",
    chainId: 31337,
    rpc: "http://127.0.0.1:8545",
    explorador: null,
  },
  sepolia: {
    nome: "Sepolia",
    chainId: 11155111,
    // Nó público usado pela página só para LEITURA (nunca colocar chave de API aqui: o arquivo é público)
    rpc: "https://ethereum-sepolia-rpc.publicnode.com",
    explorador: "https://sepolia.etherscan.io",
  },
};

function caminho(rede) {
  return path.join(PASTA, `${rede}.json`);
}

function infoRede(rede) {
  const info = REDES[rede];
  if (!info) {
    throw new ErroDoScript(`Rede "${rede}" não suportada. Use uma destas: ${Object.keys(REDES).join(", ")}.`);
  }
  return info;
}

function salvar(rede, dados) {
  fs.mkdirSync(PASTA, { recursive: true });
  fs.writeFileSync(caminho(rede), JSON.stringify(dados, null, 2));
  return path.relative(process.cwd(), caminho(rede));
}

function ler(rede) {
  if (!fs.existsSync(caminho(rede))) {
    const comando = rede === "localhost" ? "npm run deploy" : `npm run deploy:${rede}`;
    throw new ErroDoScript(`Ainda não existe deploy na rede "${rede}". Rode \`${comando}\` primeiro.`);
  }
  return JSON.parse(fs.readFileSync(caminho(rede), "utf8"));
}

module.exports = { REDES, caminho, infoRede, salvar, ler };
