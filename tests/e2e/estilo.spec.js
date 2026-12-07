// Estilo, largura e cor. Cada teste abre um navegador "novo", sem
// nada salvo: é como um visitante que nunca entrou no site.
import { test, expect } from "./base.js";

const POST = "/posts/publicado/";
const estilo = (page) => page.locator("html").getAttribute("data-style");

test("visitante novo abre no estilo natal", async ({ page }) => {
  await page.goto(POST);
  await expect(page.locator("html")).toHaveAttribute("data-style", "natal");
});

test("o botão de estilo percorre natal → normal → terminal → retrô → natal e não mexe na URL", async ({ page }) => {
  await page.goto(POST);
  const botao = page.locator(".style-toggle");
  for (const attr of [null, "terminal", "retro", "natal"]) { // null = normal = sem o atributo data-style
    await botao.click();
    if (attr) await expect(page.locator("html")).toHaveAttribute("data-style", attr);
    else await expect(page.locator("html")).not.toHaveAttribute("data-style", /.+/);
    expect(new URL(page.url()).search).toBe("");
  }
});

test("a escolha de estilo é lembrada ao recarregar", async ({ page }) => {
  await page.goto(POST);
  await page.locator(".style-toggle").click(); // normal
  await page.locator(".style-toggle").click(); // terminal
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-style", "terminal");
});

test("um ?v= antigo na URL (do link compartilhável que existia) é ignorado e não é reescrito", async ({ page }) => {
  await page.goto(POST); // primeira visita: anota que já viu o tema temático
  await page.goto(`${POST}?v=rp`);
  await expect(page.locator("html")).toHaveAttribute("data-style", "natal");
  expect(new URL(page.url()).searchParams.get("v")).toBe("rp");
});

test("o botão de largura percorre os 3 tamanhos e a escolha é lembrada ao recarregar", async ({ page }) => {
  await page.goto(POST);
  const botao = page.locator(".width-toggle");
  await botao.click(); // padrão → total
  await expect(page.locator("html")).toHaveAttribute("data-width", "full");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-width", "full");
  await botao.click(); // total → estreita
  await expect(page.locator("html")).toHaveAttribute("data-width", "narrow");
  await botao.click(); // estreita → padrão
  await expect(page.locator("html")).not.toHaveAttribute("data-width", /.+/);
  expect(new URL(page.url()).search).toBe("");
});

test("a cor (claro/escuro) é lembrada, e a URL não muda", async ({ page }) => {
  await page.goto(POST);
  await page.locator(".theme-toggle").click(); // sistema → claro
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(page.url()).not.toMatch(/tema|theme|light|dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("o estilo que o site põe sozinho (janela sazonal) fica marcado; clicar no botão vira escolha da pessoa", async ({ page }) => {
  const guardado = (chave) => page.evaluate((c) => localStorage.getItem(c), chave);
  await page.goto(POST);
  expect(await guardado("estiloAuto")).toBe("natal"); // foi o site, não a pessoa
  await page.locator(".style-toggle").click(); // natal → normal
  expect(await guardado("estilo")).toBe("normal");
  expect(await guardado("estiloAuto")).toBeNull(); // quando a janela acabar, o normal continua
});

test("voltar ao estilo padrão pelo botão também é lembrado (a escolha é sempre gravada)", async ({ page }) => {
  await page.goto(POST);
  const botao = page.locator(".style-toggle");
  for (let i = 0; i < 4; i++) await botao.click(); // dá a volta: natal → ... → natal
  await expect(page.locator("html")).toHaveAttribute("data-style", "natal");
  expect(await page.evaluate(() => localStorage.getItem("estilo"))).toBe("natal");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-style", "natal");
});

test("o ícone do botão mostra o estilo para o qual o clique leva (o próximo da sequência)", async ({ page }) => {
  await page.goto(POST); // natal → o próximo é o normal
  const botao = page.locator(".style-toggle");
  for (const proximo of ["normal", "terminal", "retro", "natal"]) {
    await expect(botao).toHaveAttribute("data-proximo", proximo);
    await expect(botao.locator(`.go-${proximo}`)).toBeVisible();
    await botao.click();
  }
});
