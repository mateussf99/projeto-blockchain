// Conta conectada: botão do MetaMask no topo, papel da conta e qual painel mostrar.
import {
  abreviar,
  aoMudarCarteira,
  conectarMetaMask,
  contaConectada,
  contaJaAutorizada,
  contasDoNoLocal,
  definirConta,
  papelDa,
  traduzirErro,
  usaCarteira,
} from "./blockchain.js";
import { el, esc } from "./dom.js";

let aoTrocarPapel = () => {};

/** Mostra só o painel do papel da conta (admin, fabricante, distribuidor ou farmácia). */
function mostrarPainel(chave) {
  document.querySelectorAll(".painel").forEach((painel) => {
    painel.classList.toggle("oculto", painel.dataset.papel !== chave);
  });
}

function avisoSemPapel(endereco) {
  const aviso = el("avisoSemPapel");
  if (!endereco) {
    aviso.classList.add("oculto");
    return;
  }
  aviso.classList.remove("oculto");
  aviso.innerHTML = `
    <h2>Conta sem papel cadastrado</h2>
    <p>Você pode consultar caixas normalmente. Para registrar etapas, peça ao admin para cadastrar este endereço:</p>
    <div class="linha">
      <code class="endereco">${esc(endereco)}</code>
      <button class="secundario" id="btnCopiarEndereco">Copiar endereço</button>
    </div>`;
  el("btnCopiarEndereco").addEventListener("click", async () => {
    await navigator.clipboard.writeText(endereco);
    el("btnCopiarEndereco").textContent = "Copiado ✔";
  });
}

/** Atualiza a página para a conta escolhida. */
async function usarConta(endereco) {
  definirConta(endereco);
  if (!endereco) {
    mostrarPainel(null);
    avisoSemPapel(null);
    await desenharTopo(null);
    return;
  }

  const papel = await papelDa(endereco);
  await desenharTopo(endereco, papel);
  mostrarPainel(papel.chave);
  avisoSemPapel(papel.chave === "nenhum" ? endereco : null);
  aoTrocarPapel(papel.chave);
}

// ---------------------------------------------------------------------------
// Topo da página
// ---------------------------------------------------------------------------

function seloPapel(papel) {
  const empresa = papel.empresa ? ` · ${esc(papel.empresa)}` : "";
  return `<span class="selo-papel papel-${papel.chave}">${esc(papel.nome)}${empresa}</span>`;
}

async function desenharTopo(endereco, papel) {
  if (usaCarteira()) desenharTopoMetaMask(endereco, papel);
  else await desenharTopoSemCarteira(endereco, papel);
}

function desenharTopoMetaMask(endereco, papel) {
  const area = el("contaArea");
  if (!endereco) {
    area.innerHTML = `<button id="btnConectar">Conectar MetaMask</button><div class="conta-erro" id="erroConta" role="status"></div>`;
    el("btnConectar").addEventListener("click", async () => {
      try {
        await usarConta(await conectarMetaMask());
      } catch (erro) {
        el("erroConta").textContent = traduzirErro(erro);
      }
    });
    return;
  }
  area.innerHTML = `
    <div class="conta-linha">${seloPapel(papel)}</div>
    <div class="conta">MetaMask: <code>${abreviar(endereco)}</code> · para trocar de papel, troque a conta no MetaMask</div>`;
}

async function desenharTopoSemCarteira(endereco, papel) {
  const area = el("contaArea");
  const contas = await contasDoNoLocal();
  const opcoes = await Promise.all(
    contas.map(async (conta) => {
      const p = await papelDa(conta);
      const rotulo = p.chave === "nenhum" ? `Conta de teste ${abreviar(conta)}` : `${p.nome}${p.empresa ? ` (${p.empresa})` : ""}`;
      return `<option value="${conta}" ${conta === endereco ? "selected" : ""}>${esc(rotulo)}</option>`;
    })
  );
  const manterFoco = document.activeElement?.id === "seletorConta";
  area.innerHTML = `
    <label for="seletorConta">Conta de teste</label>
    <select id="seletorConta">
      <option value="">— só consultar —</option>
      ${opcoes.join("")}
    </select>
    ${papel ? `<div class="conta-linha">${seloPapel(papel)}</div>` : ""}`;
  const seletor = el("seletorConta");
  seletor.addEventListener("change", (e) => usarConta(e.target.value));
  if (manterFoco) seletor.focus();
}

// ---------------------------------------------------------------------------
// Inicialização
// ---------------------------------------------------------------------------

/** Liga o topo da página. `callback(papel)` é chamado sempre que a conta muda. */
export async function iniciarConta(callback) {
  aoTrocarPapel = callback;

  if (!usaCarteira()) {
    await usarConta(null);
    return;
  }

  aoMudarCarteira((endereco) => usarConta(endereco).catch(console.error));
  await usarConta(await contaJaAutorizada());
}

/** Recarrega a conta atual (ex.: depois que o admin muda um cadastro, para atualizar a lista e o topo). */
export async function recarregarConta() {
  await usarConta(contaConectada());
}
