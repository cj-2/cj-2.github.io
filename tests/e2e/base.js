// `test` dos testes de navegador que NÃO são sobre o seletor de estilo. Visitante novo vê o
// seletor aberto (um <dialog> modal que bloqueia cliques no resto da página), então aqui ele é
// fechado assim que a página carrega: os testes seguem como "visitante novo", só sem o diálogo na
// frente. O seletor em si é testado em seletor.spec.js, que usa o `test` do Playwright direto.
import { test as base, expect } from "@playwright/test";

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      // Roda depois do tema.js (defer), que é quem abre o diálogo. Fechar sem escolher nada
      // não altera o estilo nem o que está salvo, além de "seletorVisto".
      document.addEventListener("DOMContentLoaded", () => document.getElementById("seletor-tema")?.close());
    });
    await use(page);
  },
});
export { expect };
