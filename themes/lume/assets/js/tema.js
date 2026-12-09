// Controles da barra ao lado da página (controles-tema.html): estilo (natal/terminal/normal/retrô), largura e cor (sistema/claro/escuro).
// O estado fica em atributos do <html>:
//   data-style="natal"     -> estilo natal, pixel art (o script do <head> o aplica nas janelas
//                             sazonais de [params.estilos], a menos que o visitante tenha escolhido outro)
//   data-style="terminal"  -> estilo terminal
//   sem data-style         -> estilo normal (o "moderno")
//   data-style="retro"     -> estilo retrô (site antigo)
//   data-theme="light"|"dark" -> cor forçada (sem o atributo = segue o sistema)
// e é salvo no localStorage para valer nas próximas páginas.

// A lógica "pura" (sem DOM) fica em logica.js e é testada em tests/unit/logica.test.mjs.
// O Hugo (js.Build) junta os dois arquivos em um só.
import * as params from "@params"; // vem do hugo.toml, via head.html: { ativos: [...] }
import {
  ESTILOS,
  estilosAtivos,
  LARGURAS,
  proximoDaLista,
  permiteMensagem,
  limitarGnomoY,
  escolherSemRepetir,
  posicaoNaFaixa,
} from "./logica.js";

const root = document.documentElement;

function salvar(chave, valor) {
  try {
    if (valor) localStorage.setItem(chave, valor);
    else localStorage.removeItem(chave);
  } catch (e) {}
}

// ---------- Cor ----------
const CORES = ["system", "light", "dark"];
const NOME_COR = { system: "segue o sistema", light: "claro", dark: "escuro" };

function corAtual() {
  return root.dataset.theme || "system";
}

function atualizarBotaoCor() {
  const atual = corAtual();
  const proxima = proximoDaLista(CORES, atual);
  const texto = `Cor: ${NOME_COR[atual]} (clique para ${NOME_COR[proxima]})`;
  document.querySelectorAll(".theme-toggle").forEach((btn) => {
    btn.setAttribute("aria-label", texto);
    btn.title = texto;
  });
}

document.querySelectorAll(".theme-toggle").forEach((btn) => {
  btn.addEventListener("click", () => {
    const proxima = proximoDaLista(CORES, corAtual());
    if (proxima === "system") delete root.dataset.theme;
    else root.dataset.theme = proxima;
    salvar("tema", proxima === "system" ? null : proxima);
    atualizarBotaoCor();
  });
});

// ---------- Estilo ----------
// Ciclo do botão e ordem do seletor: o estilo sazonal da época (se houver) -> normal (o padrão) -> os
// demais (terminal, retrô). A ordem vem de config-estilos.html e a lista do que existe HOJE vem do
// script do <head> (<html data-estilos>); aqui só a seguimos.
// Os estilos DISPONÍVEIS hoje vêm do script do <head> (<html data-estilos>): um estilo sazonal só
// existe dentro da janela dele. Sem o atributo (não deveria acontecer), vale a lista do hugo.toml.
const ESTILOS_ATIVOS = estilosAtivos(ESTILOS, root.dataset.estilos ? root.dataset.estilos.split(",") : params.ativos);
const NOME_ESTILO = { normal: "normal", terminal: "terminal", retro: "retrô", natal: "natal" };

function estiloAtual() {
  return ESTILOS.includes(root.dataset.style) ? root.dataset.style : "normal";
}

function proximoEstilo() {
  return proximoDaLista(ESTILOS_ATIVOS, estiloAtual());
}

function atualizarBotaoEstilo() {
  const texto = `Mudar para o estilo ${NOME_ESTILO[proximoEstilo()]}`;
  document.querySelectorAll(".style-toggle").forEach((btn) => {
    btn.hidden = ESTILOS_ATIVOS.length < 2; // fora da época pode sobrar um estilo só: nada a trocar
    btn.dataset.proximo = proximoEstilo(); // o CSS mostra o ícone do estilo para onde o clique leva
    btn.setAttribute("aria-label", texto);
    btn.title = texto;
  });
}

// Só mostra o estilo na página (sem gravar nada). Usado também pela prévia do seletor.
function mostrarEstilo(nome) {
  if (nome === "normal") delete root.dataset.style;
  else root.dataset.style = nome;
}

// A pessoa ESCOLHEU este estilo (barra de controles ou "Continuar" do seletor): mostra e grava.
function escolherEstilo(nome) {
  mostrarEstilo(nome);
  // Sempre guarda a escolha, mesmo que seja o padrão: assim ela não muda se o padrão mudar.
  salvar("estilo", nome);
  // Agora o estilo é escolha da pessoa, não mais o que o site pôs numa janela sazonal (ver head.html).
  salvar("estiloAuto", null);
  atualizarBotaoEstilo();
}

document.querySelectorAll(".style-toggle").forEach((btn) => {
  btn.addEventListener("click", () => escolherEstilo(proximoEstilo()));
});

// ---------- Largura ----------
// narrow (estreita) -> padrão (sem atributo, a do meio) -> full (total) -> narrow
// (a ordem fica em LARGURAS, em logica.js)
const NOME_LARGURA = { narrow: "estreita", default: "padrão", full: "total" };

function larguraAtual() {
  return root.dataset.width || "default";
}

function atualizarBotaoLargura() {
  const atual = larguraAtual();
  const proxima = proximoDaLista(LARGURAS, atual);
  const texto = `Largura: ${NOME_LARGURA[atual]} (clique para ${NOME_LARGURA[proxima]})`;
  document.querySelectorAll(".width-toggle").forEach((btn) => {
    btn.setAttribute("aria-label", texto);
    btn.title = texto;
  });
}

document.querySelectorAll(".width-toggle").forEach((btn) => {
  btn.addEventListener("click", () => {
    const proxima = proximoDaLista(LARGURAS, larguraAtual());
    if (proxima === "default") delete root.dataset.width;
    else root.dataset.width = proxima;
    salvar("largura", proxima === "default" ? null : proxima);
    atualizarBotaoLargura();
  });
});

atualizarBotaoCor();
atualizarBotaoEstilo();
atualizarBotaoLargura();

// ---------- Seletor de estilo da primeira visita ----------
// O script do <head> decide SE abre (data-seletor="primeira" | "sazonal", ver head.html); aqui só
// abrimos o <dialog> (seletor-tema.html). Marcar uma opção mostra uma PRÉVIA; "Continuar" grava a
// escolha; Esc ou clicar fora volta ao estilo de antes. Em todos os casos ele não reabre: o
// "seletorVisto" é gravado já na abertura (e a janela sazonal tem a sua própria marca no head).
const dialogoSeletor = document.getElementById("seletor-tema");

function abrirSeletor(motivo) {
  const original = estiloAtual();
  const opcoes = [...dialogoSeletor.querySelectorAll('input[name="estilo-seletor"]')];
  // Só os estilos disponíveis hoje: fora da época o sazonal some da lista.
  opcoes.forEach((o) => {
    const disponivel = ESTILOS_ATIVOS.includes(o.value);
    o.disabled = !disponivel;
    o.closest("label").hidden = !disponivel;
    o.checked = o.value === original;
  });
  dialogoSeletor.querySelectorAll(".seletor-msg").forEach((m) => (m.hidden = m.dataset.quando !== motivo));
  const estacao = dialogoSeletor.querySelector(".seletor-estacao");
  if (estacao) estacao.textContent = NOME_ESTILO[original];

  opcoes.forEach((o) => o.addEventListener("change", () => mostrarEstilo(o.value)));
  // Clicar no fundo escurecido (o clique cai no próprio <dialog>, fora do formulário) fecha.
  dialogoSeletor.addEventListener("click", (e) => {
    if (e.target === dialogoSeletor) dialogoSeletor.close();
  });
  dialogoSeletor.addEventListener("close", () => {
    if (dialogoSeletor.returnValue === "confirmar") escolherEstilo(opcoes.find((o) => o.checked)?.value ?? original);
    else mostrarEstilo(original); // Esc ou fundo: desfaz a prévia
  });

  salvar("seletorVisto", "1");
  delete root.dataset.seletor;
  dialogoSeletor.showModal();
}

if (dialogoSeletor && root.dataset.seletor) abrirSeletor(root.dataset.seletor);

// ---------- Comentários dos agentes: modal ----------
// O botão "Ver comentários" nasce escondido (sem JavaScript ele não faria nada); aqui o mostramos e
// ligamos ao <dialog>. Esc e o botão "Fechar" (form method="dialog") o fecham sozinhos; só o clique
// no fundo escurecido (que cai no próprio <dialog>) precisa de código.
const botaoComentarios = document.querySelector(".cw-abrir");
const modalComentarios = document.getElementById("comentarios-modal");
if (botaoComentarios && modalComentarios) {
  botaoComentarios.hidden = false;
  botaoComentarios.addEventListener("click", () => modalComentarios.showModal());
  modalComentarios.addEventListener("click", (e) => {
    if (e.target === modalComentarios) modalComentarios.close();
  });
}

// ---------- Spoiler ----------
// Clicar (ou Enter/Espaço, com o foco no spoiler) revela o texto de forma permanente.
function revelar(el) {
  el.classList.add("revelado");
  el.removeAttribute("role");
  el.removeAttribute("tabindex");
  el.removeAttribute("title");
}

document.querySelectorAll(".spoiler").forEach((el) => {
  el.addEventListener("click", () => revelar(el));
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      revelar(el);
    }
  });
});

// ---------- Natal: mensagem ao clicar no Papai Noel ou no gnomo ----------
// Os dois são <button class="natal-only"> (escondidos fora do estilo natal). O balão
// (.natal-msg) é uma região aria-live, então leitores de tela anunciam a mensagem.
const MENSAGENS_NATAL = {
  papai: {
    nome: "Papai Noel",
    textos: [
      "Ho ho ho! Feliz Natal! Que o seu dia seja cheio de paz e de boas leituras.",
      "Ho ho ho! Este ano você foi um ótimo leitor. Continue curioso!",
      "Passando só para deixar um abraço. Boas festas!",
    ],
  },
  danca: {
    nome: "Gnomo dançarino",
    textos: [
      "Estou tentando aprender aquilo que os brasileiros chamam de sarrada!",
      "Acho que estou começando a pegar o jeito...",
      "Estou arrasando, pode falar!",
    ],
  },
  gnomo: {
    nome: "Gnomo",
    textos: [
      "Shhh... estou dançando só para você. Boas festas!",
      "Feliz Natal! Que o ano novo venha com muita saúde e poucos bugs.",
      "Dizem que quem lê no Natal ganha um presente extra. Eu não vi nada, tá?",
    ],
  },
};

const balaoNatal = document.querySelector(".natal-msg");
let timerBalao;
let ultimaMensagem = "";

function mostrarMensagemNatal(quem) {
  const { nome, textos } = MENSAGENS_NATAL[quem];
  // Abaixo de 1200px o gnomo do canto fica em pé sobre o rodapé, no pé da tela: o balão vai
  // para o topo para não tapá-lo.
  balaoNatal.classList.toggle("natal-msg-topo", quem === "gnomo" && window.matchMedia("(max-width: 1199px)").matches);
  // Sorteia sem repetir a mensagem anterior.
  const texto = escolherSemRepetir(textos, ultimaMensagem, Math.random());
  ultimaMensagem = texto;
  balaoNatal.replaceChildren();
  const titulo = document.createElement("strong");
  titulo.textContent = nome;
  balaoNatal.append(titulo, texto);
  balaoNatal.hidden = false;
  clearTimeout(timerBalao);
  timerBalao = setTimeout(() => (balaoNatal.hidden = true), 6000);
}

// O clique nos bonequinhos (mensagem + efeito) é tratado mais abaixo, em aoClicarBoneco().
if (balaoNatal) balaoNatal.addEventListener("click", () => (balaoNatal.hidden = true));

// ---------- Natal: gnomo escorregando pela borda da janela ----------
// O gnomo (.term-window::before, ver natal.css) lê a variável --gnomo-y. Aqui calculamos
// onde ele deve ficar para acompanhar a rolagem: mais ou menos no meio da tela, sem sair
// da janela. requestAnimationFrame evita recalcular mais de uma vez por quadro.
const janelaGnomo = document.querySelector(".term-window");
let gnomoAgendado = false;

function posicionarGnomo() {
  gnomoAgendado = false;
  const r = janelaGnomo.getBoundingClientRect();
  const y = limitarGnomoY({ topoJanela: r.top, alturaJanela: r.height, alturaTela: window.innerHeight });
  janelaGnomo.style.setProperty("--gnomo-y", `${y}px`);
}

function agendarGnomo() {
  if (gnomoAgendado) return;
  gnomoAgendado = true;
  requestAnimationFrame(posicionarGnomo);
}

if (janelaGnomo) {
  window.addEventListener("scroll", agendarGnomo, { passive: true });
  window.addEventListener("resize", agendarGnomo);
  posicionarGnomo();
}

// ---------- Natal: corações, estrelas e presentes ao clicar ----------
// Cada efeito é um <span> (natal.css) criado na posição de quem foi clicado. --dx, --dy e
// --atraso aleatórios fazem cada um seguir um caminho diferente. Removemos por timeout (e não
// por "animationend") para funcionar também com "reduzir movimento".
//   gnomo da borda (data-natal="danca") -> corações que sobem
//   gnomo do canto (data-natal="gnomo") -> estrelas que sobem
//   Papai Noel     (data-natal="papai") -> presentes que caem
const aleatorio = (min, max) => min + Math.random() * (max - min);

const EFEITOS_NATAL = {
  danca: { classe: () => "natal-coracao", qtd: 4, dx: () => aleatorio(-112, 38), dy: () => -aleatorio(90, 180), x: [-0.4, 1.1], y: [0, 0.6], passo: 0.18 },
  gnomo: { classe: () => "natal-estrela", qtd: 5, dx: () => aleatorio(-100, 60), dy: () => -aleatorio(90, 190), x: [-0.4, 1.1], y: [0, 0.5], passo: 0.16 },
  papai: {
    classe: (i) => `natal-caixa natal-caixa-${i % 3}`,
    qtd: 4,
    dx: () => aleatorio(-30, 20),
    dy: (r) => Math.max(160, window.innerHeight - r.bottom - 30) * aleatorio(0.7, 1),
    // O sprite tem 62 quadradinhos: os 20 primeiros (~32%) são o trenó e o resto são as renas
    // (que vão na frente). Os presentes nascem só na parte do trenó.
    x: [0.03, 0.3],
    y: [0.6, 1],
    passo: 0.5, // um presente a cada meio segundo: bem espaçados no tempo
    espalhar: true, // e no espaço: um em cada "faixa" do trenó
  },
};

function soltarEfeito(origem, quem) {
  const cfg = EFEITOS_NATAL[quem];
  if (!cfg) return;
  const r = origem.getBoundingClientRect();
  for (let i = 0; i < cfg.qtd; i++) {
    const el = document.createElement("span");
    el.className = cfg.classe(i);
    // espalhar: divide a faixa x em qtd fatias e sorteia dentro da fatia i (nunca ficam colados)
    const [x0, x1] = cfg.x;
    const x = cfg.espalhar ? posicaoNaFaixa(i, cfg.qtd, x0, x1, Math.random()) : aleatorio(x0, x1);
    el.style.left = `${r.left + r.width * x}px`;
    el.style.top = `${r.top + r.height * aleatorio(...cfg.y)}px`;
    el.style.setProperty("--dx", `${Math.round(cfg.dx())}px`);
    el.style.setProperty("--dy", `${Math.round(cfg.dy(r))}px`);
    el.style.setProperty("--atraso", `${(i * cfg.passo).toFixed(2)}s`);
    document.body.append(el);
    setTimeout(() => el.remove(), 2500 + i * cfg.passo * 1000); // duração da animação + atraso
  }
}

// ---------- Natal: cliques nos bonequinhos, com "debounce" na mensagem ----------
// Sem isso, quem clica várias vezes seguidas troca a mensagem a cada clique antes de conseguir
// lê-la. Aqui vale o primeiro clique e os seguintes, dentro do
// intervalo, não trocam a mensagem (é o "debounce" que age na borda de subida, também chamado de
// throttle: responde na hora ao primeiro clique, em vez de esperar o fim da sequência).
// O intervalo vale para todos os bonequinhos juntos, pois dividem o mesmo balão.
const INTERVALO_CLIQUE_MS = 2000;
// -Infinity (e não 0): performance.now() conta desde que a página abriu, então com 0 os cliques
// nos primeiros 2 s de página seriam ignorados, e a primeira mensagem não aparecia.
let ultimoCliqueBoneco = -Infinity;

function aoClicarBoneco(el) {
  // Os efeitos (corações, estrelas, presentes) saem a cada clique: só a mensagem tem trava.
  soltarEfeito(el, el.dataset.natal);
  const agora = performance.now();
  if (!permiteMensagem(agora, ultimoCliqueBoneco, INTERVALO_CLIQUE_MS)) return;
  ultimoCliqueBoneco = agora;
  if (balaoNatal) mostrarMensagemNatal(el.dataset.natal);
}

document.querySelectorAll("[data-natal]").forEach((el) => {
  el.addEventListener("click", () => aoClicarBoneco(el));
});
