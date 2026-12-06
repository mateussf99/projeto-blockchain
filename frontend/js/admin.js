// Painel do admin: cadastrar, listar e descadastrar empresas.
import {
  abreviar,
  enviarEth,
  ErroAmigavel,
  leitura,
  linkExplorador,
  saldoDe,
  traduzirErro,
  validarEndereco,
} from "./blockchain.js";
import { ETH_PARA_EMPRESA, PAPEIS } from "./constantes.js";
import { recarregarConta } from "./conta.js";
import { el, esc, valor } from "./dom.js";
import { aoClicar, executar, mostrarMensagem } from "./transacoes.js";

const PAINEL = "admin";

async function cadastrarEmpresa() {
  let endereco;
  try {
    endereco = validarEndereco(valor("novoEndereco"));
    if (!valor("novoNome")) throw new ErroAmigavel("Informe o nome da empresa.");
  } catch (erro) {
    return mostrarMensagem(PAINEL, traduzirErro(erro), "erro");
  }

  const nome = valor("novoNome");
  const papel = Number(el("novoPapel").value);
  const nomePapel = PAPEIS[papel].nome;

  const ok = await executar(
    PAINEL,
    (c) => c.registrarParticipante(endereco, papel, nome),
    `${nome} cadastrada como ${nomePapel}.`
  );
  if (!ok) return;

  if (el("enviarEth").checked) {
    await executar(
      PAINEL,
      () => enviarEth(endereco, ETH_PARA_EMPRESA),
      `${nome} cadastrada como ${nomePapel} e recebeu ${ETH_PARA_EMPRESA.replace(".", ",")} ETH para as taxas.`,
      { semContrato: true }
    );
  }

  el("novoEndereco").value = "";
  el("novoNome").value = "";
  await recarregarConta(); // atualiza a lista de empresas (e o seletor de contas no modo sem carteira)
}

async function descadastrar(endereco, nome) {
  if (!confirm(`Descadastrar ${nome}? A conta deixa de poder registrar etapas.`)) return;
  const ok = await executar(PAINEL, (c) => c.registrarParticipante(endereco, 0, ""), `${nome} descadastrada.`);
  if (ok) await recarregarConta();
}

/** Desenha a tabela de empresas cadastradas no contrato. */
export async function atualizarListaEmpresas() {
  const lista = el("listaEmpresas");
  lista.innerHTML = "Carregando…";

  try {
    const [contas, dados] = await leitura().listarParticipantes();
    const ativas = contas
      .map((conta, i) => ({ conta, papel: Number(dados[i].papel), nome: dados[i].nome }))
      .filter((e) => e.papel !== 0);

    if (ativas.length === 0) {
      lista.innerHTML = `<p class="dica">Nenhuma empresa cadastrada ainda.</p>`;
      return;
    }

    const linhas = await Promise.all(
      ativas.map(async (e) => {
        const link = linkExplorador("address", e.conta);
        const endereco = link
          ? `<a href="${link}" target="_blank" rel="noopener"><code>${abreviar(e.conta)}</code> ↗</a>`
          : `<code title="${e.conta}">${abreviar(e.conta)}</code>`;
        const saldo = Number(await saldoDe(e.conta)).toLocaleString("pt-BR", { maximumFractionDigits: 4 });
        return `
          <tr>
            <td>${esc(e.nome)}</td>
            <td>${PAPEIS[e.papel].nome}</td>
            <td>${endereco}</td>
            <td>${saldo} ETH</td>
            <td><button class="secundario pequeno" data-descadastrar="${e.conta}" data-nome="${esc(e.nome)}">Descadastrar</button></td>
          </tr>`;
      })
    );

    lista.innerHTML = `
      <div class="tabela-container" role="region" aria-labelledby="tituloEmpresas" tabindex="0">
        <table class="tabela">
          <thead><tr><th scope="col">Empresa</th><th scope="col">Papel</th><th scope="col">Endereço</th><th scope="col">Saldo</th><th scope="col">Ações</th></tr></thead>
          <tbody>${linhas.join("")}</tbody>
        </table>
      </div>`;

    lista.querySelectorAll("[data-descadastrar]").forEach((botao) => {
      aoClicar(botao, () => descadastrar(botao.dataset.descadastrar, botao.dataset.nome));
    });
  } catch (erro) {
    lista.innerHTML = `<p class="msg erro">${esc(traduzirErro(erro))}</p>`;
  }
}

export function iniciarAdmin() {
  aoClicar(el("btnCadastrarEmpresa"), cadastrarEmpresa);
}
