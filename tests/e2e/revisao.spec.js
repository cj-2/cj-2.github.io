// Revisão no texto (só em desenvolvimento): o botão "Modo de revisão" marca, dentro do artigo, os
// trechos das sugestões abertas; a lista mostra todas (até as aplicadas e descartadas). O post
// fictício `com-revisao` tem 7 sugestões: 5 abertas (uma com o trecho quebrado em duas linhas, uma
// que escolhe a 2ª ocorrência de "banana" e uma cujo trecho não existe mais), 1 aplicada e 1 descartada.
import { test, expect } from "./base.js";

const POST = "/posts/com-revisao/";
const botao = (page) => page.getByRole("button", { name: "Modo de revisão" });
const painel = (page) => page.locator("#revisao-painel");
const marcas = (page) => page.locator(".prose mark.rev-marca");

test("sem ligar o modo de revisão o texto fica limpo e a lista escondida", async ({ page }) => {
  await page.goto(POST);
  await expect(botao(page)).toHaveAttribute("aria-pressed", "false");
  await expect(painel(page)).toBeHidden();
  await expect(marcas(page)).toHaveCount(0);
});

test("ligar marca no texto o trecho de cada sugestão aberta que existe no artigo", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await expect(botao(page)).toHaveAttribute("aria-pressed", "true");
  await expect(painel(page)).toBeVisible();
  await expect(page.locator('mark.rev-marca[data-id="s1"]')).toHaveText("Eu fui na loja");
  await expect(page.locator('mark.rev-marca[data-id="s2"]')).toHaveText("Voce sabe");
});

test("trecho que atravessa uma quebra de linha do texto também é marcado", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  const texto = await page.locator('mark.rev-marca[data-id="s3"]').allInnerTexts();
  expect(texto.join("").replace(/\s+/g, " ")).toBe("o trecho quebra de linha");
});

test("'ocorrencia' escolhe qual repetição marcar (a 2ª banana)", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  const marca = page.locator('mark.rev-marca[data-id="s4"]');
  await expect(marca).toHaveCount(1);
  // quantas letras do parágrafo vêm antes da marca: tem de ser DEPOIS da 1ª banana
  const { antesDaMarca, primeira } = await marca.evaluate((m) => {
    const p = m.closest("p");
    const r = document.createRange();
    r.setStart(p, 0);
    r.setEndBefore(m);
    return { antesDaMarca: r.toString().length, primeira: p.textContent.indexOf("banana") };
  });
  expect(antesDaMarca).toBeGreaterThan(primeira);
});

test("aplicadas, descartadas e sugestão sem lugar não são marcadas, mas continuam na lista", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await expect(page.locator(".rev-item")).toHaveCount(7);
  for (const id of ["s5", "s6", "s7"]) await expect(page.locator(`mark.rev-marca[data-id="${id}"]`)).toHaveCount(0);
  await expect(page.locator('.rev-item[data-id="s5"]')).toContainText("Aplicada");
  await expect(page.locator('.rev-item[data-id="s6"]')).toContainText("Descartada");
  await expect(page.locator('.rev-item[data-id="s7"] .rev-aviso')).toBeVisible();
  await expect(page.locator('.rev-item[data-id="s7"] .rev-aviso')).toContainText("não está mais no texto");
});

test("desligar tira as marcas e devolve o texto exatamente como era", async ({ page }) => {
  await page.goto(POST);
  const original = await page.locator(".prose").innerHTML();
  await botao(page).click();
  await expect(marcas(page).first()).toBeVisible();
  await botao(page).click();
  await expect(marcas(page)).toHaveCount(0);
  await expect(painel(page)).toBeHidden();
  expect(await page.locator(".prose").innerHTML()).toBe(original);
});

test("'Ver no texto' destaca a marca e clicar na marca destaca a sugestão na lista", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await page.locator('.rev-item[data-id="s2"] .rev-ir').click();
  await expect(page.locator('mark.rev-marca[data-id="s2"]')).toHaveClass(/rev-foco/);
  await page.locator('mark.rev-marca[data-id="s1"]').click();
  await expect(page.locator('.rev-item[data-id="s1"]')).toHaveClass(/rev-foco/);
});

test("só quem tem trecho no texto ganha o 'Ver no texto'", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await expect(page.locator('.rev-item[data-id="s1"] .rev-ir')).toBeVisible();
  await expect(page.locator('.rev-item[data-id="s5"] .rev-ir')).toBeHidden();
  await expect(page.locator('.rev-item[data-id="s7"] .rev-ir')).toBeHidden();
});

test("post sem revisoes.json não tem botão de revisão", async ({ page }) => {
  await page.goto("/posts/publicado/");
  await expect(botao(page)).toHaveCount(0);
});

test("a lista é uma janela flutuante: fica fixa na tela mesmo rolando a página", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  expect(await painel(page).evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
  const antes = await painel(page).boundingBox();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const depois = await painel(page).boundingBox();
  expect(depois.y).toBeCloseTo(antes.y, 0);
  await expect(painel(page)).toBeInViewport();
});

test("a janela flutuante cabe na tela e rola por dentro quando há muitas sugestões", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 400 });
  await page.goto(POST);
  await botao(page).click();
  const caixa = await painel(page).boundingBox();
  expect(caixa.height).toBeLessThanOrEqual(400);
  expect(await painel(page).evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
});

test("o botão de fechar da janela desliga o modo de revisão", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await painel(page).getByRole("button", { name: "Fechar revisão" }).click();
  await expect(painel(page)).toBeHidden();
  await expect(botao(page)).toHaveAttribute("aria-pressed", "false");
  await expect(marcas(page)).toHaveCount(0);
});

// O `hugo server` manda "reload" quando o revisoes.json muda; o revisao-recarga.js descarta esse aviso
// por alguns segundos depois de uma gravação (senão a tela pisca). O livereload.js de verdade não roda
// nos testes (o servidor sobe com --disableLiveReload), então aqui um WebSocket falso faz o papel dele.
test("o aviso de reload do livereload é descartado logo depois de uma gravação, e só ele", async ({ page }) => {
  let servidor;
  await page.routeWebSocket(/livereload/, (ws) => { servidor = ws; });
  await page.goto(POST);
  await page.evaluate(() => {
    window.__recebidas = [];
    const s = new WebSocket("ws://127.0.0.1:1399/livereload");
    s.onmessage = (e) => window.__recebidas.push(JSON.parse(e.data).command);
  });
  await expect.poll(() => !!servidor).toBe(true);
  const reload = JSON.stringify({ command: "reload", path: "/posts/x/" });
  const hello = JSON.stringify({ command: "hello", protocols: [] });

  servidor.send(reload); // sem gravação recente: o reload passa (o autor editou o texto, por exemplo)
  await expect.poll(() => page.evaluate(() => window.__recebidas)).toEqual(["reload"]);

  await page.evaluate(() => window.revisaoSilenciarRecarga());
  servidor.send(reload); // logo depois de gravar: descartado
  servidor.send(hello); // outras mensagens passam
  await expect.poll(() => page.evaluate(() => window.__recebidas)).toEqual(["reload", "hello"]);
});

// ---- Filtros da janela (status e tipo) ----
const filtroStatus = (page, nome) => page.locator(".rev-filtros").getByRole("button", { name: nome });
const filtroTipo = (page) => page.locator(".rev-filtro-tipo");
const visiveis = (page) => page.locator(".rev-item:visible");
const ids = async (page) => (await visiveis(page).evaluateAll((lis) => lis.map((l) => l.dataset.id)));

test("os filtros começam livres: três botões de status ligados, tipo 'Todos' e todas as sugestões à vista", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  for (const nome of ["Abertas", "Aplicadas", "Descartadas"]) await expect(filtroStatus(page, nome)).toHaveAttribute("aria-pressed", "true");
  await expect(filtroTipo(page)).toHaveValue("todos");
  expect(await ids(page)).toEqual(["s1", "s2", "s3", "s4", "s5", "s6", "s7"]);
});

test("o seletor de tipo lista os tipos que existem (sem repetir) e 'Sem tipo'", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  const opcoes = await filtroTipo(page).locator("option").allInnerTexts();
  expect(opcoes).toEqual(["Todos os tipos", "acentuação", "concordância", "crase", "digitação", "outro", "Sem tipo"]);
});

test("desligar um status esconde essas sugestões da lista", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await filtroStatus(page, "Aplicadas").click();
  await expect(filtroStatus(page, "Aplicadas")).toHaveAttribute("aria-pressed", "false");
  expect(await ids(page)).toEqual(["s1", "s2", "s3", "s4", "s6", "s7"]);
  await filtroStatus(page, "Descartadas").click();
  expect(await ids(page)).toEqual(["s1", "s2", "s3", "s4", "s7"]);
});

test("o filtro também vale para as marcas no texto: sem 'Abertas' o texto fica sem marcas", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await expect(marcas(page)).not.toHaveCount(0);
  await filtroStatus(page, "Abertas").click();
  await expect(marcas(page)).toHaveCount(0);
  await filtroStatus(page, "Abertas").click();
  await expect(page.locator('mark.rev-marca[data-id="s1"]')).toHaveCount(1);
});

test("filtrar por tipo mostra só aquele tipo, na lista e no texto", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await filtroTipo(page).selectOption("crase");
  expect(await ids(page)).toEqual(["s1"]);
  await expect(page.locator('mark.rev-marca[data-id="s1"]')).toHaveCount(1);
  await expect(page.locator('mark.rev-marca[data-id="s2"]')).toHaveCount(0);
  await filtroTipo(page).selectOption("sem-tipo");
  expect(await ids(page)).toEqual(["s7"]);
  await filtroTipo(page).selectOption("todos");
  expect((await ids(page)).length).toBe(7);
});

test("sem nenhuma sugestão nos filtros aparece um aviso; ele some quando o filtro afrouxa", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await expect(page.locator(".rev-vazio")).toBeHidden();
  await filtroTipo(page).selectOption("crase");
  await filtroStatus(page, "Abertas").click();
  await expect(page.locator(".rev-vazio")).toBeVisible();
  await expect(page.locator(".rev-vazio")).toContainText("Nenhuma sugestão");
  await filtroStatus(page, "Abertas").click();
  await expect(page.locator(".rev-vazio")).toBeHidden();
});

test("o resumo do topo continua contando todas, filtradas ou não", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  const antes = await page.locator(".rev-contagens").innerText();
  await filtroTipo(page).selectOption("crase");
  await expect(page.locator(".rev-contagens")).toHaveText(antes);
});

test("os filtros sobrevivem ao recarregamento da página (e 'Limpar filtros' volta ao padrão)", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await filtroTipo(page).selectOption("crase");
  await filtroStatus(page, "Aplicadas").click();
  await page.reload();
  await expect(botao(page)).toHaveAttribute("aria-pressed", "true");
  await expect(filtroTipo(page)).toHaveValue("crase");
  await expect(filtroStatus(page, "Aplicadas")).toHaveAttribute("aria-pressed", "false");
  expect(await ids(page)).toEqual(["s1"]);
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(filtroTipo(page)).toHaveValue("todos");
  expect((await ids(page)).length).toBe(7);
});
