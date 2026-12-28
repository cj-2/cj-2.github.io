// Menu flutuante administrativo (só em desenvolvimento; ver _partials/admin-flutuante.html).
// Só abre e fecha a janela de revisões dos posts. Os números já vêm prontos do Hugo (da última
// avaliação da skill /revisar).
const barra = document.getElementById("admin-flutuante");
const painel = document.getElementById("revisao-lista-painel");
if (barra && painel) {
  const botao = barra.querySelector(".admin-botao");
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
