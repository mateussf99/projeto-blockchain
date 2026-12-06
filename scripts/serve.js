// Servidor estático mínimo para a pasta frontend/ (sem dependências extras).
//   node scripts/serve.js                          -> rede local, transações assinadas pelo MetaMask
//   node scripts/serve.js localhost --sem-carteira -> rede local, o nó assina (sem MetaMask)
//   node scripts/serve.js sepolia                  -> Sepolia, transações assinadas pelo MetaMask
//
// Também entrega:
//   /contrato.json     -> deployments/<rede>.json (endereço, ABI e contas) + modo de assinatura
//   /vendor/ethers.js  -> ethers.js do node_modules (a página funciona sem internet)
const http = require("http");
const fs = require("fs");
const path = require("path");
const { caminho, infoRede } = require("./deployments");

const argumentos = process.argv.slice(2);
const REDE = argumentos.find((a) => !a.startsWith("--")) || "localhost";
const SEM_CARTEIRA = argumentos.includes("--sem-carteira");

if (SEM_CARTEIRA && REDE !== "localhost") {
  console.error("--sem-carteira só funciona na rede local (na Sepolia o nó não tem as suas chaves).");
  process.exit(1);
}
const PORTA = Number(process.env.PORT) || 3000;
const RAIZ = path.join(__dirname, "..", "frontend");
const ETHERS = path.join(__dirname, "..", "node_modules", "ethers", "dist", "ethers.min.js");
const CONFIG = caminho(REDE);

try {
  infoRede(REDE); // falha cedo se a rede não existir
} catch (erro) {
  console.error(`✖ ${erro.message}`);
  process.exit(1);
}

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

// Arquivos especiais, fora da pasta frontend/
const ROTAS_EXTRAS = {
  "/contrato.json": CONFIG,
  "/vendor/ethers.js": ETHERS,
};

function resolverArquivo(url) {
  if (url === "/") return path.join(RAIZ, "index.html");
  return ROTAS_EXTRAS[url] || path.join(RAIZ, url);
}

/** O deploy da rede + como a página deve assinar as transações. */
function enviarConfig(res) {
  fs.readFile(CONFIG, "utf8", (erro, texto) => {
    if (erro) {
      res.writeHead(404).end("Deploy não encontrado");
      return;
    }
    const config = { ...JSON.parse(texto), carteira: !SEM_CARTEIRA };
    res.writeHead(200, { "Content-Type": TIPOS[".json"], "Cache-Control": "no-store" });
    res.end(JSON.stringify(config));
  });
}

const servidor = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (url === "/contrato.json") return enviarConfig(res);

  const arquivo = resolverArquivo(url);

  if (!ROTAS_EXTRAS[url] && !arquivo.startsWith(RAIZ)) {
    res.writeHead(403).end();
    return;
  }

  fs.readFile(arquivo, (erro, dados) => {
    if (erro) {
      res.writeHead(404).end("Não encontrado");
      return;
    }
    res.writeHead(200, {
      "Content-Type": TIPOS[path.extname(arquivo)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(dados);
  });
});

servidor.listen(PORTA, () => {
  const assinatura = SEM_CARTEIRA ? "sem carteira (o nó assina)" : "MetaMask";
  console.log(`Frontend em http://localhost:${PORTA}  (rede: ${REDE}, assinatura: ${assinatura})`);
  if (!fs.existsSync(CONFIG)) {
    console.log(`Atenção: ainda não existe deployments/${REDE}.json. Rode o deploy dessa rede.`);
  }
});
