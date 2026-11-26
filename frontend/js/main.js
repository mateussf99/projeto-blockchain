// Ponto de entrada da interface.
import { conectar } from "./blockchain.js";
import { verificarCaixa } from "./consulta.js";
import { el, valor } from "./dom.js";
import { iniciarPaineis } from "./paineis.js";

async function iniciar() {
  el("formConsulta").addEventListener("submit", (evento) => {
    evento.preventDefault();
    verificarCaixa(valor("codigoConsulta"));
  });

  try {
    await conectar();
  } catch {
    el("resultado").innerHTML =
      '<p class="msg erro">Não achei <code>contrato.json</code>. Rode <code>npm run deploy</code> antes de abrir o frontend.</p>';
    return;
  }

  iniciarPaineis();

  // Permite abrir uma consulta direto pela URL: ?codigo=CX-0001
  const codigo = new URLSearchParams(location.search).get("codigo");
  if (codigo) {
    el("codigoConsulta").value = codigo;
    verificarCaixa(codigo);
  }
}

iniciar();
