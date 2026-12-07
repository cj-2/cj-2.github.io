// O estilo sazonal só existe na época dele. Usa o segundo site de teste (porta 1398), onde o natal
// vai só de 15 a 20 de dezembro, e fixa o relógio do navegador (page.clock) para o dia que o teste
// quiser. Usa o `test` do Playwright direto (não o de ./base.js, que fecha o seletor).
import { test, expect } from "@playwright/test";

test.use({ baseURL: "http://127.0.0.1:1398" });

const POST = "/posts/publicado/";
const FORA = new Date("2026-06-15T12:00:00");
const DENTRO = new Date("2026-12-17T12:00:00");

const guardado = (page, chave) => page.evaluate((c) => localStorage.getItem(c), chave);
const opcoesVisiveis = (page) => page.locator(".seletor-opcao:visible input").evaluateAll((els) => els.map((e) => e.value));
const estilo = (page) => page.locator("html").getAttribute("data-style");

test("dentro da época o seletor oferece os 4 estilos, com o natal marcado", async ({ page }) => {
  await page.clock.setFixedTime(DENTRO);
  await page.goto(POST);
  expect(await opcoesVisiveis(page)).toEqual(["natal", "terminal", "normal", "retro"]);
  await expect(page.locator('#seletor-tema input[value="natal"]')).toBeChecked();
});

test("fora da época o seletor não oferece o natal e abre no estilo padrão", async ({ page }) => {
  await page.clock.setFixedTime(FORA);
  await page.goto(POST);
  await expect(page.locator("#seletor-tema")).toBeVisible();
  expect(await opcoesVisiveis(page)).toEqual(["terminal", "normal", "retro"]);
  await expect(page.locator('#seletor-tema input[value="normal"]')).toBeChecked();
  await expect(page.locator('.seletor-msg[data-quando="primeira"]')).toBeVisible();
  expect(await estilo(page)).toBeNull();
});

test("fora da época o botão de estilo do menu pula o natal", async ({ page }) => {
  await page.clock.setFixedTime(FORA);
  await page.addInitScript(() => localStorage.setItem("seletorVisto", "1"));
  await page.goto(POST);
  const botao = page.locator(".style-toggle");
  const visto = [];
  for (let i = 0; i < 3; i++) {
    await botao.click();
    visto.push(await estilo(page));
  }
  expect(visto).toEqual(["retro", "terminal", null]); // normal → retrô → terminal → normal (sem natal)
});

test("quando a época acaba, quem estava no natal (por escolha própria) volta ao padrão", async ({ page }) => {
  await page.clock.setFixedTime(FORA);
  await page.addInitScript(() => {
    localStorage.setItem("estilo", "natal");
    localStorage.setItem("estiloTematicoVisto", "natal:2025");
    localStorage.setItem("seletorVisto", "1");
  });
  await page.goto(POST);
  expect(await estilo(page)).toBeNull(); // padrão = normal
  expect(await guardado(page, "estilo")).toBeNull();
  await expect(page.locator("#seletor-tema")).toBeHidden();
});

test("fora da época um link com ?v= do natal é ignorado", async ({ page }) => {
  await page.clock.setFixedTime(FORA);
  await page.addInitScript(() => localStorage.setItem("seletorVisto", "1"));
  await page.goto(`${POST}?v=xp`);
  expect(await estilo(page)).toBeNull();
  expect(new URL(page.url()).searchParams.get("v")).toBe("np"); // o site reescreve com o estilo que vale
});
