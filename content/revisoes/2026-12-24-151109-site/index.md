---
title: "Revisão: textos do site"
date: 2026-12-24T15:11:09-03:00
draft: false
alvo: "site"
hashes: {"content/blogs/_index.md": "0cf742d7a31d", "content/categories/_index.md": "328285c6c3bb", "content/posts/_index.md": "31a9eb41589d", "content/revisoes/_index.md": "0a3e13b60537", "content/tags/_index.md": "36fb00a10da1", "data/agentes.json": "d1ac5669512c", "data/blogs.json": "4c1313c61a4d", "hugo.toml": "6f9650908424", "themes/lume/assets/js/carrossel.js": "ef7395aebf4d", "themes/lume/assets/js/lightbox.js": "79076a4e257a", "themes/lume/assets/js/logica.js": "9e1d0d8c6210", "themes/lume/assets/js/tema.js": "eb2bbfe388b0", "themes/lume/hugo.toml": "1709c2847033", "themes/lume/layouts/404.html": "48bacf599a6d", "themes/lume/layouts/_markup/render-image.html": "1158733e4133", "themes/lume/layouts/_markup/render-link.html": "8326c0e322bd", "themes/lume/layouts/_partials/analytics.html": "447234dc20aa", "themes/lume/layouts/_partials/carrossel.html": "b8e2e21b09f2", "themes/lume/layouts/_partials/comentario-agente.html": "e04b895a26a1", "themes/lume/layouts/_partials/comentario-leitor.html": "b6cf0869b6fc", "themes/lume/layouts/_partials/comentarios-agentes.html": "696ee2eb09c3", "themes/lume/layouts/_partials/comentarios-leitores.html": "208ec5f7f438", "themes/lume/layouts/_partials/config-estilos.html": "7cb18ee1bdfc", "themes/lume/layouts/_partials/contagem-comentarios.html": "24d4c2de78e9", "themes/lume/layouts/_partials/conteudo.html": "a374910d6bcb", "themes/lume/layouts/_partials/controles-tema.html": "781a5d157c45", "themes/lume/layouts/_partials/footer.html": "e7361e4bc728", "themes/lume/layouts/_partials/head.html": "b2d5780cc0d4", "themes/lume/layouts/_partials/header.html": "d1844deaf0b0", "themes/lume/layouts/_partials/historico-alteracoes.html": "e7b1da32985d", "themes/lume/layouts/_partials/lightbox.html": "fe051401b194", "themes/lume/layouts/_partials/post-list.html": "8ae225f2cb4f", "themes/lume/layouts/_partials/post-meta.html": "01a45f932a7b", "themes/lume/layouts/_partials/prompt.html": "82ee3a5e78bc", "themes/lume/layouts/_partials/seletor-tema.html": "59e862232122", "themes/lume/layouts/_partials/tags.html": "2eaf20b69de6", "themes/lume/layouts/_shortcodes/carrossel.html": "1103fc98a7f0", "themes/lume/layouts/baseof.html": "5e51c869115f", "themes/lume/layouts/blogs/list.html": "11cf3d48dd6f", "themes/lume/layouts/home.html": "6eef254af88f", "themes/lume/layouts/page.html": "a0ff82f94cb0", "themes/lume/layouts/revisoes/page.html": "b92c19ec5661", "themes/lume/layouts/revisoes/section.html": "e9285d500134", "themes/lume/layouts/section.html": "ddb4353bd565", "themes/lume/layouts/taxonomy.html": "2186535e8a78", "themes/lume/layouts/term.html": "da3036b9d5ff"}
description: "1 sugestão de escrita para os textos do site."
sugestoes: [{"trecho": "Não vou me resumir ao trabalho aqui. \\n Conhecimento é poder.", "sugestao": "Não vou me resumir ao trabalho aqui. Conhecimento é poder.", "motivo": "o \\n aparece escrito na tela", "tipo": "outro", "arquivo": "hugo.toml", "conferencia": {"veredito": "nova", "comentario": "A homeIntro está entre aspas simples no TOML, que não interpretam escapes. Por isso o visitante lê a barra invertida e o n soltos no meio da frase. Se a ideia era quebrar a linha, o caminho é outro (uma linha em branco ou dois espaços antes da quebra, já que o texto passa por markdownify). Se não era, basta tirar o \\n."}, "linhas": "17"}]
---

Li os textos que o visitante vê no site (menu, descrições, rodapé, avisos, mensagens do tema, blogs recomendados). Só achei uma coisa, e é mais um defeito de exibição do que de escrita.

_Passou por uma segunda leitura de outro agente: 1 nova. Nada foi descartado: cada comentário dele aparece abaixo, e a decisão é sua._

## Outros (1)

### Linha 17 em `hugo.toml`

Como está:

> Não vou me resumir ao trabalho aqui. **\\n** Conhecimento é poder.'

Como poderia ficar:

> Não vou me resumir ao trabalho aqui. Conhecimento é poder.'

**Por quê:** o \\n aparece escrito na tela

**Segunda leitura (nova):** A homeIntro está entre aspas simples no TOML, que não interpretam escapes. Por isso o visitante lê a barra invertida e o n soltos no meio da frase. Se a ideia era quebrar a linha, o caminho é outro (uma linha em branco ou dois espaços antes da quebra, já que o texto passa por markdownify). Se não era, basta tirar o \\n.
