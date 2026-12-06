// Envio de transações com mensagens de andamento em cada painel.
import { contratoAssinado, linkExplorador, traduzirErro, usaCarteira } from "./blockchain.js";
import { esc } from "./dom.js";

/** Mostra uma mensagem no painel. tipo: "ok", "erro" ou "info". */
export function mostrarMensagem(painel, texto, tipo, link) {
  const alvo = document.getElementById(`msg-${painel}`);
  if (!alvo) return;
  const icone = { ok: "✔", erro: "✖", info: "⏳" }[tipo];
  alvo.className = `msg ${tipo}`;
  alvo.innerHTML =
    `${icone} ${esc(texto)}` + (link ? ` <a href="${link}" target="_blank" rel="noopener">ver transação ↗</a>` : "");
}

/**
 * Envia uma transação e acompanha até ela entrar num bloco.
 * `operacao` recebe o contrato já assinado e devolve a transação (ou recebe nada, se `semContrato`).
 */
export async function executar(painel, operacao, mensagemSucesso, { semContrato = false } = {}) {
  try {
    mostrarMensagem(painel, usaCarteira() ? "Confirme a transação no MetaMask…" : "Enviando transação…", "info");
    const tx = semContrato ? await operacao() : await operacao(await contratoAssinado());

    const link = linkExplorador("tx", tx.hash);
    mostrarMensagem(painel, "Aguardando a transação entrar num bloco…", "info", link);
    await tx.wait();

    mostrarMensagem(painel, mensagemSucesso, "ok", link);
    return true;
  } catch (erro) {
    mostrarMensagem(painel, traduzirErro(erro), "erro");
    return false;
  }
}

/** Liga a ação ao botão e o desabilita enquanto ela roda (evita clique duplo). */
export function aoClicar(botao, acao) {
  botao.addEventListener("click", async () => {
    botao.disabled = true;
    try {
      await acao();
    } finally {
      botao.disabled = false;
    }
  });
}
