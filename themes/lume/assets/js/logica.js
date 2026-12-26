// Lógica PURA do tema: funções que só recebem valores e devolvem valores, sem tocar no DOM,
// no localStorage nem no relógio. É por isso que dá para testá-las rápido, só com o Node
// (tests/unit/logica.test.mjs). O tema.js importa daqui e cuida de ligar tudo à tela.
// O Hugo (js.Build) resolve o `import` e junta tudo em um arquivo só.

export const ESTILOS = ["natal", "terminal", "normal", "retro"];
export const LARGURAS = ["narrow", "default", "full"];

/**
 * Estilos que o botão e o seletor percorrem, NA ORDEM RECEBIDA (`ativos`): quem a define é o
 * config-estilos.html (sazonais, depois o padrão, depois os demais) e o head.html tira os que estão
 * fora da época. Nomes desconhecidos (que não estão em `todos`) são ignorados; sem nenhum válido,
 * vale a lista toda (o ciclo nunca fica vazio).
 */
export function estilosAtivos(todos, ativos) {
  const lista = (Array.isArray(ativos) ? ativos : []).filter((e) => todos.includes(e));
  return lista.length ? lista : todos;
}

/** Próximo item de uma lista circular. Valor desconhecido cai no primeiro item. */
export function proximoDaLista(lista, atual) {
  return lista[(lista.indexOf(atual) + 1) % lista.length];
}

/**
 * "Debounce" da mensagem (variante que responde ao primeiro clique): só deixa trocar a mensagem
 * se já passou o intervalo desde a última. `ultimo` começa em -Infinity para que o primeiro clique
 * sempre funcione (performance.now() conta desde a abertura da página: com 0, cliques nos
 * primeiros segundos seriam ignorados).
 */
export function permiteMensagem(agora, ultimo, intervaloMs) {
  return agora - ultimo >= intervaloMs;
}

/**
 * Altura (em px, dentro da janela do post) em que o gnomo da borda deve ficar: acompanha o meio
 * da tela, nunca menos de 80px e nunca além do fim da janela (altura - 110px).
 */
export function limitarGnomoY({ topoJanela, alturaJanela, alturaTela }) {
  const alvo = alturaTela * 0.5 - topoJanela;
  const maximo = Math.max(80, alturaJanela - 110);
  return Math.min(Math.max(alvo, 80), maximo);
}

/** Escolhe uma opção por sorteio (0 a <1), evitando repetir a última quando há outras. */
export function escolherSemRepetir(opcoes, ultima, sorteio) {
  const outras = opcoes.filter((o) => o !== ultima);
  const base = outras.length ? outras : opcoes;
  return base[Math.min(Math.floor(sorteio * base.length), base.length - 1)];
}

/**
 * Posição (entre x0 e x1) do efeito de número `i` entre `qtd`, dentro da sua "fatia" da faixa:
 * assim os efeitos não ficam colados. `sorteio` (0 a 1) escolhe o ponto dentro da fatia, sem
 * encostar nas bordas dela.
 */
export function posicaoNaFaixa(i, qtd, x0, x1, sorteio) {
  const dentro = 0.1 + 0.8 * sorteio;
  return x0 + ((i + dentro) / qtd) * (x1 - x0);
}

/**
 * Índice da imagem vizinha numa galeria circular (visualizador de imagens): `passo` 1 avança,
 * -1 volta. Depois da última vem a primeira e antes da primeira vem a última. Com `total` 0 ou 1
 * não há para onde ir e devolve 0.
 */
export function indiceVizinho(total, atual, passo) {
  if (total <= 1) return 0;
  return (((atual + passo) % total) + total) % total;
}

/** Trava um índice entre 0 e total-1 (sem dar a volta). Lista vazia devolve 0. */
export function limitarIndice(total, i) {
  if (total <= 0) return 0;
  return Math.min(Math.max(i, 0), total - 1);
}

/**
 * Carrossel: qual slide está à vista, dada a posição da rolagem horizontal (`scrollLeft`) e a
 * largura de um slide (todos têm a largura da faixa). É o slide mais perto do começo da faixa, ou
 * seja, o que passou da metade do caminho. Largura 0 (faixa escondida) não pode virar NaN.
 */
export function indiceVisivel(scrollLeft, largura, total) {
  if (!(largura > 0)) return 0;
  return limitarIndice(total, Math.round(scrollLeft / largura));
}

// ---- Revisão no texto (revisao.js; ver docs/16-revisoes.md) ----

/**
 * Troca cada sequência de espaços e quebras de linha por UM espaço, e devolve também `mapa`:
 * mapa[i] é a posição, no texto ORIGINAL, da letra i do texto normalizado. É o que permite achar
 * o trecho ignorando quebras de linha e voltar para o lugar certo no texto de verdade.
 */
export function textoComMapa(original) {
  let texto = "";
  const mapa = [];
  let emEspaco = false;
  for (let i = 0; i < original.length; i++) {
    if (/\s/.test(original[i])) {
      if (!emEspaco) { texto += " "; mapa.push(i); }
      emEspaco = true;
    } else {
      texto += original[i];
      mapa.push(i);
      emEspaco = false;
    }
  }
  return { texto, mapa };
}

/**
 * Onde está o `trecho` dentro de `texto`: { inicio, fim } (fim exclusivo, posições do texto
 * original) ou null. Espaços e quebras de linha não contam como diferença; maiúsculas, acentos e
 * pontuação contam (o trecho é o que o autor escreveu). `ocorrencia` (1, 2, 3...) escolhe qual das
 * repetições do trecho vale.
 */
export function localizarTrecho(texto, trecho, ocorrencia = 1) {
  const procurado = textoComMapa(String(trecho ?? "")).texto.trim();
  if (!procurado) return null;
  const { texto: normal, mapa } = textoComMapa(texto);
  let de = 0;
  let inicio = -1;
  for (let n = 0; n < ocorrencia; n++) {
    inicio = normal.indexOf(procurado, de);
    if (inicio === -1) return null;
    de = inicio + procurado.length;
  }
  return { inicio: mapa[inicio], fim: mapa[inicio + procurado.length - 1] + 1 };
}

/**
 * Em que pé está uma sugestão do revisoes.json, olhando o texto de agora:
 * "marcada" (aberta e o trecho está no texto), "parece-corrigida" (aberta, o trecho sumiu mas o texto
 * da sugestão apareceu no artigo: o autor provavelmente já corrigiu), "sem-lugar" (aberta, o trecho
 * sumiu e o texto da sugestão também não está lá: foi reescrito), "aplicada" ou "descartada" (já
 * resolvidas; seguem no histórico). `sugestaoAchada` só importa quando o trecho não foi achado.
 */
export function situacaoDaSugestao(sugestao, trechoAchado, sugestaoAchada = false) {
  if (sugestao.status === "aplicada") return "aplicada";
  if (sugestao.status === "descartada") return "descartada";
  if (trechoAchado) return "marcada";
  return sugestaoAchada ? "parece-corrigida" : "sem-lugar";
}

/** Quantas sugestões há em cada status. Sem status, ou com um desconhecido, vale "aberta". */
export function contagemPorStatus(sugestoes) {
  const contagem = { aberta: 0, aplicada: 0, descartada: 0 };
  for (const s of sugestoes) contagem[s.status in contagem ? s.status : "aberta"]++;
  return contagem;
}

/** "1 aberta", "3 abertas"... (o mesmo texto que o partial revisao-do-post.html escreve no HTML). */
export function rotuloDaContagem(status, n) {
  return `${n} ${n === 1 ? status : `${status}s`}`;
}

/**
 * O `hugo server` recarrega a página quando um arquivo muda, inclusive quando é o nosso próprio
 * revisoes.json (gravado pelo servidor da revisão): a tela piscava a cada clique. Durante uma janela
 * curta depois da gravação, o aviso "reload" do livereload é descartado (a tela já foi atualizada
 * pelo revisao.js). `dados` é o texto da mensagem; só o comando "reload" é ignorado.
 */
export function deveIgnorarRecarga(agora, silenciarAte, dados) {
  if (agora >= silenciarAte) return false;
  try {
    return JSON.parse(dados).command === "reload";
  } catch {
    return false;
  }
}

// ---- Filtros da janela de revisão ----

/** Os três status possíveis de uma sugestão, na ordem em que aparecem na tela. */
export const TODOS_OS_STATUS = ["aberta", "aplicada", "descartada"];

/**
 * A sugestão aparece com este filtro? `filtro` = { status: [os status marcados], tipo, sumiu }, onde
 * `tipo` é "todos", "sem-tipo" (sugestões sem o campo `tipo`) ou o nome de um tipo, e `sumiu` (opcional)
 * deixa só as abertas cujo trecho não está mais no texto (precisa da `situacao` da sugestão, calculada
 * por situacaoDaSugestao). Sem `status` (ou com um
 * desconhecido) a sugestão conta como "aberta", igual ao resto do sistema.
 */
export function passaNoFiltro(sugestao, filtro, situacao) {
  const status = TODOS_OS_STATUS.includes(sugestao.status) ? sugestao.status : "aberta";
  if (!filtro.status.includes(status)) return false;
  if (filtro.sumiu && situacao !== "sem-lugar" && situacao !== "parece-corrigida") return false;
  if (filtro.tipo === "todos") return true;
  const tipo = sugestao.tipo || "";
  return filtro.tipo === "sem-tipo" ? tipo === "" : tipo === filtro.tipo;
}

/** Os tipos que existem nas sugestões, sem repetir e em ordem alfabética (as sem tipo ficam de fora). */
export function tiposDasSugestoes(sugestoes) {
  return [...new Set(sugestoes.map((s) => s.tipo).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
