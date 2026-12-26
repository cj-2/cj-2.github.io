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
import { textoComMapa, localizarTrecho, situacaoDaSugestao } from "../../themes/lume/assets/js/logica.js";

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

test("situacaoDaSugestao: aberta com trecho no texto é 'marcada'; sem o trecho é 'sem-lugar'", () => {
  assert.equal(situacaoDaSugestao({ status: "aberta" }, true), "marcada");
  assert.equal(situacaoDaSugestao({ status: "aberta" }, false), "sem-lugar");
});

test("situacaoDaSugestao: aplicada e descartada ficam como estão, ache-se o trecho ou não", () => {
  assert.equal(situacaoDaSugestao({ status: "aplicada" }, true), "aplicada");
  assert.equal(situacaoDaSugestao({ status: "descartada" }, false), "descartada");
});

test("situacaoDaSugestao: sem status ou com status desconhecido conta como aberta", () => {
  assert.equal(situacaoDaSugestao({}, true), "marcada");
  assert.equal(situacaoDaSugestao({ status: "talvez" }, false), "sem-lugar");
});

// ---- Contagem das sugestões por status (resumo da janela de revisão) ----
import { contagemPorStatus, rotuloDaContagem } from "../../themes/lume/assets/js/logica.js";

test("contagemPorStatus conta cada status (sem status vale aberta; desconhecido também)", () => {
  const sugestoes = [{ status: "aberta" }, {}, { status: "aplicada" }, { status: "descartada" }, { status: "descartada" }, { status: "talvez" }];
  assert.deepEqual(contagemPorStatus(sugestoes), { aberta: 3, aplicada: 1, descartada: 2 });
});

test("contagemPorStatus sem sugestões zera tudo", () => {
  assert.deepEqual(contagemPorStatus([]), { aberta: 0, aplicada: 0, descartada: 0 });
});

test("rotuloDaContagem põe no singular só quando é 1", () => {
  assert.equal(rotuloDaContagem("aberta", 1), "1 aberta");
  assert.equal(rotuloDaContagem("aberta", 0), "0 abertas");
  assert.equal(rotuloDaContagem("aplicada", 2), "2 aplicadas");
  assert.equal(rotuloDaContagem("descartada", 1), "1 descartada");
});

// ---- Não recarregar a página por causa da nossa própria gravação (hugo server + livereload) ----
import { deveIgnorarRecarga } from "../../themes/lume/assets/js/logica.js";

const RECARGA = JSON.stringify({ command: "reload", path: "/posts/x/", liveCSS: true });

test("deveIgnorarRecarga: dentro da janela de silêncio o aviso de 'reload' é ignorado", () => {
  assert.equal(deveIgnorarRecarga(1000, 4000, RECARGA), true);
});

test("deveIgnorarRecarga: passada a janela, o reload vale (o autor editou o texto, por exemplo)", () => {
  assert.equal(deveIgnorarRecarga(4000, 4000, RECARGA), false);
  assert.equal(deveIgnorarRecarga(9000, 4000, RECARGA), false);
});

test("deveIgnorarRecarga: só 'reload' é ignorado; o aperto de mão e outras mensagens passam", () => {
  const hello = JSON.stringify({ command: "hello", protocols: ["http://livereload.com/protocols/official-7"] });
  assert.equal(deveIgnorarRecarga(1000, 4000, hello), false);
  assert.equal(deveIgnorarRecarga(1000, 4000, "isto não é json"), false);
  assert.equal(deveIgnorarRecarga(1000, 4000, undefined), false);
  assert.equal(deveIgnorarRecarga(1000, 4000, JSON.stringify({ command: "alert", message: "oi" })), false);
});

// ---- Filtros da janela de revisão (status e tipo) ----
import { passaNoFiltro, tiposDasSugestoes, TODOS_OS_STATUS } from "../../themes/lume/assets/js/logica.js";

const FILTRO_LIVRE = { status: ["aberta", "aplicada", "descartada"], tipo: "todos" };

test("passaNoFiltro: sem restrição tudo passa, até sugestão sem status ou com status estranho", () => {
  assert.equal(passaNoFiltro({ status: "aplicada", tipo: "crase" }, FILTRO_LIVRE), true);
  assert.equal(passaNoFiltro({}, FILTRO_LIVRE), true);
  assert.equal(passaNoFiltro({ status: "talvez" }, FILTRO_LIVRE), true);
});

test("passaNoFiltro: o status filtra (sem status conta como aberta)", () => {
  const so = { status: ["aberta"], tipo: "todos" };
  assert.equal(passaNoFiltro({ status: "aberta" }, so), true);
  assert.equal(passaNoFiltro({}, so), true);
  assert.equal(passaNoFiltro({ status: "aplicada" }, so), false);
  assert.equal(passaNoFiltro({ status: "descartada" }, { status: ["aplicada", "descartada"], tipo: "todos" }), true);
});

test("passaNoFiltro: nenhum status marcado esconde tudo", () => {
  assert.equal(passaNoFiltro({ status: "aberta" }, { status: [], tipo: "todos" }), false);
});

test("passaNoFiltro: o tipo filtra, e 'sem-tipo' pega quem não tem tipo", () => {
  assert.equal(passaNoFiltro({ tipo: "crase" }, { ...FILTRO_LIVRE, tipo: "crase" }), true);
  assert.equal(passaNoFiltro({ tipo: "pontuação" }, { ...FILTRO_LIVRE, tipo: "crase" }), false);
  assert.equal(passaNoFiltro({}, { ...FILTRO_LIVRE, tipo: "crase" }), false);
  assert.equal(passaNoFiltro({}, { ...FILTRO_LIVRE, tipo: "sem-tipo" }), true);
  assert.equal(passaNoFiltro({ tipo: "" }, { ...FILTRO_LIVRE, tipo: "sem-tipo" }), true);
  assert.equal(passaNoFiltro({ tipo: "crase" }, { ...FILTRO_LIVRE, tipo: "sem-tipo" }), false);
});

test("passaNoFiltro: status e tipo valem juntos", () => {
  const f = { status: ["aberta"], tipo: "crase" };
  assert.equal(passaNoFiltro({ status: "aberta", tipo: "crase" }, f), true);
  assert.equal(passaNoFiltro({ status: "aplicada", tipo: "crase" }, f), false);
  assert.equal(passaNoFiltro({ status: "aberta", tipo: "outro" }, f), false);
});

test("tiposDasSugestoes lista cada tipo uma vez, em ordem alfabética (acentos respeitados)", () => {
  const s = [{ tipo: "pontuação" }, { tipo: "acentuação" }, { tipo: "crase" }, { tipo: "crase" }, {}, { tipo: "" }];
  assert.deepEqual(tiposDasSugestoes(s), ["acentuação", "crase", "pontuação"]);
});

test("TODOS_OS_STATUS é a lista dos três status, na ordem da tela", () => {
  assert.deepEqual(TODOS_OS_STATUS, ["aberta", "aplicada", "descartada"]);
});

// ---- "Parece já corrigida" e o filtro "Trecho sumiu" ----
test("situacaoDaSugestao: aberta sem o trecho, mas com o texto da sugestão no artigo, 'parece-corrigida'", () => {
  assert.equal(situacaoDaSugestao({ status: "aberta" }, false, true), "parece-corrigida");
  assert.equal(situacaoDaSugestao({ status: "aberta" }, false, false), "sem-lugar");
  assert.equal(situacaoDaSugestao({}, false, true), "parece-corrigida");
});

test("situacaoDaSugestao: se o trecho ainda está no texto, o texto da sugestão não importa", () => {
  assert.equal(situacaoDaSugestao({ status: "aberta" }, true, true), "marcada");
});

test("situacaoDaSugestao: aplicada e descartada seguem como estão, mesmo com o texto da sugestão presente", () => {
  assert.equal(situacaoDaSugestao({ status: "aplicada" }, false, true), "aplicada");
  assert.equal(situacaoDaSugestao({ status: "descartada" }, false, true), "descartada");
});

test("passaNoFiltro: 'sumiu' deixa só as abertas sem lugar no texto (sem lugar ou parece corrigida)", () => {
  const f = { ...FILTRO_LIVRE, sumiu: true };
  assert.equal(passaNoFiltro({ status: "aberta" }, f, "sem-lugar"), true);
  assert.equal(passaNoFiltro({ status: "aberta" }, f, "parece-corrigida"), true);
  assert.equal(passaNoFiltro({ status: "aberta" }, f, "marcada"), false);
  assert.equal(passaNoFiltro({ status: "aplicada" }, f, "aplicada"), false);
});

test("passaNoFiltro: sem 'sumiu' a situação não importa, e 'sumiu' junto com tipo e status vale tudo junto", () => {
  assert.equal(passaNoFiltro({ status: "aberta" }, FILTRO_LIVRE, "marcada"), true);
  const f = { status: ["aberta"], tipo: "crase", sumiu: true };
  assert.equal(passaNoFiltro({ status: "aberta", tipo: "crase" }, f, "sem-lugar"), true);
  assert.equal(passaNoFiltro({ status: "aberta", tipo: "outro" }, f, "sem-lugar"), false);
});
