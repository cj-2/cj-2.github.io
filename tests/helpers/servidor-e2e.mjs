// Servidor usado pelos testes de navegador: monta o site temporário (tema real + artigos
// fictícios de tests/fixtures) e roda o `hugo server` nele. O Playwright inicia e encerra este
// script sozinho (ver webServer em playwright.config.js).
//
// Uso: node helpers/servidor-e2e.mjs [porta] [arquivo de estilos em tests/fixtures]
//   sem argumentos: porta 1399 e fixtures/estilos.toml (natal o ano todo)
//   porta 1398 + estilos-epoca-curta.toml: natal só de 15 a 20 de dezembro (testes "fora da época")
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { criarSite, definirEstilos, definirServidorRevisao, limpar, RAIZ, TESTES } from "./site-temporario.mjs";

const porta = process.argv[2] ?? "1399";
const arquivoEstilos = process.argv[3];

// Só o site "de sempre" (sem arquivo de estilos) ganha o servidor da revisão (scripts/revisao_servidor.py),
// na porta 1397, mexendo na cópia temporária dos posts (nunca nos textos de verdade).
const PORTA_REVISAO = "1397";
const comRevisao = !arquivoEstilos;
const dir = criarSite((d) => {
  if (arquivoEstilos) definirEstilos(d, fs.readFileSync(path.join(TESTES, "fixtures", arquivoEstilos), "utf8"));
  if (comRevisao) definirServidorRevisao(d, `http://127.0.0.1:${PORTA_REVISAO}`);
});
const hugo = spawn(
  "hugo",
  ["server", "--source", dir, "--port", porta, "--bind", "127.0.0.1", "--disableLiveReload", "-D", "--quiet"],
  { stdio: "inherit" },
);

const revisao = comRevisao
  ? spawn(process.platform === "win32" ? "python" : "python3", [path.join(RAIZ, "scripts", "revisao_servidor.py"), "--porta", PORTA_REVISAO, "--raiz", dir], { stdio: "ignore" })
  : null;

function encerrar() {
  hugo.kill();
  revisao?.kill();
  limpar(dir);
}
process.on("exit", encerrar);
process.on("SIGINT", () => process.exit(0));
process.on("SIGTERM", () => process.exit(0));
hugo.on("exit", () => process.exit(0));
