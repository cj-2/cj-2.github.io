// Testes de RENDERIZAÇÃO do seletor de estilo da primeira visita: o HTML do <dialog> que o
// tema.js abre (o comportamento fica em e2e/seletor.spec.js). Rodam o Hugo de verdade.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { criarSite, construir, definirEstilos, lerPagina, limpar } from "../helpers/site-temporario.mjs";

const POST = "posts/publicado";
const pastas = [];

function comEstilos(bloco) {
  const dir = criarSite((d) => definirEstilos(d, bloco));
  pastas.push(dir);
  return construir(dir);
}

const contar = (html, regex) => (html.match(regex) ?? []).length;
const valores = (html) => [...html.matchAll(/<input[^>]*type="radio"[^>]*value="([a-z]+)"/g)].map((m) => m[1]);

after(() => pastas.forEach(limpar));

test("o <dialog> do seletor existe, fechado (sem 'open') e com título para leitores de tela", () => {
  const { saida, log } = comEstilos("");
  assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
  const html = lerPagina(saida, POST);
  assert.match(html, /<dialog id="seletor-tema"(?![^>]*\sopen)[^>]*aria-labelledby="seletor-titulo"/);
  assert.match(html, /<h2 id="seletor-titulo">[^<]+<\/h2>/);
});

test("há uma opção (radio) por estilo ativo, na ordem do botão: sazonal (natal), normal, terminal, retrô", () => {
  const dir = criarSite(); // a configuração dos testes tem o natal como estilo sazonal
  pastas.push(dir);
  const { saida } = construir(dir);
  assert.deepEqual(valores(lerPagina(saida, POST)), ["natal", "normal", "terminal", "retro"]);
});

test("sem janela sazonal, o padrão vem primeiro e os demais seguem a ordem do tema", () => {
  const { saida } = comEstilos("");
  assert.deepEqual(valores(lerPagina(saida, POST)), ["normal", "natal", "terminal", "retro"]);
});

test("estilos desativados no hugo.toml não aparecem no seletor", () => {
  const { saida } = comEstilos(`[params.estilos]
  ativos = ["terminal", "normal"]
  padrao = "normal"
`);
  assert.deepEqual(valores(lerPagina(saida, POST)), ["normal", "terminal"]);
});

test("com um estilo só não há o que escolher: o <dialog> nem existe", () => {
  const { saida } = comEstilos(`[params.estilos]
  ativos = ["normal"]
  padrao = "normal"
`);
  assert.doesNotMatch(lerPagina(saida, POST), /seletor-tema/);
});

test("cada opção tem nome e descrição, e o formulário fecha o diálogo (method=dialog) com um botão 'Continuar'", () => {
  const { saida } = comEstilos("");
  const html = lerPagina(saida, POST);
  const dialogo = html.match(/<dialog id="seletor-tema"[\s\S]*?<\/dialog>/)[0];
  assert.equal(contar(dialogo, /<span class="seletor-nome">/g), 4);
  assert.equal(contar(dialogo, /<span class="seletor-desc">/g), 4);
  assert.match(dialogo, /<form method="dialog">/);
  assert.match(dialogo, /<button[^>]*value="confirmar"[^>]*>Continuar<\/button>/);
});

test("as duas mensagens (primeira visita e época sazonal) estão no HTML; a do sazonal tem o lugar do nome do estilo", () => {
  const { saida } = comEstilos("");
  const html = lerPagina(saida, POST);
  assert.match(html, /data-quando="primeira"/);
  assert.match(html, /data-quando="sazonal"[^>]*hidden/);
  assert.match(html, /<strong class="seletor-estacao">/);
});
