// Testes de RENDERIZAÇÃO da revisão no texto: o botão "Modo de revisão", a lista de sugestões
// (todas, até as já aplicadas e descartadas) e os dados em JSON só existem no ambiente de
// desenvolvimento (`hugo server`). No build de produção (deploy) nada disso vai para o site.
// Ver docs/16-revisoes.md.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { criarSite, construir, definirServidorRevisao, lerPagina, limpar } from "../helpers/site-temporario.mjs";

const POST = "posts/com-revisao";
let dir, dev, prod, logDev;

before(() => {
  dir = criarSite();
  ({ saida: dev, log: logDev } = construir(dir, ["--environment", "development"]));
  prod = path.join(dir, "public-prod"); // o último --destination vale: o build sai aqui, não em public/
  construir(dir, ["--environment", "production", "--destination", prod]);
});
after(() => limpar(dir));

test("o build de desenvolvimento não emite avisos nem erros", () => {
  assert.doesNotMatch(logDev, /\bWARN\b|\bERROR\b/, logDev);
});

test("em desenvolvimento o post com revisoes.json tem o botão 'Modo de revisão'", () => {
  const html = lerPagina(dev, POST);
  assert.match(html, /<button[^>]*class="rev-botao"[^>]*aria-pressed="false"[^>]*>\s*Modo de revisão/);
});

test("a lista traz TODAS as sugestões, com a situação de cada uma", () => {
  const html = lerPagina(dev, POST);
  for (const id of ["s1", "s2", "s3", "s4", "s5", "s6", "s7"]) {
    assert.match(html, new RegExp(`<li class="rev-item"[^>]*data-id="${id}"`), id);
  }
  assert.match(html, /data-id="s5"[^>]*data-status="aplicada"/);
  assert.match(html, /data-id="s6"[^>]*data-status="descartada"/);
  assert.match(html, /data-id="s1"[^>]*data-status="aberta"/);
});

test("cada sugestão mostra o trecho, a sugestão, o tipo e o motivo", () => {
  const html = lerPagina(dev, POST);
  assert.match(html, /<del>Eu fui na loja<\/del>/);
  assert.match(html, /<ins>Eu fui à loja<\/ins>/);
  assert.match(html, /crase/);
  assert.match(html, /ir a \+ a loja/);
});

test("o painel conta as sugestões por situação", () => {
  const html = lerPagina(dev, POST);
  assert.match(html, /5 abertas/);
  assert.match(html, /1 aplicada/);
  assert.match(html, /1 descartada/);
});

test("os dados vão no HTML como JSON para o revisao.js marcar o texto", () => {
  const html = lerPagina(dev, POST);
  const m = html.match(/<script type="application\/json" id="revisao-dados">([\s\S]*?)<\/script>/);
  assert.ok(m, "faltou o <script> com os dados");
  const dados = JSON.parse(m[1]);
  assert.equal(dados.sugestoes.length, 7);
  assert.equal(dados.sugestoes[3].ocorrencia, 2);
  assert.match(html, /<script src="[^"]*revisao[^"]*\.js"/);
});

test("post sem revisoes.json não ganha botão, painel nem script", () => {
  const html = lerPagina(dev, "posts/publicado");
  assert.doesNotMatch(html, /rev-botao|revisao-dados|revisao-painel/);
});

test("em PRODUÇÃO (deploy) nada disso existe: nem botão, nem painel, nem dados, nem o JSON", () => {
  const html = lerPagina(prod, POST);
  assert.doesNotMatch(html, /rev-botao|revisao-dados|revisao-painel|rev-item/);
  assert.doesNotMatch(html, /revisao[^"]*\.js/);
  assert.ok(!fs.existsSync(path.join(prod, POST, "revisoes.json")));
  assert.ok(fs.existsSync(path.join(prod, POST, "index.html")));
});

test("o JSON da revisão não aparece em nenhum lugar do build de produção", () => {
  const achados = [];
  const andar = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const caminho = path.join(d, e.name);
      if (e.isDirectory()) andar(caminho);
      else if (e.name === "revisoes.json") achados.push(caminho);
    }
  };
  andar(prod);
  assert.deepEqual(achados, []);
});

test("status desconhecido no revisoes.json derruba o build, dizendo qual é e onde", () => {
  const d = criarSite((raiz) => {
    const arq = path.join(raiz, "content/posts/com-revisao/revisoes.json");
    const j = JSON.parse(fs.readFileSync(arq, "utf8"));
    j.sugestoes[0].status = "talvez";
    fs.writeFileSync(arq, JSON.stringify(j));
  });
  try {
    assert.throws(() => construir(d, ["--environment", "development"]), /talvez/);
  } finally {
    limpar(d);
  }
});

test("sugestão sem 'trecho' ou sem 'sugestao' derruba o build", () => {
  const d = criarSite((raiz) => {
    const arq = path.join(raiz, "content/posts/com-revisao/revisoes.json");
    const j = JSON.parse(fs.readFileSync(arq, "utf8"));
    delete j.sugestoes[1].sugestao;
    fs.writeFileSync(arq, JSON.stringify(j));
  });
  try {
    assert.throws(() => construir(d, ["--environment", "development"]), /s2/);
  } finally {
    limpar(d);
  }
});

test("o partial diz ao revisao.js onde está o servidor local e qual é a pasta do post", () => {
  const html = lerPagina(dev, POST);
  assert.match(html, /<div class="rev" id="revisao" data-servidor="http:\/\/127\.0\.0\.1:1314" data-post="com-revisao">/);
  assert.match(html, /<p class="rev-acoes" hidden>/);
});

test("[params.revisao] servidor no hugo.toml troca o endereço do servidor local", () => {
  const d = criarSite((raiz) => definirServidorRevisao(raiz, "http://127.0.0.1:1400"));
  try {
    const { saida } = construir(d, ["--environment", "development"]);
    assert.match(lerPagina(saida, POST), /data-servidor="http:\/\/127\.0\.0\.1:1400"/);
  } finally {
    limpar(d);
  }
});

test("o revisao-recarga.js entra SEM defer e antes do revisao.js (precisa rodar antes do livereload do Hugo)", () => {
  const html = lerPagina(dev, POST);
  const tags = html.match(/<script src="[^"]*"[^>]*>/g);
  const i = tags.findIndex((t) => /revisao-recarga/.test(t));
  const j = tags.findIndex((t) => /\/revisao[^-]*\.js/.test(t));
  assert.ok(i >= 0 && j > i, tags.join("\n"));
  assert.doesNotMatch(tags[i], /defer/);
});

test("a janela tem o filtro 'Trecho sumiu' (desligado de início)", () => {
  const html = lerPagina(dev, POST);
  assert.match(html, /<button[^>]*class="rev-filtro-extra rev-filtro-sumiu"[^>]*aria-pressed="false"[^>]*>Trecho sumiu<\/button>/);
});

test("a segunda leitura aparece na lista: comentário e sugestão original (só quando não é 'confirmada')", () => {
  const html = lerPagina(dev, POST);
  assert.match(html, /<p class="rev-conferencia"><strong>Segunda leitura \(ajustada\):<\/strong> Mantive a crase e tirei a vírgula\.<\/p>/);
  assert.match(html, /Sugestão original do primeiro agente: <ins>Eu fui, à loja<\/ins>/);
  assert.match(html, /Segunda leitura \(duvidosa\):<\/strong> Pode ser a voz do autor\./);
  const s3 = html.match(/<li class="rev-item"[^>]*data-id="s3"[\s\S]*?<\/li>/)[0];
  assert.doesNotMatch(s3, /rev-conferencia/); // confirmada não precisa de destaque
});
