# 💊 Rastreabilidade de Medicamentos com Blockchain

Projeto da disciplina de Blockchain: rastreia cada caixa de medicamento **da fábrica até a farmácia**, impedindo a venda de produtos falsificados e de lotes recolhidos.

## Ideia

| Participante | O que faz |
|---|---|
| **Fabricante** | Cadastra lotes e caixas (cada caixa tem um código único), registra a saída da fábrica e pode recolher um lote |
| **Distribuidor** | Informa o código da caixa e registra a chegada |
| **Farmácia** | Informa o código da caixa e registra a chegada e a venda |
| **Consumidor** | Só consulta: informa o código da caixa e vê se é original e por onde passou |
| **Admin / Regulador** | Cadastra as empresas participantes e também pode recolher lotes |

Ciclo de vida de uma caixa (cada passo vira um registro imutável na blockchain):

```
Cadastrada → Saiu da fábrica → Chegou no distribuidor → Chegou na farmácia → Vendida
```

Regras garantidas pelo contrato inteligente:

- **Só quem tem o papel certo grava cada etapa.** Um distribuidor não consegue registrar uma venda, por exemplo.
- **As etapas não podem ser puladas nem repetidas.**
- **Código desconhecido = possível falsificação.** Se o código não foi cadastrado por um fabricante autorizado, a consulta mostra o alerta.
- **Lote recolhido = bloqueado.** Depois do recolhimento, qualquer movimentação de qualquer caixa do lote é rejeitada, e a consulta pública mostra o motivo.

## Tecnologias

- **Solidity 0.8.24**: contrato inteligente ([contracts/RastreioMedicamentos.sol](contracts/RastreioMedicamentos.sol))
- **Hardhat**: blockchain Ethereum local, compilação, testes e deploy
- **ethers.js v6**: comunicação com a blockchain
- **HTML + CSS + JavaScript puros** na interface, sem framework e sem etapa de build

## Estrutura

```
contracts/
  RastreioMedicamentos.sol      contrato inteligente
test/
  RastreioMedicamentos.test.js  testes automatizados
scripts/
  deploy.js                     implanta o contrato e registra os participantes
  seed.js                       cria dados de exemplo para a demonstração
  serve.js                      servidor web simples para o frontend
frontend/
  index.html                    estrutura da página
  css/style.css                 estilos
  js/
    main.js                     ponto de entrada
    blockchain.js               conexão com o nó local e com o contrato
    consulta.js                 consulta pública (original? por onde passou?)
    paineis.js                  ações do fabricante, distribuidor, farmácia e admin
    dom.js                      utilitários da página
    constantes.js               nomes das etapas e mensagens de erro
  contrato.json                 gerado pelo deploy (endereço + ABI)
hardhat.config.js               configuração do Hardhat
```

---

## Como rodar localmente

### Pré-requisitos

- [Node.js](https://nodejs.org/) **18 ou superior** (testado com o Node 24)
- npm (já vem com o Node)
- Conexão com a internet **só na primeira vez** (para o `npm install` e para baixar o compilador Solidity). Depois disso, tudo roda offline, até a página.

Não precisa de MetaMask nem de criptomoeda de verdade: tudo roda numa blockchain local de teste.

### 1. Instalar as dependências

Na pasta do projeto:

```bash
npm install
```

### 2. (Opcional) Rodar os testes

```bash
npm test
```

Saída esperada: **8 testes passando** (caminho completo, falsificação, lote recolhido, ordem das etapas, permissões etc.).

### 3. Subir a blockchain local

Abra um terminal e deixe-o **aberto** durante toda a demonstração:

```bash
npm run node
```

Isso inicia uma blockchain Ethereum local em `http://127.0.0.1:8545`, com 20 contas de teste já carregadas de ETH fictício.

### 4. Implantar o contrato

Em um **segundo terminal**:

```bash
npm run deploy
```

O script:
1. implanta o contrato na blockchain local;
2. registra as contas de teste como participantes:
   - conta #0 → Admin / Regulador
   - conta #1 → Fabricante (*Laboratório Saúde S.A.*)
   - conta #2 → Distribuidor (*Distribuidora RápidaMed*)
   - conta #3 → Farmácia (*Farmácia Bem Estar*)
3. gera o arquivo `frontend/contrato.json` com o endereço do contrato e a ABI, que o frontend usa.

### 5. (Opcional) Criar dados de exemplo

```bash
npm run seed
```

Cria caixas prontas para demonstrar cada situação:

| Código | Situação |
|---|---|
| `CX-0001` | Percorreu o caminho completo até a venda |
| `CX-0002` | Saiu da fábrica |
| `CX-0003` | Apenas cadastrada |
| `CX-0100` | **Lote recolhido** (bloqueado) |
| `CX-9999` | Não existe: simula uma caixa **falsificada** |

### 6. Abrir a interface web

```bash
npm run frontend
```

Acesse **http://localhost:3000** no navegador.

---

## Roteiro de demonstração

1. **Consumidor:** digite `CX-0001` e clique em *Verificar*. Aparecem o selo de original e a linha do tempo com cada etapa, a empresa responsável e o horário.
2. Consulte `CX-9999`: aparece o alerta de **possível falsificação**.
3. Consulte `CX-0100`: aparece o alerta de **lote recolhido**, com o motivo.
4. No seletor **"Atuar como"**, escolha **Fabricante**:
   - cadastre um lote (ex.: `LOTE-DEMO`, `Paracetamol 750mg`, uma validade qualquer);
   - cadastre 3 caixas desse lote: os **códigos gerados** aparecem na tela;
   - copie um dos códigos e registre a saída da fábrica dessa caixa.
5. Troque para **Distribuidor** e registre a chegada. Depois troque para **Farmácia** e registre a chegada e a venda.
6. Volte para o modo consumidor e consulte a caixa: o histórico completo aparece.
7. Tente uma ação fora de ordem (ex.: a farmácia registrar a chegada de uma caixa que ainda não passou pelo distribuidor): a blockchain **rejeita**.
8. Como **Fabricante** ou **Admin**, recolha o lote `LOTE-DEMO`. Em seguida, tente movimentar uma caixa dele: a operação é **bloqueada**.

> **Dica:** dá para abrir direto uma consulta pela URL: `http://localhost:3000/?codigo=CX-0001`

> Na demonstração o código é digitado. Num sistema real, ele viria impresso na caixa (ex.: em um QR code) e seria lido por um leitor.

---

## Como funciona por dentro

- O frontend troca de "usuário" usando as contas de teste do nó Hardhat, que já ficam desbloqueadas. Por isso não precisa de carteira. Em produção, cada empresa assinaria as transações com a própria carteira (ex.: MetaMask).
- **Leituras** (consulta do consumidor) são chamadas `view`: gratuitas e sem transação.
- **Escritas** (cadastro, etapas, recolhimento) são transações que ficam gravadas em blocos e não podem ser alteradas depois.
- Funções principais do contrato:

| Função | Quem chama |
|---|---|
| `registrarParticipante(conta, papel, nome)` | Admin |
| `cadastrarLote(loteId, medicamento, validade)` | Fabricante |
| `cadastrarCaixa(codigo, loteId)` | Fabricante |
| `registrarSaidaFabrica(codigo)` | Fabricante |
| `registrarChegadaDistribuidor(codigo)` | Distribuidor |
| `registrarChegadaFarmacia(codigo)` / `registrarVenda(codigo)` | Farmácia |
| `recolherLote(loteId, motivo)` | Fabricante do lote ou Admin |
| `verificarCaixa(codigo)` / `historicoCaixa(codigo)` / `consultarLote(loteId)` | Qualquer pessoa |

---

## Problemas comuns

| Problema | Solução |
|---|---|
| "Não achei `contrato.json`" no navegador | Rode `npm run deploy` (com o `npm run node` aberto) |
| "Não consegui conectar ao nó local" | O terminal do `npm run node` foi fechado; abra de novo e refaça o **deploy** e o **seed** |
| Dados sumiram depois de reiniciar | A blockchain local é zerada a cada `npm run node`; refaça `npm run deploy` e `npm run seed` |
| Porta 3000 ocupada | `PORT=4000 npm run frontend` (Linux/Mac) ou `$env:PORT=4000; npm run frontend` (PowerShell) |
| Porta 8545 ocupada | Feche outro `hardhat node` / Ganache que esteja rodando |
