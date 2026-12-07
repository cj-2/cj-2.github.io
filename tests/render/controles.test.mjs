// Testes de RENDERIZAÇÃO dos controles de aparência (estilo, largura e cor): ficam numa barra
// fixa ao lado da página (partial controles-tema.html), não mais dentro do cabeçalho.
// O comportamento (acompanhar a rolagem, não cobrir o texto) é testado em e2e/controles.spec.js.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { criarSite, construir, definirEstilos, lerPagina, limpar } from "../helpers/site-temporario.mjs";

const POST = "posts/publicado";
const pastas = [];

function comEstilos(bloco) {
  const dir = criarSite(bloco === undefined ? undefined : (d) => definirEstilos(d, bloco));
  pastas.push(dir);
  return construir(dir);
}

const barra = (html) => html.match(/<aside class="controles"[\s\S]*?<\/aside>/)?.[0];
const botoes = (trecho) => [...trecho.matchAll(/<button class="([a-z-]+)-toggle"/g)].map((m) => m[1]);

after(() => pastas.forEach(limpar));

test("os botões de estilo, largura e cor ficam numa barra com papel de toolbar e nome para leitores de tela", () => {
  const { saida, log } = comEstilos();
  assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
  const html = lerPagina(saida, POST);
  assert.match(html, /<aside class="controles" role="toolbar" aria-label="Aparência da página"/);
  assert.deepEqual(botoes(barra(html)), ["style", "width", "theme"]);
});

test("o cabeçalho não tem mais os botões (nem o item .menu-controls)", () => {
  const { saida } = comEstilos();
  const cabecalho = lerPagina(saida, POST).match(/<header class="site-header">[\s\S]*?<\/header>/)[0];
  assert.doesNotMatch(cabecalho, /-toggle|menu-controls/);
});

test("a barra aparece em todas as páginas (home, lista de posts e post), uma vez só", () => {
  const { saida } = comEstilos();
  for (const pagina of ["", "posts", POST]) {
    const html = lerPagina(saida, pagina);
    assert.equal((html.match(/<aside class="controles"/g) ?? []).length, 1, `página "${pagina}"`);
  }
});

test("com um estilo só ativo, a barra não tem o botão de estilo, mas mantém largura e cor", () => {
  const { saida } = comEstilos(`[params.estilos]
  ativos = ["terminal"]
`);
  assert.deepEqual(botoes(barra(lerPagina(saida, POST))), ["width", "theme"]);
});
