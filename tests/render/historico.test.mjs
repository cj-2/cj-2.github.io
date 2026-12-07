// Testes de RENDERIZAÇÃO do status de alteração: "Última alteração" (vem do git, via enableGitInfo
// do Hugo) e a lista completa (vem de data/historico.json, gerado por scripts/gerar_historico.py).
// O front matter NÃO entra: as datas vêm sempre dos commits.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { criarSite, construir, lerPagina, limpar } from "../helpers/site-temporario.mjs";

const contar = (html, regex) => (html.match(regex) ?? []).length;

function git(dir, args, data) {
  const env = { ...process.env, ...(data ? { GIT_AUTHOR_DATE: data, GIT_COMMITTER_DATE: data } : {}) };
  const r = spawnSync("git", args, { cwd: dir, encoding: "utf8", env });
  assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
}

/** Transforma o site temporário num repositório git com UM commit, na data dada, só em "publicado". */
function comGit(dir) {
  git(dir, ["init", "-q", "-b", "main"]);
  git(dir, ["config", "user.name", "Autor de Teste"]);
  git(dir, ["config", "user.email", "autor@exemplo.test"]);
  git(dir, ["config", "commit.gpgsign", "false"]);
  git(dir, ["add", "content/posts/publicado/index.md"]);
  git(dir, ["commit", "-q", "-m", "Commit de teste"], "2026-12-05T10:00:00-03:00");
}

let comRepo, semRepo, semJson;
let saida, log, saidaSemRepo, logSemRepo, saidaSemJson;

before(() => {
  comRepo = criarSite(comGit);
  ({ saida, log } = construir(comRepo));
  semRepo = criarSite();
  ({ saida: saidaSemRepo, log: logSemRepo } = construir(semRepo));
  semJson = criarSite((dir) => {
    comGit(dir);
    fs.rmSync(path.join(dir, "data", "historico.json"));
  });
  ({ saida: saidaSemJson } = construir(semJson));
});

after(() => {
  [comRepo, semRepo, semJson].forEach(limpar);
});

test("o build não emite avisos nem erros, com ou sem repositório git", () => {
  assert.doesNotMatch(log, /\bWARN\b|\bERROR\b/, log);
  assert.doesNotMatch(logSemRepo, /\bWARN\b|\bERROR\b/, logSemRepo);
});

test("mostra 'Última alteração' com a data do último commit do index.md (não a do front matter)", () => {
  const html = lerPagina(saida, "posts/publicado");
  assert.match(html, /Última alteração: <time datetime="2026-12-05">05\/12\/2026<\/time>/);
  assert.doesNotMatch(html, /Última alteração: <time datetime="2026-11-01"/); // o `date:` do front matter
});

test("a lista completa abre num <details> com a contagem e do mais novo para o mais antigo", () => {
  const html = lerPagina(saida, "posts/publicado");
  assert.match(html, /<details class="historico">\s*<summary>Histórico de alterações \(3\)<\/summary>/);
  const lista = html.match(/<details class="historico">[\s\S]*?<\/details>/)[0];
  assert.equal(contar(lista, /<li>/g), 3);
  assert.ok(lista.indexOf("Terceira revisão") < lista.indexOf("Segunda revisão"));
  assert.ok(lista.indexOf("Segunda revisão") < lista.indexOf("Primeira versão"));
  assert.match(lista, /<time datetime="2026-12-03">03\/12\/2026<\/time>/);
});

test("o commit vira link seguro quando há endereço, e fica só texto quando não há", () => {
  const html = lerPagina(saida, "posts/publicado");
  assert.match(html, /<a href="https:\/\/exemplo\.test\/commit\/3{40}" rel="noopener" target="_blank"><code>3333333<\/code><\/a>/);
  assert.match(html, /<code>2222222<\/code>/);
  assert.doesNotMatch(html, /<a [^>]*><code>2222222<\/code>/);
});

test("post sem commit e sem histórico (rascunho novo) não mostra nada", () => {
  const html = lerPagina(saida, "posts/sem-comentarios");
  assert.doesNotMatch(html, /Última alteração/);
  assert.doesNotMatch(html, /class="historico"/);
});

test("sem repositório git o build segue normal e a área não aparece", () => {
  const html = lerPagina(saidaSemRepo, "posts/publicado");
  assert.doesNotMatch(html, /Última alteração/);
});

test("sem data/historico.json mostra só a 'Última alteração', sem a lista", () => {
  const html = lerPagina(saidaSemJson, "posts/publicado");
  assert.match(html, /Última alteração: <time datetime="2026-12-05">/);
  assert.doesNotMatch(html, /class="historico"/);
});
