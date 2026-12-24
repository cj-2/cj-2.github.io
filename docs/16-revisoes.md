# 16. Revisões

A seção **Revisões** (menu do blog, `/revisoes/`) guarda **sugestões de correção de escrita** para
os posts **e para os textos do próprio site** (menu, páginas fixas, interface). Quem levanta as sugestões é o **agente de código** (o Claude Code), pela skill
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
                                →  conferente-de-revisao (segunda leitura) confirma, ajusta ou comenta
                                →  criar  →  content/revisoes/2026-12-24-153045-0003-.../index.md
```

- **O que conta como "editado":** o script guarda o *hash* (impressão digital) do `index.md` no
  momento da revisão. Se o hash de hoje for diferente do da última revisão, o post `mudou`. É o
  mesmo truque da skill `/comentar`. Não depende de commit nem de campo do front matter.
- **O que não se repete:** o comando `anteriores` mostra as sugestões antigas e se o trecho ainda
  está no texto. Se está, o dono já viu e preferiu manter; o agente **não repete**.
- **Texto sem nada a corrigir** também gera uma revisão (vazia, "Nenhuma sugestão desta vez"):
  assim o post fica marcado como revisado e não é relido à toa.

## Revisão dos textos do site

Erro de escrita também pode estar fora dos posts: no menu, no rodapé, num aviso do tema. Por isso
existe um segundo alvo, chamado `site`, ao lado de cada post no `listar`.

- **Quais arquivos entram** (lista em `SITE_PADROES`, no `revisoes.py`): `hugo.toml`, `data/*.json`
  (menos os gerados), `content/*/_index.md`, `themes/lume/layouts/**/*.html` e
  `themes/lume/assets/js/*.js`. Ficam de fora posts (têm revisão própria), docs, testes, CSS e
  comentários dos agentes. Para incluir outro lugar, é só acrescentar um padrão na lista.
- **Detecção de edição:** a revisão do site guarda o hash de **cada arquivo** (`hashes`, numa linha
  JSON no front matter). O `listar` devolve `arquivos_mudados`: os que diferem da última revisão
  (na primeira vez, todos; arquivo novo também conta). O agente lê só esses.
- **Cada sugestão traz `arquivo`**, e o trecho é conferido **dentro desse arquivo**. Um trecho que
  só existe em outro arquivo é recusado. Arquivo fora da lista também.
- **O agente só olha o texto que o visitante vê** (rótulos, avisos, descrições). Código, classes,
  chaves e comentários internos dos templates não entram.
- **Publicação:** a revisão do site nasce publicada (o texto do site já é público). A página não
  tem link para um post e o aviso diz "Nada foi alterado no site".

Exemplo do front matter de uma revisão do site (note `alvo` e `hashes` no lugar de `post` e `hash`):

```yaml
alvo: "site"
hashes: {"hugo.toml": "a1b2c3d4e5f6", "data/blogs.json": "0f9e8d7c6b5a"}
```

## Dupla checagem: a segunda leitura

Uma leitura só pode errar: uma crase mal sugerida, um "erro" que na verdade é a voz do autor, algo
que passou batido. Por isso, **antes de gravar**, a skill chama um segundo agente, o
`conferente-de-revisao` (`.claude/agents/conferente-de-revisao.md`):

- **Contexto limpo:** ele não vê o raciocínio do primeiro agente. Recebe só o caminho do texto e a
  lista de sugestões, e lê o texto por conta própria. Isso evita que ele "concorde por inércia".
- **Nada é descartado.** Se ele achar uma sugestão ruim, ela **continua na página**, com o
  comentário dele. Assim você nunca fica sem saber o que era: quem decide é você.
- **Veredito por sugestão:**
  - `confirmada`: é erro de verdade e a correção preserva a voz. Entra como está.
  - `ajustada`: há erro, mas a sugestão pode melhorar. Ele propõe uma versão nova e explica a
    mudança. A página mostra a **sugestão ajustada** e a **sugestão original** (as duas), com o
    comentário.
  - `duvidosa`: talvez não seja erro (voz do autor, variação aceita, ambiguidade) ou ele não sabe
    como melhorar. A sugestão fica como veio, com o aviso e o motivo da dúvida.
  - Na dúvida real, ele usa `duvidosa`, não `confirmada`.
- **Erros que passaram batido:** pode propor até 5 `nova`s sugestões inequívocas. Entram na lista
  marcadas como "nova", com o comentário dele; o script ainda confere se o trecho existe.
- **Se o primeiro agente discordar** do ajuste, não apaga nada: mantém a sua sugestão, marca como
  `duvidosa` e escreve no comentário o que o conferente propôs e por que não adotou.
- **Registro na página:** uma linha no topo ("Passou por uma segunda leitura de outro agente: 1
  ajustada, 2 duvidosas. Nada foi descartado...") e, em cada sugestão ajustada, duvidosa ou nova,
  a linha `Segunda leitura (veredito): comentário`. No JSON do `criar`: `"segunda_leitura": true` e,
  em cada sugestão, `"conferencia": {"veredito", "comentario", "original"}` (o script valida: sem
  comentário não há `duvidosa`/`ajustada`/`nova`, e `ajustada` exige a original).
- **Ele só lê:** como os comentaristas, não tem permissão de escrever. E não é um deles: não está em
  `data/agentes.json` e não comenta artigos.

Limite honesto: são dois modelos lendo, não uma verificação formal. A segunda leitura deixa as dúvidas
à vista, mas quem decide continua sendo você.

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

## Crase (1)

### Linha 24

Como está:

> Eu fui **na** loja ontem.

Como poderia ficar:

> Eu fui **à** loja ontem.

**Por quê:** ir a + a loja
```

- **Layout (não é uma lista):** as sugestões são agrupadas por **tipo** (`## Crase (2)`, os tipos
  mais frequentes primeiro; "Outros" por último). Cada uma vira uma seção `### Linha N` com a **frase
  inteira** em citação, uma vez "como está" e outra "como poderia ficar", com **negrito só nas
  palavras que mudam** (o script compara os dois lados com `difflib`). A frase vem do arquivo
  original, cortada com `…` se for longa. O front matter guarda as sugestões em `sugestoes:` (JSON
  numa linha), que é de onde o `anteriores` lê; páginas antigas, em lista, ainda são entendidas.

- `post` é o nome da **pasta** do post (a mesma chave dos comentários dos agentes). O template
  usa isso para mostrar "Revisão do post ...", com link. Se renomear a pasta do post, as revisões
  antigas deixam de achar o link (o texto delas continua lá).
- `hash` só serve ao script (detectar edição). `date` é a do relógio no momento de criar.
- **Rascunhos:** revisão de **rascunho comum** nasce com `draft: true` (não vai ao ar, porque
  citaria trechos de um texto que ainda não é público; aparece no `hugo server -D`). Revisão de
  post publicado ou de rascunho público nasce publicada. Para publicar a de um rascunho, é só trocar
  para `draft: false`.
- **Número da linha:** cada sugestão tem `Linha 24` no título (e, no site, `Linha 24 em \`arquivo\``). Quem
  calcula é o script, não o agente (conta de linha é fácil de errar): ele procura o trecho no arquivo
  original e conta as quebras de linha como o editor faz (a linha 1 é o `---` do front matter;
  arquivos com CRLF contam igual). Trecho que atravessa linhas aparece como `24 a 25`; trecho que
  se repete, como `6, 8` (até 5 ocorrências, depois "(e mais N)"). **É a linha no momento da
  revisão:** se você editar o texto depois, os números antigos podem deslocar; use a frase em citação para
  achar o lugar.
- O Markdown dos trechos é **escapado** pelo script (`*`, `_`, `#`... ganham barra) para o trecho
  aparecer literalmente, sem virar negrito ou lista.

## Só no ambiente de desenvolvimento

As revisões **não vão para o site publicado**: só aparecem no `hugo server` (ambiente
`development`). O arquivo `config/production/hugo.toml` aplica, só no build de produção (o do
deploy, `hugo --gc --minify`), um `cascade` com `build.render = 'never'` e `list = 'never'` nas páginas
de `/revisoes`. Resultado: nenhuma página gerada, e o item "Revisões" some do menu e do sitemap.

- Por que um arquivo em `config/production/` e não o `draft`? O `draft` é decisão do dono, por texto, e
  o `hugo -D` o ignora. O **ambiente** é a coisa certa: o Hugo usa `development` no `hugo server` e
  `production` em `hugo` (mesmo com `-D`). Os arquivos de `config/<ambiente>/` se juntam ao `hugo.toml`.
- Para voltar a publicar as revisões, é só apagar `config/production/hugo.toml`.
- Para ver o build de produção no local: `hugo --gc --minify --destination <pasta>`; para simular o
  servidor: `hugo --environment development -D`.
- O `draft: true` das revisões de rascunho comum continua valendo no `hugo server` sem `-D`.

## Os templates

- `themes/lume/layouts/revisoes/section.html`: a lista, agrupada por ano (reaproveita o
  `post-list.html` dos posts).
- `themes/lume/layouts/revisoes/page.html`: a página de uma revisão (aviso de que são só
  sugestões, link para o post, corpo).
- `content/revisoes/_index.md`: título e introdução da lista (e fixa o título "Revisões").
- `hugo.toml`: item "Revisões" no `[menu]`.

(O `page.html` mostra o link "Revisão do post" só quando a revisão tem o campo `post`.)

No Hugo, uma pasta com o nome da seção dentro de `layouts/` (`revisoes/`) vale só para ela. Por
isso a seção tem templates próprios sem mexer no `page.html` dos posts.
Ver [Lookup order](https://gohugo.io/templates/lookup-order/).

## Comandos do script

```bash
python .claude/skills/revisar/revisoes.py listar              # o que dá para revisar (posts + "site") e o que mudou
python .claude/skills/revisar/revisoes.py anteriores <pasta>   # sugestões antigas e se ainda valem (use "site" para o site)
python .claude/skills/revisar/revisoes.py criar <pasta> <<'JSON'  # grava a revisão (JSON na entrada)
{"resumo": "...", "sugestoes": [{"tipo": "crase", "trecho": "...", "sugestao": "...", "motivo": "..."}]}
JSON
# para o site, <pasta> vira "site" e cada sugestão leva também "arquivo": "hugo.toml"
```

Os testes ficam em `tests/python/test_revisoes.py` (o script) e `tests/render/revisoes.test.mjs`
(a lista, a página e o menu), com revisões fictícias em `tests/fixtures/content/revisoes/`.

## Git

Revisões são **conteúdo do blog**, então seguem a regra dos textos: o agente não commita. Quem
revisa e commita (na `main`, como os posts) é o dono. Só o código (skill, script, templates,
testes, docs) vai por branch e PR.

Voltar: [15-carrossel.md](15-carrossel.md) · Índice: [README.md](README.md)
