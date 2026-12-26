// Sugestão aberta cujo trecho não está mais no texto: "Parece já corrigida" (o texto da sugestão está
// no artigo) ou "sem lugar" (nem um nem outro), e o filtro "Trecho sumiu". O post fictício
// `com-revisao-corrigida` tem s1 (parece corrigida), s2 (sem lugar), s3 (trecho presente) e s4 (aplicada).
// O último teste grava no JSON do site temporário (pelo scripts/revisao_servidor.py).
import { test, expect } from "./base.js";

test.describe.configure({ mode: "serial" });

const POST = "/posts/com-revisao-corrigida/";
const botao = (page) => page.getByRole("button", { name: "Modo de revisão" });
const item = (page, id) => page.locator(`.rev-item[data-id="${id}"]`);
const sumiu = (page) => page.getByRole("button", { name: "Trecho sumiu" });
const ids = (page) => page.locator(".rev-item:visible").evaluateAll((lis) => lis.map((l) => l.dataset.id));

test("trecho sumiu mas o texto da sugestão está no artigo: 'Parece já corrigida'", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await expect(item(page, "s1")).toHaveAttribute("data-situacao", "parece-corrigida");
  await expect(item(page, "s1").locator(".rev-aviso")).toContainText("Parece já corrigida");
  await expect(item(page, "s1").locator(".rev-ir")).toBeHidden();
  await expect(page.locator('mark.rev-marca[data-id="s1"]')).toHaveCount(0);
});

test("trecho sumiu e o texto da sugestão também não está: continua o aviso de 'sem lugar'", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await expect(item(page, "s2")).toHaveAttribute("data-situacao", "sem-lugar");
  await expect(item(page, "s2").locator(".rev-aviso")).toContainText("não está mais no texto");
  await expect(item(page, "s2").locator(".rev-aviso")).not.toContainText("Parece já corrigida");
});

test("sugestão com o trecho no texto e sugestão aplicada não ganham aviso nenhum", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await expect(item(page, "s3").locator(".rev-aviso")).toBeHidden();
  await expect(item(page, "s4").locator(".rev-aviso")).toBeHidden();
});

test("o filtro 'Trecho sumiu' deixa só as abertas sem lugar no texto", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await expect(sumiu(page)).toHaveAttribute("aria-pressed", "false");
  expect(await ids(page)).toEqual(["s1", "s2", "s3", "s4"]);
  await sumiu(page).click();
  await expect(sumiu(page)).toHaveAttribute("aria-pressed", "true");
  expect(await ids(page)).toEqual(["s1", "s2"]);
  await expect(page.locator(".prose mark.rev-marca")).toHaveCount(0); // s3 saiu do filtro, então sem marca
  await sumiu(page).click();
  expect(await ids(page)).toEqual(["s1", "s2", "s3", "s4"]);
});

test("'Trecho sumiu' se combina com o tipo, aparece o 'Limpar filtros' e o estado sobrevive ao recarregamento", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await sumiu(page).click();
  await page.locator(".rev-filtro-tipo").selectOption("crase");
  expect(await ids(page)).toEqual(["s1"]);
  await page.reload();
  await expect(sumiu(page)).toHaveAttribute("aria-pressed", "true");
  expect(await ids(page)).toEqual(["s1"]);
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(sumiu(page)).toHaveAttribute("aria-pressed", "false");
  expect(await ids(page)).toEqual(["s1", "s2", "s3", "s4"]);
});

test("com o servidor ligado, confirmar a correção é um clique: marca como aplicada e o aviso some", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await item(page, "s1").getByRole("button", { name: "Marcar como aplicada" }).click();
  await expect(item(page, "s1")).toHaveAttribute("data-status", "aplicada");
  await expect(item(page, "s1")).toHaveAttribute("data-situacao", "aplicada");
  await expect(item(page, "s1").locator(".rev-aviso")).toBeHidden();
  await expect(page.locator(".rev-contagens")).toHaveText("2 abertas, 2 aplicadas, 0 descartadas");
});
