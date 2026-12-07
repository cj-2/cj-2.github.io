// Seletor de estilo da primeira visita. O site de teste tem uma janela sazonal que cobre o ano
// todo (fixtures/estilos.toml), então um visitante novo cai no caso "sazonal". Para testar a
// "primeira" visita comum, simulamos quem já viu o sazonal deste ano (estiloTematicoVisto).
// Usa o `test` do Playwright direto (não o de ./base.js, que fecha o diálogo).
import { test, expect } from "@playwright/test";

const POST = "/posts/publicado/";
const ANO = new Date().getFullYear();

/** Visitante novo FORA de uma janela sazonal: já viu a deste ano, mas nunca escolheu estilo. */
const comoPrimeiraVisita = (page) =>
  page.addInitScript((id) => {
    if (!localStorage.getItem("estiloTematicoVisto")) localStorage.setItem("estiloTematicoVisto", id);
  }, `natal:${ANO}`);

const guardado = (page, chave) => page.evaluate((c) => localStorage.getItem(c), chave);
const dialogo = (page) => page.locator("#seletor-tema");
const estilo = (page) => page.locator("html").getAttribute("data-style");
// O evento "close" do <dialog> chega um instante depois de ele sumir da tela, e é nele que o tema.js
// grava ou desfaz o estilo: por isso estes testes esperam o resultado (poll) em vez de ler na hora.
const esperarGuardado = (page, chave, valor) => expect.poll(() => guardado(page, chave)).toBe(valor);
const esperarEstilo = (page, valor) => expect.poll(() => estilo(page)).toBe(valor);

test("visitante novo vê o seletor aberto, com o estilo da época marcado e a mensagem sazonal", async ({ page }) => {
  await page.goto(POST);
  await expect(dialogo(page)).toBeVisible();
  await expect(page.locator('#seletor-tema input[value="natal"]')).toBeChecked();
  await expect(page.locator('.seletor-msg[data-quando="sazonal"]')).toBeVisible();
  await expect(page.locator('.seletor-msg[data-quando="primeira"]')).toBeHidden();
  await expect(page.locator(".seletor-estacao")).toHaveText("natal");
});

test("a primeira visita comum mostra a mensagem geral e marca o estilo padrão (normal)", async ({ page }) => {
  await comoPrimeiraVisita(page);
  await page.goto(POST);
  await expect(dialogo(page)).toBeVisible();
  await expect(page.locator('#seletor-tema input[value="normal"]')).toBeChecked();
  await expect(page.locator('.seletor-msg[data-quando="primeira"]')).toBeVisible();
  await expect(page.locator('.seletor-msg[data-quando="sazonal"]')).toBeHidden();
});

test("marcar uma opção mostra a prévia na hora, ainda sem gravar", async ({ page }) => {
  await comoPrimeiraVisita(page);
  await page.goto(POST);
  await page.locator('.seletor-opcao[data-estilo="terminal"]').click();
  expect(await estilo(page)).toBe("terminal");
  expect(await guardado(page, "estilo")).toBeNull();
});

test("Continuar grava a escolha, fecha o diálogo e ela vale ao recarregar sem abrir de novo", async ({ page }) => {
  await comoPrimeiraVisita(page);
  await page.goto(POST);
  await page.locator('.seletor-opcao[data-estilo="retro"]').click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(dialogo(page)).toBeHidden();
  await esperarGuardado(page, "estilo", "retro");
  await page.reload();
  await expect(dialogo(page)).toBeHidden();
  expect(await estilo(page)).toBe("retro");
});

test("Continuar sem trocar também grava: o estilo marcado vira escolha da pessoa", async ({ page }) => {
  await comoPrimeiraVisita(page);
  await page.goto(POST);
  await page.getByRole("button", { name: "Continuar" }).click();
  await esperarGuardado(page, "estilo", "normal");
});

test("na época sazonal, confirmar o estilo da época o torna escolha da pessoa (não volta ao padrão no fim da janela)", async ({ page }) => {
  await page.goto(POST);
  expect(await guardado(page, "estiloAuto")).toBe("natal"); // o site escolheu...
  await page.getByRole("button", { name: "Continuar" }).click();
  await esperarGuardado(page, "estiloAuto", null); // ...agora a pessoa confirmou
  await esperarGuardado(page, "estilo", "natal");
});

test("Esc desfaz a prévia (volta ao estilo de antes) e não grava estilo, mas não reabre na próxima visita", async ({ page }) => {
  await page.goto(POST); // sazonal: começa no natal
  await page.locator('.seletor-opcao[data-estilo="terminal"]').click();
  expect(await estilo(page)).toBe("terminal");
  await page.keyboard.press("Escape");
  await expect(dialogo(page)).toBeHidden();
  await esperarEstilo(page, "natal");
  await page.reload();
  await expect(dialogo(page)).toBeHidden();
});

test("quem já tinha escolhido um estilo nunca vê o seletor fora da época sazonal", async ({ page }) => {
  await page.addInitScript((id) => {
    localStorage.setItem("estiloTematicoVisto", id);
    localStorage.setItem("estilo", "terminal");
  }, `natal:${ANO}`);
  await page.goto(POST);
  await expect(dialogo(page)).toBeHidden();
  expect(await estilo(page)).toBe("terminal");
});

test("o foco vai para dentro do diálogo e o botão de estilo do menu continua existindo para mudar depois", async ({ page }) => {
  await page.goto(POST);
  const dentro = await page.evaluate(() => document.getElementById("seletor-tema").contains(document.activeElement));
  expect(dentro).toBe(true);
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.locator(".style-toggle")).toBeVisible();
});
