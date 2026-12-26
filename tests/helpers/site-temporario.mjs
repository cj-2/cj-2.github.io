// Monta um SITE TEMPORÁRIO para os testes: copia o tema real (themes/lume) e o hugo.toml, e usa
// artigos e comentários FICTÍCIOS de tests/fixtures. Assim os testes rodam o Hugo de verdade,
// com o mesmo tema do site, mas nunca leem nem alteram os textos e comentários reais.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const RAIZ = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));
export const TESTES = path.join(RAIZ, "tests");

/** Cria a pasta do site temporário. `ajustar(dir)` deixa o teste mexer nos arquivos antes do build. */
export function criarSite(ajustar) {
  const base = path.join(TESTES, ".tmp");
  fs.mkdirSync(base, { recursive: true });
  const dir = fs.mkdtempSync(path.join(base, "site-"));
  fs.copyFileSync(path.join(RAIZ, "hugo.toml"), path.join(dir, "hugo.toml"));
  fs.cpSync(path.join(RAIZ, "themes"), path.join(dir, "themes"), { recursive: true });
  fs.cpSync(path.join(RAIZ, "config"), path.join(dir, "config"), { recursive: true }); // config/production etc.
  fs.cpSync(path.join(TESTES, "fixtures", "content"), path.join(dir, "content"), { recursive: true });
  fs.cpSync(path.join(TESTES, "fixtures", "data"), path.join(dir, "data"), { recursive: true });
  // Os testes não dependem do que o dono configurou em [params.estilos] (nem do dia de hoje).
  definirEstilos(dir, fs.readFileSync(path.join(TESTES, "fixtures", "estilos.toml"), "utf8"));
  if (ajustar) ajustar(dir);
  return dir;
}

/**
 * Troca a configuração `[params.estilos]` (e as `[[params.estilos.sazonais]]`) do hugo.toml do site
 * temporário por `bloco`. Passe "" para testar o site sem nenhuma configuração de estilos.
 */
export function definirEstilos(dir, bloco) {
  const arq = path.join(dir, "hugo.toml");
  const toml = fs.readFileSync(arq, "utf8");
  // do cabeçalho [params.estilos] até o próximo cabeçalho que NÃO seja dele (ou o fim do arquivo)
  const semBloco = toml.replace(/^[ \t]*\[params\.estilos\][\s\S]*?(?=^[ \t]*\[{1,2}(?!\[?params\.estilos)|(?![\s\S]))/m, "");
  // O bloco entra logo antes de [menu] (que vem depois de [params]): no fim do arquivo ele seria
  // lido como filho do último cabeçalho, o [markup...].
  const ponto = semBloco.indexOf("\n[menu]");
  const novo = ponto === -1 ? `${semBloco}\n${bloco}` : `${semBloco.slice(0, ponto)}\n${bloco}${semBloco.slice(ponto)}`;
  fs.writeFileSync(arq, novo);
}

/**
 * Diz ao tema onde está o servidor da revisão (scripts/revisao_servidor.py): vira
 * `[params.revisao] servidor = "..."` no hugo.toml do site temporário (antes do [menu], como o bloco de estilos).
 */
export function definirServidorRevisao(dir, url) {
  const arq = path.join(dir, "hugo.toml");
  const toml = fs.readFileSync(arq, "utf8");
  const ponto = toml.indexOf("\n[menu]");
  const bloco = `\n[params.revisao]\n  servidor = "${url}"\n`;
  fs.writeFileSync(arq, ponto === -1 ? toml + bloco : toml.slice(0, ponto) + bloco + toml.slice(ponto));
}

/** Roda o Hugo com rascunhos (-D). O ambiente é o padrão do `hugo` (production); passe `["--environment", "development"]` para simular o `hugo server`. Devolve a pasta gerada e o que o Hugo escreveu. */
export function construir(dir, extra = []) {
  const saida = path.join(dir, "public");
  const r = spawnSync("hugo", ["--source", dir, "--destination", saida, "-D", ...extra], { encoding: "utf8" });
  const log = `${r.stdout}\n${r.stderr}`;
  if (r.status !== 0) throw new Error(`hugo falhou:\n${log}`);
  return { saida, log };
}

/** Lê o HTML de uma página gerada (ex.: "posts/publicado"). */
export function lerPagina(saida, caminho) {
  return fs.readFileSync(path.join(saida, caminho, "index.html"), "utf8");
}

export function limpar(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
}
