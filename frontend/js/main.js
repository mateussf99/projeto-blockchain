// Ponto de entrada da interface.
import { atualizarListaEmpresas, iniciarAdmin } from "./admin.js";
import { abreviar, conectar, dadosRede, linkExplorador, traduzirErro, usaCarteira } from "./blockchain.js";
import { iniciarConta } from "./conta.js";
import { verificarCaixa } from "./consulta.js";
import { el, esc, valor } from "./dom.js";
import { iniciarPaineis } from "./paineis.js";

/** Mostra no topo em qual rede e contrato a página está. */
function mostrarRede() {
  const { nome, endereco } = dadosRede();
  const link = linkExplorador("address", endereco);
  const contrato = link
    ? `<a href="${link}" target="_blank" rel="noopener">${abreviar(endereco)} ↗</a>`
    : abreviar(endereco);
  const modo = usaCarteira() ? "" : " · <b>modo sem carteira</b>";
  el("infoRede").innerHTML = `Rede: <b>${esc(nome)}</b> · Contrato: ${contrato}${modo}`;
}

async function iniciar() {
  el("formConsulta").addEventListener("submit", (evento) => {
    evento.preventDefault();
    verificarCaixa(valor("codigoConsulta"));
  });

  try {
    await conectar();
  } catch (erro) {
    el("resultado").innerHTML = `<p class="msg erro">${esc(traduzirErro(erro))}</p>`;
    return;
  }

  mostrarRede();
  iniciarPaineis();
  iniciarAdmin();

  // Sempre que a conta muda: se for o admin, carrega a lista de empresas
  await iniciarConta((papel) => {
    if (papel === "admin") atualizarListaEmpresas();
  });

  // Permite abrir uma consulta direto pela URL: ?codigo=CX-0001
  const codigo = new URLSearchParams(location.search).get("codigo");
  if (codigo) {
    el("codigoConsulta").value = codigo;
    verificarCaixa(codigo);
  }
}

iniciar();
