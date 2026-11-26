// Conexão com a blockchain local e com o contrato.
import { ethers } from "/vendor/ethers.js";
import { MENSAGENS_ERRO } from "./constantes.js";

let config;
let provider;
let contratoLeitura;

/** Lê o contrato.json gerado pelo `npm run deploy` e conecta ao nó local. */
export async function conectar() {
  const resposta = await fetch("contrato.json", { cache: "no-store" });
  if (!resposta.ok) throw new Error("contrato.json não encontrado");
  config = await resposta.json();
  provider = new ethers.JsonRpcProvider(config.rpc);
  contratoLeitura = new ethers.Contract(config.endereco, config.abi, provider);
}

/** Contrato somente leitura (consultas gratuitas, sem transação). */
export function leitura() {
  return contratoLeitura;
}

/**
 * Contrato que assina transações com a conta de teste do participante.
 * As contas do `hardhat node` já ficam desbloqueadas, então não precisa de carteira.
 */
export async function contratoComo(papel) {
  const signer = await provider.getSigner(config.contas[papel]);
  return new ethers.Contract(config.endereco, config.abi, signer);
}

export function enderecoDe(papel) {
  return config?.contas[papel] ?? "";
}

/** Converte um erro do ethers/contrato numa mensagem legível em português. */
export function traduzirErro(erro) {
  let revert = erro?.revert;
  if (!revert && erro?.data && contratoLeitura) {
    try {
      revert = contratoLeitura.interface.parseError(erro.data);
    } catch {
      // não é um erro do nosso contrato
    }
  }

  if (revert?.name === "LoteBloqueado") return `${MENSAGENS_ERRO.LoteBloqueado} Motivo: ${revert.args[0]}`;
  if (revert && MENSAGENS_ERRO[revert.name]) return MENSAGENS_ERRO[revert.name];
  if (/fetch|network|ECONNREFUSED/i.test(erro?.message ?? "")) {
    return "Não consegui conectar ao nó local (o `npm run node` está rodando?).";
  }
  return erro?.shortMessage ?? erro?.message ?? String(erro);
}
