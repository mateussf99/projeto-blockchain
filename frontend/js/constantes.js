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

/** Papéis na mesma ordem do enum `Papel` do contrato (o admin é tratado à parte). */
export const PAPEIS = [
  { chave: "nenhum", nome: "Sem papel" },
  { chave: "fabricante", nome: "Fabricante" },
  { chave: "distribuidor", nome: "Distribuidor" },
  { chave: "farmacia", nome: "Farmácia" },
];

export const PAPEL_ADMIN = { chave: "admin", nome: "Admin / Regulador" };

/** Quanto ETH o admin envia para uma empresa nova pagar as taxas. */
export const ETH_PARA_EMPRESA = "0.01";
