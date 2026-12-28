// Testes de RENDERIZAÇÃO da revisão no texto: o botão "Modo de revisão", a lista de sugestões
// (todas, em qualquer situação) e os dados em JSON só existem no ambiente de
// desenvolvimento (`hugo server`). No build de produção (deploy) nada disso vai para o site.
// Ver docs/16-revisoes.md.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { criarSite, construir, lerPagina, limpar, RAIZ } from "../helpers/site-temporario.mjs";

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

test("a lista traz TODAS as sugestões (a situação de cada uma é calculada no navegador, pelo texto)", () => {
  const html = lerPagina(dev, POST);
  for (const id of ["s1", "s2", "s3", "s4", "s5", "s6", "s7"]) {
    assert.match(html, new RegExp(`<li class="rev-item"[^>]*data-id="${id}"`), id);
  }
  assert.doesNotMatch(html, /data-status=/); // o campo "status" do formato antigo é ignorado
});

test("cada sugestão mostra o trecho, a sugestão, o tipo e o motivo", () => {
  const html = lerPagina(dev, POST);
  assert.match(html, /<del>Eu fui na loja<\/del>/);
  assert.match(html, /<ins>Eu fui à loja<\/ins>/);
  assert.match(html, /crase/);
  assert.match(html, /ir a \+ a loja/);
});

test("o painel traz o filtro de estado (escolha única, 'Todas' marcada de início); a contagem fica por conta do revisao.js", () => {
  const html = lerPagina(dev, POST);
  for (const [estado, nome, marcado] of [["todas", "Todas", true], ["a-corrigir", "A corrigir", false], ["voce-corrigiu", "Você corrigiu", false], ["voce-reescreveu", "Você reescreveu", false], ["a-conferir", "A conferir", false]]) {
    assert.match(html, new RegExp(`<button[^>]*class="rev-filtro"[^>]*data-estado="${estado}"[^>]*aria-pressed="${marcado}"[^>]*>\\s*${nome}\\s*<span class="rev-n"></span>`));
  }
  assert.match(html, /<span class="rev-contagens"><\/span>/);
  assert.doesNotMatch(html, /data-situacao="(aberta|aceita|modificada)"[^>]*aria-pressed|Trecho sumiu|rev-acao|rev-servidor|data-servidor/);
});

test("o filtro de segunda leitura só existe quando alguma sugestão passou por ela, e destaca duvidosa e nova", () => {
  const html = lerPagina(dev, POST);
  for (const v of ["confirmada", "ajustada", "duvidosa", "nova"]) {
    assert.match(html, new RegExp(`<button[^>]*class="rev-filtro"[^>]*data-veredito="${v}"[^>]*aria-pressed="false"`), v);
  }
  assert.match(html, /data-veredito="duvidosa"[^>]*data-atencao="true"/);
  assert.match(html, /data-veredito="nova"[^>]*data-atencao="true"/);
  assert.doesNotMatch(html, /data-veredito="confirmada"[^>]*data-atencao/);
  const d = criarSite((raiz) => {
    const arq = path.join(raiz, "content/posts/com-revisao/revisoes.json");
    const j = JSON.parse(fs.readFileSync(arq, "utf8"));
    for (const s of j.sugestoes) delete s.conferencia;
    fs.writeFileSync(arq, JSON.stringify(j));
  });
  try {
    const { saida } = construir(d, ["--environment", "development"]);
    assert.doesNotMatch(lerPagina(saida, POST), /rev-filtros-ia|data-veredito="duvidosa"[^>]*aria-pressed/);
  } finally {
    limpar(d);
  }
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

test("não há mais servidor local nem script de recarga: só o revisao.js, com defer", () => {
  const html = lerPagina(dev, POST);
  assert.doesNotMatch(html, /revisao-recarga/);
  assert.match(html, /<script src="[^"]*revisao[^"]*\.js"[^>]*defer/);
});

test("um revisoes.json do formato antigo (com 'status' e 'atualizada_em') continua valendo: os campos são ignorados", () => {
  const d = criarSite((raiz) => {
    const arq = path.join(raiz, "content/posts/com-revisao/revisoes.json");
    const j = JSON.parse(fs.readFileSync(arq, "utf8"));
    j.sugestoes[0].status = "talvez";
    j.sugestoes[0].atualizada_em = "2026-11-03T10:00:00-03:00";
    fs.writeFileSync(arq, JSON.stringify(j));
  });
  try {
    assert.doesNotThrow(() => construir(d, ["--environment", "development"]));
  } finally {
    limpar(d);
  }
});

const itemDe = (html, id) => html.match(new RegExp(`<li class="rev-item"[^>]*data-id="${id}"[\\s\\S]*?</li>`))[0];

test("a segunda leitura aparece como um selinho na linha de cima e o comentário completo fica em 'Detalhes'", () => {
  const html = lerPagina(dev, POST);
  const s1 = itemDe(html, "s1");
  assert.match(s1, /<span class="rev-chip" data-veredito="ajustada"[^>]*>2ª leitura: ajustada<\/span>/);
  const detalhes = s1.match(/<details class="rev-detalhes">[\s\S]*?<\/details>/)[0];
  assert.match(detalhes, /<summary>Detalhes<\/summary>/);
  assert.match(detalhes, /<p class="rev-conferencia"><strong>Segunda leitura \(ajustada\):<\/strong> Mantive a crase e tirei a vírgula\./);
  assert.match(detalhes, /Sugestão original do primeiro agente: <ins>Eu fui, à loja<\/ins>/);
  assert.match(itemDe(html, "s2"), /data-veredito="duvidosa"/);
  assert.match(itemDe(html, "s2"), /Segunda leitura \(duvidosa\):<\/strong> Pode ser a voz do autor\./);
});

test("a confirmação (segunda leitura 'confirmada') também aparece, só que discreta, e quem não passou por segunda leitura não ganha selinho", () => {
  const html = lerPagina(dev, POST);
  assert.match(itemDe(html, "s3"), /<span class="rev-chip" data-veredito="confirmada"[^>]*>(?:<svg[\s\S]*?<\/svg>)?2ª leitura: confirmada<\/span>/);
  assert.match(itemDe(html, "s3"), /<p class="rev-conferencia"><strong>Segunda leitura \(confirmada\)/);
  assert.doesNotMatch(itemDe(html, "s4"), /rev-chip|rev-conferencia/);
});

test("o motivo fica à vista; o resto (comentários, datas, avaliação) fica recolhido em 'Detalhes'", () => {
  const s1 = itemDe(lerPagina(dev, POST), "s1");
  const fora = s1.replace(/<details[\s\S]*?<\/details>/, "");
  assert.match(fora, /<p class="rev-motivo">ir a (?:\+|&#43;) a loja<\/p>/); // o Hugo escreve o + como &#43;
  assert.doesNotMatch(fora, /rev-conferencia|rev-datas|rev-aviso/);
  const detalhes = s1.match(/<details[\s\S]*?<\/details>/)[0];
  assert.match(detalhes, /rev-aviso/);
  assert.match(detalhes, /criada em 02\/11\/2026/);
  assert.doesNotMatch(detalhes, /<details[^>]*\sopen/); // começa fechado
});

test("cada sugestão tem um botão (ícone) de copiar o texto incorreto, com nome acessível", () => {
  const html = lerPagina(dev, POST);
  for (const id of ["s1", "s2", "s7"]) {
    const item = html.match(new RegExp(`<li class="rev-item"[^>]*data-id="${id}"[\\s\\S]*?</li>`))[0];
    assert.match(item, /<button[^>]*class="rev-copiar"[^>]*aria-label="Copiar o texto incorreto"[^>]*>\s*<svg/, id);
  }
});

test("o painel da revisão tem um botão de minimizar (sem desligar o modo) além do de fechar", () => {
  const html = lerPagina(dev, POST);
  assert.match(html, /<button[^>]*class="rev-minimizar"[^>]*aria-label="Minimizar a janela"[^>]*aria-expanded="true"/);
  assert.match(html, /<button[^>]*class="rev-fechar"/);
  assert.match(html, /<div class="rev-corpo">[\s\S]*rev-filtros[\s\S]*rev-lista[\s\S]*<\/div>/); // o que some ao minimizar
});

test("a conclusão da skill para uma sugestão modificada aparece na lista", () => {
  const html = lerPagina(dev, POST);
  const s7 = html.match(/<li class="rev-item"[^>]*data-id="s7"[\s\S]*?<\/li>/)[0];
  assert.match(s7, /<span class="rev-chip" data-conclusao="pendente"[^>]*>(?:<svg[\s\S]*?<\/svg>)?avaliação: pendente<\/span>/);
  assert.match(s7.match(/<details[\s\S]*?<\/details>/)[0], /<p class="rev-conclusao"[^>]*><strong>Avaliação \(pendente\):<\/strong> Ainda falta a crase\./);
  const s1 = html.match(/<li class="rev-item"[^>]*data-id="s1"[\s\S]*?<\/li>/)[0];
  assert.doesNotMatch(s1, /rev-conclusao/);
});

// ---- painel de revisões na lista de posts (/posts/) ----
const resumoDe = (html, pasta) => html.match(new RegExp(`<li class="rev-post"[^>]*data-pasta="${pasta}"[\\s\\S]*?</li>`))?.[0];

test("o menu administrativo (dev) tem o painel com a contagem de cada post que tem revisoes.json", () => {
  const html = lerPagina(dev, "posts");
  assert.match(html, /<aside id="admin-flutuante" class="controles admin"/); // reaproveita a barra de controles: ganha o visual de cada estilo
  assert.match(html, /<button[^>]*class="admin-botao"[^>]*aria-pressed="false"[^>]*aria-controls="revisao-lista-painel"[^>]*aria-label="Revisões dos posts"/);
  assert.match(html, /<span class="admin-contagem"[^>]*>5<\/span>/);
  const li = resumoDe(html, "com-revisao");
  assert.ok(li, "faltou o post com revisão");
  assert.match(li, /href="\/posts\/com-revisao\/"/);
  assert.match(li, /data-a-corrigir="5"/); // s1-s4 abertas + s7 (modificada com conclusão "pendente")
  assert.match(li, /5 a corrigir/);
  assert.match(li, /2 resolvidas/); // s5 aceita + s6 (modificada "resolvida")
  assert.match(li, /avaliado em 03\/11\/2026/);
  assert.doesNotMatch(html, /data-pasta="publicado"/); // post sem revisoes.json fica de fora
  assert.match(html, /5 a corrigir em 1 post/);
});

test("sugestão sem 'situacao' (ainda não avaliada pela skill) conta como 'sem avaliação', e modificada sem conclusão como 'a conferir'", () => {
  const d = criarSite((raiz) => {
    const arq = path.join(raiz, "content/posts/com-revisao/revisoes.json");
    const j = JSON.parse(fs.readFileSync(arq, "utf8"));
    delete j.sugestoes[0].situacao; // s1
    delete j.sugestoes[6].conclusao; // s7: modificada sem conclusão
    fs.writeFileSync(arq, JSON.stringify(j));
  });
  try {
    const { saida } = construir(d, ["--environment", "development"]);
    const li = resumoDe(lerPagina(saida, "posts"), "com-revisao");
    assert.match(li, /3 a corrigir/);
    assert.match(li, /1 sem avaliação/);
    assert.match(li, /1 a conferir/);
  } finally {
    limpar(d);
  }
});

test("o menu administrativo está em TODAS as páginas (home, lista, post), não só na lista de posts", () => {
  for (const pagina of ["", "posts", "posts/publicado", POST]) {
    const html = fs.readFileSync(path.join(dev, pagina, "index.html"), "utf8");
    assert.match(html, /id="admin-flutuante"/, `faltou em /${pagina}`);
    assert.match(html, /id="revisao-lista-painel"/, `faltou o painel em /${pagina}`);
  }
});

test("em PRODUÇÃO não há menu administrativo nem painel de revisões, em página nenhuma", () => {
  for (const pagina of ["", "posts", POST]) {
    const html = fs.readFileSync(path.join(prod, pagina, "index.html"), "utf8");
    assert.doesNotMatch(html, /admin-flutuante|admin-botao|revisao-lista|rev-post|Revisões dos posts/, `/${pagina}`);
  }
});

test("os botões da revisão e do menu administrativo usam classes que os estilos já tratam (relevo no retrô, pixel no natal, cantos no terminal)", () => {
  const css = fs.readdirSync(path.join(dev, "css")).filter((f) => f.endsWith(".css")).map((f) => fs.readFileSync(path.join(dev, "css", f), "utf8")).join("\n");
  for (const estilo of ["terminal", "retro", "natal"]) {
    for (const classe of ["admin-botao", "rev-minimizar", "rev-copiar", "rev-fechar"]) {
      assert.match(css, new RegExp(`\\[data-style=["']?${estilo}["']?\\] \\.${classe}`), `${estilo} não estiliza .${classe}`);
    }
  }
});

test("sem nenhum revisoes.json não há menu administrativo", () => {
  const d = criarSite((raiz) => fs.rmSync(path.join(raiz, "content/posts/com-revisao/revisoes.json")));
  try {
    const { saida } = construir(d, ["--environment", "development"]);
    assert.doesNotMatch(lerPagina(saida, "posts"), /admin-flutuante|revisao-lista/);
  } finally {
    limpar(d);
  }
});

test("os selinhos de confirmação e avaliação ganham ícone: check (confirmada, resolvida) e relógio (pendente)", () => {
  const html = lerPagina(dev, POST);
  assert.match(itemDe(html, "s3"), /data-veredito="confirmada"[^>]*>\s*<svg class="rev-chip-icone rev-icone-check"[\s\S]*?<\/svg>\s*2ª leitura: confirmada/);
  assert.match(itemDe(html, "s6"), /data-conclusao="resolvida"[^>]*>\s*<svg class="rev-chip-icone rev-icone-check"/);
  assert.match(itemDe(html, "s7"), /data-conclusao="pendente"[^>]*>\s*<svg class="rev-chip-icone rev-icone-pendente"/);
  assert.doesNotMatch(itemDe(html, "s2"), /rev-chip-icone/); // duvidosa: sem ícone, só a cor de destaque
});

test("a cor de 'ok' (verde) existe nos 4 arquivos de estilo, em claro e escuro", () => {
  for (const arq of ["main", "terminal", "retro", "natal"]) {
    const css = fs.readFileSync(path.join(RAIZ, "themes/lume/assets/css", `${arq}.css`), "utf8");
    assert.equal((css.match(/--ok:/g) ?? []).length, 3, `${arq}.css: claro, escuro (media) e escuro (data-theme)`);
  }
});
