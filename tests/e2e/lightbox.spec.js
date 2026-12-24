// Visualizador de imagens (lightbox): clicar numa imagem do post abre um <dialog> com a versão
// ampliada; setas, botões e Esc navegam e fecham. O post fictício `com-imagens` tem 3 imagens com
// zoom (a 3ª, `#sem-zoom`, não conta) e a 1ª tem legenda.
import { test, expect } from "./base.js";

const POST = "/posts/com-imagens/";
const dialogo = (page) => page.locator("#lightbox");
const imagens = (page) => page.locator("a.img-zoom");
const mostrada = (page) => page.locator("#lightbox .lightbox-img");

test("clicar numa imagem abre o visualizador com a versão ampliada e a legenda", async ({ page }) => {
  await page.goto(POST);
  await expect(dialogo(page)).toBeHidden();
  const href = await imagens(page).first().getAttribute("href");
  await imagens(page).first().click();
  await expect(dialogo(page)).toBeVisible();
  await expect(mostrada(page)).toHaveAttribute("src", new RegExp(href.split("/").pop()));
  await expect(mostrada(page)).toHaveAttribute("alt", "Quadrado vermelho");
  await expect(page.locator("#lightbox .lightbox-legenda")).toHaveText("Primeira legenda");
  await expect(page.locator("#lightbox .lightbox-contador")).toHaveText("1 / 3");
  expect(page.url()).toContain(POST); // não navegou para o arquivo da imagem
});

test("a imagem ampliada realmente carrega e é maior que a da página", async ({ page }) => {
  await page.goto(POST);
  await imagens(page).first().click();
  await expect.poll(() => mostrada(page).evaluate((i) => i.complete && i.naturalWidth)).toBe(1600);
});

test("setas do teclado e botões passam as imagens, dando a volta nas pontas", async ({ page }) => {
  await page.goto(POST);
  await imagens(page).first().click();
  const contador = page.locator("#lightbox .lightbox-contador");
  await page.keyboard.press("ArrowRight");
  await expect(contador).toHaveText("2 / 3");
  await expect(mostrada(page)).toHaveAttribute("alt", "Quadrado verde");
  await expect(page.locator("#lightbox .lightbox-legenda")).toBeHidden(); // a 2ª não tem legenda
  await page.getByRole("button", { name: "Próxima imagem" }).click();
  await expect(contador).toHaveText("3 / 3");
  await page.getByRole("button", { name: "Próxima imagem" }).click();
  await expect(contador).toHaveText("1 / 3"); // voltou ao começo
  await page.keyboard.press("ArrowLeft");
  await expect(contador).toHaveText("3 / 3"); // e do começo para o fim
  await page.getByRole("button", { name: "Imagem anterior" }).click();
  await expect(contador).toHaveText("2 / 3");
});

test("Esc, o botão de fechar e o clique no fundo fecham o visualizador", async ({ page }) => {
  await page.goto(POST);
  await imagens(page).first().click();
  await page.keyboard.press("Escape");
  await expect(dialogo(page)).toBeHidden();

  await imagens(page).first().click();
  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(dialogo(page)).toBeHidden();

  await imagens(page).first().click();
  await page.mouse.click(700, 20); // fundo: faixa vazia no topo, longe da imagem e dos botões
  await expect(dialogo(page)).toBeHidden();
});

test("clicar na própria imagem ampliada não fecha", async ({ page }) => {
  await page.goto(POST);
  await imagens(page).first().click();
  await mostrada(page).click();
  await expect(dialogo(page)).toBeVisible();
});

test("a imagem com #sem-zoom não abre o visualizador", async ({ page }) => {
  await page.goto(POST);
  await page.locator('img[alt="Quadrado azul pequeno"]').click();
  await expect(dialogo(page)).toBeHidden();
});

test("Ctrl+clique mantém o comportamento do link (não abre o visualizador)", async ({ page, context }) => {
  await page.goto(POST);
  const nova = context.waitForEvent("page");
  await imagens(page).first().click({ modifiers: ["Control"] });
  await nova;
  await expect(dialogo(page)).toBeHidden();
});

test("funciona nos quatro estilos e nas duas cores (botões legíveis e visíveis)", async ({ page }) => {
  await page.goto(POST);
  for (const estilo of ["", "terminal", "retro", "natal"]) {
    for (const cor of ["light", "dark"]) {
      await page.evaluate(([e, c]) => {
        const r = document.documentElement;
        e ? r.setAttribute("data-style", e) : r.removeAttribute("data-style");
        r.setAttribute("data-theme", c);
      }, [estilo, cor]);
      await imagens(page).first().click();
      await expect(dialogo(page), `${estilo || "normal"}/${cor}`).toBeVisible();
      await expect(page.getByRole("button", { name: "Fechar" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Próxima imagem" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialogo(page)).toBeHidden();
    }
  }
});

test("no celular o visualizador cabe na tela e os botões continuam clicáveis", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto(POST);
  await imagens(page).first().click();
  const caixa = await mostrada(page).boundingBox();
  expect(caixa.width).toBeLessThanOrEqual(375);
  await page.getByRole("button", { name: "Próxima imagem" }).click();
  await expect(page.locator("#lightbox .lightbox-contador")).toHaveText("2 / 3");
});
