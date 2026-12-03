// Testes de RENDERIZAÇÃO do Cloudflare Web Analytics (params.cloudflareToken no hugo.toml):
// o script só deve aparecer em produção e só quando há um token configurado.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { criarSite, construir, lerPagina, limpar } from "../helpers/site-temporario.mjs";

const POST = "posts/publicado";
const TOKEN = "token-ficticio-0123456789abcdef";
const pastas = [];

/** Monta um site com este token (ou sem, se for null) e constrói no ambiente pedido. */
function comToken(token, ambiente) {
  const dir = criarSite((d) => {
    const arq = path.join(d, "hugo.toml");
    // Tira qualquer token do hugo.toml real; os testes não dependem do que o dono configurou.
    let toml = fs.readFileSync(arq, "utf8").replace(/^[ \t]*cloudflareToken\s*=.*\r?\n/m, "");
    if (token !== null) toml = toml.replace(/\[params\]\r?\n/, `[params]\n  cloudflareToken = '${token}'\n`);
    fs.writeFileSync(arq, toml);
  });
  pastas.push(dir);
  return construir(dir, ["--environment", ambiente]);
}

after(() => pastas.forEach(limpar));

test("produção com token: o script do Cloudflare entra com o token, com defer", () => {
  const { saida, log } = comToken(TOKEN, "production");
  assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
  const html = lerPagina(saida, POST);
  assert.match(html, /<script defer src="https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js"/);
  // O Hugo escapa as aspas do atributo (&#34;); o navegador desfaz isso, então o teste também.
  const attr = html.match(/data-cf-beacon="([^"]*)"/)[1].replaceAll("&#34;", '"').replaceAll("&quot;", '"');
  assert.deepEqual(JSON.parse(attr), { token: TOKEN });
});

test("o script aparece em todas as páginas (home, lista e post)", () => {
  const { saida } = comToken(TOKEN, "production");
  for (const pagina of ["", "posts", POST]) {
    const html = fs.readFileSync(path.join(saida, pagina, "index.html"), "utf8");
    assert.match(html, /cloudflareinsights\.com\/beacon\.min\.js/, `página "${pagina}"`);
  }
});

test("desenvolvimento (hugo server): nada é enviado, mesmo com token", () => {
  const { saida } = comToken(TOKEN, "development");
  assert.doesNotMatch(lerPagina(saida, POST), /cloudflareinsights/);
});

test("produção sem token (vazio ou ausente): nenhum script", () => {
  for (const token of ["", null]) {
    const { saida, log } = comToken(token, "production");
    assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
    assert.doesNotMatch(lerPagina(saida, POST), /cloudflareinsights/, `token=${JSON.stringify(token)}`);
  }
});
