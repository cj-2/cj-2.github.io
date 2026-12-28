// Painel de revisões na lista de posts (só em desenvolvimento; ver _partials/revisao-lista.html).
// Só abre e fecha a janela. Os números já vêm prontos do Hugo (da última avaliação da skill /revisar).
const caixa = document.getElementById("revisao-lista");
if (caixa) {
  const botao = caixa.querySelector(".rev-botao");
  const painel = document.getElementById("revisao-lista-painel");
  const GUARDA = "revisaoListaAberta"; // sessionStorage: o hugo server recarrega a página quando algo muda

  function abrir(sim) {
    painel.hidden = !sim;
    botao.setAttribute("aria-pressed", String(sim));
    if (sim) sessionStorage.setItem(GUARDA, "1");
    else sessionStorage.removeItem(GUARDA);
  }

  botao.addEventListener("click", () => abrir(painel.hidden));
  painel.querySelector(".rev-fechar").addEventListener("click", () => abrir(false));
  if (sessionStorage.getItem(GUARDA)) abrir(true);
}
