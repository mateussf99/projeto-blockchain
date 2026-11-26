// Servidor estático mínimo para a pasta frontend/ (sem dependências extras).
// Também entrega o ethers.js direto do node_modules, para a página funcionar sem internet.
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORTA = Number(process.env.PORT) || 3000;
const RAIZ = path.join(__dirname, "..", "frontend");
const ETHERS = path.join(__dirname, "..", "node_modules", "ethers", "dist", "ethers.min.js");

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function resolverArquivo(url) {
  if (url === "/") return path.join(RAIZ, "index.html");
  if (url === "/vendor/ethers.js") return ETHERS;
  return path.join(RAIZ, url);
}

const servidor = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const arquivo = resolverArquivo(url);

  if (arquivo !== ETHERS && !arquivo.startsWith(RAIZ)) {
    res.writeHead(403).end();
    return;
  }

  fs.readFile(arquivo, (erro, dados) => {
    if (erro) {
      res.writeHead(404).end("Não encontrado");
      return;
    }
    res.writeHead(200, { "Content-Type": TIPOS[path.extname(arquivo)] || "application/octet-stream" });
    res.end(dados);
  });
});

servidor.listen(PORTA, () => console.log(`Frontend em http://localhost:${PORTA}`));
