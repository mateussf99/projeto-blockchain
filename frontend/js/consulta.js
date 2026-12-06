// Consulta pública: qualquer pessoa verifica se a caixa é original e por onde passou.
import { leitura, linkExplorador, traduzirErro } from "./blockchain.js";
import { ETAPAS, ETAPA_VENDIDA } from "./constantes.js";
import { el, esc, formatarData, formatarDataHora } from "./dom.js";

export async function verificarCaixa(codigo) {
  const resultado = el("resultado");
  if (!codigo) return;
  resultado.innerHTML = "Consultando a blockchain…";

  try {
    const contrato = leitura();
    const info = await contrato.verificarCaixa(codigo);

    if (!info.original) {
      resultado.innerHTML = `
        <span class="selo erro">✖ NÃO ENCONTRADA: possível falsificação</span>
        <p>O código <b>${esc(codigo)}</b> não foi cadastrado por nenhum fabricante autorizado.</p>`;
      return;
    }

    const historico = await contrato.historicoCaixa(codigo);

    // Busca o nome de cada empresa que aparece no histórico
    const nomes = new Map();
    for (const evento of historico) {
      if (!nomes.has(evento.ator)) nomes.set(evento.ator, (await contrato.participantes(evento.ator)).nome);
    }

    resultado.innerHTML = `
      ${selo(info.recolhido, Number(info.etapaAtual))}
      <dl class="detalhes">
        <dt>Medicamento</dt><dd>${esc(info.medicamento)}</dd>
        <dt>Lote</dt><dd>${esc(info.loteId)}</dd>
        <dt>Fabricante</dt><dd>${esc(info.fabricante)}</dd>
        <dt>Validade</dt><dd>${formatarData(info.validade)}</dd>
        <dt>Etapa atual</dt><dd>${ETAPAS[Number(info.etapaAtual)]}</dd>
        ${info.recolhido ? `<dt>Motivo do recolhimento</dt><dd>${esc(info.motivoRecolhimento)}</dd>` : ""}
      </dl>
      <h3>Por onde passou</h3>
      <ol class="timeline">
        ${historico.map((evento) => itemHistorico(evento, nomes)).join("")}
      </ol>`;
  } catch (erro) {
    resultado.innerHTML = `<p class="msg erro">${esc(traduzirErro(erro))}</p>`;
  }
}

function selo(recolhido, etapa) {
  if (recolhido) return `<span class="selo erro">⚠ LOTE RECOLHIDO: não use</span>`;
  if (etapa === ETAPA_VENDIDA) return `<span class="selo alerta">✔ Original, já vendida</span>`;
  return `<span class="selo ok">✔ Original</span>`;
}

function itemHistorico(evento, nomes) {
  const link = linkExplorador("address", evento.ator);
  const endereco = link
    ? `<a href="${link}" target="_blank" rel="noopener"><code>${evento.ator}</code> ↗</a>`
    : `<code>${evento.ator}</code>`;
  return `
    <li>
      <b>${ETAPAS[Number(evento.etapa)]}</b>
      <small>${esc(nomes.get(evento.ator) ?? "")} · ${formatarDataHora(evento.timestamp)}</small>
      <small>${endereco}</small>
    </li>`;
}
