// Testes de RENDERIZAÇÃO do carrossel (shortcode `carrossel`): o HTML que ele gera. O comportamento
// (setas, bolinhas, rolagem) fica em e2e/carrossel.spec.js. Rodam o Hugo de verdade, com o post
// fictício `com-carrossel` (4 imagens, a 3ª em pé).
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { criarSite, construir, lerPagina, limpar } from "../helpers/site-temporario.mjs";

const dir = criarSite();
let log, html, outro;
before(() => {
  const r = construir(dir);
  log = r.log;
  html = lerPagina(r.saida, "posts/com-carrossel");
  outro = lerPagina(r.saida, "posts/com-imagens");
});
after(() => limpar(dir));

const faixa = () => html.match(/<div class="carrossel-faixa"[\s\S]*?<\/div>\s*<button/)?.[0] ?? "";

test("o build não gera WARN nem ERROR", () => {
  assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
});

test("o carrossel é uma região nomeada, com a faixa de slides rolável pelo teclado", () => {
  assert.match(html, /<div class="carrossel" role="region" aria-roledescription="carrossel" aria-label="Fotos fictícias"/);
  assert.match(html, /<div class="carrossel-faixa"[^>]*tabindex="0"/);
});

test("cada imagem do carrossel passa pelo render hook: webp redimensionado e link para o visualizador", () => {
  const f = faixa();
  assert.equal((f.match(/<a class="img-zoom"/g) ?? []).length, 4);
  assert.equal((f.match(/\.webp"/g) ?? []).length >= 4, true);
  assert.match(f, /data-legenda="Primeira legenda"/);
});

test("traz setas (escondidas até o JavaScript ligar), a área das bolinhas e o aviso para leitores de tela", () => {
  assert.match(html, /<button[^>]*class="carrossel-btn carrossel-anterior"[^>]*aria-label="Imagem anterior"[^>]*hidden/);
  assert.match(html, /<button[^>]*class="carrossel-btn carrossel-proxima"[^>]*aria-label="Próxima imagem"[^>]*hidden/);
  assert.match(html, /class="carrossel-bolinhas"/);
  assert.match(html, /class="carrossel-aviso sr-only" aria-live="polite"/);
});

test("a página com carrossel carrega o script do carrossel e o do visualizador", () => {
  assert.match(html, /<script src="[^"]*carrossel[^"]*\.js"/);
  assert.match(html, /<dialog id="lightbox"/);
});

test("página sem carrossel não carrega o script do carrossel", () => {
  assert.doesNotMatch(outro, /carrossel/);
});
