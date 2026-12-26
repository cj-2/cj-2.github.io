// Evita que a tela pisque ao mudar o status de uma sugestão (só em desenvolvimento).
// Ao gravar o revisoes.json o `hugo server` manda o navegador recarregar a página, mas o revisao.js
// já atualizou a tela sozinho. Então, por uns segundos depois de cada gravação, o aviso "reload" do
// livereload é descartado (ver deveIgnorarRecarga em logica.js).
//
// IMPORTANTE: este arquivo roda SEM `defer`, ainda durante a leitura da página. O livereload.js que o
// Hugo põe na página é `defer` e guarda o `window.WebSocket` quando executa; se não embrulhássemos o
// WebSocket antes, ele pegaria o original e não conseguiríamos filtrar nada.
import { deveIgnorarRecarga } from "./logica.js";

const JANELA_SILENCIO_MS = 4000;
let silenciarAte = 0;

/** O revisao.js chama isto antes e depois de gravar. */
window.revisaoSilenciarRecarga = () => {
  silenciarAte = Date.now() + JANELA_SILENCIO_MS;
};

window.WebSocket = new Proxy(window.WebSocket, {
  construct(alvo, args) {
    const socket = new alvo(...args);
    if (!String(args[0]).includes("livereload")) return socket; // só o socket do livereload
    let escuta = null;
    let envolta = null;
    Object.defineProperty(socket, "onmessage", {
      configurable: true,
      get: () => escuta,
      set(f) {
        if (envolta) socket.removeEventListener("message", envolta);
        escuta = f;
        envolta = f && ((e) => { if (!deveIgnorarRecarga(Date.now(), silenciarAte, e.data)) f.call(socket, e); });
        if (envolta) socket.addEventListener("message", envolta);
      },
    });
    return socket;
  },
});
