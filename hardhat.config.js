require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config({ quiet: true });

// ---------------------------------------------------------------------------
// Chave do admin (arquivo .env — veja o .env.example)
//
// - Sepolia: obrigatória. É a conta que faz o deploy e vira o admin do contrato.
// - Local:   opcional. Se existir, o admin local é a mesma conta (útil para usar
//            a mesma carteira do MetaMask nas duas redes). Se não existir, o
//            admin local é a conta #0 do Hardhat.
// ---------------------------------------------------------------------------

function lerChaveAdmin() {
  const chave = (process.env.ADMIN_PRIVATE_KEY || "").trim();
  if (!chave) return null;

  const normalizada = chave.startsWith("0x") ? chave : `0x${chave}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(normalizada)) {
    throw new Error(
      "ADMIN_PRIVATE_KEY inválida no arquivo .env. A chave privada tem 64 caracteres hexadecimais " +
        "(0-9 e a-f), com ou sem 0x no começo. No MetaMask: conta → ⋮ → Detalhes da conta → Mostrar chave privada."
    );
  }
  return normalizada;
}

const CHAVE_ADMIN = lerChaveAdmin();
const SEPOLIA_RPC_URL = process.env.SEPOLIA_RPC_URL || "https://ethereum-sepolia-rpc.publicnode.com";

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 },
      viaIR: true,
    },
  },
  networks: {
    localhost: {
      url: "http://127.0.0.1:8545",
      // Sem chave no .env, usa as contas de teste do próprio nó ("remote")
      accounts: CHAVE_ADMIN ? [CHAVE_ADMIN] : "remote",
    },
    sepolia: {
      url: SEPOLIA_RPC_URL,
      chainId: 11155111,
      accounts: CHAVE_ADMIN ? [CHAVE_ADMIN] : [],
    },
  },
  // Para publicar o código-fonte no Etherscan (npm run verify:sepolia)
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY || "",
  },
  sourcify: {
    enabled: false,
  },
};
