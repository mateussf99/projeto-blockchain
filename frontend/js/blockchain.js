// Conexão com a blockchain, com o contrato e com a carteira.
//
// A configuração vem do servidor em /contrato.json (rede, contrato e modo de assinatura):
//   - com carteira (padrão): quem assina as transações é o MetaMask.
//   - sem carteira (plano B, só na rede local): o nó do Hardhat assina pela conta escolhida.
// As consultas (leitura) vão direto ao nó, sem passar pela carteira.
import { ethers } from "/vendor/ethers.js";
import { PAPEIS, PAPEL_ADMIN } from "./constantes.js";

let config;
let providerLeitura;
let contratoLeitura;
let contaAtual = null; // endereço conectado (ou null)

/** Erro com mensagem já pronta para mostrar ao usuário. */
export class ErroAmigavel extends Error {}

// ---------------------------------------------------------------------------
// Configuração e leitura
// ---------------------------------------------------------------------------

/** Lê o /contrato.json (gerado pelo deploy) e conecta à rede. */
export async function conectar() {
  const resposta = await fetch("contrato.json", { cache: "no-store" });
  if (!resposta.ok) throw new ErroAmigavel("Não achei o deploy do contrato. Rode o deploy da rede antes de abrir a página.");
  config = await resposta.json();

  providerLeitura = new ethers.JsonRpcProvider(config.rpc, config.chainId, {
    staticNetwork: true,
    // No Hardhat, uma transação pode mudar o resultado da estimativa antes de o cache expirar.
    ...(usaCarteira() ? {} : { cacheTimeout: -1 }),
  });
  contratoLeitura = new ethers.Contract(config.endereco, config.abi, providerLeitura);

  try {
    await contratoLeitura.admin();
  } catch {
    throw new ErroAmigavel(
      config.rede === "localhost"
        ? "Não encontrei o contrato na blockchain local. O `npm run node` está rodando? Se ele foi reiniciado, rode `npm run deploy` de novo."
        : "Não consegui ler o contrato na Sepolia. Verifique a internet."
    );
  }
}

export function usaCarteira() {
  return config.carteira !== false;
}

export function dadosRede() {
  return { nome: config.nomeRede, endereco: config.endereco, local: config.rede === "localhost" };
}

/** Link para o Etherscan (só existe na Sepolia). tipo: "address" ou "tx". */
export function linkExplorador(tipo, valor) {
  return config?.explorador ? `${config.explorador}/${tipo}/${valor}` : null;
}

/** Contrato somente leitura (consultas gratuitas, sem transação). */
export function leitura() {
  return contratoLeitura;
}

export function abreviar(endereco) {
  return `${endereco.slice(0, 6)}…${endereco.slice(-4)}`;
}

export function mesmoEndereco(a, b) {
  return Boolean(a && b) && a.toLowerCase() === b.toLowerCase();
}

/** Descobre o papel de uma conta: admin, fabricante, distribuidor, farmácia ou nenhum. */
export async function papelDa(endereco) {
  if (mesmoEndereco(endereco, await contratoLeitura.admin())) return { ...PAPEL_ADMIN, empresa: "" };
  const participante = await contratoLeitura.participantes(endereco);
  return { ...PAPEIS[Number(participante.papel)], empresa: participante.nome };
}

export async function saldoDe(endereco) {
  return ethers.formatEther(await providerLeitura.getBalance(endereco));
}

// ---------------------------------------------------------------------------
// Conta conectada
// ---------------------------------------------------------------------------

export function contaConectada() {
  return contaAtual;
}

/** Define a conta usada pela página (no modo sem carteira, vem da lista de contas do nó). */
export function definirConta(endereco) {
  contaAtual = endereco || null;
}

/** MetaMask: conta já autorizada antes, sem abrir janela. */
export async function contaJaAutorizada() {
  if (!window.ethereum) return null;
  const contas = await window.ethereum.request({ method: "eth_accounts" });
  return contas[0] ?? null;
}

/** MetaMask: pede para conectar (abre a janela da extensão). */
export async function conectarMetaMask() {
  if (!window.ethereum) {
    throw new ErroAmigavel("MetaMask não encontrado. Instale a extensão MetaMask no navegador e recarregue a página.");
  }
  const contas = await window.ethereum.request({ method: "eth_requestAccounts" });
  await garantirRedeNoMetaMask();
  return contas[0] ?? null;
}

/** Avisa quando o usuário troca de conta ou de rede no MetaMask. */
export function aoMudarCarteira(callback) {
  if (!window.ethereum?.on) return;
  window.ethereum.on("accountsChanged", (contas) => callback(contas[0] ?? null));
  window.ethereum.on("chainChanged", () => callback(contaAtual));
}

/** Sem carteira: contas de teste do nó local + o admin (se ele não for uma delas). */
export async function contasDoNoLocal() {
  const contas = (await providerLeitura.send("eth_accounts", [])).slice(0, 10);
  const admin = await contratoLeitura.admin();
  return contas.some((c) => mesmoEndereco(c, admin)) ? contas : [admin, ...contas];
}

/** Pede ao MetaMask para mudar de rede, e cadastra a rede se ele ainda não a conhecer. */
async function garantirRedeNoMetaMask() {
  const atual = await window.ethereum.request({ method: "eth_chainId" });
  if (Number(atual) === config.chainId) return;

  const chainId = ethers.toQuantity(config.chainId);
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  } catch (erro) {
    const redeDesconhecida = erro?.code === 4902 || /unrecognized chain/i.test(erro?.message ?? "");
    if (!redeDesconhecida) {
      if (erro?.code === 4001) throw new ErroAmigavel(`Para continuar, aceite trocar o MetaMask para a rede ${config.nomeRede}.`);
      throw erro;
    }
    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId,
          chainName: config.nomeRede,
          rpcUrls: [config.rpc],
          nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
          ...(config.explorador ? { blockExplorerUrls: [config.explorador] } : {}),
        },
      ],
    });
  }
}

/** Quem assina as transações da conta conectada. */
async function assinante() {
  if (!contaAtual) throw new ErroAmigavel("Conecte uma conta primeiro.");

  if (!usaCarteira()) {
    // Plano B: o nó local assina. Contas que não são do nó (ex.: admin do .env) são "personificadas".
    // (cria o assinante direto: getSigner() recusaria contas que não estão na lista do nó)
    await providerLeitura.send("hardhat_impersonateAccount", [contaAtual]);
    return new ethers.JsonRpcSigner(providerLeitura, contaAtual);
  }

  if (!window.ethereum) throw new ErroAmigavel("MetaMask não encontrado. Instale a extensão e recarregue a página.");
  await garantirRedeNoMetaMask();
  const signer = await new ethers.BrowserProvider(window.ethereum).getSigner();
  if (!mesmoEndereco(signer.address, contaAtual)) {
    throw new ErroAmigavel(
      `O MetaMask mudou para a conta ${abreviar(signer.address)}. Recarregue a página ou selecione de novo a conta ${abreviar(contaAtual)}.`
    );
  }
  return signer;
}

/** Contrato pronto para enviar transações como a conta conectada. */
export async function contratoAssinado() {
  return new ethers.Contract(config.endereco, config.abi, await assinante());
}

/** Envia ETH da conta conectada para outra conta (o admin financia as empresas). */
export async function enviarEth(para, valorEmEth) {
  const signer = await assinante();
  return signer.sendTransaction({ to: para, value: ethers.parseEther(valorEmEth) });
}

// ---------------------------------------------------------------------------
// Validação de endereço
// ---------------------------------------------------------------------------

/** Confere o endereço digitado e devolve o formato padrão, ou lança um erro explicando o problema. */
export function validarEndereco(texto) {
  const valor = texto.trim();
  if (!valor) throw new ErroAmigavel("Informe o endereço da carteira.");
  if (/^(0x)?[0-9a-fA-F]{64}$/.test(valor)) {
    throw new ErroAmigavel(
      "Isso parece uma CHAVE PRIVADA, não um endereço! Nunca compartilhe chaves privadas. " +
        "Peça à empresa o endereço público da carteira (começa com 0x e tem 42 caracteres)."
    );
  }
  if (!ethers.isAddress(valor)) {
    throw new ErroAmigavel("Endereço inválido. O endereço da carteira começa com 0x e tem 42 caracteres.");
  }
  return ethers.getAddress(valor.toLowerCase());
}

// ---------------------------------------------------------------------------
// Tradução de erros
// ---------------------------------------------------------------------------

/** Procura a mensagem de erro do contrato (cada carteira/nó coloca num lugar diferente). */
function motivoDoContrato(erro) {
  if (erro?.reason) return erro.reason;
  if (erro?.revert?.args?.[0]) return String(erro.revert.args[0]);

  // Dados brutos do erro: Error(string) começa com 0x08c379a0
  const candidatos = [erro?.data, erro?.info?.error?.data, erro?.info?.error?.data?.data, erro?.error?.data];
  for (const dados of candidatos) {
    if (typeof dados === "string" && dados.startsWith("0x08c379a0")) {
      try {
        return ethers.AbiCoder.defaultAbiCoder().decode(["string"], "0x" + dados.slice(10))[0];
      } catch {
        // dados inválidos, tenta o próximo
      }
    }
  }

  // Às vezes a mensagem vem só no texto: "execution reverted: <motivo>"
  const textos = [erro?.info?.error?.message, erro?.error?.message, erro?.message];
  for (const texto of textos) {
    const achado = /reverted(?: with reason string)?:?\s*'?([^']+?)'?\s*(?:\(|$)/i.exec(texto ?? "");
    if (achado && !/^0x/.test(achado[1])) return achado[1].trim();
  }
  return null;
}

/** Converte um erro do ethers/contrato/MetaMask numa mensagem em português. */
export function traduzirErro(erro) {
  if (erro instanceof ErroAmigavel) return erro.message;

  const codigo = erro?.code ?? erro?.info?.error?.code ?? erro?.error?.code;
  const texto = `${erro?.message ?? ""} ${erro?.info?.error?.message ?? ""}`;
  const local = config?.rede === "localhost";

  if (codigo === "ACTION_REJECTED" || codigo === 4001) return "Você cancelou a operação no MetaMask.";
  if (codigo === -32002) return "Já existe um pedido aberto no MetaMask. Clique na extensão para responder.";

  const motivo = motivoDoContrato(erro);
  if (motivo) return motivo; // as mensagens do contrato já estão em português

  if (/insufficient funds/i.test(texto)) {
    return "Saldo insuficiente para pagar a taxa (gas) da transação. Peça ETH ao admin" + (local ? "." : " ou num faucet da Sepolia.");
  }
  if (local && /nonce|block tag|blockTag/i.test(texto)) {
    return (
      "O MetaMask guardou dados de uma blockchain local antiga (o `npm run node` foi reiniciado). " +
      "No MetaMask, vá em Configurações → Avançado → \"Limpar dados da aba de atividade\" e tente de novo."
    );
  }
  if (/fetch|network|ECONNREFUSED|could not detect network/i.test(texto)) {
    return local
      ? "Não consegui conectar à blockchain local. O `npm run node` está rodando?"
      : "Não consegui conectar à Sepolia. Verifique a internet.";
  }
  if (codigo === "CALL_EXCEPTION") return "O contrato recusou a operação.";
  if (codigo === "TIMEOUT") return "A rede demorou demais para responder. Tente de novo.";
  return `Erro inesperado: ${erro?.shortMessage ?? erro?.message ?? String(erro)}`;
}
