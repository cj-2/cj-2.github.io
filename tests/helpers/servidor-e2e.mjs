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
import { criarSite, definirEstilos, limpar, TESTES } from "./site-temporario.mjs";

const porta = process.argv[2] ?? "1399";
const arquivoEstilos = process.argv[3];

const dir = criarSite(
  arquivoEstilos ? (d) => definirEstilos(d, fs.readFileSync(path.join(TESTES, "fixtures", arquivoEstilos), "utf8")) : undefined,
);
const hugo = spawn(
  "hugo",
  ["server", "--source", dir, "--port", porta, "--bind", "127.0.0.1", "--disableLiveReload", "-D", "--quiet"],
  { stdio: "inherit" },
);

function encerrar() {
  hugo.kill();
  limpar(dir);
}
process.on("exit", encerrar);
process.on("SIGINT", () => process.exit(0));
process.on("SIGTERM", () => process.exit(0));
hugo.on("exit", () => process.exit(0));
