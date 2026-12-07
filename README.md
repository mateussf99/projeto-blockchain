# Rastreabilidade de Medicamentos com Blockchain

Projeto da disciplina de Blockchain: rastreia cada caixa de medicamento **da fábrica até a farmácia**, para impedir a venda de produtos falsificados e de lotes recolhidos.

- O **admin** (órgão regulador) cadastra as empresas participantes.
- **Fabricante**, **distribuidor** e **farmácia** registram cada etapa com a própria carteira (MetaMask).
- **Qualquer pessoa** consulta se uma caixa é original e por onde ela passou, sem precisar de carteira.

---

## Sumário

1. [Como funciona](#como-funciona)
2. [Tecnologias](#tecnologias)
3. [Estrutura de pastas](#estrutura-de-pastas)
4. [Instalação](#instalação)
5. [Rodando localmente](#rodando-localmente)
6. [Publicando na Sepolia](#publicando-na-sepolia)
7. [Usando a página](#usando-a-página)
8. [Roteiro de demonstração](#roteiro-de-demonstração)
9. [Detalhes técnicos](#detalhes-técnicos)
10. [Comandos](#comandos)
11. [Problemas comuns](#problemas-comuns)

---

## Como funciona

### Participantes

| Papel | Quem define | O que faz |
|---|---|---|
| **Admin / Regulador** | A conta que faz o deploy (chave no `.env`) | Cadastra e descadastra empresas, recolhe lotes |
| **Fabricante** | Cadastrado pelo admin | Cadastra lotes e caixas, registra a saída da fábrica, recolhe os próprios lotes |
| **Distribuidor** | Cadastrado pelo admin | Registra a chegada da caixa |
| **Farmácia** | Cadastrado pelo admin | Registra a chegada e a venda |
| **Consumidor** | Qualquer pessoa | Consulta a caixa (sem carteira) |

### Ciclo de vida de uma caixa

Cada passo vira um registro permanente na blockchain:

```
Cadastrada  →  Saiu da fábrica  →  Chegou no distribuidor  →  Chegou na farmácia  →  Vendida
```

### Regras garantidas pelo contrato

- **Só quem tem o papel certo grava cada etapa.** Um distribuidor não consegue registrar uma venda, por exemplo.
- **As etapas não podem ser puladas nem repetidas.**
- **Código desconhecido = possível falsificação.** Se nenhum fabricante cadastrou o código, a consulta mostra o alerta.
- **Lote recolhido = bloqueado.** Depois do recolhimento, nenhuma caixa do lote pode ser movimentada, e a consulta mostra o motivo.
- **As mensagens de erro são em português**, direto no contrato. Elas aparecem assim na página, no MetaMask e no Etherscan.

### Duas redes

| | **Local** | **Sepolia** |
|---|---|---|
| Onde fica a blockchain | No seu computador (Hardhat) | Rede de teste pública do Ethereum |
| ETH | Fictício (o nó já dá ETH para as contas) | ETH **de teste**, grátis num faucet |
| Internet | Só no `npm install` | Necessária |
| Os dados ficam salvos? | Não: são apagados ao fechar o nó | Sim, para sempre (visíveis no Etherscan) |
| Velocidade | Instantâneo | ~12 segundos por transação |

---

## Tecnologias

- **Solidity 0.8.24**: contrato inteligente ([contracts/RastreioMedicamentos.sol](contracts/RastreioMedicamentos.sol))
- **Hardhat**: blockchain local, compilação, testes, deploy e verificação no Etherscan
- **ethers.js v6**: comunicação com a blockchain
- **MetaMask**: carteira que assina as transações
- **HTML + CSS + JavaScript puros** na interface, sem framework e sem etapa de build

---

## Estrutura de pastas

```
contracts/
  RastreioMedicamentos.sol      contrato inteligente
test/
  RastreioMedicamentos.test.js  testes automatizados
scripts/
  deploy.js                     implanta o contrato (quem implanta vira o admin)
  seed.js                       dados de exemplo (só na rede local)
  verify.js                     publica o código do contrato no Etherscan
  serve.js                      servidor web da página
  deployments.js                lê/grava os dados de deploy de cada rede
  erros.js                      mensagens de erro dos scripts em português
deployments/
  localhost.json                gerado pelo deploy local (fora do git)
  sepolia.json                  gerado pelo deploy na Sepolia (pode ir para o git)
frontend/
  index.html                    estrutura da página
  css/style.css                 estilos
  js/
    main.js                     ponto de entrada
    blockchain.js               rede, contrato, MetaMask e tradução de erros
    conta.js                    conta conectada e qual painel mostrar
    admin.js                    painel do admin (cadastro de empresas)
    paineis.js                  painéis do fabricante, distribuidor e farmácia
    consulta.js                 consulta pública (original? por onde passou?)
    transacoes.js               envio de transações e mensagens de andamento
    dom.js                      utilitários da página
    constantes.js               nomes das etapas e dos papéis
hardhat.config.js               configuração do Hardhat (redes local e Sepolia)
.env.example                    modelo do arquivo .env
```

---

## Instalação

**Pré-requisitos:**
- [Node.js](https://nodejs.org/) **18 ou superior** (testado com o Node 24)
- Navegador com a extensão [MetaMask](https://metamask.io/)

Na pasta do projeto:

```bash
npm install
cp .env.example .env        # no Prompt do Windows: copy .env.example .env
```

(Opcional) Rode os testes do contrato. Saída esperada: **11 testes passando**.

```bash
npm test
```

---

## Rodando localmente

### 1. Subir a blockchain local

Abra um terminal e deixe-o **aberto** o tempo todo:

```bash
npm run node
```

### 2. Escolher o admin (opcional)

Você tem duas opções:

- **Deixar `ADMIN_PRIVATE_KEY` vazio no `.env`:** o admin local é a **conta #0** do Hardhat (tabela abaixo).
- **Colocar no `.env` a chave da sua conta admin do MetaMask:** a mesma conta vira admin na rede local e na Sepolia. O deploy deposita ETH fictício nela automaticamente.

### 3. Implantar o contrato

Em um **segundo terminal**:

```bash
npm run deploy
```

O deploy só cria o contrato. As empresas são cadastradas depois, pelo admin.

### 4. (Opcional) Criar dados de exemplo

```bash
npm run seed
```

O seed cadastra 3 empresas (contas #1, #2 e #3 do Hardhat) e cria caixas em cada situação:

| Código | Situação |
|---|---|
| `CX-0001` | Percorreu o caminho completo até a venda |
| `CX-0002` | Saiu da fábrica |
| `CX-0003` | Apenas cadastrada |
| `CX-0100` | **Lote recolhido** (bloqueado) |
| `CX-9999` | Não existe: simula uma caixa **falsificada** |

### 5. Configurar o MetaMask (só na primeira vez)

Importe as contas de teste do Hardhat no MetaMask: menu de contas → *Adicionar conta* → *Importar conta* → cole a chave privada. Dê a cada uma o nome da tabela.

| Nome no MetaMask | Conta | Endereço | Chave privada |
|---|---|---|---|
| Admin (local) | #0 | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` | `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80` |
| Fabricante (local) | #1 | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` | `0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d` |
| Distribuidor (local) | #2 | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` | `0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a` |
| Farmácia (local) | #3 | `0x90F79bf6EB2c4f870365E785982E1f101E93b906` | `0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6` |

- Se você colocou a sua própria chave no `.env` (passo 2), não precisa importar a conta #0: o admin é a sua conta.
- Sem o `npm run seed`, as contas #1 a #3 ainda não têm papel. Cadastre-as como admin pela página (ou cadastre qualquer outra conta sua).

> ⚠️ Essas chaves são **públicas**: são iguais para qualquer pessoa que use o Hardhat, e o `npm run node` as mostra no terminal. Use-as **só na rede local** e nunca mande ETH de verdade para esses endereços.

A rede local ("Local (Hardhat)", chain ID `31337`) não precisa ser cadastrada à mão. Ao conectar, a página pede para o MetaMask adicioná-la: é só aprovar.

### 6. Abrir a página

```bash
npm run frontend
```

Acesse **http://localhost:3000** e clique em **Conectar MetaMask**. Veja o que fazer em [Usando a página](#usando-a-página).

> 🔁 **Reiniciou o `npm run node`?** A blockchain local recomeça do zero:
> 1. Refaça `npm run deploy` (e `npm run seed`, se quiser os exemplos).
> 2. No MetaMask, vá em *Configurações → Avançado → Limpar dados da aba de atividade*. Sem isso, o MetaMask dá erro de *nonce*.

### Plano B: rodar sem carteira

Se o MetaMask der problema na hora da apresentação:

```bash
npm run frontend:sem-carteira
```

No topo da página aparece uma lista de contas para escolher. Nesse modo, o próprio nó do Hardhat assina as transações, sem MetaMask. Só funciona na rede local.

---

## Publicando na Sepolia

A Sepolia é a rede de teste pública do Ethereum: funciona igual à rede principal, mas o ETH não vale dinheiro.

> ⚠️ **Segurança:** use contas criadas **só para este projeto**. Nunca use a carteira com dinheiro de verdade, e nunca use as contas de teste do Hardhat (as chaves delas são públicas). O `.env` já está no `.gitignore`: **nunca** o envie para o GitHub.

### 1. Preparar a conta admin

1. No MetaMask, crie uma conta nova chamada **Admin (Sepolia)**.
2. Ative as redes de teste (*Configurações → Avançado → Mostrar redes de teste*) e selecione a **Sepolia**.
3. Copie o endereço da conta e peça ETH de teste num faucet da Sepolia, por exemplo o [Google Cloud Web3 Faucet](https://cloud.google.com/application/web3/faucet/ethereum/sepolia). Cerca de **0,1 ETH** é suficiente para o deploy e para financiar várias empresas.
4. Copie a chave privada da conta (*⋮ → Detalhes da conta → Mostrar chave privada*) e cole no `.env`:

```ini
ADMIN_PRIVATE_KEY=0x...
```

`SEPOLIA_RPC_URL` pode ficar vazio (usa um nó público gratuito). Se ele ficar instável, crie uma chave grátis na [Alchemy](https://www.alchemy.com/) ou na [Infura](https://www.infura.io/) e cole a URL ali.

### 2. Fazer o deploy

```bash
npm run deploy:sepolia
```

Leva cerca de 1 minuto. No final aparece o link do contrato no Etherscan, e os dados ficam em `deployments/sepolia.json`.

### 3. (Opcional) Publicar o código no Etherscan

Para qualquer pessoa conseguir ler o código do contrato no Etherscan, crie uma chave em https://etherscan.io/myapikey, coloque em `ETHERSCAN_API_KEY` no `.env` e rode:

```bash
npm run verify:sepolia
```

### 4. Abrir a página e cadastrar as empresas

```bash
npm run frontend:sepolia
```

Acesse **http://localhost:3000**, conecte o MetaMask com a conta **Admin (Sepolia)** e cadastre as empresas. Cada empresa precisa de uma conta própria no MetaMask: pode ser de outra pessoa do grupo, ou contas novas que você mesmo cria.

Na Sepolia não há `seed`: todos os dados são criados pela página.

> 💡 O arquivo `deployments/sepolia.json` pode ir para o GitHub, porque só tem endereços públicos. Assim, colegas e o professor podem clonar o projeto e rodar `npm install` e `npm run frontend:sepolia` para usar o mesmo contrato, sem fazer deploy.

---

## Usando a página

A página mostra o painel de acordo com a **conta conectada no MetaMask**. Para trocar de papel, troque de conta no MetaMask: a página atualiza sozinha.

### Admin

1. Conecte com a conta admin. No topo aparece o selo **Admin / Regulador**.
2. Em **Cadastrar empresa**, informe:
   - o **endereço** da carteira da empresa (começa com `0x` e tem 42 caracteres);
   - o nome da empresa;
   - o papel (fabricante, distribuidor ou farmácia).
3. Deixe marcado **"Enviar 0,01 ETH…"** para a empresa ter saldo para pagar as taxas. O MetaMask pede duas confirmações: o cadastro e o envio.
4. A tabela **Empresas cadastradas** mostra o papel, o endereço e o saldo de cada empresa, com o botão **Descadastrar**.

> 🔒 O admin cadastra o **endereço** (público) da empresa, **nunca a chave privada**. Se alguém colar uma chave privada no campo, a página recusa e avisa.

### Empresas

- Conecte com a conta da empresa. Aparece o selo com o papel e o nome dela, e o painel correspondente.
- Se a conta ainda não foi cadastrada, a página mostra o endereço com um botão **Copiar endereço**, para enviar ao admin.
- Ao clicar num botão, o MetaMask abre para confirmar. Na Sepolia, depois de cada transação aparece o link **"ver transação ↗"** para o Etherscan.

### Consumidor

A consulta funciona sem conectar carteira: digite o código da caixa e clique em **Verificar**.

> **Dica:** dá para abrir uma consulta direto pela URL: `http://localhost:3000/?codigo=CX-0001`

---

## Roteiro de demonstração

Na rede local, depois de `npm run seed`:

1. **Consumidor:** consulte `CX-0001`. Aparecem o selo de original e a linha do tempo com cada etapa, a empresa e o horário.
2. Consulte `CX-9999`: alerta de **possível falsificação**.
3. Consulte `CX-0100`: alerta de **lote recolhido**, com o motivo.
4. **Admin:** conecte com a conta admin, veja as empresas cadastradas e cadastre uma nova conta como fabricante.
5. **Fabricante:** troque para essa conta no MetaMask:
   - cadastre um lote (ex.: `LOTE-DEMO`, `Paracetamol 750mg`, uma validade qualquer);
   - cadastre 3 caixas desse lote (os códigos aparecem na tela);
   - registre a saída da fábrica de uma das caixas.
6. **Distribuidor** e **Farmácia:** troque de conta e registre a chegada, depois a chegada na farmácia e a venda.
7. Consulte a caixa: o histórico completo aparece.
8. Tente uma ação fora de ordem (ex.: a farmácia registrar a chegada de uma caixa que ainda não passou pelo distribuidor). O contrato **rejeita**, com a mensagem explicando o motivo.
9. **Admin:** recolha o lote `LOTE-DEMO` e tente movimentar uma caixa dele: a operação é **bloqueada**.

> Na demonstração o código da caixa é digitado. Num sistema real, ele viria impresso na embalagem (ex.: em um QR code) e seria lido por um leitor.

---

## Detalhes técnicos

### Quem assina as transações

- **Com MetaMask (padrão, local e Sepolia):** a chave privada fica na carteira e é o MetaMask que assina. A página confere se a conta e a rede estão certas, e pede para trocar a rede (ou cadastrá-la) se precisar.
- **Sem carteira (plano B, só local):** o nó do Hardhat assina pela conta escolhida na lista.
- **Em todos os casos, a segurança é do contrato:** ele verifica quem assinou (`msg.sender`) e rejeita, por exemplo, um distribuidor tentando registrar uma venda.

### Outros pontos

- **Chaves no `.env`:** o `.env` guarda **só** a chave do admin, usada pelo deploy. A chave de cada empresa fica apenas na carteira dela.
- **Leituras** (consultas) são chamadas `view`: gratuitas e sem transação.
- **Escritas** (cadastros, etapas, recolhimento) são transações gravadas em blocos e não podem ser alteradas.
- **Mesma página nas duas redes:** o servidor (`scripts/serve.js`) entrega o `deployments/<rede>.json` como `/contrato.json`.

### Funções do contrato

| Função | Quem chama |
|---|---|
| `registrarParticipante(conta, papel, nome)` | Admin (papel `0` descadastra) |
| `listarParticipantes()` | Qualquer pessoa |
| `cadastrarLote(loteId, medicamento, validade)` | Fabricante |
| `cadastrarCaixa(codigo, loteId)` | Fabricante |
| `registrarSaidaFabrica(codigo)` | Fabricante dono do lote |
| `registrarChegadaDistribuidor(codigo)` | Distribuidor |
| `registrarChegadaFarmacia(codigo)` / `registrarVenda(codigo)` | Farmácia |
| `recolherLote(loteId, motivo)` | Fabricante dono do lote ou admin |
| `verificarCaixa(codigo)` / `historicoCaixa(codigo)` / `consultarLote(loteId)` | Qualquer pessoa |

---

## Comandos

| Comando | O que faz |
|---|---|
| `npm test` | Roda os testes do contrato |
| `npm run node` | Sobe a blockchain local |
| `npm run deploy` | Implanta o contrato na rede local |
| `npm run seed` | Cadastra empresas e caixas de exemplo (rede local) |
| `npm run frontend` | Abre a página da rede local em http://localhost:3000 |
| `npm run frontend:sem-carteira` | Abre a página local sem MetaMask (plano B) |
| `npm run deploy:sepolia` | Implanta o contrato na Sepolia |
| `npm run verify:sepolia` | Publica o código do contrato no Etherscan |
| `npm run frontend:sepolia` | Abre a página da Sepolia em http://localhost:3000 |

---

## Problemas comuns

| Mensagem ou problema | Solução |
|---|---|
| "Não consegui conectar à blockchain local" | Rode `npm run node` em outro terminal e deixe-o aberto |
| "Ainda não existe deploy na rede…" / "Não encontrei o contrato na blockchain local" | Rode o deploy da rede (`npm run deploy` ou `npm run deploy:sepolia`). Se o nó foi reiniciado, o deploy precisa ser refeito |
| "Nenhuma conta de admin configurada" | Preencha `ADMIN_PRIVATE_KEY` no `.env` (obrigatório na Sepolia) |
| "ADMIN_PRIVATE_KEY inválida" | A chave tem 64 caracteres hexadecimais (com ou sem `0x`). Copie de novo do MetaMask |
| "A conta admin … está sem ETH" | Peça ETH de teste num faucet da Sepolia |
| "A conta configurada não é o admin deste contrato" | Você trocou o `ADMIN_PRIVATE_KEY` depois do deploy. Rode o deploy de novo |
| "Sua conta não está cadastrada como …" | A conta conectada não tem esse papel: peça ao admin para cadastrá-la |
| "Isso parece uma CHAVE PRIVADA, não um endereço!" | No cadastro de empresa, use o **endereço** da carteira, nunca a chave privada |
| "O MetaMask guardou dados de uma blockchain local antiga" / erro de *nonce* | No MetaMask: *Configurações → Developer tool → Limpar dados da aba de atividade* |
| "Saldo insuficiente para pagar a taxa" | Peça ETH ao admin (botão de enviar no cadastro) ou num faucet |
| "Já existe um pedido aberto no MetaMask" | Clique na extensão do MetaMask e responda o pedido pendente |
| "MetaMask não encontrado" | Instale a extensão. A consulta funciona sem ela. Na rede local, há o plano B `npm run frontend:sem-carteira` |
| Saldo de 0 ETH no MetaMask | O MetaMask está em outra rede: selecione **Local (Hardhat)** ou **Sepolia** |
| Transação demorando na Sepolia | É normal levar de 10 a 30 segundos. Acompanhe pelo link "ver transação ↗" |
| Porta 3000 ocupada | `PORT=4000 npm run frontend` (Linux/Mac/Git Bash) ou `$env:PORT=4000; npm run frontend` (PowerShell) |
| Porta 8545 ocupada | Feche outro `hardhat node` ou Ganache que esteja rodando |
