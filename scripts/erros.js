// Traduz os erros mais comuns dos scripts para mensagens em português.

/** Erro com mensagem já pronta para mostrar (não precisa de tradução). */
class ErroDoScript extends Error {}

function traduzirErro(erro, rede) {
  if (erro instanceof ErroDoScript) return erro.message;

  const texto = `${erro?.message ?? ""} ${erro?.code ?? ""} ${erro?.cause?.code ?? ""}`;

  // Mensagem de erro do contrato (os textos do contrato já estão em português)
  if (erro?.reason) return `O contrato recusou a operação: ${erro.reason}`;

  if (/ECONNREFUSED|HH108|couldn't connect|connect to network/i.test(texto)) {
    return rede === "localhost"
      ? "Não consegui conectar à blockchain local. Abra outro terminal e rode `npm run node` (deixe-o aberto)."
      : "Não consegui conectar à Sepolia. Verifique a internet ou troque o SEPOLIA_RPC_URL no .env.";
  }
  if (/insufficient funds/i.test(texto)) {
    return (
      "A conta admin não tem ETH suficiente para pagar as taxas (gas). " +
      "Peça ETH de teste num faucet da Sepolia e tente de novo."
    );
  }
  if (/nonce/i.test(texto)) {
    return "Conflito de nonce: outra transação da mesma conta ainda está pendente. Espere um pouco e tente de novo.";
  }
  if (/timeout|ETIMEDOUT|ENOTFOUND/i.test(texto)) {
    return "A rede demorou demais para responder. Verifique a internet e tente de novo.";
  }
  if (/HH700|Artifact for contract/i.test(texto)) {
    return "O contrato não está compilado. Rode `npm run compile` e tente de novo.";
  }
  return erro?.shortMessage ?? erro?.message ?? String(erro);
}

/** Executa a função principal de um script e mostra os erros em português. */
function executar(principal, rede) {
  principal().catch((erro) => {
    console.error(`\n✖ ${traduzirErro(erro, rede)}`);
    if (process.env.DEBUG) console.error(erro);
    process.exitCode = 1;
  });
}

module.exports = { ErroDoScript, traduzirErro, executar };
