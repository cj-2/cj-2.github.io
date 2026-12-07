// Testes de RENDERIZAÇÃO da configuração de estilos ([params.estilos] no hugo.toml): o Hugo
// valida a configuração e entrega ao script do <head> e ao tema.js. Rodam o Hugo de verdade.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { criarSite, construir, definirEstilos, lerPagina, limpar, RAIZ } from "../helpers/site-temporario.mjs";

const POST = "posts/publicado";
const pastas = [];

/** Monta um site com este bloco de [params.estilos] (ou "" para nenhum) e devolve o build. */
function comEstilos(bloco, extra) {
  const dir = criarSite((d) => definirEstilos(d, bloco));
  pastas.push(dir);
  return construir(dir, extra);
}

/** Lê o JSON da configuração que o Hugo colocou no script do <head>. */
function configNoHead(html) {
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  return JSON.parse(script.match(/var CFG = (\{[\s\S]*?\});/)[1]);
}

after(() => pastas.forEach(limpar));

test("sem [params.estilos]: todos os estilos ativos, padrão normal e nenhuma janela sazonal", () => {
  const { saida, log } = comEstilos("");
  assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
  assert.deepEqual(configNoHead(lerPagina(saida, POST)), {
    ativos: ["normal", "natal", "terminal", "retro"], // sem janela: o padrão primeiro, os demais na ordem do tema
    padrao: "normal",
    sazonais: [],
  });
});

test("a configuração do hugo.toml chega ao <head> (ativos em ordem: sazonal, padrão, demais; padrão e janelas)", () => {
  const { saida, log } = comEstilos(`[params.estilos]
  ativos = ["retro", "natal", "normal"]
  padrao = "retro"
  [[params.estilos.sazonais]]
    estilo = "natal"
    inicio = "12-20"
    fim = "01-06"
`);
  assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
  assert.deepEqual(configNoHead(lerPagina(saida, POST)), {
    ativos: ["natal", "retro", "normal"], // sazonal, depois o padrão (retrô), depois os demais; não a ordem da lista
    padrao: "retro",
    sazonais: [{ estilo: "natal", inicio: "12-20", fim: "01-06" }],
  });
});

test("a configuração aparece em todas as páginas (home, lista de posts e post)", () => {
  const { saida } = comEstilos("");
  for (const pagina of ["", "posts", POST]) {
    const html = fs.readFileSync(path.join(saida, pagina, "index.html"), "utf8");
    assert.match(html, /var CFG = \{/, `página "${pagina}"`);
  }
});

test("o botão de estilo some quando só há um estilo ativo", () => {
  const um = comEstilos(`[params.estilos]
  ativos = ["terminal"]
`);
  assert.doesNotMatch(lerPagina(um.saida, POST), /class="style-toggle"/);
  const varios = comEstilos("");
  assert.match(lerPagina(varios.saida, POST), /class="style-toggle"/);
});

// ---------- erros de configuração: o build falha em vez de publicar um site quebrado ----------

function falha(bloco) {
  assert.throws(() => comEstilos(bloco), (e) => e instanceof Error);
}
function mensagem(bloco) {
  try {
    comEstilos(bloco);
  } catch (e) {
    return e.message;
  }
  assert.fail("o build deveria ter falhado");
}

test("estilo desconhecido em 'ativos' faz o build falhar, dizendo qual é", () => {
  assert.match(mensagem(`[params.estilos]\n  ativos = ["natal", "futurista"]\n`), /futurista/);
});

test("'ativos' vazio faz o build falhar", () => {
  falha(`[params.estilos]\n  ativos = []\n`);
});

test("'padrao' fora dos estilos ativos faz o build falhar", () => {
  assert.match(mensagem(`[params.estilos]\n  ativos = ["terminal", "normal"]\n  padrao = "natal"\n`), /padrao/);
});

test("'padrao' que só existe numa janela sazonal faz o build falhar (fora da época ele não existe)", () => {
  const m = mensagem(`[params.estilos]
  padrao = "natal"
  [[params.estilos.sazonais]]
    estilo = "natal"
    inicio = "12-01"
    fim = "12-31"
`);
  assert.match(m, /padrao/);
  assert.match(m, /janela sazonal/);
});

test("janela sazonal com estilo desativado faz o build falhar", () => {
  falha(`[params.estilos]
  ativos = ["terminal", "normal"]
  [[params.estilos.sazonais]]
    estilo = "natal"
    inicio = "12-01"
    fim = "12-31"
`);
});

test("janela sazonal com data inválida faz o build falhar (formato MM-DD)", () => {
  for (const [inicio, fim] of [["1-12", "12-31"], ["12-01", "31-12"], ["2026-12-01", "12-31"], ["13-01", "12-31"], ["12-32", "12-31"]]) {
    const m = mensagem(`[params.estilos]
  [[params.estilos.sazonais]]
    estilo = "natal"
    inicio = "${inicio}"
    fim = "${fim}"
`);
    assert.match(m, /MM-DD/, `${inicio} → ${fim}`);
  }
});

test("janela sazonal sem 'inicio' ou sem 'fim' faz o build falhar", () => {
  falha(`[params.estilos]\n  [[params.estilos.sazonais]]\n    estilo = "natal"\n    inicio = "12-01"\n`);
  falha(`[params.estilos]\n  [[params.estilos.sazonais]]\n    estilo = "natal"\n    fim = "12-31"\n`);
});

test("o hugo.toml de verdade do projeto tem uma configuração válida (build sem avisos)", () => {
  const dir = criarSite((d) => fs.copyFileSync(path.join(RAIZ, "hugo.toml"), path.join(d, "hugo.toml")));
  pastas.push(dir);
  const { saida, log } = construir(dir);
  assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
  const cfg = configNoHead(lerPagina(saida, POST));
  assert.ok(cfg.ativos.includes(cfg.padrao), "o padrão precisa estar entre os ativos");
});

test("a ordem dos ativos é: estilos sazonais, o padrão e os demais na ordem do tema", () => {
  const { saida } = comEstilos(`[params.estilos]
  padrao = "normal"
  [[params.estilos.sazonais]]
    estilo = "retro"
    inicio = "04-01"
    fim = "04-30"
  [[params.estilos.sazonais]]
    estilo = "natal"
    inicio = "12-01"
    fim = "12-31"
`);
  // sazonais na ordem em que foram configurados (retrô, natal), depois o normal, depois o terminal
  assert.deepEqual(configNoHead(lerPagina(saida, POST)).ativos, ["retro", "natal", "normal", "terminal"]);
});
