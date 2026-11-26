// Pequenos utilitários para manipular a página.

/** Busca um elemento pelo id (falha cedo se o HTML não tiver o elemento). */
export function el(id) {
  const elemento = document.getElementById(id);
  if (!elemento) throw new Error(`Elemento #${id} não encontrado no HTML`);
  return elemento;
}

/** Valor de um <input>, sem espaços nas pontas. */
export function valor(id) {
  return el(id).value.trim();
}

/** Escapa texto para inserir com segurança em innerHTML. */
export function esc(texto) {
  const mapa = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(texto).replace(/[&<>"']/g, (c) => mapa[c]);
}

export function formatarData(timestampSegundos) {
  return new Date(Number(timestampSegundos) * 1000).toLocaleDateString("pt-BR");
}

export function formatarDataHora(timestampSegundos) {
  return new Date(Number(timestampSegundos) * 1000).toLocaleString("pt-BR");
}
