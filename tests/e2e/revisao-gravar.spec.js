// Mudar o status de uma sugestão pelo navegador: os botões da janela de revisão falam com o
// servidor local (scripts/revisao_servidor.py), que grava o revisoes.json. O servidor de teste
// (helpers/servidor-e2e.mjs) sobe esse script na porta 1397, apontando para o site temporário.
// O post fictício `com-revisao-gravar` tem s1, s2 e s3 abertas e s4 aplicada; cada teste mexe numa
// sugestão diferente (os testes rodam em série e compartilham o arquivo do site temporário).
import { test, expect } from "./base.js";

test.describe.configure({ mode: "serial" });

const POST = "/posts/com-revisao-gravar/";
const botao = (page) => page.getByRole("button", { name: "Modo de revisão" });
const item = (page, id) => page.locator(`.rev-item[data-id="${id}"]`);
const marca = (page, id) => page.locator(`.prose mark.rev-marca[data-id="${id}"]`);
const resumo = (page) => page.locator(".rev-contagens");

async function abrir(page) {
  await page.goto(POST);
  await botao(page).click();
}
/** O que o Hugo está servindo agora como revisoes.json (ele recarrega o arquivo quando muda). */
const statusNoArquivo = (page, i) => async () => {
  try {
    return (await (await page.request.get(`${POST}revisoes.json`)).json()).sugestoes[i].status;
  } catch {
    return null; // o Hugo está recarregando: o poll tenta de novo
  }
};

test("com o servidor ligado cada sugestão ganha o botão da ação que faz sentido", async ({ page }) => {
  await abrir(page);
  await expect(page.locator(".rev-servidor")).toContainText("ligado");
  await expect(item(page, "s1").getByRole("button", { name: "Marcar como aplicada" })).toBeVisible();
  await expect(item(page, "s1").getByRole("button", { name: "Descartar" })).toBeVisible();
  await expect(item(page, "s1").getByRole("button", { name: "Reabrir" })).toBeHidden();
  await expect(item(page, "s4").getByRole("button", { name: "Reabrir" })).toBeVisible();
  await expect(item(page, "s4").getByRole("button", { name: "Marcar como aplicada" })).toBeHidden();
});

test("marcar como aplicada: muda a lista, tira a marca do texto, atualiza a contagem e grava o JSON", async ({ page }) => {
  await abrir(page);
  await expect(marca(page, "s1")).toHaveCount(1);
  await expect(resumo(page)).toHaveText("3 abertas, 1 aplicada, 0 descartadas");
  await item(page, "s1").getByRole("button", { name: "Marcar como aplicada" }).click();
  await expect(item(page, "s1")).toHaveAttribute("data-status", "aplicada");
  await expect(item(page, "s1").locator(".rev-selo")).toHaveText("Aplicada");
  await expect(marca(page, "s1")).toHaveCount(0);
  await expect(resumo(page)).toHaveText("2 abertas, 2 aplicadas, 0 descartadas");
  await expect(item(page, "s1").getByRole("button", { name: "Reabrir" })).toBeVisible();
  await expect(item(page, "s1").locator(".rev-atualizada")).toContainText("atualizada em");
  await expect.poll(statusNoArquivo(page, 0)).toBe("aplicada");
});

test("descartar guarda a sugestão como descartada (sai do texto, fica no histórico)", async ({ page }) => {
  await abrir(page);
  await item(page, "s2").getByRole("button", { name: "Descartar" }).click();
  await expect(item(page, "s2")).toHaveAttribute("data-status", "descartada");
  await expect(marca(page, "s2")).toHaveCount(0);
  await expect(item(page, "s2")).toBeVisible(); // continua na lista
  await expect.poll(statusNoArquivo(page, 1)).toBe("descartada");
});

test("reabrir uma sugestão resolvida marca o trecho de novo no texto", async ({ page }) => {
  await abrir(page);
  await expect(marca(page, "s4")).toHaveCount(0);
  await item(page, "s4").getByRole("button", { name: "Reabrir" }).click();
  await expect(item(page, "s4")).toHaveAttribute("data-status", "aberta");
  await expect(marca(page, "s4")).toHaveText("O trecho antigo");
  await expect.poll(statusNoArquivo(page, 3)).toBe("aberta");
});

test("depois de recarregar a página o modo de revisão continua ligado e o status continua gravado", async ({ page }) => {
  await abrir(page);
  await item(page, "s3").getByRole("button", { name: "Marcar como aplicada" }).click();
  await expect.poll(statusNoArquivo(page, 2)).toBe("aplicada");
  await page.reload();
  await expect(botao(page)).toHaveAttribute("aria-pressed", "true");
  await expect(item(page, "s3")).toHaveAttribute("data-status", "aplicada");
});

test("desligar o modo de revisão vale também depois de recarregar", async ({ page }) => {
  await abrir(page);
  await botao(page).click();
  await page.reload();
  await expect(botao(page)).toHaveAttribute("aria-pressed", "false");
});

test("com o servidor desligado não há botões de ação e a janela diz como ligar", async ({ page }) => {
  await page.route("**/127.0.0.1:1397/**", (r) => r.abort());
  await abrir(page);
  await expect(page.locator(".rev-servidor")).toContainText("desligado");
  await expect(page.locator(".rev-servidor")).toContainText("python scripts/revisao_servidor.py");
  await expect(page.getByRole("button", { name: "Marcar como aplicada" })).toHaveCount(0);
  await expect(page.locator(".rev-acoes button:visible")).toHaveCount(0);
  await expect(marca(page, "s4")).toHaveCount(1); // o resto do modo de revisão funciona (s4 foi reaberta antes)
});

test("erro do servidor aparece na janela e não muda nada na tela", async ({ page }) => {
  await page.route("**/127.0.0.1:1397/status", (r) =>
    r.request().method() === "OPTIONS"
      ? r.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "POST" } })
      : r.fulfill({ status: 404, headers: { "access-control-allow-origin": "*", "content-type": "application/json" }, body: JSON.stringify({ ok: false, erro: "não existe a sugestão 's1'" }) }),
  );
  await abrir(page);
  const antes = await item(page, "s1").getAttribute("data-status");
  await item(page, "s1").getByRole("button", { name: "Descartar" }).click();
  await expect(page.locator(".rev-servidor")).toContainText("não existe a sugestão");
  await expect(item(page, "s1")).toHaveAttribute("data-status", antes);
});
