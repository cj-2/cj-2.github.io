// Testes de RENDERIZAÇÃO das legendas das imagens: o texto entre aspas em ![alt](foto "legenda").
// O Markdown (CommonMark) trata `\"` como "aspas de verdade" dentro do título; o Hugo entrega o
// título cru ao render hook, então o hook precisa tirar a barra (senão ela aparece na legenda).
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { criarSite, construir, lerPagina, limpar, TESTES } from "../helpers/site-temporario.mjs";

const LINHAS = [
  '![Escapadas](media.png#pequena "Ele disse \\"oi\\" aqui")',
  "![Curvas](media.png#pequena \"Ele disse “oi” aqui\")",
  "![Simples](media.png#pequena 'Ele disse \"oi\" aqui')",
  '![Asterisco](media.png#pequena "2 \\* 3 e uma barra \\\\ no meio")',
  '![Letra](media.png#pequena "Pasta C:\\temp fica como está")',
];

const dir = criarSite((d) => {
  const post = path.join(d, "content/posts/legendas");
  fs.mkdirSync(post, { recursive: true });
  fs.copyFileSync(path.join(TESTES, "fixtures/content/posts/com-imagens/media.png"), path.join(post, "media.png"));
  fs.writeFileSync(
    path.join(post, "index.md"),
    `---\ntitle: Legendas de teste\ndate: 2026-11-04\ndraft: false\nbuild:\n  publishResources: false\n---\n\n${LINHAS.join("\n\n")}\n`,
  );
});
let log;
let html;
before(() => {
  const r = construir(dir);
  log = r.log;
  html = lerPagina(r.saida, "posts/legendas");
});
after(() => limpar(dir));

/** Texto da legenda (<span class="img-legenda">) da imagem com este alt, já sem as entidades HTML. */
function legenda(alt) {
  const bloco = html.match(new RegExp(`alt="${alt}"[\\s\\S]*?<span class="img-legenda">([^<]*)</span>`));
  assert.ok(bloco, `a imagem "${alt}" tem legenda`);
  return bloco[1].replaceAll("&#34;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&");
}
const dataLegenda = (alt) => {
  const m = html.match(new RegExp(`data-legenda="([^"]*)"[^>]*><img[^>]*alt="${alt}"`));
  assert.ok(m, `a imagem "${alt}" tem data-legenda`);
  return m[1].replaceAll("&#34;", '"').replaceAll("&amp;", "&");
};

test("o build não gera WARN nem ERROR", () => {
  assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
});

test('aspas escapadas (\\") aparecem como aspas, sem a barra, na legenda e no visualizador', () => {
  assert.equal(legenda("Escapadas"), 'Ele disse "oi" aqui');
  assert.equal(dataLegenda("Escapadas"), 'Ele disse "oi" aqui');
});

test("aspas curvas e legenda entre aspas simples continuam funcionando", () => {
  assert.equal(legenda("Curvas"), "Ele disse “oi” aqui");
  assert.equal(legenda("Simples"), 'Ele disse "oi" aqui');
});

test("outros escapes do Markdown também perdem a barra (\\* e \\\\)", () => {
  assert.equal(legenda("Asterisco"), "2 * 3 e uma barra \\ no meio");
});

test("barra antes de letra não é escape: fica como escrita", () => {
  assert.equal(legenda("Letra"), "Pasta C:\\temp fica como está");
});
