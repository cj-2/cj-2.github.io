// Testes de RENDERIZAÇÃO da seção "Revisões": lista, página de uma revisão e menu.
// As revisões são criadas pela skill /revisar (ver docs/16-revisoes.md); aqui usamos fictícias.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { criarSite, construir, lerPagina, limpar } from "../helpers/site-temporario.mjs";

let dir, saida, log, saidaSemRascunhos;
const REV = "revisoes/2026-12-01-100000-publicado";

before(() => {
  dir = criarSite();
  ({ saida, log } = construir(dir)); // com rascunhos (como o `hugo server -D`)
  // build como o do deploy: SEM -D, então draft: true fica de fora
  saidaSemRascunhos = path.join(dir, "public-sem-rascunhos");
  const r = spawnSync("hugo", ["--source", dir, "--destination", saidaSemRascunhos], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
});
after(() => limpar(dir));

test("o build não emite avisos nem erros", () => {
  assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
});

test("a lista de revisões mostra título, introdução e as revisões", () => {
  const html = lerPagina(saida, "revisoes");
  assert.match(html, /<h1>Revisões<\/h1>/);
  assert.match(html, /Introdução fictícia/);
  assert.match(html, /href="\/revisoes\/2026-12-01-100000-publicado\/"/);
  assert.match(html, /Revisão: Artigo publicado de teste/);
});

test("a página da revisão traz o aviso de que são só sugestões, o corpo e o link para o post", () => {
  const html = lerPagina(saida, REV);
  assert.match(html, /Só sugestões/);
  assert.match(html, /Nada foi alterado no post/);
  assert.match(html, /Este é um artigo/);
  assert.match(html, /Revisão do post <a href="\/posts\/publicado\/">/);
});

test("a revisão dos textos do site não tem link para post e diz que nada foi alterado no site", () => {
  const html = lerPagina(saida, "revisoes/2026-12-03-100000-site");
  assert.match(html, /Nada foi alterado no site/);
  assert.doesNotMatch(html, /Revisão do post/);
  assert.doesNotMatch(html, /Nada foi alterado no post/);
  assert.match(html, /Linha 1 em <code>themes\/lume\/layouts\/_partials\/footer\.html<\/code>/);
});

test("o menu principal tem o item Revisões", () => {
  const home = fs.readFileSync(path.join(saida, "index.html"), "utf8");
  assert.match(home, /<a[^>]*href="\/revisoes\/"[^>]*>\s*Revisões/);
});

test("sem -D (deploy), revisão de rascunho comum não é publicada, mas a do post publicado é", () => {
  assert.ok(fs.existsSync(path.join(saida, "revisoes/2026-12-02-100000-rascunho-comum/index.html")));
  assert.ok(!fs.existsSync(path.join(saidaSemRascunhos, "revisoes/2026-12-02-100000-rascunho-comum")));
  assert.ok(fs.existsSync(path.join(saidaSemRascunhos, REV, "index.html")));
  assert.doesNotMatch(lerPagina(saidaSemRascunhos, "revisoes"), /rascunho-comum/);
});
