// Revisão no texto (só em desenvolvimento; ver _partials/revisao-do-post.html e docs/16-revisoes.md).
// O partial escreve o botão, a janela com a lista de sugestões e os dados em JSON (#revisao-dados). Aqui:
//  - ao ligar o "Modo de revisão", cada sugestão ABERTA tem o trecho marcado dentro do texto;
//  - "Ver no texto" leva até a marca, e clicar na marca destaca a sugestão na lista;
//  - ao desligar, o texto volta ao que era (as marcas são só enfeite);
//  - se o servidor local (scripts/revisao_servidor.py) estiver ligado, cada sugestão ganha botões para
//    marcá-la como aplicada, descartá-la ou reabri-la, e o servidor grava isso no revisoes.json.
// O navegador não grava arquivos: quem escreve em disco é o servidor. A conta de "onde está o
// trecho" e as contagens ficam em logica.js (testadas em tests/unit).
import { localizarTrecho, situacaoDaSugestao, contagemPorStatus, rotuloDaContagem, passaNoFiltro, TODOS_OS_STATUS } from "./logica.js";

const raiz = document.querySelector(".prose");
const caixa = document.getElementById("revisao");
const dadosEl = document.getElementById("revisao-dados");

if (raiz && caixa && dadosEl) {
  const dados = JSON.parse(dadosEl.textContent);
  const botao = caixa.querySelector(".rev-botao");
  const painel = document.getElementById("revisao-painel");
  const linhaServidor = painel.querySelector(".rev-servidor");
  const itens = new Map([...painel.querySelectorAll(".rev-item")].map((li) => [li.dataset.id, li]));
  const porId = new Map(dados.sugestoes.map((s) => [s.id, s]));
  const ROTULOS = { aberta: "Aberta", aplicada: "Aplicada", descartada: "Descartada" };
  const AVISOS = {
    "sem-lugar": "O trecho não está mais no texto (talvez ele já tenha sido reescrito).",
    "parece-corrigida": "Parece já corrigida: o trecho sumiu e o texto da sugestão aparece no artigo. Confirme marcando como aplicada.",
  };
  const GUARDA = "revisaoLigada"; // sessionStorage: o hugo server recarrega a página quando o JSON muda
  const GUARDA_FILTROS = "revisaoFiltros"; // sessionStorage: os filtros sobrevivem ao recarregamento
  const servidor = caixa.dataset.servidor;
  let servidorLigado = false;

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

  // ---- filtros (status e tipo): valem para a lista e para as marcas no texto ----
  const FILTRO_LIVRE = { status: [...TODOS_OS_STATUS], tipo: "todos", sumiu: false };
  const seletorTipo = painel.querySelector(".rev-filtro-tipo");
  const botoesStatus = [...painel.querySelectorAll(".rev-filtro")];
  const botaoSumiu = painel.querySelector(".rev-filtro-sumiu");
  const tiposExistentes = new Set([...seletorTipo.options].map((o) => o.value));
  let filtro = lerFiltro();

  function lerFiltro() {
    try {
      const guardado = JSON.parse(sessionStorage.getItem(GUARDA_FILTROS));
      const status = guardado.status.filter((st) => TODOS_OS_STATUS.includes(st));
      return { status, tipo: tiposExistentes.has(guardado.tipo) ? guardado.tipo : "todos", sumiu: guardado.sumiu === true };
    } catch {
      return { ...FILTRO_LIVRE, status: [...FILTRO_LIVRE.status] };
    }
  }

  const filtroLivre = () => filtro.tipo === "todos" && !filtro.sumiu && filtro.status.length === TODOS_OS_STATUS.length;

  /** Mostra na lista só o que passa no filtro (e põe os botões no estado certo). */
  function aplicarFiltro() {
    let algum = false;
    for (const s of dados.sugestoes) {
      const passa = passaNoFiltro(s, filtro, itens.get(s.id).dataset.situacao);
      itens.get(s.id).hidden = !passa;
      algum ||= passa;
    }
    painel.querySelector(".rev-vazio").hidden = algum;
    for (const b of botoesStatus) b.setAttribute("aria-pressed", String(filtro.status.includes(b.dataset.status)));
    botaoSumiu.setAttribute("aria-pressed", String(filtro.sumiu));
    seletorTipo.value = filtro.tipo;
    painel.querySelector(".rev-limpar").hidden = filtroLivre();
    sessionStorage.setItem(GUARDA_FILTROS, JSON.stringify(filtro));
    if (ligado()) remarcar();
  }

  /** (Re)coloca as marcas das sugestões abertas, que passam no filtro e cujo trecho está no texto. */
  function remarcar() {
    desmarcar();
    for (const s of dados.sugestoes) {
      if (!passaNoFiltro(s, filtro, itens.get(s.id).dataset.situacao)) continue;
      if (situacaoDaSugestao(s, true) !== "marcada") continue;
      const lugar = lugarDe(s);
      if (lugar) marcar(lugar.inicio, lugar.fim, s.id, `Sugestão: ${s.sugestao}`);
    }
  }

  /** Põe na lista o que a sugestão é agora: selo, situação, botões e aviso de trecho sumido. */
  function atualizarItem(s) {
    const li = itens.get(s.id);
    const status = s.status in ROTULOS ? s.status : "aberta";
    // trecho sumiu: o texto da sugestão está no artigo? Então o autor provavelmente já corrigiu.
    const achouTrecho = lugarDe(s) !== null;
    const situacao = situacaoDaSugestao(s, achouTrecho, !achouTrecho && lugarDe({ trecho: s.sugestao }) !== null);
    li.dataset.status = status;
    li.dataset.situacao = situacao;
    li.querySelector(".rev-selo").textContent = ROTULOS[status];
    li.querySelector(".rev-ir").hidden = situacao !== "marcada";
    const aviso = li.querySelector(".rev-aviso");
    aviso.hidden = situacao !== "sem-lugar" && situacao !== "parece-corrigida";
    aviso.textContent = AVISOS[situacao] ?? "";
    const acoes = li.querySelector(".rev-acoes");
    acoes.hidden = !servidorLigado;
    for (const b of acoes.querySelectorAll("button")) b.hidden = b.dataset.acao === status; // só ações que mudam algo
    if (s.atualizada_em) {
      const data = s.atualizada_em.slice(0, 10).split("-").reverse().join("/");
      li.querySelector(".rev-atualizada").textContent = `· atualizada em ${data}`;
    }
  }

  function atualizarContagens() {
    const c = contagemPorStatus(dados.sugestoes);
    painel.querySelector(".rev-contagens").textContent = ["aberta", "aplicada", "descartada"].map((st) => rotuloDaContagem(st, c[st])).join(", ");
  }

  function avisar(texto) {
    linhaServidor.textContent = texto;
  }

  function destacar(el) {
    document.querySelectorAll(".rev-foco").forEach((x) => x.classList.remove("rev-foco"));
    el.classList.add("rev-foco");
  }

  function ligar() {
    remarcar();
    painel.hidden = false;
    botao.setAttribute("aria-pressed", "true");
    document.documentElement.dataset.revisao = "ligada";
    sessionStorage.setItem(GUARDA, "1");
    verificarServidor();
  }

  function desligar() {
    desmarcar();
    painel.hidden = true;
    botao.setAttribute("aria-pressed", "false");
    delete document.documentElement.dataset.revisao;
    sessionStorage.removeItem(GUARDA);
  }

  // ---- servidor local (scripts/revisao_servidor.py) ----
  async function verificarServidor() {
    try {
      const r = await fetch(`${servidor}/ping`, { signal: AbortSignal.timeout(2000) });
      servidorLigado = r.ok;
    } catch {
      servidorLigado = false;
    }
    avisar(
      servidorLigado
        ? "Servidor da revisão ligado: os botões gravam no revisoes.json."
        : "Servidor da revisão desligado. Para marcar como aplicada ou descartada por aqui, rode: python scripts/revisao_servidor.py",
    );
    dados.sugestoes.forEach(atualizarItem);
  }

  async function mudarStatus(id, status) {
    window.revisaoSilenciarRecarga?.(); // ver revisao-recarga.js: evita a página piscar
    try {
      const r = await fetch(`${servidor}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post: caixa.dataset.post, id, status }),
      });
      const resposta = await r.json();
      window.revisaoSilenciarRecarga?.(); // o Hugo só recarrega depois de reconstruir o post
      if (!r.ok || !resposta.ok) return avisar(`Não consegui gravar: ${resposta.erro ?? r.status}`);
      Object.assign(porId.get(id), resposta.sugestao); // o servidor devolve o status e a data gravados
      dados.sugestoes.forEach(atualizarItem);
      atualizarContagens();
      aplicarFiltro(); // a sugestão pode ter saído do filtro (ex.: só "Abertas" à vista); também remarca o texto
      avisar(`Gravado: ${id} agora está ${ROTULOS[status].toLowerCase()}.`);
    } catch {
      avisar("Não consegui falar com o servidor da revisão (ele foi desligado?).");
    }
  }

  // ---- ligações com a tela ----
  dados.sugestoes.forEach(atualizarItem);

  painel.querySelector(".rev-fechar").addEventListener("click", desligar);
  for (const b of botoesStatus) {
    b.addEventListener("click", () => {
      const st = b.dataset.status;
      filtro.status = filtro.status.includes(st) ? filtro.status.filter((x) => x !== st) : [...filtro.status, st];
      aplicarFiltro();
    });
  }
  botaoSumiu.addEventListener("click", () => {
    filtro.sumiu = !filtro.sumiu;
    aplicarFiltro();
  });
  seletorTipo.addEventListener("change", () => {
    filtro.tipo = seletorTipo.value;
    aplicarFiltro();
  });
  painel.querySelector(".rev-limpar").addEventListener("click", () => {
    filtro = { ...FILTRO_LIVRE, status: [...FILTRO_LIVRE.status] };
    aplicarFiltro();
  });
  aplicarFiltro();
  botao.addEventListener("click", () => (ligado() ? desligar() : ligar()));

  painel.addEventListener("click", (e) => {
    const li = e.target.closest(".rev-item");
    if (!li) return;
    const acao = e.target.closest(".rev-acao");
    if (acao) return mudarStatus(li.dataset.id, acao.dataset.acao);
    if (!e.target.closest(".rev-ir")) return;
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
