// Testes de RENDERIZAÇÃO do visualizador de imagens (lightbox): o HTML que o render hook de
// imagens e o partial do <dialog> geram. O comportamento (clique, setas, Esc) fica em
// e2e/lightbox.spec.js. Rodam o Hugo de verdade, com o post fictício `com-imagens`.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { criarSite, construir, lerPagina, limpar } from "../helpers/site-temporario.mjs";

const dir = criarSite();
let saidaDir;
let log;
let html;
let semImagens;
before(() => {
  const r = construir(dir);
  saidaDir = r.saida;
  log = r.log;
  html = lerPagina(r.saida, "posts/com-imagens");
  semImagens = lerPagina(r.saida, "posts/publicado");
});
after(() => limpar(dir));

/** Os <a class="img-zoom ..."> da página, com o href e o <img> de dentro. */
const zooms = (h) =>
  [...h.matchAll(/<a class="img-zoom"[^>]*href="([^"]+)"[^>]*>\s*<img[^>]*src="([^"]+)"/g)].map((m) => ({
    href: m[1],
    src: m[2],
  }));

/** Largura em pixels de um arquivo .webp publicado (lê o cabeçalho; vale para VP8 e VP8X). */
function larguraWebp(href) {
  const b = fs.readFileSync(path.join(saidaDir, href));
  const tipo = b.toString("ascii", 12, 16);
  if (tipo === "VP8X") return 1 + b.readUIntLE(24, 3);
  if (tipo === "VP8L") return 1 + (b.readUInt16LE(21) & 0x3fff);
  return b.readUInt16LE(26) & 0x3fff; // "VP8 " (com perdas)
}

test("o build não gera WARN nem ERROR", () => {
  assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
});

test("cada imagem comum fica dentro de um link para a versão ampliada (1600px, webp)", () => {
  const [primeira, segunda] = zooms(html);
  assert.match(primeira.href, /\.webp$/);
  assert.notEqual(primeira.href, primeira.src, "o link aponta para uma versão maior que a da página");
  assert.equal(larguraWebp(primeira.href), 1600); // o original tem 2400px: reduzido para 1600
  assert.ok(segunda.href);
});

test("a ampliada nunca passa do tamanho do original (original de 1200px não vira 1600px)", () => {
  const segunda = zooms(html)[1];
  assert.equal(larguraWebp(segunda.href), 1200);
});

test("#sem-zoom deixa a imagem sem link", () => {
  assert.match(html, /alt="Quadrado azul pequeno"/);
  const semLink = html.match(/<span class="img[^"]*">\s*<img[^>]*alt="Quadrado azul pequeno"/);
  assert.ok(semLink, "a imagem sem zoom não está dentro de <a>");
  assert.equal(zooms(html).length, 3, "as outras três (a #original conta) têm zoom");
});

test("#original amplia para o arquivo original, sem reprocessar", () => {
  const original = zooms(html).find((z) => z.src.endsWith("pequena.png"));
  assert.ok(original, "a imagem #original continua PNG");
  assert.equal(original.href, original.src);
});

test("o link guarda a legenda e o texto alternativo para o visualizador", () => {
  assert.match(html, /<a class="img-zoom"[^>]*data-legenda="Primeira legenda"/);
});

test("a página com imagens traz o <dialog> do visualizador (fechado) e o script", () => {
  assert.match(html, /<dialog id="lightbox"(?![^>]*\sopen)[^>]*aria-label="[^"]+"/);
  assert.match(html, /<script src="[^"]*lightbox[^"]*\.js"/);
});

test("página sem imagens com zoom não carrega o <dialog> nem o script", () => {
  assert.doesNotMatch(semImagens, /id="lightbox"/);
  assert.doesNotMatch(semImagens, /lightbox[^"]*\.js/);
});
