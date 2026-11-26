// Painéis de cada participante (fabricante, distribuidor, farmácia e admin).
import { contratoComo, enderecoDe, traduzirErro } from "./blockchain.js";
import { el, esc, valor } from "./dom.js";

let papelAtual = "consumidor";

function mostrarMensagem(texto, sucesso) {
  const alvo = document.getElementById(`msg-${papelAtual}`);
  if (!alvo) return;
  alvo.className = `msg ${sucesso ? "ok" : "erro"}`;
  alvo.textContent = `${sucesso ? "✔" : "✖"} ${texto}`;
}

/** Envia uma transação como o participante atual e mostra o resultado. */
async function executar(operacao, mensagemSucesso) {
  if (papelAtual === "consumidor") return false;
  try {
    const contrato = await contratoComo(papelAtual);
    const tx = await operacao(contrato);
    await tx.wait();
    mostrarMensagem(mensagemSucesso, true);
    return true;
  } catch (erro) {
    mostrarMensagem(traduzirErro(erro), false);
    return false;
  }
}

/** Desabilita o botão enquanto a transação está sendo processada. */
function aoClicar(botao, acao) {
  botao.addEventListener("click", async () => {
    botao.disabled = true;
    try {
      await acao();
    } finally {
      botao.disabled = false;
    }
  });
}

// ---------------------------------------------------------------------------
// Troca de participante
// ---------------------------------------------------------------------------

function trocarPapel(papel) {
  papelAtual = papel;
  document.querySelectorAll(".painel").forEach((painel) => {
    painel.classList.toggle("oculto", painel.dataset.papel !== papel);
  });
  const endereco = papel === "consumidor" ? "" : enderecoDe(papel);
  el("contaAtual").textContent = endereco ? `Conta: ${endereco}` : "";
}

// ---------------------------------------------------------------------------
// Fabricante
// ---------------------------------------------------------------------------

async function cadastrarLote() {
  const loteId = valor("loteId");
  const medicamento = valor("medicamento");
  const data = valor("validade");
  if (!loteId || !medicamento || !data) return mostrarMensagem("Preencha ID, medicamento e validade.", false);

  const validade = Math.floor(new Date(data).getTime() / 1000);
  await executar((c) => c.cadastrarLote(loteId, medicamento, validade), `Lote ${loteId} cadastrado.`);
}

async function cadastrarCaixas() {
  const lote = valor("loteCaixas");
  const prefixo = valor("prefixo") || "CX";
  const quantidade = Math.min(20, Math.max(1, Number(valor("qtd")) || 1));
  if (!lote) return mostrarMensagem("Informe o lote.", false);

  const lista = el("codigos");
  lista.innerHTML = "";
  const sufixo = Date.now().toString(36).toUpperCase();

  for (let i = 1; i <= quantidade; i++) {
    const codigo = `${prefixo}-${sufixo}-${i}`;
    const ok = await executar((c) => c.cadastrarCaixa(codigo, lote), `Caixa ${codigo} cadastrada.`);
    if (!ok) break;
    lista.insertAdjacentHTML("beforeend", `<code>${esc(codigo)}</code>`);
  }
}

// ---------------------------------------------------------------------------
// Inicialização dos botões
// ---------------------------------------------------------------------------

export function iniciarPaineis() {
  const seletor = el("papel");
  seletor.addEventListener("change", () => trocarPapel(seletor.value));
  trocarPapel(seletor.value);

  aoClicar(el("btnLote"), cadastrarLote);
  aoClicar(el("btnCaixas"), cadastrarCaixas);

  // Botões de etapa: data-acao = função do contrato, data-campo = input com o código
  document.querySelectorAll("[data-acao]").forEach((botao) => {
    const { acao, campo } = botao.dataset;
    aoClicar(botao, async () => {
      const codigo = valor(campo);
      if (!codigo) return mostrarMensagem("Informe o código da caixa.", false);
      await executar((c) => c[acao](codigo), `${botao.textContent.trim()}: ${codigo}`);
    });
  });

  // Botões de recolhimento (fabricante e admin)
  document.querySelectorAll("[data-recolher-lote]").forEach((botao) => {
    aoClicar(botao, async () => {
      const lote = valor(botao.dataset.recolherLote);
      const motivo = valor(botao.dataset.recolherMotivo);
      if (!lote || !motivo) return mostrarMensagem("Informe lote e motivo.", false);
      if (!confirm(`Recolher o lote ${lote}? Todas as caixas dele ficarão bloqueadas.`)) return;
      await executar((c) => c.recolherLote(lote, motivo), `Lote ${lote} recolhido.`);
    });
  });
}
