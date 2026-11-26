// Constantes e textos usados pela interface.

/** Nome de cada etapa, na mesma ordem do enum `Etapa` do contrato. */
export const ETAPAS = [
  "Cadastrada pelo fabricante",
  "Saiu da fábrica",
  "Chegou no distribuidor",
  "Chegou na farmácia",
  "Vendida ao consumidor",
];

export const ETAPA_VENDIDA = 4;

/** Tradução dos erros personalizados do contrato. */
export const MENSAGENS_ERRO = {
  ApenasAdmin: "Apenas o admin pode fazer isso.",
  PapelInvalido: "Sua conta não tem permissão para esta etapa.",
  LoteJaExiste: "Já existe um lote com esse ID.",
  LoteInexistente: "Lote não encontrado.",
  CaixaJaExiste: "Já existe uma caixa com esse código.",
  CaixaInexistente: "Caixa não encontrada (possível falsificação).",
  LoteBloqueado: "LOTE RECOLHIDO: movimentação bloqueada.",
  EtapaForaDeOrdem: "Etapa fora de ordem: a caixa não está na etapa anterior esperada.",
  NaoEhFabricanteDoLote: "Este lote pertence a outro fabricante.",
};
