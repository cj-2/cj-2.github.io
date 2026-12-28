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
 * Em que pé está uma sugestão do revisoes.json, olhando o texto de AGORA (nada é gravado):
 * "aberta" (o trecho ainda está no texto), "aceita" (o trecho sumiu e o texto da sugestão apareceu:
 * o autor corrigiu como sugerido) ou "modificada" (o trecho sumiu e a sugestão também não está lá:
 * o autor mudou para outra coisa). `sugestaoAchada` só importa quando o trecho não foi achado.
 */
export function situacaoDaSugestao(trechoAchado, sugestaoAchada = false) {
  if (trechoAchado) return "aberta";
  return sugestaoAchada ? "aceita" : "modificada";
}

// ---- Estado: quem agiu e como ficou (é o que a janela filtra) ----

/** Os estados, na ordem da tela. */
export const ESTADOS = ["a-corrigir", "voce-corrigiu", "voce-reescreveu", "a-conferir"];

/**
 * Junta a situação (calculada pelo texto) com a conclusão que a skill /revisar gravou para as modificadas
 * ("resolvida" ou "pendente"):
 *  a-corrigir      = aberta, ou modificada que a skill achou que ainda tem problema (pendente);
 *  voce-corrigiu   = aceita (o autor escreveu como a sugestão);
 *  voce-reescreveu = modificada que a skill achou resolvida;
 *  a-conferir      = modificada que a skill ainda não avaliou.
 * A conclusão só vale para sugestão modificada.
 */
export function estadoDaSugestao(situacao, resultadoDaConclusao) {
  if (situacao === "aberta") return "a-corrigir";
  if (situacao === "aceita") return "voce-corrigiu";
  if (resultadoDaConclusao === "pendente") return "a-corrigir";
  return resultadoDaConclusao === "resolvida" ? "voce-reescreveu" : "a-conferir";
}

/** Quantas sugestões há em cada estado (recebe a lista dos estados, um por sugestão). */
export function contagemPorEstado(estados) {
  const contagem = Object.fromEntries(ESTADOS.map((e) => [e, 0]));
  for (const e of estados) contagem[e]++;
  return contagem;
}

const NOMES_DO_ESTADO = { "a-corrigir": "a corrigir", "voce-corrigiu": "você corrigiu", "voce-reescreveu": "você reescreveu", "a-conferir": "a conferir" };

/** "5 a corrigir (1 pendente) · 1 você corrigiu": só os estados que têm sugestão; `pendentes` entra no "a corrigir". */
export function resumoDosEstados(contagem, pendentes = 0) {
  const partes = ESTADOS.filter((e) => contagem[e] > 0).map((e) => {
    const extra = e === "a-corrigir" && pendentes > 0 ? ` (${pendentes} ${pendentes === 1 ? "pendente" : "pendentes"})` : "";
    return `${contagem[e]} ${NOMES_DO_ESTADO[e]}${extra}`;
  });
  return partes.length ? partes.join(" · ") : "nenhuma sugestão";
}

/** Os vereditos da segunda leitura, na ordem da tela. */
export const VEREDITOS = ["confirmada", "ajustada", "duvidosa", "nova"];

/** Quantas sugestões têm cada veredito da segunda leitura (quem não passou por ela não conta). */
export function contagemPorVeredito(sugestoes) {
  const contagem = Object.fromEntries(VEREDITOS.map((v) => [v, 0]));
  for (const s of sugestoes) if (contagem[s.conferencia?.veredito] !== undefined) contagem[s.conferencia.veredito]++;
  return contagem;
}

// ---- Filtros da janela de revisão ----

/**
 * A sugestão aparece com este filtro? `filtro` = { estado, veredito, tipo }:
 *  estado   "todas" ou um dos ESTADOS;
 *  veredito "todos" ou um dos VEREDITOS (quem não passou por segunda leitura some se houver um escolhido);
 *  tipo     "todos", "sem-tipo" (sugestões sem o campo `tipo`) ou o nome de um tipo.
 * `estado` da sugestão vem de estadoDaSugestao.
 */
export function passaNoFiltro(sugestao, filtro, estado) {
  if (filtro.estado !== "todas" && filtro.estado !== estado) return false;
  if (filtro.veredito !== "todos" && sugestao.conferencia?.veredito !== filtro.veredito) return false;
  if (filtro.tipo === "todos") return true;
  const tipo = sugestao.tipo || "";
  return filtro.tipo === "sem-tipo" ? tipo === "" : tipo === filtro.tipo;
}

/** Os tipos que existem nas sugestões, sem repetir e em ordem alfabética (as sem tipo ficam de fora). */
export function tiposDasSugestoes(sugestoes) {
  return [...new Set(sugestoes.map((s) => s.tipo).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
}
