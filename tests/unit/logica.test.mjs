// Testes da lógica pura do tema (sem navegador e sem DOM).
// Rodar: npm --prefix tests run unit   (ou, dentro de tests/:  npm run unit)
// O módulo testado é o mesmo que o site usa: themes/lume/assets/js/logica.js
import test from "node:test";
import assert from "node:assert/strict";
import {
  ESTILOS,
  LARGURAS,
  proximoDaLista,
  permiteMensagem,
  limitarGnomoY,
  escolherSemRepetir,
  posicaoNaFaixa,
  estilosAtivos,
} from "../../themes/lume/assets/js/logica.js";

test("ESTILOS é só o vocabulário do tema; o ciclo de verdade segue a ordem de escolha (sazonal, normal, demais)", () => {
  assert.deepEqual([...ESTILOS].sort(), ["natal", "normal", "retro", "terminal"]);
  const ordem = ["natal", "normal", "terminal", "retro"]; // o que o head.html entrega na época do natal
  assert.equal(proximoDaLista(ordem, "natal"), "normal");
  assert.equal(proximoDaLista(ordem, "normal"), "terminal");
  assert.equal(proximoDaLista(ordem, "terminal"), "retro");
  assert.equal(proximoDaLista(ordem, "retro"), "natal"); // volta ao começo
});

test("um valor desconhecido cai no primeiro item da lista", () => {
  assert.equal(proximoDaLista(["natal", "normal"], "xyz"), "natal");
});

test("a mensagem sempre aparece no primeiro clique, mesmo logo que a página abre", () => {
  // Bug real: o marcador começava em 0 e performance.now() conta desde a abertura da página.
  assert.equal(permiteMensagem(100, -Infinity, 2000), true);
});

test("cliques dentro do intervalo não trocam a mensagem; depois dele, trocam", () => {
  assert.equal(permiteMensagem(5000, 4000, 2000), false);
  assert.equal(permiteMensagem(5999, 4000, 2000), false);
  assert.equal(permiteMensagem(6000, 4000, 2000), true); // exatamente no limite já vale
  assert.equal(permiteMensagem(9000, 4000, 2000), true);
});

test("o gnomo acompanha o meio da tela", () => {
  assert.equal(limitarGnomoY({ topoJanela: 0, alturaJanela: 2000, alturaTela: 800 }), 400);
  // página rolada: o topo da janela subiu 1000px, então o gnomo desce 1000px na janela
  assert.equal(limitarGnomoY({ topoJanela: -1000, alturaJanela: 3000, alturaTela: 800 }), 1400);
});

test("o gnomo nunca sai da janela: mínimo de 80px", () => {
  assert.equal(limitarGnomoY({ topoJanela: 600, alturaJanela: 2000, alturaTela: 800 }), 80);
});

test("o gnomo respeita o fim da janela (altura - 110px)", () => {
  assert.equal(limitarGnomoY({ topoJanela: -5000, alturaJanela: 2000, alturaTela: 800 }), 1890);
});

test("janela muito curta: o gnomo fica no mínimo, sem valores negativos", () => {
  assert.equal(limitarGnomoY({ topoJanela: 0, alturaJanela: 150, alturaTela: 800 }), 80);
});

test("escolherSemRepetir nunca devolve a última opção quando há outras", () => {
  const opcoes = ["a", "b", "c"];
  for (const sorteio of [0, 0.34, 0.5, 0.67, 0.999]) {
    assert.notEqual(escolherSemRepetir(opcoes, "b", sorteio), "b");
  }
});

test("escolherSemRepetir com uma opção só devolve essa opção (não quebra)", () => {
  assert.equal(escolherSemRepetir(["única"], "única", 0.5), "única");
});

test("os presentes nascem em faixas separadas, em ordem, sem se sobrepor", () => {
  const qtd = 4;
  const [x0, x1] = [0.03, 0.3];
  const largura = (x1 - x0) / qtd;
  for (const sorteio of [0, 0.5, 1]) {
    let anterior = -Infinity;
    for (let i = 0; i < qtd; i++) {
      const x = posicaoNaFaixa(i, qtd, x0, x1, sorteio);
      assert.ok(x >= x0 + i * largura && x <= x0 + (i + 1) * largura, `faixa ${i} fora dos limites: ${x}`);
      assert.ok(x > anterior, "as faixas precisam estar em ordem crescente");
      anterior = x;
    }
  }
});

test("estilosAtivos: mantém a ordem recebida (quem ordena é o config-estilos.html: sazonal, padrão, demais)", () => {
  assert.deepEqual(estilosAtivos(ESTILOS, ["retro", "natal"]), ["retro", "natal"]);
  assert.deepEqual(estilosAtivos(ESTILOS, ["natal", "normal", "terminal", "retro"]), ["natal", "normal", "terminal", "retro"]);
});

test("estilosAtivos: ignora nomes desconhecidos e, sem nenhum válido, não deixa o ciclo vazio", () => {
  assert.deepEqual(estilosAtivos(ESTILOS, ["terminal", "inexistente"]), ["terminal"]);
  assert.deepEqual(estilosAtivos(ESTILOS, []), ESTILOS);
  assert.deepEqual(estilosAtivos(ESTILOS, undefined), ESTILOS);
});

// ---------- Visualizador de imagens (lightbox) ----------
import { indiceVizinho } from "../../themes/lume/assets/js/logica.js";

test("indiceVizinho: avança e volta pela galeria dando a volta nas pontas", () => {
  assert.equal(indiceVizinho(3, 0, 1), 1);
  assert.equal(indiceVizinho(3, 2, 1), 0); // depois da última, a primeira
  assert.equal(indiceVizinho(3, 0, -1), 2); // antes da primeira, a última
  assert.equal(indiceVizinho(3, 1, -1), 0);
});

test("indiceVizinho: com uma imagem só (ou nenhuma) fica no lugar", () => {
  assert.equal(indiceVizinho(1, 0, 1), 0);
  assert.equal(indiceVizinho(1, 0, -1), 0);
  assert.equal(indiceVizinho(0, 0, 1), 0);
});

// ---------- Carrossel ----------
import { indiceVisivel, limitarIndice } from "../../themes/lume/assets/js/logica.js";

test("indiceVisivel: o slide que ocupa a maior parte da faixa, pela posição da rolagem", () => {
  assert.equal(indiceVisivel(0, 400, 4), 0);
  assert.equal(indiceVisivel(150, 400, 4), 0); // menos da metade do caminho
  assert.equal(indiceVisivel(210, 400, 4), 1); // passou da metade
  assert.equal(indiceVisivel(1200, 400, 4), 3);
});

test("indiceVisivel: nunca sai da lista (rolagem elástica, largura zero)", () => {
  assert.equal(indiceVisivel(-30, 400, 4), 0);
  assert.equal(indiceVisivel(5000, 400, 4), 3);
  assert.equal(indiceVisivel(300, 0, 4), 0); // faixa escondida: largura 0 não pode dar NaN
  assert.equal(indiceVisivel(300, 400, 0), 0);
});

test("limitarIndice: trava nas pontas, sem dar a volta (setas ficam desabilitadas)", () => {
  assert.equal(limitarIndice(4, 2), 2);
  assert.equal(limitarIndice(4, -1), 0);
  assert.equal(limitarIndice(4, 4), 3);
  assert.equal(limitarIndice(0, 2), 0);
});

// ---- Revisão no texto (revisao.js): achar o trecho no texto da página e classificar a sugestão ----
import { textoComMapa, localizarTrecho } from "../../themes/lume/assets/js/logica.js";

test("textoComMapa junta sequências de espaço e lembra a posição original de cada letra", () => {
  const { texto, mapa } = textoComMapa("a  b\n\tc");
  assert.equal(texto, "a b c");
  assert.deepEqual(mapa, [0, 1, 3, 4, 6]);
});

test("localizarTrecho devolve início e fim (exclusivo) no texto ORIGINAL", () => {
  assert.deepEqual(localizarTrecho("Eu fui na loja ontem.", "na loja"), { inicio: 7, fim: 14 });
});

test("localizarTrecho ignora diferença de espaço e quebra de linha", () => {
  const texto = "Eu fui\n  na   loja ontem.";
  const r = localizarTrecho(texto, "fui na loja");
  assert.equal(texto.slice(r.inicio, r.fim), "fui\n  na   loja");
});

test("localizarTrecho acha a n-ésima ocorrência e devolve null se ela não existe", () => {
  const texto = "ana e ana e ana";
  assert.equal(localizarTrecho(texto, "ana", 2).inicio, 6);
  assert.equal(localizarTrecho(texto, "ana", 3).inicio, 12);
  assert.equal(localizarTrecho(texto, "ana", 4), null);
});

test("localizarTrecho: trecho que não está no texto, vazio ou só espaços dá null", () => {
  assert.equal(localizarTrecho("um texto", "outro"), null);
  assert.equal(localizarTrecho("um texto", ""), null);
  assert.equal(localizarTrecho("um texto", "   "), null);
});

test("localizarTrecho diferencia maiúsculas e acentos (é o trecho exato que o autor escreveu)", () => {
  assert.equal(localizarTrecho("Voce sabe", "você"), null);
  assert.equal(localizarTrecho("Voce sabe", "voce"), null);
});

// ---- Situação de cada sugestão: vem do TEXTO, não de um campo gravado ----
import { situacaoDaSugestao, estadoDaSugestao, ESTADOS, contagemPorEstado, resumoDosEstados, VEREDITOS, contagemPorVeredito, passaNoFiltro, tiposDasSugestoes } from "../../themes/lume/assets/js/logica.js";

test("situacaoDaSugestao: trecho ainda no texto é 'aberta'", () => {
  assert.equal(situacaoDaSugestao(true, false), "aberta");
  assert.equal(situacaoDaSugestao(true, true), "aberta"); // o trecho manda: o texto da sugestão pode existir em outro lugar
});

test("situacaoDaSugestao: trecho sumiu e o texto da sugestão apareceu é 'aceita'", () => {
  assert.equal(situacaoDaSugestao(false, true), "aceita");
});

test("situacaoDaSugestao: trecho sumiu e nada da sugestão apareceu é 'modificada' (o autor mudou para outra coisa)", () => {
  assert.equal(situacaoDaSugestao(false, false), "modificada");
});

// ---- Estado: quem agiu e como ficou (é o que a janela filtra) ----
test("ESTADOS lista os quatro, na ordem da tela", () => {
  assert.deepEqual(ESTADOS, ["a-corrigir", "voce-corrigiu", "voce-reescreveu", "a-conferir"]);
});

test("estadoDaSugestao: aberta e modificada 'pendente' são 'a-corrigir'", () => {
  assert.equal(estadoDaSugestao("aberta"), "a-corrigir");
  assert.equal(estadoDaSugestao("modificada", "pendente"), "a-corrigir");
});

test("estadoDaSugestao: aceita é 'voce-corrigiu' (como sugerido) e modificada 'resolvida' é 'voce-reescreveu'", () => {
  assert.equal(estadoDaSugestao("aceita"), "voce-corrigiu");
  assert.equal(estadoDaSugestao("modificada", "resolvida"), "voce-reescreveu");
});

test("estadoDaSugestao: modificada sem conclusão da skill é 'a-conferir'; conclusão só vale para modificada", () => {
  assert.equal(estadoDaSugestao("modificada"), "a-conferir");
  assert.equal(estadoDaSugestao("modificada", "talvez"), "a-conferir");
  assert.equal(estadoDaSugestao("aberta", "resolvida"), "a-corrigir");
  assert.equal(estadoDaSugestao("aceita", "pendente"), "voce-corrigiu");
});

test("contagemPorEstado conta cada estado", () => {
  assert.deepEqual(contagemPorEstado(["a-corrigir", "voce-corrigiu", "a-corrigir", "a-conferir"]), { "a-corrigir": 2, "voce-corrigiu": 1, "voce-reescreveu": 0, "a-conferir": 1 });
  assert.deepEqual(contagemPorEstado([]), { "a-corrigir": 0, "voce-corrigiu": 0, "voce-reescreveu": 0, "a-conferir": 0 });
});

test("resumoDosEstados: só o que tem alguma sugestão, com o pendente entre parênteses", () => {
  assert.equal(resumoDosEstados({ "a-corrigir": 5, "voce-corrigiu": 1, "voce-reescreveu": 1, "a-conferir": 0 }, 1), "5 a corrigir (1 pendente) · 1 você corrigiu · 1 você reescreveu");
  assert.equal(resumoDosEstados({ "a-corrigir": 2, "voce-corrigiu": 0, "voce-reescreveu": 0, "a-conferir": 3 }, 0), "2 a corrigir · 3 a conferir");
  assert.equal(resumoDosEstados({ "a-corrigir": 0, "voce-corrigiu": 0, "voce-reescreveu": 0, "a-conferir": 0 }, 0), "nenhuma sugestão");
});

test("contagemPorVeredito conta a segunda leitura de cada sugestão (quem não passou por ela fica de fora)", () => {
  assert.deepEqual(VEREDITOS, ["confirmada", "ajustada", "duvidosa", "nova"]);
  const s = [{ conferencia: { veredito: "ajustada" } }, { conferencia: { veredito: "ajustada" } }, { conferencia: { veredito: "nova" } }, {}];
  assert.deepEqual(contagemPorVeredito(s), { confirmada: 0, ajustada: 2, duvidosa: 0, nova: 1 });
});

// ---- Filtros da janela (estado, segunda leitura e tipo) ----
const LIVRE = { estado: "todas", veredito: "todos", tipo: "todos" };

test("passaNoFiltro: o estado filtra ('todas' deixa passar tudo)", () => {
  assert.equal(passaNoFiltro({}, LIVRE, "voce-corrigiu"), true);
  assert.equal(passaNoFiltro({}, { ...LIVRE, estado: "a-corrigir" }, "a-corrigir"), true);
  assert.equal(passaNoFiltro({}, { ...LIVRE, estado: "a-corrigir" }, "voce-corrigiu"), false);
});

test("passaNoFiltro: a segunda leitura filtra e quem não passou por ela some quando há veredito escolhido", () => {
  const f = { ...LIVRE, veredito: "duvidosa" };
  assert.equal(passaNoFiltro({ conferencia: { veredito: "duvidosa" } }, f, "a-corrigir"), true);
  assert.equal(passaNoFiltro({ conferencia: { veredito: "nova" } }, f, "a-corrigir"), false);
  assert.equal(passaNoFiltro({}, f, "a-corrigir"), false);
});

test("passaNoFiltro: o tipo filtra, e 'sem-tipo' pega quem não tem tipo", () => {
  assert.equal(passaNoFiltro({ tipo: "crase" }, { ...LIVRE, tipo: "crase" }, "a-corrigir"), true);
  assert.equal(passaNoFiltro({ tipo: "pontuação" }, { ...LIVRE, tipo: "crase" }, "a-corrigir"), false);
  assert.equal(passaNoFiltro({}, { ...LIVRE, tipo: "crase" }, "a-corrigir"), false);
  assert.equal(passaNoFiltro({}, { ...LIVRE, tipo: "sem-tipo" }, "a-corrigir"), true);
  assert.equal(passaNoFiltro({ tipo: "" }, { ...LIVRE, tipo: "sem-tipo" }, "a-corrigir"), true);
  assert.equal(passaNoFiltro({ tipo: "crase" }, { ...LIVRE, tipo: "sem-tipo" }, "a-corrigir"), false);
});

test("passaNoFiltro: estado, segunda leitura e tipo valem juntos", () => {
  const f = { estado: "a-corrigir", veredito: "ajustada", tipo: "crase" };
  const s = { tipo: "crase", conferencia: { veredito: "ajustada" } };
  assert.equal(passaNoFiltro(s, f, "a-corrigir"), true);
  assert.equal(passaNoFiltro(s, f, "voce-corrigiu"), false);
  assert.equal(passaNoFiltro({ ...s, tipo: "outro" }, f, "a-corrigir"), false);
});

test("tiposDasSugestoes lista cada tipo uma vez, em ordem alfabética (acentos respeitados)", () => {
  const s = [{ tipo: "pontuação" }, { tipo: "acentuação" }, { tipo: "crase" }, { tipo: "crase" }, {}, { tipo: "" }];
  assert.deepEqual(tiposDasSugestoes(s), ["acentuação", "crase", "pontuação"]);
});
