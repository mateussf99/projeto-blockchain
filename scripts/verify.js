// Publica o código-fonte do contrato no Etherscan (Sepolia).
// Depois disso, qualquer pessoa consegue ler o código e chamar as funções pelo site.
//   npm run verify:sepolia
const hre = require("hardhat");
const { ler } = require("./deployments");
const { ErroDoScript, executar } = require("./erros");

const REDE = hre.network.name;

async function principal() {
  if (!process.env.ETHERSCAN_API_KEY) {
    throw new ErroDoScript("Preencha ETHERSCAN_API_KEY no arquivo .env (crie a chave em https://etherscan.io/myapikey).");
  }
  const { endereco, explorador } = ler(REDE);

  try {
    await hre.run("verify:verify", { address: endereco, constructorArguments: [] });
  } catch (erro) {
    if (/already verified/i.test(erro.message)) {
      console.log("O código deste contrato já está publicado no Etherscan.");
    } else if (/does not have bytecode|Unable to locate ContractCode/i.test(erro.message)) {
      throw new ErroDoScript("O Etherscan ainda não encontrou o contrato. Espere um minuto depois do deploy e tente de novo.");
    } else if (/invalid api key/i.test(erro.message)) {
      throw new ErroDoScript("A ETHERSCAN_API_KEY do .env é inválida.");
    } else {
      throw erro;
    }
  }
  console.log(`✔ Código publicado: ${explorador}/address/${endereco}#code`);
}

executar(principal, REDE);
