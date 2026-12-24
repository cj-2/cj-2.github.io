// Testes de RENDERIZAÇÃO da seção "Revisões": lista, página de uma revisão e menu.
// As revisões são criadas pela skill /revisar (ver docs/16-revisoes.md); aqui usamos fictícias.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { criarSite, construir, lerPagina, limpar } from "../helpers/site-temporario.mjs";

let dir, saida, log, saidaSemRascunhos, saidaDevSemD;
const REV = "revisoes/2026-12-01-100000-publicado";

before(() => {
  dir = criarSite();
  ({ saida, log } = construir(dir, ["--environment", "development"])); // como o `hugo server -D`
  // build como o do deploy: ambiente de produção e SEM -D (a seção Revisões não deve existir)
  saidaSemRascunhos = path.join(dir, "public-sem-rascunhos");
  let r = spawnSync("hugo", ["--source", dir, "--destination", saidaSemRascunhos], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  // `hugo server` sem -D: desenvolvimento, mas rascunho de fora
  saidaDevSemD = path.join(dir, "public-dev-sem-d");
  r = spawnSync("hugo", ["--source", dir, "--destination", saidaDevSemD, "--environment", "development"], { encoding: "utf8" });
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

test("em desenvolvimento sem -D, revisão de rascunho comum não aparece, mas a do post publicado sim", () => {
  assert.ok(fs.existsSync(path.join(saida, "revisoes/2026-12-02-100000-rascunho-comum/index.html")));
  assert.ok(!fs.existsSync(path.join(saidaDevSemD, "revisoes/2026-12-02-100000-rascunho-comum")));
  assert.ok(fs.existsSync(path.join(saidaDevSemD, REV, "index.html")));
  assert.doesNotMatch(lerPagina(saidaDevSemD, "revisoes"), /rascunho-comum/);
});

test("no build de produção (deploy) a seção Revisões não existe: nem páginas, nem menu, nem sitemap", () => {
  assert.ok(!fs.existsSync(path.join(saidaSemRascunhos, "revisoes")));
  const home = fs.readFileSync(path.join(saidaSemRascunhos, "index.html"), "utf8");
  assert.doesNotMatch(home, /href="\/revisoes/);
  const mapa = fs.readFileSync(path.join(saidaSemRascunhos, "sitemap.xml"), "utf8");
  assert.doesNotMatch(mapa, /revisoes/);
});

test("com -D em produção a seção continua fora (quem decide é o ambiente, não o rascunho)", () => {
  const saida = path.join(dir, "public-producao-com-d");
  const r = spawnSync("hugo", ["--source", dir, "--destination", saida, "-D", "--environment", "production"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.ok(!fs.existsSync(path.join(saida, "revisoes")));
});
