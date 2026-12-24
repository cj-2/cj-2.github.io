// Carrossel de imagens (shortcode `carrossel`). Sem este script a faixa já rola de lado; aqui só
// acrescentamos setas, bolinhas e o aviso para leitores de tela, e mantemos tudo em sincronia com
// a posição da rolagem (que quem manda é o navegador: dedo, roda do mouse, setas do teclado).
// A conta "qual slide está à vista" fica em logica.js, testada em tests/unit.
import { indiceVisivel, limitarIndice } from "./logica.js";

function ligar(raiz) {
  const faixa = raiz.querySelector(".carrossel-faixa");
  const slides = [...faixa.querySelectorAll(".img")];
  if (slides.length < 2) return; // com uma imagem só não há o que passar: fica como imagem comum
  const anterior = raiz.querySelector(".carrossel-anterior");
  const proxima = raiz.querySelector(".carrossel-proxima");
  const bolinhas = raiz.querySelector(".carrossel-bolinhas");
  const aviso = raiz.querySelector(".carrossel-aviso");
  const total = slides.length;
  let atual = -1;

  const botoes = slides.map((_, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "carrossel-bolinha";
    b.setAttribute("aria-label", `Ir para a imagem ${i + 1} de ${total}`);
    b.addEventListener("click", () => ir(i));
    bolinhas.append(b);
    return b;
  });

  // Todos os slides têm a largura da faixa, então o slide i começa em i * largura.
  function ir(i) {
    faixa.scrollTo({ left: limitarIndice(total, i) * faixa.clientWidth });
  }

  function atualizar() {
    const i = indiceVisivel(faixa.scrollLeft, faixa.clientWidth, total);
    if (i === atual) return;
    atual = i;
    botoes.forEach((b, n) => (n === i ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")));
    anterior.disabled = i === 0;
    proxima.disabled = i === total - 1;
    aviso.textContent = `Imagem ${i + 1} de ${total}`;
  }

  anterior.addEventListener("click", () => ir(atual - 1));
  proxima.addEventListener("click", () => ir(atual + 1));
  // `scroll` dispara muitas vezes por segundo: uma atualização por quadro basta.
  let esperando = false;
  faixa.addEventListener("scroll", () => {
    if (esperando) return;
    esperando = true;
    requestAnimationFrame(() => {
      esperando = false;
      atualizar();
    });
  });
  // Mudar a largura da janela muda a largura do slide: realinha no slide atual.
  addEventListener("resize", () => {
    faixa.scrollLeft = atual * faixa.clientWidth;
    atualizar();
  });

  raiz.classList.add("carrossel-js"); // esconde a barra de rolagem (o CSS só faz isso com JS ligado)
  anterior.hidden = proxima.hidden = false;
  atualizar();
}

document.querySelectorAll(".carrossel").forEach(ligar);
