// Revisão no texto (só em desenvolvimento; ver _partials/revisao-do-post.html e docs/16-revisoes.md).
// O partial escreve o botão, a janela com a lista de sugestões e os dados em JSON (#revisao-dados). Aqui:
//  - o ESTADO de cada sugestão (A corrigir / Você corrigiu / Você reescreveu / A conferir) junta a situação, que sai do
//    texto da página, com a conclusão que a skill /revisar gravou. A situação: "aberta" se o trecho ainda
//    está lá, "aceita" se ele sumiu e o texto da sugestão apareceu, "modificada" (pelo autor) se ele
//    sumiu e a sugestão também não está lá. Editou o texto? O hugo server recarrega e a situação muda;
//  - ao ligar o "Modo de revisão", cada sugestão ABERTA tem o trecho marcado dentro do texto;
//  - "Ver no texto" leva até a marca, e clicar na marca destaca a sugestão na lista;
//  - o ícone de copiar ao lado do texto incorreto manda o trecho para a área de transferência (para buscar no editor);
//  - o ícone de minimizar recolhe a janela (fica só o resumo) sem desligar o modo nem tirar as marcas;
//  - ao desligar, o texto volta ao que era (as marcas são só enfeite).
// A conta de "onde está o trecho" e as contagens ficam em logica.js (testadas em tests/unit).
import { localizarTrecho, situacaoDaSugestao, estadoDaSugestao, ESTADOS, contagemPorEstado, resumoDosEstados, VEREDITOS, contagemPorVeredito, passaNoFiltro } from "./logica.js";

const raiz = document.querySelector(".prose");
const caixa = document.getElementById("revisao");
const dadosEl = document.getElementById("revisao-dados");

if (raiz && caixa && dadosEl) {
  const dados = JSON.parse(dadosEl.textContent);
  const botao = caixa.querySelector(".rev-botao");
  const painel = document.getElementById("revisao-painel");
  const itens = new Map([...painel.querySelectorAll(".rev-item")].map((li) => [li.dataset.id, li]));
  const ROTULOS = { "a-corrigir": "A corrigir", "voce-corrigiu": "Você corrigiu", "voce-reescreveu": "Você reescreveu", "a-conferir": "A conferir" };
  const AVISOS = {
    aceita: "O trecho sumiu e o texto da sugestão aparece no artigo: o autor corrigiu como sugerido.",
    modificada: "O trecho sumiu e o texto da sugestão não está no artigo: o autor mudou para outra coisa.",
  };
  const GUARDA = "revisaoLigada"; // sessionStorage: o hugo server recarrega a página quando o texto muda
  const GUARDA_MINIMIZADA = "revisaoMinimizada"; // sessionStorage: a janela minimizada continua assim depois de recarregar
  const GUARDA_FILTROS = "revisaoFiltros"; // sessionStorage: os filtros sobrevivem ao recarregamento

  /** Os pedaços de texto do artigo, na ordem, e o texto todo (é nele que o trecho é procurado). */
  function textos() {
    const nos = [];
    const andador = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let no = andador.nextNode(); no; no = andador.nextNode()) nos.push(no);
    return { nos, texto: nos.map((n) => n.data).join("") };
  }

  const lugarDe = (s) => localizarTrecho(textos().texto, s.trecho, s.ocorrencia ?? 1);

  /** Embrulha numa <mark> o intervalo [inicio, fim) do texto todo (pode atravessar vários nós). */
  function marcar(inicio, fim, id, dica) {
    const { nos } = textos();
    let desloc = 0;
    for (const no of nos) {
      const de = Math.max(inicio, desloc) - desloc;
      const ate = Math.min(fim, desloc + no.length) - desloc;
      desloc += no.length;
      if (ate <= de) continue;
      const meio = de > 0 ? no.splitText(de) : no;
      if (ate - de < meio.length) meio.splitText(ate - de);
      const marca = document.createElement("mark");
      marca.className = "rev-marca";
      marca.dataset.id = id;
      marca.tabIndex = 0;
      marca.title = dica;
      meio.parentNode.insertBefore(marca, meio);
      marca.appendChild(meio);
    }
  }

  function desmarcar() {
    for (const marca of raiz.querySelectorAll("mark.rev-marca")) marca.replaceWith(...marca.childNodes);
    raiz.normalize();
  }

  const ligado = () => botao.getAttribute("aria-pressed") === "true";

  // ---- filtros (estado, segunda leitura e tipo): valem para a lista e para as marcas no texto ----
  const FILTRO_LIVRE = { estado: "todas", veredito: "todos", tipo: "todos" };
  const seletorTipo = painel.querySelector(".rev-filtro-tipo");
  const botoesEstado = [...painel.querySelectorAll(".rev-filtro[data-estado]")];
  const botoesVeredito = [...painel.querySelectorAll(".rev-filtro[data-veredito]")];
  const tiposExistentes = new Set([...seletorTipo.options].map((o) => o.value));
  let filtro = lerFiltro();

  function lerFiltro() {
    try {
      const g = JSON.parse(sessionStorage.getItem(GUARDA_FILTROS));
      return {
        estado: g.estado === "todas" || ESTADOS.includes(g.estado) ? g.estado : "todas",
        veredito: VEREDITOS.includes(g.veredito) ? g.veredito : "todos",
        tipo: tiposExistentes.has(g.tipo) ? g.tipo : "todos",
      };
    } catch {
      return { ...FILTRO_LIVRE };
    }
  }

  const filtroLivre = () => filtro.estado === "todas" && filtro.veredito === "todos" && filtro.tipo === "todos";
  const estadoDe = (s) => itens.get(s.id).dataset.estado;

  /** Mostra na lista só o que passa no filtro (e põe os botões no estado certo). */
  function aplicarFiltro() {
    let algum = false;
    for (const s of dados.sugestoes) {
      const passa = passaNoFiltro(s, filtro, estadoDe(s));
      itens.get(s.id).hidden = !passa;
      algum ||= passa;
    }
    painel.querySelector(".rev-vazio").hidden = algum;
    for (const b of botoesEstado) b.setAttribute("aria-pressed", String(filtro.estado === b.dataset.estado));
    for (const b of botoesVeredito) b.setAttribute("aria-pressed", String(filtro.veredito === b.dataset.veredito));
    seletorTipo.value = filtro.tipo;
    painel.querySelector(".rev-limpar").hidden = filtroLivre();
    sessionStorage.setItem(GUARDA_FILTROS, JSON.stringify(filtro));
    if (ligado()) remarcar();
  }

  /** (Re)coloca as marcas das sugestões abertas que passam no filtro. */
  function remarcar() {
    desmarcar();
    for (const s of dados.sugestoes) {
      if (itens.get(s.id).dataset.situacao !== "aberta" || !passaNoFiltro(s, filtro, estadoDe(s))) continue;
      const lugar = lugarDe(s);
      if (lugar) marcar(lugar.inicio, lugar.fim, s.id, `Sugestão: ${s.sugestao}`);
    }
  }

  /** Calcula a situação olhando o texto de agora e o estado (com a conclusão da skill) e põe na lista: selo, aviso e "Ver no texto". */
  function atualizarItem(s) {
    const li = itens.get(s.id);
    const achouTrecho = lugarDe(s) !== null;
    const situacao = situacaoDaSugestao(achouTrecho, !achouTrecho && lugarDe({ trecho: s.sugestao }) !== null);
    const estado = estadoDaSugestao(situacao, s.conclusao?.resultado);
    li.dataset.situacao = situacao;
    li.dataset.estado = estado;
    li.querySelector(".rev-selo").textContent = ROTULOS[estado];
    li.querySelector(".rev-ir").hidden = situacao !== "aberta";
    const aviso = li.querySelector(".rev-aviso");
    aviso.hidden = situacao === "aberta";
    aviso.textContent = AVISOS[situacao] ?? "";
    // a avaliação da skill só vale enquanto o autor tiver mudado para outra coisa
    for (const el of li.querySelectorAll(".rev-conclusao, .rev-chip[data-conclusao]")) el.hidden = situacao !== "modificada";
    return { situacao, estado };
  }

  /** Escreve os números nos botões e o resumo do topo ("5 a corrigir (1 pendente) · 1 você corrigiu"), cada parte clicável. */
  function atualizarContagens(avaliadas) {
    const c = contagemPorEstado(avaliadas.map((a) => a.estado));
    const pendentes = dados.sugestoes.filter((s, i) => avaliadas[i].situacao === "modificada" && s.conclusao?.resultado === "pendente").length;
    for (const b of botoesEstado) b.querySelector(".rev-n").textContent = b.dataset.estado === "todas" ? dados.sugestoes.length : c[b.dataset.estado];
    const v = contagemPorVeredito(dados.sugestoes);
    for (const b of botoesVeredito) b.querySelector(".rev-n").textContent = v[b.dataset.veredito];
    const alvo = painel.querySelector(".rev-contagens");
    const partes = resumoDosEstados(c, pendentes).split(" · ");
    const comSugestao = ESTADOS.filter((e) => c[e] > 0);
    alvo.replaceChildren();
    partes.forEach((texto, i) => {
      if (i > 0) alvo.append(" · ");
      if (!comSugestao[i]) return alvo.append(texto);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "rev-contagem-item";
      b.dataset.estado = comSugestao[i];
      b.textContent = texto;
      b.title = "Mostrar só estas";
      alvo.append(b);
    });
  }

  function destacar(el) {
    document.querySelectorAll(".rev-foco").forEach((x) => x.classList.remove("rev-foco"));
    el.classList.add("rev-foco");
  }

  const minimizar = painel.querySelector(".rev-minimizar");

  function minimizada(sim) {
    if (sim) painel.dataset.minimizado = "true";
    else delete painel.dataset.minimizado;
    minimizar.setAttribute("aria-expanded", String(!sim));
    minimizar.setAttribute("aria-label", sim ? "Restaurar a janela" : "Minimizar a janela");
    minimizar.title = minimizar.getAttribute("aria-label");
    if (sim) sessionStorage.setItem(GUARDA_MINIMIZADA, "1");
    else sessionStorage.removeItem(GUARDA_MINIMIZADA);
  }

  function ligar() {
    remarcar();
    painel.hidden = false;
    botao.setAttribute("aria-pressed", "true");
    document.documentElement.dataset.revisao = "ligada";
    sessionStorage.setItem(GUARDA, "1");
  }

  function desligar() {
    desmarcar();
    painel.hidden = true;
    botao.setAttribute("aria-pressed", "false");
    delete document.documentElement.dataset.revisao;
    sessionStorage.removeItem(GUARDA);
  }

  // ---- ligações com a tela ----
  atualizarContagens(dados.sugestoes.map(atualizarItem));

  painel.querySelector(".rev-fechar").addEventListener("click", () => {
    minimizada(false); // ao ligar de novo a janela volta inteira
    desligar();
  });
  minimizar.addEventListener("click", () => minimizada(!painel.dataset.minimizado));
  if (sessionStorage.getItem(GUARDA_MINIMIZADA)) minimizada(true);
  for (const b of botoesEstado) {
    b.addEventListener("click", () => {
      filtro.estado = b.dataset.estado; // escolha única
      aplicarFiltro();
    });
  }
  for (const b of botoesVeredito) {
    b.addEventListener("click", () => {
      filtro.veredito = filtro.veredito === b.dataset.veredito ? "todos" : b.dataset.veredito; // clicar de novo desmarca
      aplicarFiltro();
    });
  }
  painel.querySelector(".rev-contagens").addEventListener("click", (e) => {
    const item = e.target.closest(".rev-contagem-item");
    if (!item) return;
    filtro.estado = item.dataset.estado;
    minimizada(false); // a lista precisa estar à vista para mostrar o resultado
    aplicarFiltro();
  });
  seletorTipo.addEventListener("change", () => {
    filtro.tipo = seletorTipo.value;
    aplicarFiltro();
  });
  painel.querySelector(".rev-limpar").addEventListener("click", () => {
    filtro = { ...FILTRO_LIVRE };
    aplicarFiltro();
  });
  aplicarFiltro();
  botao.addEventListener("click", () => (ligado() ? desligar() : ligar()));

  /** Copia o texto incorreto para colar na busca do editor. Só funciona em localhost/https (o hugo server é localhost). */
  async function copiar(texto, botaoCopiar) {
    try {
      await navigator.clipboard.writeText(texto);
    } catch {
      const area = document.createElement("textarea"); // plano B para navegadores sem a API de área de transferência
      area.value = texto;
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    botaoCopiar.dataset.copiado = "true";
    setTimeout(() => delete botaoCopiar.dataset.copiado, 1500);
  }

  painel.addEventListener("click", (e) => {
    const li = e.target.closest(".rev-item");
    const botaoCopiar = e.target.closest(".rev-copiar");
    if (li && botaoCopiar) return copiar(dados.sugestoes.find((s) => s.id === li.dataset.id).trecho, botaoCopiar);
    if (!li || !e.target.closest(".rev-ir")) return;
    const marcas = [...raiz.querySelectorAll(`mark.rev-marca[data-id="${CSS.escape(li.dataset.id)}"]`)];
    if (!marcas.length) return;
    document.querySelectorAll(".rev-foco").forEach((x) => x.classList.remove("rev-foco"));
    marcas.forEach((m) => m.classList.add("rev-foco"));
    marcas[0].scrollIntoView({ block: "center", behavior: "smooth" });
  });

  raiz.addEventListener("click", (e) => {
    const marca = e.target.closest("mark.rev-marca");
    const li = marca && itens.get(marca.dataset.id);
    if (!li) return;
    destacar(li);
    li.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });

  if (sessionStorage.getItem(GUARDA)) ligar();
}
