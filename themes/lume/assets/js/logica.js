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
