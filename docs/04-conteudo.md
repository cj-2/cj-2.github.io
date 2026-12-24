# 4. Escrevendo conteúdo

## Criando um post

```bash
hugo new content posts/0006-aprendendo-hugo
```

O Hugo cria a pasta `content/posts/0006-aprendendo-hugo/` com um `index.md` dentro, usando
o modelo de `archetypes/posts/index.md` (`archetypes/default.md` serve para as outras seções):

```markdown
---
title: "Aprendendo Hugo"
date: 2026-11-17T15:30:00-03:00
draft: true
tags: []
description: ""
---
```

O título é gerado a partir do nome da pasta: `0006-aprendendo-hugo` → "0006 Aprendendo Hugo"
(corrija o título depois; o número só serve para ordenar as pastas).

## Front matter

O bloco entre `---` no topo é o **front matter**: metadados da página em YAML. O resto
do arquivo é o conteúdo em Markdown.

| Campo | Para que serve |
|-------|----------------|
| `title` | Título do post |
| `date` | Data de publicação (ordena a lista de posts) |
| `draft` | `true` = rascunho, não é publicado em produção |
| `tags` | Lista de tags, ex.: `["hugo", "go"]` — gera páginas em `/tags/...` |
| `categories` | Lista de categorias, ex.: `["Estudos"]` — gera páginas em `/categories/...` |
| `description` | Resumo curto: aparece na home e na meta description (SEO) |
| `toc` | (opcional) `false` para esconder o sumário neste post |

Você pode inventar outros campos; nos templates eles ficam em `.Params.nomeDoCampo`.

> **O front matter é só um facilitador, não uma fonte de verdade.** Ele pode ser removido ou
> trocado a qualquer momento, então o projeto não toma decisões importantes com base nele. Por
> exemplo, a "última alteração" de um post vem dos **commits do git**, e não de um campo
> `lastmod`. Ver [12-status-de-alteracao.md](12-status-de-alteracao.md).

## Rascunhos

- `draft: true` → aparece no `hugo server -D` (com a flag `-D`), **não** aparece no
  build de produção. O tema mostra um selo "rascunho" para você lembrar.
- `draft: false` → publicado.

Posts com `date` no futuro também não são publicados até a data chegar (útil para
agendar). Para vê-los localmente use `hugo server -D -F`.

## Markdown básico

````markdown
## Subtítulo (vira item do sumário)

Texto com **negrito**, *itálico*, `código` e [um link](https://gohugo.io).

- item de lista
- outro item

> Uma citação.

```python
print("bloco de código com destaque de sintaxe")
```

![Texto alternativo da imagem](/imagens/foto.jpg)
````

Use `##` (H2) como maior nível dentro do post — o `#` (H1) já é o título.

## Destaque e texto inserido

Além do Markdown básico, o blog liga a extensão **extras** do Hugo (no `hugo.toml`):

```markdown
Isso é ==muito importante==.     → destaque, como o realce do Obsidian (<mark>)
Isso foi ++adicionado++ depois.  → texto inserido, sublinhado (<ins>)
Isso foi ~~removido~~.           → riscado (já existia)
```

`==` e `++` só funcionam no Hugo: em outros lugares (GitHub, por exemplo) os sinais
aparecem literais. As cores do destaque vêm da variável `--mark-bg`, que existe nos seis
blocos de cor do tema.

## Spoiler (texto censurado)

Igual ao Reddit: escreva `>!texto!<` e o trecho aparece como uma tarja. Clicar nela (ou
focar com a tecla Tab e apertar Enter) revela o texto, e ele fica visível.

```markdown
O assassino é >!o mordomo!< e acabou.
```

Limites: o spoiler **não funciona no começo de uma linha** (ali o `>` vira citação), então
comece a frase com outra palavra. Ele também pode conter **negrito** e `código`, mas não
escreva `>!...!<` dentro de blocos de código. Fora do Hugo (GitHub, por exemplo) aparece
como texto comum.

## Imagens

O jeito recomendado é o **page bundle**: transforme o post numa pasta e coloque as imagens
ao lado dele.

```
content/posts/aprendendo-hugo/
├── index.md      ← o post
└── foto.jpg
```

No post, use o Markdown normal e escolha o tamanho com um sufixo `#` no caminho. O texto
entre aspas vira a legenda:

```markdown
![descrição](foto.jpg)                    grande, 1000px (padrão)
![descrição](foto.jpg#media)              média, 700px
![descrição](foto.jpg#pequena "Legenda")  pequena, 400px
![descrição](foto.jpg#cheia)              largura toda do texto (até 1600px)
![descrição](foto.jpg#original)           sem reduzir e sem trocar o formato (PNG continua PNG)
![descrição](foto.jpg#300w)               exatamente 300px de largura (altura proporcional)
![descrição](foto.jpg#200h)               exatamente 200px de altura (largura proporcional)
![descrição](foto.jpg#300w,200h)          caixa de 300x200px, recortada no centro
```

Ao clicar numa imagem, abre um visualizador com a versão ampliada (até 1600px); para uma
imagem não abrir, acrescente `sem-zoom` (ex.: `foto.jpg#pequena,sem-zoom`). Ver
[14-visualizador-de-imagens.md](14-visualizador-de-imagens.md).

Para várias imagens numa faixa de rolagem lateral, use o shortcode `carrossel` (ver
[15-carrossel.md](15-carrossel.md)).

As medidas (`300w`, `200h`) nunca ampliam: se pedir mais que o original, usa o tamanho
dele. Com `#original` o arquivo é publicado como está (bom para prints com texto), e
ainda sai uma versão com metade da largura no `srcset` para telas pequenas.

Nos outros tamanhos, o tema redimensiona a imagem no build, converte para `webp` e gera
uma versão 2x para telas de alta resolução. Você pode colocar a foto original da câmera na pasta: o site
publica só as versões leves. Para isso, o front matter do post precisa de:

```yaml
build:
  publishResources: false   # não publica o arquivo original
```

### Legenda com aspas dentro

O texto entre aspas depois do caminho é a legenda. Se ela tiver aspas **duplas** soltas, o
Markdown acha que o título acabou na segunda aspa e a imagem **não é reconhecida**: a página mostra
o texto cru `![alt](foto.png ...)`. O mesmo acontece com espaço antes ou depois do `#`
(`foto.png #media`, `foto.png# media`). Três jeitos de escrever aspas na legenda:

```markdown
![alt](foto.png "Está vazio de “pontinhos” hoje")      aspas curvas (recomendado)
![alt](foto.png 'Está vazio de "pontinhos" hoje')      legenda entre aspas simples
![alt](foto.png "Está vazio de \"pontinhos\" hoje")    aspas escapadas com barra
```

Errado: `"Está vazio de "pontinhos" hoje"`. Quem escapa com barra (`\"`, `\*`, `\\`) recebe o
caractere sem a barra; barra antes de letra (`C:\temp`) fica como escrita. Dentro da legenda o
Markdown **não** é interpretado (`*itálico*` aparece com os asteriscos).

Sempre escreva a descrição (`alt`): ela é lida por leitores de tela. Detalhes técnicos em
[05-tema-lume.md](05-tema-lume.md#imagens-render-hook).

Alternativas: arquivos em `static/` (ex.: `/imagens/foto.jpg`) e URLs externas funcionam,
mas aparecem **sem** redimensionamento (o sufixo de tamanho ainda controla a largura
máxima na tela).

## Criando um post com imagens (pasta)

`archetypes/posts/index.md` é um *archetype em pasta*: como é uma pasta, o Hugo cria o post
como page bundle. O comando

```bash
hugo new content posts/meu-post
```

gera `content/posts/meu-post/index.md` com o front matter padrão (inclui
`build.publishResources: false`) e um lembrete dos tamanhos de imagem. Basta colocar as
imagens na mesma pasta. Quem escolhe o archetype é o nome da seção (`posts`); as outras
seções continuam usando `archetypes/default.md`.

O projeto **não usa mais o Front Matter CMS** (o `frontmatter.json` e a pasta `.frontmatter/`
foram removidos): o front matter é escrito à mão, ou pelo `hugo new content`, e o texto é
editado no Obsidian (a pasta `content/` é um *vault*; veja `content/.obsidian/`, que o Hugo
ignora por começar com ponto).

As pastas dos posts seguem o padrão `NNNN-titulo-do-post` (ex.: `0004-meu-maior-medo-era-sobre-mim`),
numeradas na ordem de criação, e não mais com a data no nome. O endereço público (`/posts/...`)
continua vindo do `slug` ou do título, não do número. Esse nome de pasta é o que liga o post
aos comentários dos agentes (`data/comentarios/<pasta>.json`), então **renomear a pasta de um
post faz os comentários antigos dele deixarem de aparecer** até que o JSON seja renomeado igual.

## Tags

```yaml
tags: ["hugo", "tutorial"]
```

Cada tag ganha uma página automática (`/tags/hugo/`) listando os posts, e `/tags/`
lista todas com a contagem. Isso vem das **taxonomias** do Hugo — `tags` e `categories`
existem por padrão.

## Categorias

```yaml
categories: ["Estudos"]
```

Funcionam como as tags (`/categories/` e `/categories/estudos/`), mas pensadas para o
assunto grande do post, com poucas opções; as tags são mais soltas. Aparecem no menu
("Categorias") e no rodapé do post, em duas linhas separadas e rotuladas ("Categorias" e "Tags", partial `tags.html`, CSS `.termos`). Os templates `taxonomy.html` e
`term.html` servem as duas taxonomias; `.Data.Singular` diz qual é (o `#` só aparece nas tags).

### Maiúsculas e minúsculas

Por padrão o Hugo coloca a primeira letra de cada palavra de tags, categorias e seções em
maiúscula (`ia` viraria `#Ia`). O `hugo.toml` tem `capitalizeListTitles = false`, então o
nome aparece **como foi escrito no front matter**. O efeito colateral é que as seções sem
título explícito também ficam em minúsculas; por isso existem `content/posts/_index.md`,
`content/tags/_index.md` e `content/categories/_index.md`, que só fixam o título
("Posts", "Tags", "Categorias").

## Blogs recomendados

A página `/blogs/` (menu "Blogs") lista blogs que o autor indica. Os links ficam em
`data/blogs.json` (`nome`, `url` e `descricao` de cada um) e o template é
`themes/lume/layouts/blogs/list.html`. Para recomendar mais um blog, basta acrescentar um
item no JSON. O dado é lido com `hugo.Data.blogs` (`site.Data` está depreciado).

## Archetypes

`archetypes/default.md` é o molde de todo conteúdo novo. Para um molde específico de
posts, crie `archetypes/posts.md` — o Hugo usa o arquivo com o nome da seção quando
existir.

Referências:
- Front matter: <https://gohugo.io/content-management/front-matter/>
- Page bundles: <https://gohugo.io/content-management/page-bundles/>

Próximo: [05-tema-lume.md](05-tema-lume.md)
