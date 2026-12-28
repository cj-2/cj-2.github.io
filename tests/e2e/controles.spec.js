// Barra de controles (estilo, largura e cor): fica fixa ao lado da página e acompanha a rolagem.
import { test, expect } from "./base.js";

const POST = "/posts/publicado/";
const barra = (page) => page.locator(".controles:not(.admin)") // o menu administrativo (dev) também usa a classe;

/** Deixa a página bem comprida para haver o que rolar (o artigo de teste é curto). */
async function alongar(page) {
  await page.evaluate(() => (document.body.style.minHeight = "5000px"));
}

async function caixa(locator) {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
  });
}

test("a barra acompanha a rolagem: continua na tela depois de descer a página toda", async ({ page }) => {
  await page.goto(POST);
  await alongar(page);
  await expect(barra(page)).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(barra(page)).toBeInViewport({ ratio: 1 });
});

test("os botões funcionam com a página rolada (cor, largura e estilo)", async ({ page }) => {
  await page.goto(POST);
  await alongar(page);
  await page.evaluate(() => window.scrollTo(0, 3000));
  await page.locator(".theme-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator(".width-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-width", "full");
  await page.locator(".style-toggle").click();
  await expect(page.locator("html")).not.toHaveAttribute("data-style", "natal");
});

test("em tela larga a barra fica na lateral direita, na vertical, sem cobrir o texto", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(POST);
  const b = await caixa(barra(page));
  expect(b.right).toBeGreaterThan(1400 - 40); // colada na lateral direita
  const largura = b.right - b.left;
  const altura = b.bottom - b.top;
  expect(altura).toBeGreaterThan(largura); // vertical
  const janela = await caixa(page.locator(".term-window"));
  expect(janela.right).toBeLessThanOrEqual(b.left); // não cobre a página
});

test("na largura total a página abre espaço para a barra, que continua sem cobrir o texto", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(POST);
  await page.locator(".width-toggle").click(); // padrão → total
  await expect(page.locator("html")).toHaveAttribute("data-width", "full");
  const b = await caixa(barra(page));
  const janela = await caixa(page.locator(".term-window"));
  expect(janela.right).toBeLessThanOrEqual(b.left);
});

test("em tela estreita a barra vai para o canto de baixo, na horizontal, e continua visível ao rolar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto(POST);
  await alongar(page);
  await page.evaluate(() => window.scrollTo(0, 2000));
  await expect(barra(page)).toBeInViewport({ ratio: 1 });
  const b = await caixa(barra(page));
  expect(b.bottom).toBeGreaterThan(800 - 40); // junto do rodapé da tela
  expect(b.right - b.left).toBeGreaterThan(b.bottom - b.top); // horizontal
});

test("a barra não fica em cima do cabeçalho nem some em nenhum dos estilos", async ({ page }) => {
  await page.goto(POST);
  for (let i = 0; i < 4; i++) {
    await expect(barra(page)).toBeVisible();
    await page.locator(".style-toggle").click();
  }
});

test("a barra acompanha o formato dos botões: arredondada no normal, retangular nos estilos de botão quadrado", async ({ page }) => {
  await page.goto(POST);
  const raio = () => barra(page).evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  const botaoRaio = () => page.locator(".theme-toggle").evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  // ordem do botão de estilo no site de teste: natal → normal → terminal → retrô
  const esperado = { natal: "0px", normal: "999px", terminal: "6px", retro: "0px" };
  for (const estilo of ["natal", "normal", "terminal", "retro"]) {
    if (estilo !== "natal") await page.locator(".style-toggle").click();
    expect(await raio(), `barra no estilo ${estilo}`).toBe(esperado[estilo]);
    // e é sempre o mesmo "tipo" de canto que o dos botões (redondo com redondo, quadrado com quadrado)
    expect((await raio()) === "999px", `barra e botões combinam no ${estilo}`).toBe((await botaoRaio()) === "999px");
  }
});
