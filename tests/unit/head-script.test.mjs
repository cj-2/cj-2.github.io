// Testa o script inline do <head> (themes/lume/layouts/_partials/head.html), que decide o estilo,
// a largura e a cor ANTES de a página aparecer. Em vez de copiar a lógica, extraímos o código
// real do head.html e o rodamos num ambiente falso (document, location, localStorage e relógio
// de mentira).
//
// O script tem UMA marca do Hugo: `var CFG = {{ ... }};`, a configuração de `[params.estilos]`
// do hugo.toml já validada. Aqui trocamos essa marca por um JSON de teste (ver `rodar`).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { ESTILOS, LARGURAS, codigoVisual, lerCodigoVisual } from "../../themes/lume/assets/js/logica.js";

const html = fs.readFileSync(new URL("../../themes/lume/layouts/_partials/head.html", import.meta.url), "utf8");
const codigoComMarca = html.match(/<script>([\s\S]*?)<\/script>/)[1];
assert.equal((codigoComMarca.match(/\{\{/g) ?? []).length, 1, "o script do <head> deve ter só uma marca {{ }}");

// Configuração de teste: natal de 1 a 31 de dezembro; fora disso, o estilo normal.
const CONFIG = {
  ativos: ["natal", "terminal", "normal", "retro"],
  padrao: "normal",
  sazonais: [{ estilo: "natal", inicio: "12-01", fim: "12-31" }],
};
const NO_NATAL = "2026-12-10"; // dentro da janela
const FORA = "2026-06-15"; // fora da janela
const MARCA = { estiloTematicoVisto: "natal:2026", estiloAuto: "natal" }; // "já viu o natal de 2026"

/** Roda o script do <head> e devolve o que ele deixou no <html> e no localStorage. */
function rodar({ search = "", salvo = {}, quebrado = false, hoje = NO_NATAL, config = CONFIG } = {}) {
  const codigo = codigoComMarca.replace(/\{\{[\s\S]*?\}\}/, JSON.stringify(config));
  const store = new Map(Object.entries(salvo));
  const localStorage = quebrado
    ? { getItem() { throw new Error("bloqueado"); }, setItem() { throw new Error("bloqueado"); }, removeItem() { throw new Error("bloqueado"); } }
    : {
        getItem: (k) => (store.has(k) ? store.get(k) : null),
        setItem: (k, v) => store.set(k, String(v)),
        removeItem: (k) => store.delete(k),
      };
  // `new Date()` sem argumentos devolve o dia combinado; com argumentos funciona como sempre.
  const agora = new Date(`${hoje}T12:00:00`);
  class DataFixa extends Date {
    constructor(...args) {
      super(...(args.length ? args : [agora]));
    }
  }
  const root = { dataset: {} };
  vm.runInNewContext(codigo, { document: { documentElement: root }, location: { search }, localStorage, URLSearchParams, Date: DataFixa });
  return { style: root.dataset.style, width: root.dataset.width, theme: root.dataset.theme, seletor: root.dataset.seletor, estilos: root.dataset.estilos, store };
}

// ---------- padrão (fora de qualquer janela) ----------

test("fora da janela, visitante novo abre no estilo padrão da configuração", () => {
  assert.equal(rodar({ hoje: FORA }).style, undefined); // padrao = normal = sem atributo
  assert.equal(rodar({ hoje: FORA, config: { ...CONFIG, padrao: "terminal" } }).style, "terminal");
  assert.equal(rodar({ hoje: FORA, config: { ...CONFIG, padrao: "retro" } }).style, "retro");
});

test("fora da janela nada é gravado sobre o estilo: só a escolha da pessoa fica salva", () => {
  const r = rodar({ hoje: FORA });
  assert.equal(r.store.has("estilo"), false);
  assert.equal(r.store.has("estiloTematicoVisto"), false);
});

test("fora da janela, a escolha da pessoa vale", () => {
  assert.equal(rodar({ hoje: FORA, salvo: { estilo: "retro" } }).style, "retro");
  assert.equal(rodar({ hoje: FORA, salvo: { estilo: "terminal" } }).style, "terminal");
  assert.equal(rodar({ hoje: FORA, salvo: { estilo: "normal" }, config: { ...CONFIG, padrao: "terminal" } }).style, undefined);
});

// ---------- janela sazonal ----------

test("dentro da janela, visitante novo abre no estilo sazonal e o script anota o que fez", () => {
  const r = rodar();
  assert.equal(r.style, "natal");
  assert.equal(r.store.get("estilo"), "natal");
  assert.equal(r.store.get("estiloAuto"), "natal"); // foi o site que escolheu, não a pessoa
  assert.equal(r.store.get("estiloTematicoVisto"), "natal:2026"); // estilo + ano da janela
});

test("primeira visita na janela com ?v= de outro estilo: o sazonal vence (o ?v= reescrito pelo site não é escolha)", () => {
  const r = rodar({ search: "?v=tp" });
  assert.equal(r.style, "natal");
  assert.equal(r.store.get("estilo"), "natal");
});

test("primeira visita na janela: a largura do ?v= continua valendo", () => {
  assert.equal(rodar({ search: "?v=te" }).width, "narrow");
  assert.equal(rodar({ search: "?v=xt" }).width, "full");
});

test("quem tinha o retrô salvo e ainda não viu o sazonal deste ano vê o natal uma vez", () => {
  const r = rodar({ salvo: { estilo: "retro" } });
  assert.equal(r.style, "natal");
  assert.equal(r.store.get("estilo"), "natal");
});

test("depois da primeira vez, a escolha da pessoa volta a valer dentro da janela", () => {
  assert.equal(rodar({ salvo: { ...MARCA, estilo: "retro" } }).style, "retro");
  assert.equal(rodar({ salvo: { ...MARCA, estilo: "terminal" } }).style, "terminal");
  assert.equal(rodar({ salvo: { ...MARCA, estilo: "normal" } }).style, undefined);
});

test("no ano seguinte a janela vale de novo para quem já tinha visto a do ano anterior", () => {
  const r = rodar({ hoje: "2027-12-05", salvo: { estiloTematicoVisto: "natal:2026", estilo: "retro" } });
  assert.equal(r.style, "natal");
  assert.equal(r.store.get("estiloTematicoVisto"), "natal:2027");
});

test("os limites da janela são inclusivos (primeiro e último dia)", () => {
  assert.equal(rodar({ hoje: "2026-12-01" }).style, "natal");
  assert.equal(rodar({ hoje: "2026-12-31" }).style, "natal");
  assert.equal(rodar({ hoje: "2026-11-30" }).style, undefined);
  assert.equal(rodar({ hoje: "2027-01-01" }).style, undefined);
});

test("janela que atravessa o ano (20/12 a 06/01) vale nos dois lados da virada, como UMA janela só", () => {
  const virada = { ...CONFIG, sazonais: [{ estilo: "natal", inicio: "12-20", fim: "01-06" }] };
  assert.equal(rodar({ hoje: "2026-12-19", config: virada }).style, undefined);
  assert.equal(rodar({ hoje: "2026-12-20", config: virada }).style, "natal");
  assert.equal(rodar({ hoje: "2027-01-06", config: virada }).style, "natal");
  assert.equal(rodar({ hoje: "2027-01-07", config: virada }).style, undefined);
  // Em janeiro a janela é a que começou em dezembro do ano ANTERIOR: quem já viu não é forçado de novo.
  const janeiro = rodar({ hoje: "2027-01-03", config: virada, salvo: { estiloTematicoVisto: "natal:2026", estilo: "retro" } });
  assert.equal(janeiro.style, "retro");
  assert.equal(janeiro.store.get("estiloTematicoVisto"), "natal:2026");
});

test("com várias janelas, vale a que contém o dia de hoje", () => {
  const duas = {
    ...CONFIG,
    sazonais: [
      { estilo: "natal", inicio: "12-01", fim: "12-31" },
      { estilo: "retro", inicio: "04-01", fim: "04-30" },
    ],
  };
  assert.equal(rodar({ hoje: "2026-04-10", config: duas }).style, "retro");
  assert.equal(rodar({ hoje: "2026-12-10", config: duas }).style, "natal");
  assert.equal(rodar({ hoje: "2026-07-10", config: duas }).style, undefined);
});

// ---------- fim da janela ----------

test("quando a janela acaba, quem ficou com o estilo que o SITE escolheu volta ao padrão", () => {
  const r = rodar({ hoje: FORA, salvo: { ...MARCA, estilo: "natal" } });
  assert.equal(r.style, undefined); // padrão = normal
  assert.equal(r.store.has("estilo"), false);
  assert.equal(r.store.has("estiloAuto"), false);
});

test("quando a janela acaba, quem ESCOLHEU o estilo sazonal (sem estiloAuto) também volta ao padrão: fora da época ele não existe", () => {
  const r = rodar({ hoje: FORA, salvo: { estiloTematicoVisto: "natal:2026", estilo: "natal" } });
  assert.equal(r.style, undefined); // padrão = normal
  assert.equal(r.store.has("estilo"), false);
});

test("quando a janela acaba, quem trocou de estilo continua com o que escolheu", () => {
  // trocou para o retrô durante a janela: o tema.js apagou o estiloAuto no clique
  assert.equal(rodar({ hoje: FORA, salvo: { estiloTematicoVisto: "natal:2026", estilo: "retro" } }).style, "retro");
});

test("depois da janela, um link com ?v= do estilo sazonal é ignorado (o estilo só existe na época)", () => {
  const r = rodar({ hoje: FORA, search: "?v=xp", salvo: { estiloTematicoVisto: "natal:2026", estilo: "terminal" } });
  assert.equal(r.style, "terminal");
  assert.equal(r.store.get("estilo"), "terminal");
});

// ---------- estilo sazonal só existe na época ----------
// Um estilo que aparece em [[params.estilos.sazonais]] só está disponível dentro da janela. O script
// deixa a lista de hoje em <html data-estilos="..."> (na ordem do tema) para o tema.js e o seletor.

test("fora da janela o estilo sazonal não está disponível; dentro, está (na ordem do tema)", () => {
  assert.equal(rodar({ hoje: FORA }).estilos, "terminal,normal,retro");
  assert.equal(rodar().estilos, "natal,terminal,normal,retro");
});

test("estilo sem janela (terminal, normal, retrô) está sempre disponível", () => {
  assert.ok(rodar({ hoje: FORA }).estilos.includes("terminal"));
  assert.ok(rodar({ hoje: "2027-01-07" }).estilos.includes("retro"));
  assert.equal(rodar({ hoje: FORA, config: { ...CONFIG, sazonais: [] } }).estilos, "natal,terminal,normal,retro"); // sem janela, natal é comum
});

test("com várias janelas do mesmo estilo, vale se QUALQUER uma contém hoje", () => {
  const duas = { ...CONFIG, sazonais: [{ estilo: "natal", inicio: "12-01", fim: "12-31" }, { estilo: "natal", inicio: "06-10", fim: "06-20" }] };
  assert.ok(rodar({ hoje: "2026-06-15", config: duas }).estilos.startsWith("natal"));
  assert.ok(!rodar({ hoje: "2026-07-15", config: duas }).estilos.includes("natal"));
});

test("fora da janela, quem tinha o estilo sazonal salvo volta ao padrão e a chave é limpa", () => {
  const r = rodar({ hoje: FORA, salvo: { estiloTematicoVisto: "natal:2026", estilo: "natal", estiloAuto: "natal" }, config: { ...CONFIG, padrao: "terminal" } });
  assert.equal(r.style, "terminal");
  assert.equal(r.store.has("estilo"), false);
  assert.equal(r.store.has("estiloAuto"), false);
});

test("estilo sazonal em localStorage bloqueado: vale o padrão fora da janela (já testado) e o seletor não abre", () => {
  assert.equal(rodar({ quebrado: true, hoje: FORA }).seletor, undefined);
});

// ---------- estilos ativos ----------

test("estilo salvo que foi desativado cai no padrão", () => {
  const semRetro = { ...CONFIG, ativos: ["natal", "terminal", "normal"] };
  assert.equal(rodar({ hoje: FORA, salvo: { estilo: "retro" }, config: semRetro }).style, undefined);
  assert.equal(rodar({ hoje: FORA, salvo: { estilo: "retro" }, config: { ...semRetro, padrao: "terminal" } }).style, "terminal");
});

test("?v= com estilo desativado é ignorado (e a largura do link continua valendo)", () => {
  const semRetro = { ...CONFIG, ativos: ["natal", "terminal", "normal"] };
  const r = rodar({ hoje: FORA, search: "?v=re", salvo: { estilo: "terminal" }, config: semRetro });
  assert.equal(r.style, "terminal");
  assert.equal(r.width, "narrow");
});

test("com um estilo só ativo, ele vale sempre", () => {
  const so = { ativos: ["terminal"], padrao: "terminal", sazonais: [] };
  assert.equal(rodar({ hoje: FORA, config: so }).style, "terminal");
  assert.equal(rodar({ hoje: FORA, search: "?v=xp", salvo: { estilo: "natal" }, config: so }).style, "terminal");
});

test("sem janelas configuradas, nunca há mudança automática", () => {
  const sem = { ...CONFIG, sazonais: [] };
  const r = rodar({ config: sem });
  assert.equal(r.style, undefined);
  assert.equal(r.store.has("estiloTematicoVisto"), false);
});

// ---------- o que não mudou ----------

test("depois da primeira vez, o ?v= de um link vence o estilo salvo", () => {
  const r = rodar({ search: "?v=tp", salvo: { ...MARCA, estilo: "retro" } });
  assert.equal(r.style, "terminal");
  assert.equal(r.store.get("estilo"), "terminal");
  assert.equal(r.store.has("estiloAuto"), false); // agora é escolha de link, não do site
});

test("?v= inválido é ignorado", () => {
  assert.equal(rodar({ search: "?v=zz", salvo: { ...MARCA, estilo: "retro" } }).style, "retro");
});

test("a cor (claro/escuro) vem só do que a pessoa salvou, nunca da URL", () => {
  assert.equal(rodar({ salvo: { ...MARCA, tema: "dark" } }).theme, "dark");
  assert.equal(rodar({ salvo: { ...MARCA, tema: "light" } }).theme, "light");
  assert.equal(rodar({ salvo: MARCA }).theme, undefined); // sem valor = segue o sistema
  assert.equal(rodar({ search: "?v=xp&tema=dark", salvo: MARCA }).theme, undefined);
});

test("largura salva é aplicada, e ?v=..p volta para a largura padrão", () => {
  assert.equal(rodar({ salvo: { ...MARCA, largura: "narrow" } }).width, "narrow");
  const r = rodar({ search: "?v=xp", salvo: { ...MARCA, largura: "narrow" } });
  assert.equal(r.width, undefined);
  assert.equal(r.store.has("largura"), false);
});

test("localStorage bloqueado (ex.: navegação privada): não quebra; vale o sazonal na janela e o padrão fora dela", () => {
  assert.equal(rodar({ quebrado: true }).style, "natal");
  assert.equal(rodar({ quebrado: true, hoje: FORA }).style, undefined);
  assert.equal(rodar({ quebrado: true, hoje: FORA, config: { ...CONFIG, padrao: "retro" } }).style, "retro");
});

test("o script do <head> e o tema.js entendem o ?v= do mesmo jeito, nas 12 combinações", () => {
  for (const estilo of ESTILOS) {
    for (const largura of LARGURAS) {
      const codigoUrl = codigoVisual(estilo, largura);
      const r = rodar({ search: `?v=${codigoUrl}`, salvo: MARCA });
      const esperado = lerCodigoVisual(codigoUrl);
      assert.equal(r.style ?? "normal", esperado.estilo, `estilo de ?v=${codigoUrl}`);
      assert.equal(r.width ?? "default", esperado.largura, `largura de ?v=${codigoUrl}`);
    }
  }
});

// ---------- seletor de estilo (decide só SE abre; quem abre é o tema.js) ----------
// O script marca <html data-seletor="primeira|sazonal"> e o tema.js abre o diálogo.

test("seletor: visitante novo fora da janela abre o seletor ('primeira')", () => {
  assert.equal(rodar({ hoje: FORA }).seletor, "primeira");
});

test("seletor: visitante novo dentro da janela abre o seletor ('sazonal'), já com o estilo da época aplicado", () => {
  const r = rodar();
  assert.equal(r.seletor, "sazonal");
  assert.equal(r.style, "natal");
});

test("seletor: quem já escolheu um estilo antes (ou já viu o seletor) não vê de novo", () => {
  assert.equal(rodar({ hoje: FORA, salvo: { estilo: "retro" } }).seletor, undefined);
  assert.equal(rodar({ hoje: FORA, salvo: { seletorVisto: "1" } }).seletor, undefined);
  assert.equal(rodar({ salvo: { ...MARCA, estilo: "retro" } }).seletor, undefined);
  assert.equal(rodar({ salvo: { ...MARCA, seletorVisto: "1" } }).seletor, undefined);
});

test("seletor: link compartilhado (?v=) já traz o visual escolhido, então não abre fora da janela", () => {
  assert.equal(rodar({ hoje: FORA, search: "?v=tp" }).seletor, undefined);
  assert.equal(rodar({ hoje: FORA, search: "?v=zz" }).seletor, "primeira"); // código inválido não conta
});

test("seletor: na janela, quem ainda não viu o sazonal deste ano o vê de novo, mesmo já tendo escolhido outro", () => {
  assert.equal(rodar({ salvo: { estilo: "retro", seletorVisto: "1" } }).seletor, "sazonal");
  assert.equal(rodar({ search: "?v=tp" }).seletor, "sazonal");
  const proximoAno = rodar({ hoje: "2027-12-05", salvo: { ...MARCA, estilo: "retro", seletorVisto: "1" } });
  assert.equal(proximoAno.seletor, "sazonal");
});

test("seletor: sem localStorage não abre (não daria para lembrar e abriria em toda página)", () => {
  assert.equal(rodar({ quebrado: true }).seletor, undefined);
  assert.equal(rodar({ quebrado: true, hoje: FORA }).seletor, undefined);
});

test("seletor: com um estilo só não há o que escolher, então não abre", () => {
  const um = { ativos: ["normal"], padrao: "normal", sazonais: [] };
  assert.equal(rodar({ hoje: FORA, config: um }).seletor, undefined);
});

test("seletor: o que conta é o que está disponível hoje (fora da época, o sazonal não entra na conta)", () => {
  const doisComNatal = { ativos: ["natal", "normal"], padrao: "normal", sazonais: [{ estilo: "natal", inicio: "12-01", fim: "12-31" }] };
  assert.equal(rodar({ hoje: FORA, config: doisComNatal }).seletor, undefined); // só sobra o normal
  assert.equal(rodar({ config: doisComNatal }).seletor, "sazonal");
});
