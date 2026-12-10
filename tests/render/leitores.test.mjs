// Testes de RENDERIZAÇÃO dos comentários dos leitores (GitHub Discussions): o Hugo lê
// data/discussoes.json (gerado por scripts/buscar_discussoes.py) e liga cada discussão ao post
// pelo CAMINHO dele (.RelPermalink). Rodam o Hugo de verdade, com dados fictícios.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { criarSite, construir, lerPagina, limpar } from "../helpers/site-temporario.mjs";

const COM = "posts/com-discussao"; // tem comentários
const VAZIA = "posts/publicado"; // tem discussão, sem comentários
const SEM = "posts/sem-comentarios"; // não tem discussão
const URL_COM = "https://github.com/dono-ficticio/repo-ficticio/discussions/12";
const pastas = [];

function site(ajustar, extra) {
  const dir = criarSite(ajustar);
  pastas.push(dir);
  return construir(dir, extra);
}

after(() => pastas.forEach(limpar));

test("com discussão: mostra os comentários, a contagem e o botão para o GitHub", () => {
  const { saida, log } = site();
  assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
  const html = lerPagina(saida, COM);
  assert.match(html, /id="comentarios-leitores"/);
  assert.match(html, /3 comentários/); // 2 comentários + 1 resposta
  assert.match(html, /ana-teste/);
  assert.match(html, /beto-teste/);
  assert.match(html, new RegExp(`<a class="cw-botao" href="${URL_COM}"[^>]*>Comentar no GitHub</a>`));
});

test("o HTML do comentário (já sanitizado pelo GitHub) não é escapado", () => {
  const html = lerPagina(site().saida, COM);
  assert.match(html, /<strong>texto<\/strong>/);
  assert.match(html, /<code>segundo<\/code>/);
  assert.doesNotMatch(html, /&lt;strong&gt;/);
});

test("a resposta fica dentro do comentário a que responde", () => {
  const html = lerPagina(site().saida, COM);
  const primeiro = html.indexOf('id="lc-DC_primeiro"');
  const resposta = html.indexOf('id="lc-DC_resposta"');
  const segundo = html.indexOf('id="lc-DC_segundo"');
  assert.ok(primeiro !== -1 && resposta > primeiro && segundo > resposta, "ordem: comentário, resposta, próximo");
  assert.match(html, /1 resposta/);
});

test("data no formato brasileiro, avatar com texto alternativo vazio e links externos seguros", () => {
  const html = lerPagina(site().saida, COM);
  assert.match(html, /01\/12\/2026 às 12:30/);
  assert.match(html, /<img src="https:\/\/avatars\.example\.org\/ana\.png"[^>]*alt=""/);
  assert.match(html, /<a href="https:\/\/github\.com\/ana-teste"[^>]*rel="noopener"[^>]*target="_blank"/);
});

test("discussão sem comentários: convite para comentar e o botão", () => {
  const html = lerPagina(site().saida, VAZIA);
  assert.match(html, /id="comentarios-leitores"/);
  assert.match(html, /0 comentários/);
  assert.match(html, /Ninguém comentou ainda/);
  assert.match(html, /Comentar no GitHub/);
});

test("post sem discussão não ganha a área (e a dos agentes continua lá)", () => {
  const html = lerPagina(site().saida, SEM);
  assert.doesNotMatch(html, /comentarios-leitores/);
  assert.match(html, /Comentários Agênticos/);
});

test("sem data/discussoes.json (script não rodou): nenhuma página tem a área, sem WARN", () => {
  const { saida, log } = site((d) => fs.rmSync(path.join(d, "data", "discussoes.json")));
  assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
  for (const pagina of [COM, VAZIA, SEM]) {
    assert.doesNotMatch(lerPagina(saida, pagina), /comentarios-leitores/, pagina);
  }
});

test("site em subpasta (baseURL com caminho, como um project page): a ligação continua valendo", () => {
  const { saida } = site(null, ["--baseURL", "https://example.org/meu-blog/"]);
  const html = lerPagina(saida, COM);
  assert.match(html, /id="comentarios-leitores"/);
  assert.match(html, /3 comentários/);
});

test("o caminho que liga a discussão ao post é o do próprio post, não o de outro", () => {
  const html = lerPagina(site().saida, VAZIA);
  assert.doesNotMatch(html, /ana-teste/);
  assert.match(html, /discussions\/13"/);
});

test("contador de comentários no cabeçalho do post (conta respostas) e na listagem", () => {
  const { saida } = site();
  const post = lerPagina(saida, COM);
  assert.match(post, /<p class="post-meta">[\s\S]*?<span class="post-meta-comentarios">3 comentários<\/span>[\s\S]*?<\/p>/);
  const lista = lerPagina(saida, "posts");
  assert.match(lista, /<span class="post-link-comentarios">3 comentários<\/span>/);
});

test("contador: singular, zero com discussão e nada sem discussão", () => {
  const { saida } = site((dir) => {
    const arq = path.join(dir, "data", "discussoes.json");
    const d = JSON.parse(fs.readFileSync(arq, "utf8"));
    d["/posts/com-discussao/"].comentarios = d["/posts/com-discussao/"].comentarios.slice(0, 1);
    d["/posts/com-discussao/"].comentarios[0].respostas = [];
    fs.writeFileSync(arq, JSON.stringify(d));
  });
  assert.match(lerPagina(saida, COM), /post-meta-comentarios">1 comentário</);
  assert.match(lerPagina(saida, VAZIA), /post-meta-comentarios">0 comentários</);
  assert.doesNotMatch(lerPagina(saida, SEM), /post-meta-comentarios/);
});
