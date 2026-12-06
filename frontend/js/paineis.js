// Painéis das empresas (fabricante, distribuidor e farmácia) e o recolhimento de lote.
import { el, esc, valor } from "./dom.js";
import { aoClicar, executar, mostrarMensagem } from "./transacoes.js";

/** Painel onde está o botão (fabricante, distribuidor, farmacia ou admin). */
function painelDe(botao) {
  return botao.closest(".painel").dataset.papel;
}

// ---------------------------------------------------------------------------
// Fabricante
// ---------------------------------------------------------------------------

async function cadastrarLote() {
  const loteId = valor("loteId");
  const medicamento = valor("medicamento");
  const data = valor("validade");
  if (!loteId || !medicamento || !data) {
    return mostrarMensagem("fabricante", "Preencha o ID do lote, o medicamento e a validade.", "erro");
  }

  const validade = Math.floor(new Date(data).getTime() / 1000);
  await executar("fabricante", (c) => c.cadastrarLote(loteId, medicamento, validade), `Lote ${loteId} cadastrado.`);
}

async function cadastrarCaixas() {
  const lote = valor("loteCaixas");
  const prefixo = valor("prefixo") || "CX";
  const quantidade = Math.min(20, Math.max(1, Number(valor("qtd")) || 1));
  if (!lote) return mostrarMensagem("fabricante", "Informe o ID do lote.", "erro");

  const lista = el("codigos");
  lista.innerHTML = "";
  const sufixo = Date.now().toString(36).toUpperCase();

  for (let i = 1; i <= quantidade; i++) {
    const codigo = `${prefixo}-${sufixo}-${i}`;
    const ok = await executar("fabricante", (c) => c.cadastrarCaixa(codigo, lote), `Caixa ${codigo} cadastrada (${i} de ${quantidade}).`);
    if (!ok) break;
    lista.insertAdjacentHTML("beforeend", `<code>${esc(codigo)}</code>`);
  }
}

// ---------------------------------------------------------------------------
// Inicialização dos botões
// ---------------------------------------------------------------------------

export function iniciarPaineis() {
  aoClicar(el("btnLote"), cadastrarLote);
  aoClicar(el("btnCaixas"), cadastrarCaixas);

  // Botões de etapa: data-acao = função do contrato, data-campo = input com o código
  document.querySelectorAll("[data-acao]").forEach((botao) => {
    const { acao, campo } = botao.dataset;
    aoClicar(botao, async () => {
      const painel = painelDe(botao);
      const codigo = valor(campo);
      if (!codigo) return mostrarMensagem(painel, "Informe o código da caixa.", "erro");
      await executar(painel, (c) => c[acao](codigo), `${botao.textContent.trim()}: ${codigo}`);
    });
  });

  // Botões de recolhimento (fabricante e admin)
  document.querySelectorAll("[data-recolher-lote]").forEach((botao) => {
    aoClicar(botao, async () => {
      const painel = painelDe(botao);
      const lote = valor(botao.dataset.recolherLote);
      const motivo = valor(botao.dataset.recolherMotivo);
      if (!lote || !motivo) return mostrarMensagem(painel, "Informe o ID do lote e o motivo.", "erro");
      if (!confirm(`Recolher o lote ${lote}? Todas as caixas dele ficarão bloqueadas.`)) return;
      await executar(painel, (c) => c.recolherLote(lote, motivo), `Lote ${lote} recolhido.`);
    });
  });
}
