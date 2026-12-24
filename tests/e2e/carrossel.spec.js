// Carrossel de imagens (shortcode `carrossel`): faixa com rolagem e "snap", setas, bolinhas e
// integração com o visualizador. O post fictício `com-carrossel` tem 4 imagens (a 3ª em pé).
import { test, expect } from "./base.js";

const POST = "/posts/com-carrossel/";
const faixa = (page) => page.locator(".carrossel-faixa");
const aviso = (page) => page.locator(".carrossel-aviso");
const bolinhas = (page) => page.locator(".carrossel-bolinha");
const proxima = (page) => page.getByRole("button", { name: "Próxima imagem" });
const anterior = (page) => page.getByRole("button", { name: "Imagem anterior" });
// posição da rolagem em "slides" (0, 1, 2...): independe da largura da tela
const posicao = (page) => faixa(page).evaluate((f) => Math.round(f.scrollLeft / f.clientWidth));
const esperarSlide = (page, n) => expect.poll(() => posicao(page)).toBe(n);

test("começa no primeiro slide, com aviso, uma bolinha por imagem e a seta de voltar desabilitada", async ({ page }) => {
  await page.goto(POST);
  await expect(bolinhas(page)).toHaveCount(4);
  await expect(bolinhas(page).first()).toHaveAttribute("aria-current", "true");
  await expect(aviso(page)).toHaveText("Imagem 1 de 4");
  await expect(anterior(page)).toBeDisabled();
  await expect(proxima(page)).toBeEnabled();
});

test("a seta passa os slides e as pontas desabilitam as setas (sem dar a volta)", async ({ page }) => {
  await page.goto(POST);
  await proxima(page).click();
  await esperarSlide(page, 1);
  await expect(aviso(page)).toHaveText("Imagem 2 de 4");
  await expect(bolinhas(page).nth(1)).toHaveAttribute("aria-current", "true");
  await proxima(page).click();
  await esperarSlide(page, 2);
  await proxima(page).click();
  await esperarSlide(page, 3);
  await expect(aviso(page)).toHaveText("Imagem 4 de 4");
  await expect(proxima(page)).toBeDisabled();
  await anterior(page).click();
  await esperarSlide(page, 2);
  await expect(proxima(page)).toBeEnabled();
});

test("clicar numa bolinha vai direto ao slide", async ({ page }) => {
  await page.goto(POST);
  await bolinhas(page).nth(3).click();
  await esperarSlide(page, 3);
  await expect(aviso(page)).toHaveText("Imagem 4 de 4");
  await bolinhas(page).nth(1).click();
  await esperarSlide(page, 1);
});

test("rolar a faixa (dedo, roda ou setas do teclado) atualiza bolinhas, aviso e setas", async ({ page }) => {
  await page.goto(POST);
  await faixa(page).focus();
  await page.keyboard.press("ArrowRight"); // rolagem nativa do navegador numa faixa focada
  await expect.poll(() => posicao(page)).toBeGreaterThan(0);
  await esperarSlide(page, 1);
  await expect(aviso(page)).toHaveText("Imagem 2 de 4");
  await expect(anterior(page)).toBeEnabled();
});

test("cada slide ocupa a faixa toda e a foto em pé cabe na altura (sem estourar a tela)", async ({ page }) => {
  await page.goto(POST);
  const largura = await faixa(page).evaluate((f) => f.clientWidth);
  const slide = await page.locator(".carrossel-faixa .img").nth(2).evaluate((e) => e.getBoundingClientRect().width);
  expect(Math.round(slide)).toBe(largura);
  // as imagens são `loading="lazy"`: só carregam quando o slide chega perto, então vai até ele
  await bolinhas(page).nth(2).click();
  const imgAlta = page.locator('.carrossel-faixa img[alt="Retângulo alto amarelo"]');
  await expect.poll(() => imgAlta.evaluate((i) => i.complete && i.naturalWidth)).toBeGreaterThan(0);
  const alta = await imgAlta.boundingBox();
  expect(alta.height).toBeLessThanOrEqual(900 * 0.7 + 1);
  expect(alta.width).toBeLessThan(alta.height); // continua em pé
  expect(alta.width / alta.height).toBeCloseTo(600 / 900, 1); // e sem distorcer
});

test("a legenda aparece sob a imagem do slide", async ({ page }) => {
  await page.goto(POST);
  await expect(page.locator(".carrossel-faixa .img-legenda").first()).toHaveText("Primeira legenda");
});

test("clicar numa imagem do carrossel abre o visualizador nela (a galeria inclui só as imagens do post, na ordem)", async ({ page }) => {
  await page.goto(POST);
  await bolinhas(page).nth(2).click();
  await esperarSlide(page, 2);
  await page.locator(".carrossel-faixa .img-zoom").nth(2).click();
  await expect(page.locator("#lightbox")).toBeVisible();
  await expect(page.locator("#lightbox .lightbox-img")).toHaveAttribute("alt", "Retângulo alto amarelo");
  await expect(page.locator("#lightbox .lightbox-contador")).toHaveText("3 / 5"); // 4 do carrossel + 1 solta
});

test("ao fechar o visualizador depois de navegar, o carrossel vai para a imagem em que o leitor parou", async ({ page }) => {
  await page.goto(POST);
  await page.locator(".carrossel-faixa .img-zoom").first().click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await esperarSlide(page, 2);
  await expect(aviso(page)).toHaveText("Imagem 3 de 4");
});

test("funciona nos quatro estilos e nas duas cores (setas e bolinhas visíveis)", async ({ page }) => {
  await page.goto(POST);
  for (const estilo of ["", "terminal", "retro", "natal"]) {
    for (const cor of ["light", "dark"]) {
      await page.evaluate(([e, c]) => {
        const r = document.documentElement;
        e ? r.setAttribute("data-style", e) : r.removeAttribute("data-style");
        r.setAttribute("data-theme", c);
      }, [estilo, cor]);
      await expect(proxima(page), `${estilo || "normal"}/${cor}`).toBeVisible();
      await expect(bolinhas(page).first()).toBeVisible();
    }
  }
});

test("no celular o carrossel cabe na largura e continua navegável", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto(POST);
  const caixa = await page.locator(".carrossel").boundingBox();
  expect(caixa.width).toBeLessThanOrEqual(375);
  await proxima(page).click();
  await esperarSlide(page, 1);
});

test("a imagem solta fora do carrossel continua comum (sem setas) e entra na galeria do visualizador", async ({ page }) => {
  await page.goto(POST);
  await expect(page.locator(".carrossel")).toHaveCount(1);
  await page.locator('img[alt="Imagem solta fora do carrossel"]').click();
  await expect(page.locator("#lightbox .lightbox-contador")).toHaveText("5 / 5");
});
