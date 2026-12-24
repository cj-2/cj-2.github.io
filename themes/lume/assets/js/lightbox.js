// Visualizador de imagens (lightbox). O render hook de imagens envolve cada imagem do post num
// <a class="img-zoom" href="versão ampliada" data-legenda="..."> e o lightbox.html traz o <dialog>.
// Aqui só ligamos uma coisa à outra: clicar abre o <dialog> na imagem clicada; setas, botões e
// Esc navegam e fecham. As imagens do post formam uma galeria (a conta de "próxima/anterior" fica
// em logica.js, testada em tests/unit). Sem JavaScript o link abre a imagem ampliada normalmente.
import { indiceVizinho } from "./logica.js";

const dialogo = document.getElementById("lightbox");
if (dialogo && typeof dialogo.showModal === "function") {
  const img = dialogo.querySelector(".lightbox-img");
  const legenda = dialogo.querySelector(".lightbox-legenda");
  const contador = dialogo.querySelector(".lightbox-contador");
  const botoes = {
    anterior: dialogo.querySelector('[data-lightbox="anterior"]'),
    proxima: dialogo.querySelector('[data-lightbox="proxima"]'),
  };
  const galeria = () => [...document.querySelectorAll("a.img-zoom")];
  let indice = 0;
  let abertoEm = 0; // imagem em que o visualizador abriu (para saber se o leitor navegou)

  function mostrar(i) {
    const links = galeria();
    indice = i;
    const link = links[i];
    const miniatura = link.querySelector("img");
    img.src = link.href;
    img.alt = miniatura?.alt ?? "";
    const texto = link.dataset.legenda ?? "";
    legenda.textContent = texto;
    legenda.hidden = !texto;
    const varias = links.length > 1;
    botoes.anterior.hidden = botoes.proxima.hidden = contador.hidden = !varias;
    contador.textContent = `${i + 1} / ${links.length}`;
  }

  function passar(passo) {
    mostrar(indiceVizinho(galeria().length, indice, passo));
  }

  // Delegação: um só ouvinte no documento serve para todas as imagens (e para as que o
  // carrossel vier a ter). Ctrl/Cmd/Shift/botão do meio mantêm o comportamento do link.
  document.addEventListener("click", (e) => {
    const link = e.target.closest?.("a.img-zoom");
    if (!link || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    abertoEm = galeria().indexOf(link);
    mostrar(abertoEm);
    dialogo.showModal();
  });

  dialogo.addEventListener("click", (e) => {
    const acao = e.target.closest?.("[data-lightbox]")?.dataset.lightbox;
    if (acao === "anterior") passar(-1);
    else if (acao === "proxima") passar(1);
    else if (acao === "fechar") dialogo.close();
    // clicar no fundo (fora da imagem, da legenda e dos botões) também fecha
    else if (!e.target.closest(".lightbox-img, .lightbox-legenda, .lightbox-contador")) dialogo.close();
  });

  dialogo.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") passar(-1);
    else if (e.key === "ArrowRight") passar(1);
    else return;
    e.preventDefault();
  });

  // Ao fechar, solta a imagem grande da memória e, se o leitor passou para outra imagem, leva a
  // página (e o carrossel, se a imagem estiver num) até ela: ele volta ao texto onde parou.
  dialogo.addEventListener("close", () => {
    img.removeAttribute("src");
    if (indice !== abertoEm) galeria()[indice]?.scrollIntoView({ block: "center", inline: "center" });
  });
}
