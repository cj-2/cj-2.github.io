"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => MeuKit
});
module.exports = __toCommonJS(main_exports);
var import_obsidian4 = require("obsidian");

// src/core/gerenciador.ts
var Gerenciador = class {
  constructor(modulos2, host) {
    this.modulos = modulos2;
    this.host = host;
  }
  modulos;
  host;
  ligados = /* @__PURE__ */ new Map();
  /** Liga e desliga os módulos conforme a configuração (ausente = ligado). Devolve as falhas. */
  sincronizar(config) {
    const erros = [];
    for (const m of this.modulos) {
      const quer = config[m.id] ?? true;
      try {
        if (quer && !this.ligados.has(m.id)) this.ligados.set(m.id, m.ativar(this.host));
        else if (!quer) this.desligar(m.id);
      } catch (e) {
        erros.push(`${m.nome}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    return erros;
  }
  desligarTudo() {
    for (const id of [...this.ligados.keys()]) this.desligar(id);
  }
  desligar(id) {
    const desfazer = this.ligados.get(id);
    this.ligados.delete(id);
    desfazer?.();
  }
};

// src/features/revisoes/index.ts
var import_obsidian3 = require("obsidian");

// src/features/revisoes/texto.ts
var normalizar = (s) => s.replace(/\s+/g, " ").trim();
var MARCACAO = [
  /^﻿?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/dg,
  /\{\{[<%][\s\S]*?[>%]\}\}/dg,
  /!\[[^\]]*\]\((?:"(?:\\.|[^"\\])*"|\([^()]*\)|[^()"])*\)/dg,
  /\[((?:\\.|[^\[\]\\])+)\]\((?:"(?:\\.|[^"\\])*"|\([^()]*\)|[^()"])*\)/dg,
  /^[ \t]*```.*$/dgm,
  /^[ \t]*(?:>[ \t]?)+/dgm,
  /^[ \t]*#{1,6}[ \t]+/dgm,
  /^[ \t]*(?:[-*+]|\d+[.)])[ \t]+/dgm,
  /(?<!\\)\*\*(?=\S)([\s\S]+?)(?<=\S)\*\*/dg,
  /(?<!\\)__(?=\S)([\s\S]+?)(?<=\S)__/dg,
  /(?<!\\)\*(?=\S)(.+?)(?<=\S)\*/dg,
  /(?<![\p{L}\p{N}_\\])_(?=\S)(.+?)(?<=\S)_(?![\p{L}\p{N}_])/dgu,
  /~~(.+?)~~/dg,
  /==(.+?)==/dg,
  /`([^`]+)`/dg
];
function planificar(markdown) {
  let texto = markdown;
  let mapa = Array.from({ length: markdown.length }, (_, i) => i);
  for (const re of MARCACAO) {
    let saida = "";
    const novoMapa = [];
    let de = 0;
    const manter = (ini, fim) => {
      saida += texto.slice(ini, fim);
      for (let i = ini; i < fim; i++) novoMapa.push(mapa[i]);
    };
    for (const m of texto.matchAll(re)) {
      manter(de, m.index);
      const grupo = m.indices?.[1];
      if (grupo) manter(grupo[0], grupo[1]);
      de = m.index + m[0].length;
    }
    manter(de, texto.length);
    texto = saida;
    mapa = novoMapa;
  }
  const plano = { texto: "", mapa: [] };
  for (let i = 0; i < texto.length; i++) {
    const espaco = /\s/.test(texto[i]);
    if (espaco && plano.texto.endsWith(" ")) continue;
    plano.texto += espaco ? " " : texto[i];
    plano.mapa.push(mapa[i]);
  }
  return plano;
}

// src/features/revisoes/edicao.ts
var PARES = [/\[[^\]]*\]\([^)]*\)/g, /\*\*[^*]+\*\*/g, /__[^_]+__/g, /~~[^~]+~~/g, /==[^=]+==/g, /`[^`]+`/g, /(?<!\*)\*[^*\n]+\*(?!\*)/g, /(?<![\p{L}\p{N}_])_[^_\n]+_(?![\p{L}\p{N}_])/gu];
function semCortar(markdown, de, ate) {
  const spans = PARES.flatMap((re) => [...markdown.matchAll(re)].map((m) => [m.index, m.index + m[0].length]));
  for (let mudou = true; mudou; ) {
    mudou = false;
    for (const [ini, fim] of spans) {
      const cruza = ini < ate && fim > de;
      const cortaComeco = ini < de && ate >= fim;
      const cortaFim = fim > ate && de <= ini;
      if (cruza && (cortaComeco || cortaFim)) {
        [de, ate] = [Math.min(de, ini), Math.max(ate, fim)];
        mudou = true;
      }
    }
  }
  return [de, ate];
}
function trocaMinima(markdown, marca, depois) {
  const plano = planificar(markdown);
  const antes = normalizar(marca.sugestao.trecho);
  const menor = Math.min(antes.length, depois.length);
  let p = 0;
  while (p < menor && antes[p] === depois[p]) p++;
  let s = 0;
  while (s < menor - p && antes[antes.length - 1 - s] === depois[depois.length - 1 - s]) s++;
  const velho = antes.slice(p, antes.length - s);
  const novo = depois.slice(p, depois.length - s);
  let de;
  let ate;
  if (velho) {
    de = plano.mapa[marca.inicio + p];
    ate = plano.mapa[marca.inicio + p + velho.length - 1] + 1;
    if (markdown.slice(de, ate) !== velho) return null;
  } else {
    const esquerda = p > 0 ? plano.mapa[marca.inicio + p - 1] + 1 : void 0;
    const direita = p < antes.length ? plano.mapa[marca.inicio + p] : void 0;
    const soltaEsquerda = p === 0 || antes[p - 1] === " ";
    const soltaDireita = p === antes.length || antes[p] === " ";
    if (esquerda !== void 0 && (esquerda === direita || direita === void 0 || !soltaEsquerda && soltaDireita)) de = esquerda;
    else if (direita !== void 0 && (esquerda === void 0 || soltaEsquerda && !soltaDireita)) de = direita;
    else return null;
    ate = de;
  }
  const resultado = planificar(markdown.slice(0, de) + novo + markdown.slice(ate)).texto;
  return resultado.startsWith(depois, marca.inicio) ? { de, ate, texto: novo } : null;
}
function planejar(markdown, marca) {
  const depois = normalizar(marca.sugestao.sugestao);
  let edicao = trocaMinima(markdown, marca, depois);
  let motivo = marca.duvida;
  if (!edicao) {
    const [de, ate] = semCortar(markdown, marca.de, marca.ate);
    edicao = { de, ate, texto: depois };
    motivo ??= "A troca mexe em marca\xE7\xE3o ou em quebra de linha.";
  }
  if (!motivo) return { edicao };
  const comeco = markdown.lastIndexOf("\n", Math.min(edicao.de, marca.de) - 1) + 1;
  const quebra = markdown.indexOf("\n", Math.max(edicao.ate, marca.ate));
  const fim = quebra === -1 ? markdown.length : quebra;
  const antes = markdown.slice(comeco, fim);
  return {
    edicao,
    confirmar: { motivo, antes, depois: antes.slice(0, edicao.de - comeco) + edicao.texto + antes.slice(edicao.ate - comeco) }
  };
}

// src/features/revisoes/sugestoes.ts
var VERSAO = 2;
var ROTULOS = {
  aberta: "A corrigir",
  aceita: "Sugest\xE3o aceita",
  descartada: "Descartada",
  resolvida: "Resolvida",
  descartada_pela_revisao: "Descartada pela revis\xE3o"
};
var rotuloDoStatus = (status = "") => ROTULOS[status] ?? status;
function acoesDe(status) {
  if (status === "aberta") return ["aceitar", "descartar"];
  return ["aceita", "descartada", "descartada_pela_revisao"].includes(status ?? "") ? ["reabrir"] : [];
}
function selo(s) {
  if (s.validacao?.decisao === "alterada") return "ajustada na 2\xAA leitura";
  return s.validacao?.decisao === "nova" ? "achada na 2\xAA leitura" : "";
}
function lerRevisoes(json) {
  const dados = JSON.parse(json);
  if (dados?.versao !== VERSAO) throw new Error(`esperava "versao": ${VERSAO}, veio ${JSON.stringify(dados?.versao)}`);
  if (!Array.isArray(dados.sugestoes)) throw new Error("o revisoes.json precisa da lista 'sugestoes'");
  const ids = /* @__PURE__ */ new Set();
  for (const s of dados.sugestoes) {
    if (![s?.id, s?.trecho, s?.sugestao].every((v) => typeof v === "string" && v.trim())) {
      throw new Error(`sugest\xE3o sem 'id', 'trecho' ou 'sugestao': ${JSON.stringify(s)}`);
    }
    if (ids.has(s.id)) throw new Error(`id repetido no revisoes.json: ${s.id}`);
    ids.add(s.id);
  }
  return { sugestoes: dados.sugestoes };
}
function ocorrencias(texto, trecho) {
  const posicoes = [];
  if (!trecho) return posicoes;
  for (let i = texto.indexOf(trecho); i !== -1; i = texto.indexOf(trecho, i + trecho.length)) posicoes.push(i);
  return posicoes;
}
function jaAplicada(texto, inicio, trecho, sugestao) {
  for (let k = sugestao.indexOf(trecho); k !== -1; k = sugestao.indexOf(trecho, k + 1)) {
    if (inicio >= k && texto.startsWith(sugestao, inicio - k)) return true;
  }
  return false;
}
var LETRA = /[\p{L}\p{N}]/u;
var meioDePalavra = (texto, i) => LETRA.test(texto[i - 1] ?? "") && LETRA.test(texto[i] ?? "");
function marcar(markdown, revisoes2) {
  const plano = planificar(markdown);
  const marcas = [];
  for (const s of revisoes2.sugestoes) {
    if (s.status !== "aberta") continue;
    const trecho = normalizar(s.trecho);
    const achadas = ocorrencias(plano.texto, trecho);
    const inicio = achadas[(s.ocorrencia ?? 1) - 1];
    if (inicio === void 0) continue;
    const fim = inicio + trecho.length;
    const marca = { sugestao: s, inicio, de: plano.mapa[inicio], ate: plano.mapa[fim - 1] + 1 };
    if (s.ocorrencia === void 0 && achadas.length > 1) {
      marca.bloqueio = `O trecho aparece ${achadas.length} vezes e a sugest\xE3o n\xE3o diz qual. Corrija \xE0 m\xE3o.`;
    } else if (meioDePalavra(plano.texto, inicio) || meioDePalavra(plano.texto, fim)) {
      marca.duvida = "O trecho est\xE1 no meio de uma palavra.";
    } else if (jaAplicada(plano.texto, inicio, trecho, normalizar(s.sugestao))) {
      marca.duvida = "O texto j\xE1 parece ter a sugest\xE3o.";
    }
    marcas.push(marca);
  }
  return marcas;
}
function itensDoPainel(markdown, revisoes2) {
  const marcas = new Map(marcar(markdown, revisoes2).map((m) => [m.sugestao.id, m]));
  return revisoes2.sugestoes.filter((s) => s.status !== "aberta" || marcas.has(s.id)).map((s) => ({ sugestao: s, marca: marcas.get(s.id) }));
}
function caminhoDasRevisoes(nota) {
  return /(^|\/)index\.md$/.test(nota) ? nota.replace(/index\.md$/, "revisoes.json") : null;
}

// src/features/revisoes/registro.ts
function dataLocal(data) {
  const dois = (n) => String(n).padStart(2, "0");
  return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}`;
}
function conferir(json, mostrada, de) {
  const atual = lerRevisoes(json).sugestoes.find((s) => s.id === mostrada.id);
  if (!atual || atual.trecho !== mostrada.trecho || atual.sugestao !== mostrada.sugestao || atual.ocorrencia !== mostrada.ocorrencia) {
    throw new Error(`A sugest\xE3o ${mostrada.id} mudou ou n\xE3o est\xE1 mais no revisoes.json.`);
  }
  if (!de.includes(atual.status ?? "")) throw new Error(`A sugest\xE3o ${mostrada.id} agora est\xE1 como "${atual.status}".`);
  return atual;
}
function mudarStatus(json, mostrada, de, para, data) {
  conferir(json, mostrada, de);
  const dados = JSON.parse(json);
  const alvo = dados.sugestoes.find((s) => s.id === mostrada.id);
  alvo.status = para;
  alvo.status_em = data;
  const texto = JSON.stringify(dados, null, 2) + "\n";
  return json.includes("\r\n") ? texto.replace(/\n/g, "\r\n") : texto;
}

// src/features/revisoes/acoes.ts
var REABRIVEIS = ["aceita", "descartada", "descartada_pela_revisao"];
var mensagem = (e) => e instanceof Error ? e.message : String(e);
async function tentar(fazer) {
  try {
    return await fazer();
  } catch (e) {
    return { ok: false, motivo: mensagem(e) };
  }
}
function lugar(texto, s) {
  const [marca] = marcar(texto, { sugestoes: [s] });
  if (!marca) throw new Error("O trecho n\xE3o est\xE1 mais no texto.");
  if (marca.bloqueio) throw new Error(marca.bloqueio);
  return marca;
}
function aceitar(arquivos, mostrada, confirmar) {
  return tentar(async () => {
    const atual = conferir(await arquivos.lerJson(), mostrada, ["aberta"]);
    const texto = await arquivos.lerTexto();
    const plano = planejar(texto, lugar(texto, atual));
    if (plano.confirmar && !await confirmar(plano.confirmar)) return { ok: false, motivo: "Nada foi alterado." };
    conferir(await arquivos.lerJson(), atual, ["aberta"]);
    if (!await arquivos.trocar(texto, plano.edicao)) return { ok: false, motivo: "O texto mudou. Tente de novo." };
    try {
      await arquivos.editarJson((json) => mudarStatus(json, atual, ["aberta"], "aceita", dataLocal(/* @__PURE__ */ new Date())));
    } catch (e) {
      return { ok: true, aviso: `Texto corrigido, mas o revisoes.json n\xE3o foi atualizado: ${mensagem(e)}` };
    }
    return { ok: true };
  });
}
function descartar(arquivos, mostrada) {
  return tentar(async () => {
    const atual = conferir(await arquivos.lerJson(), mostrada, ["aberta"]);
    lugar(await arquivos.lerTexto(), atual);
    await arquivos.editarJson((json) => mudarStatus(json, atual, ["aberta"], "descartada", dataLocal(/* @__PURE__ */ new Date())));
    return { ok: true };
  });
}
function reabrir(arquivos, mostrada) {
  return tentar(async () => {
    await arquivos.editarJson((json) => mudarStatus(json, mostrada, REABRIVEIS, "aberta", null));
    const volta = marcar(await arquivos.lerTexto(), { sugestoes: [{ ...mostrada, status: "aberta" }] });
    return volta.length ? { ok: true } : { ok: true, aviso: "Reaberta, mas o trecho n\xE3o est\xE1 no texto, ent\xE3o ela n\xE3o aparece." };
  });
}

// src/features/revisoes/arquivos.ts
var import_obsidian = require("obsidian");
var comLF = (texto) => texto.replace(/\r\n/g, "\n");
function folhaDa(app, nota) {
  const folhas = app.workspace.getLeavesOfType("markdown").filter((f) => f.view instanceof import_obsidian.MarkdownView && f.view.file?.path === nota.path);
  return folhas.find((f) => f.view.getMode() === "source") ?? folhas[0];
}
async function textoDaNota(app, nota) {
  return comLF(folhaDa(app, nota)?.view.editor.getValue() ?? await app.vault.cachedRead(nota));
}
async function editorDa(app, nota) {
  let folha = folhaDa(app, nota);
  if (!folha) {
    const adiada = app.workspace.getLeavesOfType("markdown").find((f) => f.getViewState().state?.file === nota.path);
    if (adiada) await adiada.loadIfDeferred();
    else await app.workspace.getLeaf(false).openFile(nota, { state: { mode: "source" } });
    folha = folhaDa(app, nota);
  }
  if (!folha) return;
  await app.workspace.revealLeaf(folha);
  if (folha.view.getMode() === "preview") {
    const estado = folha.getViewState();
    await folha.setViewState({ ...estado, state: { ...estado.state, mode: "source" } });
  }
  return folha.view.editor;
}
async function irAoTrecho(app, nota, de, ate) {
  const editor = await editorDa(app, nota);
  if (!editor) return;
  const [from, to] = [editor.offsetToPos(de), editor.offsetToPos(ate)];
  editor.setSelection(from, to);
  editor.scrollIntoView({ from, to }, true);
  editor.focus();
}
function arquivosDaNota(app, nota, caminhoJson) {
  return {
    lerTexto: () => textoDaNota(app, nota),
    // sempre pelo editor, para a troca entrar no desfazer (Ctrl+Z)
    trocar: async (esperado, e) => {
      const editor = await editorDa(app, nota);
      if (!editor || comLF(editor.getValue()) !== esperado) return false;
      editor.replaceRange(e.texto, editor.offsetToPos(e.de), editor.offsetToPos(e.ate));
      return true;
    },
    lerJson: () => app.vault.adapter.read(caminhoJson),
    editarJson: async (fn) => void await app.vault.adapter.process(caminhoJson, fn)
  };
}

// src/features/revisoes/contador.ts
var abertas = (a) => a.itens.filter((i) => i.sugestao.status === "aberta").length;
function contagem(artigos, ativo) {
  const doAtivo = artigos.find((a) => a.caminho === ativo && !a.aviso);
  return { noVault: artigos.reduce((n, a) => n + abertas(a), 0), noArtigo: doAtivo ? abertas(doAtivo) : null };
}
function descricao({ noVault, noArtigo }) {
  if (!noVault) return "Revis\xF5es";
  const doArtigo = noArtigo === null ? "" : `, ${noArtigo} neste artigo`;
  return `Revis\xF5es: ${noVault} a corrigir no vault${doArtigo}`;
}
var numeros = ({ noVault, noArtigo }) => noArtigo === null ? `${noVault}` : `${noArtigo}/${noVault}`;
function mostrarNaBarra(el, c) {
  el.hidden = !c.noVault;
  el.textContent = `${numeros(c)} a corrigir`;
  el.setAttribute("aria-label", descricao(c));
}
function mostrarContador(el, c) {
  if (c.noVault) el.dataset.meuKitContador = numeros(c);
  else delete el.dataset.meuKitContador;
  el.setAttribute("aria-label", descricao(c));
}
function tituloDe(caminho, doFrontmatter) {
  if (typeof doFrontmatter === "string" && doFrontmatter.trim()) return doFrontmatter;
  return caminho.split("/").at(-2) ?? caminho;
}

// src/features/revisoes/editor.ts
var import_state = require("@codemirror/state");
var import_view = require("@codemirror/view");
function extensaoDeRevisao(fonte) {
  const recarregar = import_state.StateEffect.define();
  const prontas = import_state.StateEffect.define();
  const plugin = import_view.ViewPlugin.fromClass(
    class {
      constructor(view) {
        this.view = view;
        this.agendar(0);
      }
      view;
      marcas = [];
      decoracoes = import_view.Decoration.none;
      espera;
      vivo = true;
      update(u) {
        for (const e of u.transactions.flatMap((t) => [...t.effects])) {
          if (e.is(prontas)) this.pintar(e.value);
          if (e.is(recarregar)) this.agendar(0);
        }
        if (u.docChanged) {
          this.marcas = [];
          this.decoracoes = this.decoracoes.map(u.changes);
          this.agendar(200);
        }
      }
      destroy() {
        this.vivo = false;
        clearTimeout(this.espera);
      }
      pintar(marcas) {
        this.marcas = marcas;
        this.decoracoes = import_view.Decoration.set(
          marcas.map(
            (m) => import_view.Decoration.mark({ class: m.bloqueio ? "meu-kit-revisao meu-kit-revisao-bloqueada" : "meu-kit-revisao" }).range(m.de, m.ate)
          ),
          true
        );
      }
      agendar(ms) {
        clearTimeout(this.espera);
        this.espera = setTimeout(async () => {
          const doc = this.view.state.doc;
          const marcas = await fonte.marcas(doc.toString(), this.view);
          if (this.vivo && this.view.state.doc === doc) this.view.dispatch({ effects: prontas.of(marcas) });
        }, ms);
      }
    },
    { decorations: (v) => v.decoracoes }
  );
  function dicaEm(view, pos) {
    const marcas = view.plugin(plugin)?.marcas.filter((m) => pos >= m.de && pos <= m.ate) ?? [];
    if (!marcas.length) return null;
    return {
      pos: Math.min(...marcas.map((m) => m.de)),
      end: Math.max(...marcas.map((m) => m.ate)),
      above: false,
      create: () => ({ dom: fonte.dica(view, marcas) })
    };
  }
  const extensao = [plugin, (0, import_view.hoverTooltip)((view, pos) => dicaEm(view, pos), { hoverTime: 200 })];
  return { extensao, dicaEm, recarregar };
}

// src/features/revisoes/leitura.ts
function textoDe(el) {
  let texto = "";
  const origem = [];
  const andador = el.ownerDocument.createTreeWalker(
    el,
    4
    /* SHOW_TEXT */
  );
  for (let no = andador.nextNode(); no; no = andador.nextNode()) {
    for (let i = 0; i < no.data.length; i++) {
      const espaco = /\s/.test(no.data[i]);
      if (espaco && texto.endsWith(" ")) continue;
      texto += espaco ? " " : no.data[i];
      origem.push([no, i]);
    }
  }
  return { texto, origem };
}
function embrulhar(el, inicio, fim) {
  const { origem } = textoDe(el);
  const faixas = /* @__PURE__ */ new Map();
  for (const [no, i] of origem.slice(inicio, fim)) faixas.set(no, [faixas.get(no)?.[0] ?? i, i + 1]);
  return [...faixas].map(([no, [de, ate]]) => {
    const meio = de > 0 ? no.splitText(de) : no;
    if (ate - de < meio.length) meio.splitText(ate - de);
    const marca = el.ownerDocument.createElement("mark");
    marca.className = "meu-kit-revisao";
    meio.replaceWith(marca);
    marca.appendChild(meio);
    return marca;
  });
}
function marcarElemento(el, markdown, secao, marcas) {
  const linhas = markdown.split("\n");
  const comecoDe = (n) => linhas.slice(0, n).reduce((total, l) => total + l.length + 1, 0);
  const de = comecoDe(secao.lineStart);
  const ate = comecoDe(secao.lineEnd + 1);
  const plano = planificar(markdown);
  const resultado = [];
  for (const marca of marcas) {
    if (marca.de < de || marca.ate > ate) continue;
    const trecho = normalizar(marca.sugestao.trecho);
    const naSecao = ocorrencias(plano.texto, trecho).filter((i) => plano.mapa[i] >= de && plano.mapa[i] < ate);
    const noHtml = ocorrencias(textoDe(el).texto, trecho);
    const inicio = noHtml[naSecao.indexOf(marca.inicio)];
    if (noHtml.length !== naSecao.length || inicio === void 0) continue;
    const elementos = embrulhar(el, inicio, inicio + trecho.length);
    resultado.push({ marca, elementos });
  }
  return resultado;
}

// src/features/revisoes/popover.ts
function criar(pai, tag, classe = "", texto = "") {
  const el = pai.ownerDocument.createElement(tag);
  el.className = classe;
  el.textContent = texto;
  return pai.appendChild(el);
}
var NOMES = { aceitar: "Aceitar", descartar: "Descartar", reabrir: "Reabrir" };
function botao(pai, texto, clicar) {
  const b = criar(pai, "button", "", texto);
  b.type = "button";
  b.addEventListener("click", clicar);
  return b;
}
function descrever(pai, s, bloqueio, agir) {
  const item = criar(pai, "div", "meu-kit-sugestao");
  if (s.tipo) criar(item, "span", "meu-kit-tipo", s.tipo);
  if (selo(s)) criar(item, "span", "meu-kit-selo", selo(s));
  const troca = criar(item, "p");
  criar(troca, "del", "meu-kit-trecho", s.trecho);
  troca.append(" \u2192 ");
  criar(troca, "ins", "", s.sugestao);
  if (s.motivo) criar(item, "p", "", s.motivo);
  if (s.validacao?.nota) criar(item, "p", "meu-kit-nota", `2\xAA leitura: ${s.validacao.nota}`);
  if (s.reavaliacao?.nota) criar(item, "p", "meu-kit-nota", `Reavalia\xE7\xE3o: ${s.reavaliacao.nota}`);
  if (bloqueio) {
    criar(item, "p", "meu-kit-bloqueio", bloqueio);
    return item;
  }
  const botoes = criar(item, "div", "meu-kit-opcoes");
  for (const acao of acoesDe(s.status)) botao(botoes, NOMES[acao], () => agir(acao));
  return item;
}
function montarPopover(doc, marcas, agir) {
  const caixa = doc.createElement("div");
  caixa.className = "meu-kit-popover";
  criar(caixa, "div", "meu-kit-origem", "meu-kit \xB7 Revis\xF5es");
  for (const marca of marcas) {
    descrever(caixa, marca.sugestao, marca.bloqueio, (acao) => {
      for (const b of caixa.querySelectorAll("button")) b.disabled = true;
      agir(marca, acao);
    });
  }
  return caixa;
}
function montarConfirmacao(doc, c, responder) {
  const caixa = doc.createElement("div");
  caixa.className = "meu-kit-confirmacao";
  criar(caixa, "p", "", c.motivo);
  criar(caixa, "h4", "", "Antes");
  criar(caixa, "pre", "", c.antes);
  criar(caixa, "h4", "", "Depois");
  criar(caixa, "pre", "", c.depois);
  const botoes = criar(caixa, "div", "meu-kit-opcoes");
  botao(botoes, "Trocar mesmo assim", () => responder(true));
  botao(botoes, "Cancelar", () => responder(false));
  return caixa;
}
function flutuar(alvo, conteudo) {
  const doc = alvo.ownerDocument;
  let caixa = null;
  let espera;
  const fechar = () => {
    caixa?.remove();
    caixa = null;
  };
  const sair = () => espera = setTimeout(fechar, 250);
  const abrir = () => {
    clearTimeout(espera);
    if (caixa) return;
    caixa = doc.createElement("div");
    caixa.className = "meu-kit-flutuante";
    caixa.appendChild(conteudo());
    caixa.addEventListener("mouseenter", () => clearTimeout(espera));
    caixa.addEventListener("mouseleave", sair);
    const r = alvo.getBoundingClientRect();
    caixa.style.left = `${Math.max(8, Math.min(r.left, (doc.defaultView?.innerWidth ?? 800) - 340))}px`;
    caixa.style.top = `${r.bottom + 4}px`;
    doc.body.appendChild(caixa);
  };
  alvo.addEventListener("mouseenter", abrir);
  alvo.addEventListener("click", abrir);
  alvo.addEventListener("mouseleave", sair);
  return () => {
    clearTimeout(espera);
    fechar();
  };
}

// src/features/revisoes/painel.ts
function montarPainel(doc, { artigos, ativo }, tipo, expandidos, gestos) {
  const caixa = doc.createElement("div");
  caixa.className = "meu-kit-painel";
  const { noVault, noArtigo } = contagem(artigos, ativo);
  criar(caixa, "p", "", `A corrigir: ${noVault} no vault${noArtigo === null ? "" : ` \xB7 ${noArtigo} neste artigo`}`);
  if (ativo && !artigos.some((a) => a.caminho === ativo)) criar(caixa, "p", "meu-kit-nota", "Esta nota n\xE3o tem revis\xE3o.");
  const tipos = [...new Set(artigos.flatMap((a) => a.itens.map((i) => i.sugestao.tipo ?? "")).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b, "pt-BR")
  );
  const escolhido = tipos.includes(tipo) ? tipo : "";
  const seletor = criar(caixa, "select", "dropdown");
  for (const [valor, nome] of [["", "Todos os tipos"], ...tipos.map((t) => [t, t])]) {
    criar(seletor, "option", "", nome).value = valor;
  }
  seletor.value = escolhido;
  seletor.addEventListener("change", () => gestos.filtrar(seletor.value));
  const emOrdem = [...artigos].sort(
    (a, b) => Number(b.caminho === ativo) - Number(a.caminho === ativo) || a.caminho.localeCompare(b.caminho, "pt-BR")
  );
  let grupos = 0;
  for (const artigo of emOrdem) {
    const eOAtivo = artigo.caminho === ativo;
    const doTipo = { ...artigo, itens: artigo.itens.filter((i) => !escolhido || i.sugestao.tipo === escolhido) };
    if (!eOAtivo && !artigo.aviso && !abertas(doTipo)) continue;
    grupos++;
    const grupo = criar(caixa, "details", "meu-kit-artigo");
    grupo.open = expandidos.get(artigo.caminho) ?? eOAtivo;
    const resumo = criar(grupo, "summary", "", artigo.aviso ? artigo.titulo : `${artigo.titulo} (${abertas(doTipo)})`);
    resumo.addEventListener("click", () => gestos.alternar(artigo.caminho, !grupo.open));
    if (artigo.aviso) criar(grupo, "p", "meu-kit-bloqueio", artigo.aviso);
    const status = eOAtivo ? [.../* @__PURE__ */ new Set([...Object.keys(ROTULOS), ...doTipo.itens.map((i) => i.sugestao.status ?? "")])] : ["aberta"];
    for (const s of status) {
      const doGrupo = doTipo.itens.filter((i) => (i.sugestao.status ?? "") === s);
      if (!doGrupo.length) continue;
      if (eOAtivo) criar(grupo, "h4", "", `${rotuloDoStatus(s)} (${doGrupo.length})`);
      for (const { sugestao, marca } of doGrupo) {
        const item = descrever(grupo, sugestao, marca?.bloqueio, (acao) => gestos.agir(artigo.caminho, sugestao, acao));
        item.classList.toggle("meu-kit-fechada", s !== "aberta");
        if (marca) virarLink(item.querySelector("del").parentElement, () => gestos.ir(artigo.caminho, sugestao));
      }
    }
  }
  if (!grupos) criar(caixa, "p", "meu-kit-nota", "Nenhum artigo com erros.");
  return caixa;
}
function virarLink(el, ir) {
  el.classList.add("meu-kit-ir");
  el.setAttribute("role", "link");
  el.tabIndex = 0;
  el.title = "Ir ao trecho";
  el.addEventListener("click", ir);
  el.addEventListener("keydown", (e) => {
    if (e.key === "Enter") ir();
  });
}

// src/features/revisoes/vista.ts
var import_obsidian2 = require("obsidian");
var TIPO_DO_PAINEL = "meu-kit-revisoes";
var VistaDoPainel = class extends import_obsidian2.ItemView {
  constructor(leaf, desenhar) {
    super(leaf);
    this.desenhar = desenhar;
  }
  desenhar;
  getViewType() {
    return TIPO_DO_PAINEL;
  }
  getDisplayText() {
    return "Revis\xF5es";
  }
  getIcon() {
    return "spell-check";
  }
  async onOpen() {
    await this.desenhar(this);
  }
};
var JanelaDeConfirmacao = class extends import_obsidian2.Modal {
  constructor(app, pedido, responder) {
    super(app);
    this.pedido = pedido;
    this.responder = responder;
  }
  pedido;
  responder;
  resposta = false;
  onOpen() {
    this.contentEl.appendChild(
      montarConfirmacao(this.contentEl.ownerDocument, this.pedido, (sim) => {
        this.resposta = sim;
        this.close();
      })
    );
  }
  // fechar pelo Esc ou pelo X conta como não
  onClose() {
    this.contentEl.textContent = "";
    this.responder(this.resposta);
  }
};
var perguntar = (app, pedido) => new Promise((responder) => new JanelaDeConfirmacao(app, pedido, responder).open());

// src/features/revisoes/index.ts
var desenhistas = /* @__PURE__ */ new WeakMap();
function registrarPainel(plugin) {
  let registro = desenhistas.get(plugin);
  if (!registro) {
    const novo = { desenhar: async (_) => {
    } };
    plugin.registerView(TIPO_DO_PAINEL, (folha) => new VistaDoPainel(folha, (vista) => novo.desenhar(vista)));
    desenhistas.set(plugin, registro = novo);
  }
  return registro;
}
var revisoes = {
  id: "revisoes",
  nome: "Revis\xE3o no texto",
  descricao: "Marca os trechos do revisoes.json da publica\xE7\xE3o e permite aceitar ou descartar cada sugest\xE3o.",
  ativar(plugin) {
    const { app } = plugin;
    let ligado = true;
    let filtro = "";
    let pedido = 0;
    let espera;
    let ultimo;
    let assinatura;
    const expandidos = /* @__PURE__ */ new Map();
    const avisados = /* @__PURE__ */ new Set();
    const erroDe = (caminho, e) => `${caminho}: ${e instanceof Error ? e.message : e}. Nada ser\xE1 gravado nele.`;
    async function revisoesDe(nota) {
      const caminho = caminhoDasRevisoes(nota);
      if (!caminho || !await app.vault.adapter.exists(caminho)) return null;
      try {
        return lerRevisoes(await app.vault.adapter.read(caminho));
      } catch (e) {
        throw new Error(erroDe(caminho, e));
      }
    }
    async function marcasDe(nota, texto) {
      try {
        const r = await revisoesDe(nota);
        return r ? marcar(texto, r) : [];
      } catch (e) {
        const aviso = `meu-kit: ${e.message}`;
        if (!avisados.has(aviso)) new import_obsidian3.Notice(aviso);
        avisados.add(aviso);
        return [];
      }
    }
    async function agir(nota, s, acao) {
      const caminho = caminhoDasRevisoes(nota.path);
      if (!caminho) return;
      const arquivos = arquivosDaNota(app, nota, caminho);
      const r = await (acao === "aceitar" ? aceitar(arquivos, s, (c) => perguntar(app, c)) : acao === "descartar" ? descartar(arquivos, s) : reabrir(arquivos, s));
      if (!r.ok) new import_obsidian3.Notice(`meu-kit: ${r.motivo}`);
      else if (r.aviso) new import_obsidian3.Notice(`meu-kit: ${r.aviso}`);
      atualizar();
    }
    async function levantar() {
      const artigos = [];
      for (const f of app.vault.getMarkdownFiles()) {
        const titulo = () => tituloDe(f.path, app.metadataCache.getFileCache(f)?.frontmatter?.title);
        try {
          const r = await revisoesDe(f.path);
          if (r) artigos.push({ caminho: f.path, titulo: titulo(), itens: itensDoPainel(await textoDaNota(app, f), r) });
        } catch (e) {
          artigos.push({ caminho: f.path, titulo: titulo(), itens: [], aviso: e.message });
        }
      }
      return { artigos, ativo: app.workspace.getActiveFile()?.path ?? null };
    }
    function contar(dados) {
      mostrarNaBarra(barra, contagem(dados.artigos, dados.ativo));
      for (const folha of app.workspace.getLeavesOfType(TIPO_DO_PAINEL)) {
        const aba = folha.tabHeaderEl;
        if (aba) mostrarContador(aba, contagem(dados.artigos, dados.ativo));
      }
    }
    function mostrar(vista, dados) {
      const painel = montarPainel(vista.contentEl.ownerDocument, dados, filtro, expandidos, {
        agir: (artigo, s, acao) => {
          const nota = app.vault.getFileByPath(artigo);
          if (nota) void agir(nota, s, acao);
        },
        ir: (artigo, s) => void ir(artigo, s),
        filtrar: (tipo) => {
          filtro = tipo;
          void redesenhar();
        },
        alternar: (artigo, aberto) => void expandidos.set(artigo, aberto)
      });
      const rolagem = vista.contentEl.scrollTop;
      vista.contentEl.textContent = "";
      vista.contentEl.appendChild(painel);
      vista.contentEl.scrollTop = rolagem;
    }
    async function redesenhar(nova) {
      const este = ++pedido;
      const dados = await levantar();
      if (!ligado || este !== pedido) return;
      ultimo = dados;
      const vistas = new Set(nova ? [nova] : []);
      for (const folha of app.workspace.getLeavesOfType(TIPO_DO_PAINEL)) {
        if (folha.view instanceof VistaDoPainel) vistas.add(folha.view);
      }
      vistas.forEach((v) => mostrar(v, dados));
      contar(dados);
    }
    function redesenharJa() {
      void redesenhar();
    }
    function redesenharDepois() {
      clearTimeout(espera);
      espera = setTimeout(redesenharJa, 400);
    }
    async function ir(artigo, s) {
      const nota = app.vault.getFileByPath(artigo);
      if (!nota) return;
      const marca = (await marcasDe(artigo, await textoDaNota(app, nota))).find((m) => m.sugestao.id === s.id);
      if (marca) await irAoTrecho(app, nota, marca.de, marca.ate);
      else new import_obsidian3.Notice("meu-kit: o trecho n\xE3o est\xE1 mais no texto.");
      redesenharJa();
    }
    async function assinar() {
      const partes = [];
      for (const f of app.vault.getMarkdownFiles()) {
        const caminho = caminhoDasRevisoes(f.path);
        const dados = caminho && await app.vault.adapter.stat(caminho);
        if (dados) partes.push(`${caminho} ${dados.mtime} ${dados.size}`);
      }
      return partes.join("\n");
    }
    async function conferirArquivos() {
      if (!ligado) return;
      const agora = await assinar();
      if (assinatura !== void 0 && assinatura !== agora) atualizar();
      else assinatura = agora;
    }
    async function abrirPainel() {
      let folha = app.workspace.getLeavesOfType(TIPO_DO_PAINEL)[0];
      if (!folha) {
        const nova = app.workspace.getRightLeaf(false);
        if (!nova) return;
        await nova.setViewState({ type: TIPO_DO_PAINEL, active: true });
        folha = nova;
      }
      await app.workspace.revealLeaf(folha);
      redesenharJa();
    }
    registrarPainel(plugin).desenhar = redesenhar;
    const barra = plugin.addStatusBarItem();
    barra.classList.add("meu-kit-barra", "mod-clickable");
    barra.hidden = true;
    barra.addEventListener("click", () => void abrirPainel());
    const editor = extensaoDeRevisao({
      marcas: async (texto, view) => ligado ? marcasDe(view.state.field(import_obsidian3.editorInfoField, false)?.file?.path ?? "", texto) : [],
      dica: (view, marcas) => montarPopover(view.dom.ownerDocument, marcas, (marca, acao) => {
        const nota = view.state.field(import_obsidian3.editorInfoField, false)?.file;
        if (nota) void agir(nota, marca.sugestao, acao);
      })
    });
    const extensoes = [editor.extensao];
    plugin.registerEditorExtension(extensoes);
    const leitura = plugin.registerMarkdownPostProcessor(async (el, ctx) => {
      const nota = app.vault.getFileByPath(ctx.sourcePath);
      if (!ligado || !nota || !caminhoDasRevisoes(ctx.sourcePath)) return;
      const secao = ctx.getSectionInfo(el);
      if (!secao) return;
      const marcas = await marcasDe(nota.path, secao.text);
      const fechar = [];
      for (const { marca, elementos } of marcarElemento(el, secao.text, secao, marcas)) {
        for (const alvo of elementos) {
          fechar.push(
            flutuar(
              alvo,
              () => montarPopover(alvo.ownerDocument, [marca], (m, acao) => {
                fechar.forEach((f) => f());
                void agir(nota, m.sugestao, acao);
              })
            )
          );
        }
      }
      if (!fechar.length) return;
      const filho = new import_obsidian3.MarkdownRenderChild(el);
      filho.onunload = () => fechar.forEach((f) => f());
      ctx.addChild(filho);
    });
    function atualizar() {
      void assinar().then((a) => assinatura = a);
      app.workspace.iterateAllLeaves((folha) => {
        if (!(folha.view instanceof import_obsidian3.MarkdownView)) return;
        const cm = folha.view.editor.cm;
        cm?.dispatch({ effects: editor.recarregar.of(null) });
        folha.view.previewMode.rerender(true);
      });
      redesenharJa();
    }
    function arquivoMudou(caminho) {
      if (!ligado) return;
      if (caminho.endsWith("/revisoes.json")) atualizar();
      else if (caminho.endsWith(".md")) redesenharDepois();
    }
    plugin.registerEvent(app.vault.on("modify", (f) => arquivoMudou(f.path)));
    plugin.registerEvent(app.vault.on("delete", (f) => arquivoMudou(f.path)));
    plugin.registerEvent(
      app.vault.on("rename", (f, antes) => {
        arquivoMudou(antes);
        arquivoMudou(f.path);
      })
    );
    plugin.registerEvent(
      app.workspace.on("layout-change", () => {
        if (ligado && ultimo) contar(ultimo);
      })
    );
    const conferencia = window.setInterval(() => conferirArquivos(), 3e3);
    plugin.registerInterval(conferencia);
    app.workspace.onLayoutReady(async () => {
      if (!ligado) return;
      plugin.registerEvent(app.vault.on("create", (f) => arquivoMudou(f.path)));
      await app.workspace.ensureSideLeaf(TIPO_DO_PAINEL, "right", { active: false, reveal: false });
      await redesenhar();
    });
    plugin.registerEvent(
      app.workspace.on("active-leaf-change", (folha) => {
        if (ligado && folha && !(folha.view instanceof VistaDoPainel)) redesenharJa();
      })
    );
    plugin.registerEvent(
      app.workspace.on("editor-change", () => {
        if (ligado) redesenharDepois();
      })
    );
    plugin.addCommand({
      id: "abrir-painel-de-revisoes",
      name: "Abrir painel de revis\xF5es",
      checkCallback: (checando) => {
        if (ligado && !checando) void abrirPainel();
        return ligado;
      }
    });
    plugin.addCommand({
      id: "recarregar-revisoes",
      name: "Recarregar revis\xF5es",
      checkCallback: (checando) => {
        if (ligado && !checando) atualizar();
        return ligado;
      }
    });
    atualizar();
    return () => {
      ligado = false;
      clearTimeout(espera);
      window.clearInterval(conferencia);
      barra.remove();
      atualizar();
      app.workspace.detachLeavesOfType(TIPO_DO_PAINEL);
      extensoes.length = 0;
      app.workspace.updateOptions();
      import_obsidian3.MarkdownPreviewRenderer.unregisterPostProcessor(leitura);
    };
  }
};

// src/features/index.ts
var modulos = [revisoes];

// src/main.ts
var MeuKit = class extends import_obsidian4.Plugin {
  configuracao = { modulos: {} };
  gerenciador = new Gerenciador(modulos, this);
  async onload() {
    this.configuracao = { modulos: {}, ...await this.loadData() };
    this.addSettingTab(new Aba(this.app, this));
    this.sincronizar();
  }
  onunload() {
    this.gerenciador.desligarTudo();
  }
  ligado(id) {
    return this.configuracao.modulos[id] ?? true;
  }
  async alternarModulo(id, ligado) {
    this.configuracao.modulos[id] = ligado;
    this.sincronizar();
    await this.saveData(this.configuracao);
  }
  sincronizar() {
    for (const erro of this.gerenciador.sincronizar(this.configuracao.modulos)) new import_obsidian4.Notice(`meu-kit: ${erro}`);
  }
};
var Aba = class extends import_obsidian4.PluginSettingTab {
  constructor(app, kit) {
    super(app, kit);
    this.kit = kit;
  }
  kit;
  display() {
    this.containerEl.empty();
    for (const m of modulos) {
      new import_obsidian4.Setting(this.containerEl).setName(m.nome).setDesc(m.descricao).addToggle((t) => t.setValue(this.kit.ligado(m.id)).onChange((v) => this.kit.alternarModulo(m.id, v)));
    }
  }
};
