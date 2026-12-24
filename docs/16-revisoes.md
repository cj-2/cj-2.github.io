# 16. Revisões

A seção **Revisões** (menu do blog, `/revisoes/`) guarda **sugestões de correção de escrita** para
os posts. Quem levanta as sugestões é o **agente de código** (o Claude Code), pela skill
`/revisar` (`.claude/skills/revisar/`). É parecida com os comentários do Corretor (ver
[09](09-agentes-comentaristas.md)), mas com uma diferença de propósito: aqui não há personagem,
só uma lista de sugestões, e **a voz do autor é intocável**.

## A regra principal

> O agente **nunca** altera o texto dos posts. Ele só sugere. O dono lê a revisão e corrige o
> texto sozinho, do jeito dele.

Isso está garantido em três camadas:

1. **A skill proíbe** (`SKILL.md`): só pode ler `content/posts/` e só pode escrever pelo comando
   `criar`, que cria páginas **novas** em `content/revisoes/`.
2. **O script não sabe escrever nos posts** (`revisoes.py`): o único arquivo que ele grava é
   `content/revisoes/<data>-<pasta-do-post>/index.md`, sempre numa pasta nova.
3. **O script confere os trechos:** cada sugestão tem um `trecho` (como está no texto) e uma
   `sugestao`. Se o trecho não existir de verdade no post (o agente "lembrou" errado ou inventou),
   o script recusa **tudo** e não grava nada. Revisão com citação falsa não existe.

## Como funciona

```
dono edita o post  →  /revisar  →  listar (quais mudaram?)  →  anteriores (o que já foi sugerido?)
                                →  o agente lê o post e monta o JSON de sugestões
                                →  criar  →  content/revisoes/2026-12-24-153045-0003-.../index.md
```

- **O que conta como "editado":** o script guarda o *hash* (impressão digital) do `index.md` no
  momento da revisão. Se o hash de hoje for diferente do da última revisão, o post `mudou`. É o
  mesmo truque da skill `/comentar`. Não depende de commit nem de campo do front matter.
- **O que não se repete:** o comando `anteriores` mostra as sugestões antigas e se o trecho ainda
  está no texto. Se está, o dono já viu e preferiu manter; o agente **não repete**.
- **Texto sem nada a corrigir** também gera uma revisão (vazia, "Nenhuma sugestão desta vez"):
  assim o post fica marcado como revisado e não é relido à toa.

## O que o agente sugere (e o que não)

Só erros de escrita: ortografia, acentuação, crase, concordância, regência, pontuação, palavras
repetidas sem querer, frases truncadas. **Não** sugere trocar gíria, deixar mais formal, "melhorar"
o estilo, mexer em humor, ênfase ou pontuação expressiva, nem opina sobre o conteúdo. A lista
completa de cuidados está no `SKILL.md`, na seção "Como preservar a voz do autor". Se mudar o jeito
de revisar, é lá que se mexe.

## Estrutura de uma revisão

Uma revisão é uma **page bundle** como um post, só que dentro de `content/revisoes/`:

```
content/revisoes/2026-12-24-153045-0003-minha-pequena-obsessao/index.md
```

```markdown
---
title: "Revisão: Minha pequena obsessão"
date: 2026-12-24T15:30:45-03:00
draft: false
post: "0003-minha-pequena-obsessao"
hash: "a1b2c3d4e5f6"
description: "2 sugestões de escrita para o post."
---

Duas coisas pequenas.

### 1 (crase)

- **Trecho:** Eu fui na loja
- **Sugestão:** Eu fui à loja
- **Por quê:** ir a + a loja
```

- `post` é o nome da **pasta** do post (a mesma chave dos comentários dos agentes). O template
  usa isso para mostrar "Revisão do post ...", com link. Se renomear a pasta do post, as revisões
  antigas deixam de achar o link (o texto delas continua lá).
- `hash` só serve ao script (detectar edição). `date` é a do relógio no momento de criar.
- **Rascunhos:** revisão de **rascunho comum** nasce com `draft: true` (não vai ao ar, porque
  citaria trechos de um texto que ainda não é público; aparece no `hugo server -D`). Revisão de
  post publicado ou de rascunho público nasce publicada. Para publicar a de um rascunho, é só trocar
  para `draft: false`.
- O Markdown dos trechos é **escapado** pelo script (`*`, `_`, `#`... ganham barra) para o trecho
  aparecer literalmente, sem virar negrito ou lista.

## Os templates

- `themes/lume/layouts/revisoes/section.html`: a lista, agrupada por ano (reaproveita o
  `post-list.html` dos posts).
- `themes/lume/layouts/revisoes/page.html`: a página de uma revisão (aviso de que são só
  sugestões, link para o post, corpo).
- `content/revisoes/_index.md`: título e introdução da lista (e fixa o título "Revisões").
- `hugo.toml`: item "Revisões" no `[menu]`.

No Hugo, uma pasta com o nome da seção dentro de `layouts/` (`revisoes/`) vale só para ela. Por
isso a seção tem templates próprios sem mexer no `page.html` dos posts.
Ver [Lookup order](https://gohugo.io/templates/lookup-order/).

## Comandos do script

```bash
python .claude/skills/revisar/revisoes.py listar              # o que dá para revisar e o que mudou
python .claude/skills/revisar/revisoes.py anteriores <pasta>   # sugestões antigas e se ainda valem
python .claude/skills/revisar/revisoes.py criar <pasta> <<'JSON'  # grava a revisão (JSON na entrada)
{"resumo": "...", "sugestoes": [{"tipo": "crase", "trecho": "...", "sugestao": "...", "motivo": "..."}]}
JSON
```

Os testes ficam em `tests/python/test_revisoes.py` (o script) e `tests/render/revisoes.test.mjs`
(a lista, a página e o menu), com revisões fictícias em `tests/fixtures/content/revisoes/`.

## Git

Revisões são **conteúdo do blog**, então seguem a regra dos textos: o agente não commita. Quem
revisa e commita (na `main`, como os posts) é o dono. Só o código (skill, script, templates,
testes, docs) vai por branch e PR.

Voltar: [15-carrossel.md](15-carrossel.md) · Índice: [README.md](README.md)
