// Revisão no texto (só em desenvolvimento): o botão "Modo de revisão" marca, dentro do artigo, os
// trechos das sugestões abertas; a lista mostra todas. A situação sai do TEXTO, não do JSON: o post
// fictício `com-revisao` tem 7 sugestões: s1-s4 abertas (s3 com o trecho quebrado em duas linhas, s4
// escolhendo a 2ª ocorrência de "banana"), s5 aceita (o texto da sugestão está no artigo) e s6 e s7
// modificadas pelo autor (o trecho sumiu e a sugestão também não está lá).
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

test("aceitas e modificadas não são marcadas, mas continuam na lista com o selo e o aviso certos", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await expect(page.locator(".rev-item")).toHaveCount(7);
  for (const id of ["s5", "s6", "s7"]) await expect(page.locator(`mark.rev-marca[data-id="${id}"]`)).toHaveCount(0);
  await expect(page.locator('.rev-item[data-id="s1"]')).toHaveAttribute("data-situacao", "aberta");
  await expect(page.locator('.rev-item[data-id="s5"]')).toHaveAttribute("data-situacao", "aceita");
  await expect(page.locator('.rev-item[data-id="s5"] .rev-selo')).toHaveText("Você corrigiu");
  await expect(page.locator('.rev-item[data-id="s5"] .rev-aviso')).toContainText("corrigiu como sugerido");
  for (const id of ["s6", "s7"]) {
    await expect(page.locator(`.rev-item[data-id="${id}"]`)).toHaveAttribute("data-situacao", "modificada");
    await expect(page.locator(`.rev-item[data-id="${id}"] .rev-selo`)).toHaveText(id === "s6" ? "Você reescreveu" : "A corrigir"); // s7: a skill achou que ainda falta
    await expect(page.locator(`.rev-item[data-id="${id}"] .rev-aviso`)).toContainText("mudou para outra coisa");
  }
  await expect(page.locator('.rev-item[data-id="s1"] .rev-aviso')).toBeHidden();
  for (const id of ["s5", "s6"]) await expect(page.locator(`.rev-item[data-id="${id}"] .rev-aviso`)).toBeHidden(); // recolhido em "Detalhes" até abrir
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
  for (const id of ["s5", "s6", "s7"]) await expect(page.locator(`.rev-item[data-id="${id}"] .rev-ir`)).toBeHidden();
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
  const rolagem = painel(page).locator(".rev-rolagem");
  expect(await rolagem.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true); // quem rola é o miolo...
  expect(await painel(page).evaluate((el) => getComputedStyle(el).overflowY)).toBe("hidden"); // ...e a janela só recorta, mantendo o canto arredondado
});

test("o botão de fechar da janela desliga o modo de revisão", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await painel(page).getByRole("button", { name: "Fechar revisão" }).click();
  await expect(painel(page)).toBeHidden();
  await expect(botao(page)).toHaveAttribute("aria-pressed", "false");
  await expect(marcas(page)).toHaveCount(0);
});

// ---- Filtros da janela: estado (quem agiu e como ficou), segunda leitura e tipo ----
// estados: a-corrigir (s1-s4 abertas + s7 modificada 'pendente'), voce-corrigiu (s5 aceita),
// voce-reescreveu (s6 modificada 'resolvida'), a-conferir (nenhuma no post de teste).
const estado = (page, nome) => page.locator(`.rev-filtro[data-estado="${nome}"]`);
const veredito = (page, nome) => page.locator(`.rev-filtro[data-veredito="${nome}"]`);
const filtroTipo = (page) => page.locator(".rev-filtro-tipo");
const visiveis = (page) => page.locator(".rev-item:visible");
const ids = async (page) => (await visiveis(page).evaluateAll((lis) => lis.map((l) => l.dataset.id)));

test("os filtros começam livres: 'Todas' marcada, nenhuma segunda leitura escolhida, tipo 'Todos' e tudo à vista", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await expect(estado(page, "todas")).toHaveAttribute("aria-pressed", "true");
  for (const nome of ["a-corrigir", "voce-corrigiu", "voce-reescreveu", "a-conferir"]) await expect(estado(page, nome)).toHaveAttribute("aria-pressed", "false");
  for (const nome of ["confirmada", "ajustada", "duvidosa", "nova"]) await expect(veredito(page, nome)).toHaveAttribute("aria-pressed", "false");
  await expect(filtroTipo(page)).toHaveValue("todos");
  expect(await ids(page)).toEqual(["s1", "s2", "s3", "s4", "s5", "s6", "s7"]);
});

test("os botões de estado trazem a contagem de cada um, e os de segunda leitura também", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  const n = async (loc) => (await loc.locator(".rev-n").innerText()).trim();
  expect(await n(estado(page, "todas"))).toBe("7");
  expect(await n(estado(page, "a-corrigir"))).toBe("5");
  expect(await n(estado(page, "voce-corrigiu"))).toBe("1");
  expect(await n(estado(page, "voce-reescreveu"))).toBe("1");
  expect(await n(estado(page, "a-conferir"))).toBe("0");
  expect(await n(veredito(page, "ajustada"))).toBe("1");
  expect(await n(veredito(page, "nova"))).toBe("0");
});

test("o estado é uma escolha só: 'A corrigir' traz as abertas e a modificada que a skill achou pendente", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await estado(page, "a-corrigir").click();
  await expect(estado(page, "a-corrigir")).toHaveAttribute("aria-pressed", "true");
  await expect(estado(page, "todas")).toHaveAttribute("aria-pressed", "false");
  expect(await ids(page)).toEqual(["s1", "s2", "s3", "s4", "s7"]);
  await estado(page, "voce-corrigiu").click();
  await expect(estado(page, "a-corrigir")).toHaveAttribute("aria-pressed", "false");
  expect(await ids(page)).toEqual(["s5"]);
  await estado(page, "voce-reescreveu").click();
  expect(await ids(page)).toEqual(["s6"]);
});

test("'Você corrigiu' (como sugerido) e 'Você reescreveu' (do seu jeito) não se misturam mais", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await estado(page, "voce-corrigiu").click();
  await expect(page.locator('.rev-item[data-id="s5"] .rev-selo')).toHaveText("Você corrigiu");
  expect(await ids(page)).not.toContain("s6");
  await estado(page, "voce-reescreveu").click();
  expect(await ids(page)).not.toContain("s5");
});

test("a segunda leitura filtra a lista (clicar de novo desmarca) e combina com o estado", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await veredito(page, "duvidosa").click();
  expect(await ids(page)).toEqual(["s2"]);
  await veredito(page, "duvidosa").click();
  await expect(veredito(page, "duvidosa")).toHaveAttribute("aria-pressed", "false");
  expect((await ids(page)).length).toBe(7);
  await veredito(page, "ajustada").click();
  await estado(page, "voce-corrigiu").click();
  await expect(page.locator(".rev-vazio")).toBeVisible(); // a ajustada (s1) está 'a corrigir', não 'você corrigiu'
});

test("os selos que pedem atenção (duvidosa, nova) são destacados nos filtros de segunda leitura", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await expect(veredito(page, "duvidosa")).toHaveAttribute("data-atencao", "true");
  await expect(veredito(page, "nova")).toHaveAttribute("data-atencao", "true");
  await expect(veredito(page, "confirmada")).not.toHaveAttribute("data-atencao", "true");
});

test("o seletor de tipo lista os tipos que existem (sem repetir) e 'Sem tipo'", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  const opcoes = await filtroTipo(page).locator("option").allInnerTexts();
  expect(opcoes).toEqual(["Todos os tipos", "acentuação", "concordância", "crase", "digitação", "outro", "Sem tipo"]);
});

test("o filtro também vale para as marcas no texto: só 'A corrigir' marca; 'Você corrigiu' deixa o texto sem marcas", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await expect(marcas(page)).not.toHaveCount(0);
  await estado(page, "voce-corrigiu").click();
  await expect(marcas(page)).toHaveCount(0);
  await estado(page, "a-corrigir").click();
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
  await estado(page, "voce-corrigiu").click();
  await expect(page.locator(".rev-vazio")).toBeVisible();
  await expect(page.locator(".rev-vazio")).toContainText("Nenhuma sugestão");
  await estado(page, "todas").click();
  await expect(page.locator(".rev-vazio")).toBeHidden();
});

test("o resumo do topo conta por estado, com o pendente à parte, e não muda ao filtrar", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  const antes = "5 a corrigir (1 pendente) · 1 você corrigiu · 1 você reescreveu";
  await expect(page.locator(".rev-contagens")).toHaveText(antes);
  await filtroTipo(page).selectOption("crase");
  await expect(page.locator(".rev-contagens")).toHaveText(antes);
});

test("clicar numa contagem do resumo aplica aquele filtro, mesmo com a janela minimizada (e a restaura)", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await minimizar(page).click();
  await page.locator('.rev-contagens [data-estado="voce-corrigiu"]').click();
  await expect(page.locator(".rev-corpo")).toBeVisible();
  await expect(estado(page, "voce-corrigiu")).toHaveAttribute("aria-pressed", "true");
  expect(await ids(page)).toEqual(["s5"]);
});

test("os filtros sobrevivem ao recarregamento da página (e 'Limpar filtros' volta ao padrão)", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await filtroTipo(page).selectOption("crase");
  await estado(page, "a-corrigir").click();
  await veredito(page, "ajustada").click();
  await page.reload();
  await expect(botao(page)).toHaveAttribute("aria-pressed", "true");
  await expect(filtroTipo(page)).toHaveValue("crase");
  await expect(estado(page, "a-corrigir")).toHaveAttribute("aria-pressed", "true");
  await expect(veredito(page, "ajustada")).toHaveAttribute("aria-pressed", "true");
  expect(await ids(page)).toEqual(["s1"]);
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(filtroTipo(page)).toHaveValue("todos");
  await expect(estado(page, "todas")).toHaveAttribute("aria-pressed", "true");
  expect((await ids(page)).length).toBe(7);
});

// ---- Copiar o texto incorreto (para procurar no editor) ----
test("o botão de copiar põe o texto incorreto da sugestão na área de transferência", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(POST);
  await botao(page).click();
  const copiar = page.locator('.rev-item[data-id="s1"] .rev-copiar');
  await expect(copiar).toHaveAccessibleName("Copiar o texto incorreto");
  await copiar.click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("Eu fui na loja");
  await expect(copiar).toHaveAttribute("data-copiado", "true"); // feedback rápido (ícone de "ok")
  await expect(copiar).not.toHaveAttribute("data-copiado", "true", { timeout: 4000 });
});

test("copiar vale para qualquer situação (também a modificada pelo autor) e não marca nem desmarca nada", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(POST);
  await botao(page).click();
  const antes = await marcas(page).count();
  await page.locator('.rev-item[data-id="s7"] .rev-copiar').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("um trecho que o autor reescreveu");
  await expect(marcas(page)).toHaveCount(antes);
});

// ---- Minimizar a janela (sem desligar o modo de revisão) ----
const minimizar = (page) => painel(page).getByRole("button", { name: /Minimizar a janela|Restaurar a janela/ });

test("minimizar recolhe a janela (só fica o resumo) e mantém as marcas no texto", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  const alta = (await painel(page).boundingBox()).height;
  const marcadas = await marcas(page).count();
  await minimizar(page).click();
  await expect(painel(page)).toBeVisible();
  await expect(page.locator(".rev-corpo")).toBeHidden();
  await expect(page.locator(".rev-contagens")).toBeVisible();
  expect((await painel(page).boundingBox()).height).toBeLessThan(alta / 2);
  await expect(botao(page)).toHaveAttribute("aria-pressed", "true"); // o modo continua ligado
  await expect(marcas(page)).toHaveCount(marcadas);
  await expect(minimizar(page)).toHaveAccessibleName("Restaurar a janela");
  await expect(minimizar(page)).toHaveAttribute("aria-expanded", "false");
});

test("restaurar traz a lista de volta, e o estado minimizado sobrevive ao recarregamento", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await minimizar(page).click();
  await page.reload();
  await expect(painel(page)).toBeVisible();
  await expect(page.locator(".rev-corpo")).toBeHidden();
  await minimizar(page).click();
  await expect(page.locator(".rev-corpo")).toBeVisible();
  await expect(minimizar(page)).toHaveAttribute("aria-expanded", "true");
});

test("fechar a janela minimizada ainda desliga o modo; ligar de novo abre a janela inteira", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await minimizar(page).click();
  await painel(page).getByRole("button", { name: "Fechar revisão" }).click();
  await expect(marcas(page)).toHaveCount(0);
  await botao(page).click();
  await expect(page.locator(".rev-corpo")).toBeVisible();
});

test("a conclusão da skill aparece só na sugestão modificada", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  const s7 = page.locator('.rev-item[data-id="s7"]');
  await expect(s7.locator(".rev-chip[data-conclusao]")).toHaveText("avaliação: pendente");
  await s7.getByText("Detalhes").click();
  await expect(s7.locator(".rev-conclusao")).toBeVisible();
  await expect(s7.locator(".rev-conclusao")).toContainText("Ainda falta a crase.");
  await expect(page.locator('.rev-item[data-id="s1"] .rev-chip[data-conclusao]')).toHaveCount(0);
});

// ---- Menu administrativo flutuante: painel de revisões, em qualquer página ----
const botaoLista = (page) => page.getByRole("button", { name: "Revisões dos posts" });
const painelLista = (page) => page.locator("#revisao-lista-painel");

test("a lista de posts abre um painel com quantas correções cada post tem a fazer", async ({ page }) => {
  await page.goto("/posts/");
  await expect(painelLista(page)).toBeHidden();
  await botaoLista(page).click();
  await expect(painelLista(page)).toBeVisible();
  const li = painelLista(page).locator('.rev-post[data-pasta="com-revisao"]');
  await expect(li).toContainText("5 a corrigir");
  await expect(li).toContainText("2 resolvidas");
  await expect(painelLista(page).locator(".rev-post")).toHaveCount(1); // só quem tem revisoes.json
  expect(await painelLista(page).evaluate((el) => getComputedStyle(el).position)).toBe("fixed");
});

test("clicar no post do painel abre o post e fechar o painel o esconde", async ({ page }) => {
  await page.goto("/posts/");
  await botaoLista(page).click();
  await painelLista(page).getByRole("button", { name: "Fechar painel de revisões" }).click();
  await expect(painelLista(page)).toBeHidden();
  await expect(botaoLista(page)).toHaveAttribute("aria-pressed", "false");
  await botaoLista(page).click();
  await painelLista(page).getByRole("link", { name: "Artigo com revisão de teste" }).click();
  await expect(page).toHaveURL(/\/posts\/com-revisao\/$/);
});

test("o painel da lista continua aberto depois de recarregar a página", async ({ page }) => {
  await page.goto("/posts/");
  await botaoLista(page).click();
  await page.reload();
  await expect(painelLista(page)).toBeVisible();
});

test("o painel de revisões abre de qualquer página (home, post), sem ir à lista de posts", async ({ page }) => {
  for (const url of ["/", POST]) {
    await page.goto(url);
    await botaoLista(page).click();
    await expect(painelLista(page).locator('.rev-post[data-pasta="com-revisao"]')).toContainText("5 a corrigir");
    await botaoLista(page).click();
    await expect(painelLista(page)).toBeHidden();
  }
});

test("o menu administrativo mostra no botão quantas correções faltam e não cobre a janela da revisão", async ({ page }) => {
  await page.goto(POST);
  await expect(page.locator(".admin-contagem")).toHaveText("5");
  await botao(page).click();
  const barra = await page.locator("#admin-flutuante").boundingBox();
  const janela = await painel(page).boundingBox();
  expect(janela.y + janela.height).toBeLessThanOrEqual(barra.y); // a janela fica acima do menu
});

test("o ícone de minimizar e o de copiar seguem o estilo da interface (sem raio de pílula no retrô e no natal)", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  for (const estilo of ["terminal", "retro", "natal"]) {
    await page.evaluate((e) => (document.documentElement.dataset.style = e), estilo);
    for (const seletor of [".rev-minimizar", ".rev-copiar", ".rev-fechar", ".admin-botao"]) {
      const raio = await page.locator(seletor).first().evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
      expect(raio, `${estilo} ${seletor}`).toBeLessThan(10);
    }
  }
});

// ---- As duas janelas (revisão do post e lista de revisões dos posts) não disputam o mesmo espaço ----
test("em tela larga a lista de revisões dos posts abre ao lado da janela do post, sem cobri-la", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await botaoLista(page).click();
  const a = await painel(page).boundingBox();
  const b = await painelLista(page).boundingBox();
  expect(a.x + a.width).toBeLessThanOrEqual(b.x); // lado a lado
  await expect(painelLista(page)).toBeInViewport({ ratio: 1 });
});

test("a lista encosta na janela do post quando ela é minimizada (sem sobrar buraco nem sobrepor)", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  await botaoLista(page).click();
  await minimizar(page).click();
  const a = await painel(page).boundingBox();
  const b = await painelLista(page).boundingBox();
  expect(b.x).toBeGreaterThanOrEqual(a.x + a.width);
  expect(b.x - (a.x + a.width)).toBeLessThan(30);
});

test("sozinha, a lista fica no canto, como sempre", async ({ page }) => {
  await page.goto(POST);
  await botaoLista(page).click();
  expect((await painelLista(page).boundingBox()).x).toBeLessThan(20);
});

test("em tela estreita a janela do post fica por cima da lista (a que o autor está usando)", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 800 });
  await page.goto(POST);
  await botaoLista(page).click();
  await botao(page).click();
  const a = await painel(page).boundingBox();
  const noTopo = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest("#revisao-painel") !== null, [a.x + a.width / 2, a.y + 20]);
  expect(noTopo).toBe(true);
});

test("a barra de rolagem fica dentro da janela (não rouba o canto arredondado) e é fina e personalizada", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 400 });
  await page.goto(POST);
  await botao(page).click();
  await botaoLista(page).click();
  for (const janela of [painel(page), painelLista(page)]) {
    const info = await janela.evaluate((el) => {
      const miolo = el.querySelector(".rev-rolagem");
      return { overflow: getComputedStyle(el).overflowY, mioloRola: getComputedStyle(miolo).overflowY, cor: getComputedStyle(miolo).scrollbarColor, largura: getComputedStyle(miolo).scrollbarWidth };
    });
    expect(info.overflow).toBe("hidden");
    expect(info.mioloRola).toBe("auto");
    expect(info.largura).toBe("thin");
    expect(info.cor).not.toBe("auto");
  }
});

// ---- Detalhes de cada sugestão: o essencial à vista, o resto recolhido ----
test("cada sugestão mostra o selinho da segunda leitura e esconde os comentários até abrir 'Detalhes'", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  const s1 = page.locator('.rev-item[data-id="s1"]');
  await expect(s1.locator(".rev-chip[data-veredito]")).toHaveText("2ª leitura: ajustada");
  await expect(s1.locator(".rev-conferencia")).toBeHidden();
  await expect(s1.locator(".rev-motivo")).toBeVisible(); // o motivo não fica escondido
  await s1.getByText("Detalhes").click();
  await expect(s1.locator(".rev-conferencia")).toContainText("Mantive a crase e tirei a vírgula.");
  await expect(s1.locator(".rev-original")).toContainText("Eu fui, à loja");
  await expect(s1.locator(".rev-datas")).toContainText("criada em 02/11/2026");
});

test("a situação (aviso) e a avaliação da skill só aparecem em 'Detalhes' e só na sugestão que mudou", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  const s5 = page.locator('.rev-item[data-id="s5"]');
  await s5.getByText("Detalhes").click();
  await expect(s5.locator(".rev-aviso")).toContainText("corrigiu como sugerido");
  await expect(page.locator('.rev-item[data-id="s6"] .rev-chip[data-conclusao]')).toHaveText("avaliação: resolvida");
});

test("abrir 'Detalhes' de uma sugestão não mexe nas outras nem nas marcas do texto", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  const antes = await marcas(page).count();
  await page.locator('.rev-item[data-id="s1"]').getByText("Detalhes").click();
  await expect(page.locator('.rev-item[data-id="s2"] .rev-conferencia')).toBeHidden();
  await expect(marcas(page)).toHaveCount(antes);
});

test("confirmada e resolvida ficam verdes com ícone de check; pendente ganha o relógio na cor de destaque", async ({ page }) => {
  await page.goto(POST);
  await botao(page).click();
  const verde = async (loc) => loc.evaluate((el) => { const [r, g, b] = getComputedStyle(el).color.match(/\d+/g).map(Number); return g > r && g > b; });
  const confirmada = page.locator('.rev-item[data-id="s3"] .rev-chip[data-veredito]');
  expect(await verde(confirmada)).toBe(true);
  await expect(confirmada.locator("svg.rev-icone-check")).toBeVisible();
  const resolvida = page.locator('.rev-item[data-id="s6"] .rev-chip[data-conclusao]');
  expect(await verde(resolvida)).toBe(true);
  const pendente = page.locator('.rev-item[data-id="s7"] .rev-chip[data-conclusao]');
  expect(await verde(pendente)).toBe(false);
  await expect(pendente.locator("svg.rev-icone-pendente")).toBeVisible();
});
