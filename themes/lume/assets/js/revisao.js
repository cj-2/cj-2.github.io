// Revisão no texto (só em desenvolvimento; ver _partials/revisao-do-post.html e docs/16-revisoes.md).
// O partial escreve o botão, a lista de sugestões e os dados em JSON (#revisao-dados). Aqui:
//  - ao ligar o "Modo de revisão", cada sugestão ABERTA tem o trecho marcado dentro do texto;
//  - clicar no "Ver no texto" leva até a marca, e clicar na marca destaca a sugestão na lista;
//  - ao desligar, o texto volta ao que era (as marcas são só enfeite, nada é gravado).
// A conta de "onde está o trecho" fica em logica.js (testada em tests/unit).
import { localizarTrecho, situacaoDaSugestao } from "./logica.js";

const raiz = document.querySelector(".prose");
const caixa = document.getElementById("revisao");
const dadosEl = document.getElementById("revisao-dados");

if (raiz && caixa && dadosEl) {
  const dados = JSON.parse(dadosEl.textContent);
  const botao = caixa.querySelector(".rev-botao");
  const painel = document.getElementById("revisao-painel");
  const itens = new Map([...painel.querySelectorAll(".rev-item")].map((li) => [li.dataset.id, li]));

  /** Os pedaços de texto do artigo, na ordem, e o texto todo (é nele que o trecho é procurado). */
  function textos() {
    const nos = [];
    const andador = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let no = andador.nextNode(); no; no = andador.nextNode()) nos.push(no);
    return { nos, texto: nos.map((n) => n.data).join("") };
  }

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

  // Situação de cada sugestão com o texto de agora (o autor pode ter mudado o trecho depois).
  const situacoes = new Map();
  for (const s of dados.sugestoes) {
    const li = itens.get(s.id);
    const lugar = localizarTrecho(textos().texto, s.trecho, s.ocorrencia ?? 1);
    const situacao = situacaoDaSugestao(s, lugar !== null);
    situacoes.set(s.id, situacao);
    li.dataset.situacao = situacao;
    if (situacao === "marcada") li.querySelector(".rev-ir").hidden = false;
    if (situacao === "sem-lugar") {
      const aviso = li.querySelector(".rev-aviso");
      aviso.textContent = "O trecho não está mais no texto (talvez ele já tenha sido reescrito).";
      aviso.hidden = false;
    }
  }

  function destacar(el) {
    document.querySelectorAll(".rev-foco").forEach((x) => x.classList.remove("rev-foco"));
    el.classList.add("rev-foco");
  }

  function ligar() {
    for (const s of dados.sugestoes) {
      if (situacoes.get(s.id) !== "marcada") continue;
      const lugar = localizarTrecho(textos().texto, s.trecho, s.ocorrencia ?? 1);
      if (lugar) marcar(lugar.inicio, lugar.fim, s.id, `Sugestão: ${s.sugestao}`);
    }
    painel.hidden = false;
    botao.setAttribute("aria-pressed", "true");
    document.documentElement.dataset.revisao = "ligada";
  }

  function desligar() {
    desmarcar();
    painel.hidden = true;
    botao.setAttribute("aria-pressed", "false");
    delete document.documentElement.dataset.revisao;
  }

  painel.querySelector(".rev-fechar").addEventListener("click", desligar);

  botao.addEventListener("click", () => (botao.getAttribute("aria-pressed") === "true" ? desligar() : ligar()));

  painel.addEventListener("click", (e) => {
    const ir = e.target.closest(".rev-ir");
    if (!ir) return;
    const marcas = raiz.querySelectorAll(`mark.rev-marca[data-id="${CSS.escape(ir.closest(".rev-item").dataset.id)}"]`);
    if (!marcas.length) return;
    marcas.forEach((m) => m.classList.add("rev-foco"));
    document.querySelectorAll(".rev-foco").forEach((x) => { if (![...marcas].includes(x)) x.classList.remove("rev-foco"); });
    marcas[0].scrollIntoView({ block: "center", behavior: "smooth" });
  });

  raiz.addEventListener("click", (e) => {
    const marca = e.target.closest("mark.rev-marca");
    if (!marca) return;
    const li = itens.get(marca.dataset.id);
    if (!li) return;
    destacar(li);
    li.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
}
