# AGENTS.md

Instruções para agentes de IA (Claude Code, Codex, Cursor etc.) que trabalham neste repositório.

## O projeto

Blog pessoal estático feito com [Hugo](https://gohugo.io/) e publicado no **GitHub Pages**
via GitHub Actions. O tema visual (**lume**) foi criado do zero para este projeto e fica
em `themes/lume/` — não há temas de terceiros nem submódulos git.

- Idioma do conteúdo e da documentação: **português do Brasil**.
- Hugo **v0.146+** (o projeto foi criado com v0.168.0 extended). Usa o sistema de templates
  novo: `layouts/baseof.html`, `home.html`, `page.html`, `section.html`, `taxonomy.html`,
  `term.html` e partials em `layouts/_partials/` (não existe pasta `_default/`).
- O dono do projeto está **aprendendo Hugo**. Explique o porquê das mudanças, não só o quê.

## Estrutura

```
hugo.toml                 configuração do site (título, menu, params do tema)
archetypes/default.md     modelo usado por `hugo new content`
content/posts/            posts em Markdown, uma pasta por post: NNNN-titulo-do-post/index.md
content/blogs/            página "Blogs" (recomendações); os links ficam em data/blogs.json
content/posts/NNNN-titulo/revisoes.json   sugestões de correção do post (só no `hugo server`; ver docs/16-revisoes.md)
config/production/        configuração que só vale no build de produção (deploy; ignora os revisoes.json)
content/categories/, content/tags/   só um _index.md cada, para fixar o título em português
themes/lume/              tema próprio
  layouts/                templates HTML (Go templates)
  layouts/_partials/      pedaços reutilizáveis (head, header, footer, listas...)
  assets/css/main.css     estilo normal (variáveis de cor no topo, claro e escuro)
  assets/css/terminal.css estilo terminal (concatenado DEPOIS do main.css)
  assets/css/retro.css    estilo retrô, site antigo (concatenado depois do terminal.css)
  assets/css/natal.css    estilo natal, pixel art (concatenado depois do retro.css)
  assets/css/chroma.css   cores de destaque de código (gerado, ver docs/05-tema-lume.md)
  assets/js/tema.js       botões de estilo (natal/terminal/normal/retrô) e cor (sistema/claro/escuro)
  assets/js/logica.js     funções puras (sem DOM) usadas pelo tema.js e pelo lightbox.js; testadas em tests/unit
  assets/js/lightbox.js   visualizador de imagens (clicar na imagem do post; ver docs/14-visualizador-de-imagens.md)
  assets/js/carrossel.js  setas e bolinhas do shortcode `carrossel` (layouts/_shortcodes/; ver docs/15-carrossel.md)
.github/workflows/hugo.yaml  build + deploy no GitHub Pages
tests/                    testes (não vão para o site; ver docs/10-testes.md): unit, python, render, e2e
.claude/agents/           os 4 agentes comentaristas (personalidades; ver docs/09-agentes-comentaristas.md)
                          + conferente-de-revisao (segunda leitura da skill /revisar; não comenta)
data/agentes.json         cadastro dos agentes (nome de exibição e ícone)
.claude/skills/revisar/   skill /revisar + revisoes.py: sugestões de correção de escrita (ver docs/16-revisoes.md)
data/discussoes.json      GERADO no build (não versionado): comentários dos leitores (GitHub Discussions)
data/historico.json       GERADO no build (não versionado): commits do index.md de cada post (git)
scripts/                  scripts de apoio ao build (buscar_discussoes.py e gerar_historico.py;
                          ver docs/11-comentarios-github.md e docs/12-status-de-alteracao.md)
data/comentarios/         um JSON por artigo com os comentários dos agentes (só cresce)
docs/                     documentação de aprendizado (NÃO é publicada no site)
```

## Comandos

```bash
hugo server -D            # servidor local com rascunhos (http://localhost:1313)
hugo --gc --minify        # build de produção em public/ (não versionado)
hugo new content posts/nome-do-post.md   # novo post (nasce como draft)
```

Testes (dentro de `tests/`, ver `docs/10-testes.md`): `npm test` roda tudo (lógica, Python,
renderização e navegador); `npm run unit|python|render|e2e` roda uma camada.

Antes de concluir qualquer mudança em templates, CSS ou configuração, rode
`hugo --gc --minify` e confirme que não há `WARN` nem `ERROR`. Apague `public/` depois
(ou gere em uma pasta temporária com `--destination`).

## Convenções

- Templates: mantenha a lógica nos partials; `baseof.html` só define o esqueleto.
- CSS: use as variáveis de `:root` em vez de cores fixas. O tema tem 4 estilos × 3 cores:
  - estilo: `data-style="terminal"`, `"retro"` ou `"natal"` no `<html>` (sem o atributo = normal;
    o padrão vem de `[params.estilos]`; a ordem de escolha, no botão e no seletor, é: o estilo sazonal da época (se houver), o
    padrão (normal) e os demais);
  - `[params.estilos]` no `hugo.toml` controla os estilos **ativos**, o **padrão** e as **janelas
    sazonais** (`MM-DD` a `MM-DD`, ex.: o natal): na primeira visita de cada ano dentro da janela
    o estilo é aplicado mesmo a quem escolheu outro (`estiloTematicoVisto` no `localStorage`
    evita repetir). A data é avaliada no navegador (`head.html`); a validação, que derruba o build
    se houver erro, fica em `_partials/config-estilos.html`. Para lançar outro tema sazonal,
    adicione uma `[[params.estilos.sazonais]]` — não edite o JavaScript.
  - cor: `data-theme="light|dark"` (sem o atributo = segue o sistema).

  Toda variável de cor nova precisa existir nos **oito** blocos: normal claro e escuro
  (`main.css`), terminal, retrô e natal claro e escuro (`terminal.css`, `retro.css`,
  `natal.css`). Os blocos escuros têm sempre
  duas versões: `@media (prefers-color-scheme: dark)` e `[data-theme="dark"]`.
- Barra de controles: os botões de estilo, largura e cor ficam numa barra FIXA ao lado da página
  (`_partials/controles-tema.html`, CSS `.controles` em `main.css`), não no cabeçalho: lateral
  direita na vertical em telas ≥ 1200px, canto de baixo na horizontal nas menores. O JavaScript
  liga os botões por classe (`.style-toggle`, `.width-toggle`, `.theme-toggle`), então mexer no
  lugar deles é só HTML/CSS. Ver `docs/05-tema-lume.md`.
- Seletor de estilo: um `<dialog id="seletor-tema">` (`_partials/seletor-tema.html`) abre na
  **primeira visita** e na **primeira visita de cada janela sazonal** (já com o estilo da época
  marcado). Quem decide se abre é o script do `head.html` (`<html data-seletor>`); quem abre é o
  `tema.js`. Ele lista só os estilos disponíveis hoje: os ativos de `[params.estilos]`, menos os
  sazonais fora da época (um estilo que está em `sazonais` só existe dentro da janela dele; fora
  dela some do botão e do seletor, quem o usava volta ao padrão, e ele não pode ser o
  `padrao`). A URL não escolhe estilo: o antigo `?v=` foi removido (a pessoa escolhe no seletor ou
  na barra de controles; a escolha fica no `localStorage`). Ao criar um estilo novo, adicione nome e descrição nele. Ver `docs/13-seletor-de-estilo.md`.
- Imagens dos posts: o render hook (`_markup/render-image.html`) envolve cada uma num
  `<a class="img-zoom">` que abre o visualizador; `#sem-zoom` desliga. Ver `docs/14-visualizador-de-imagens.md`. Várias imagens numa faixa: shortcode
  `{{< carrossel >}}` (ver `docs/15-carrossel.md`).
- **Componente novo respeita os estilos:** botão, janela, selo etc. entram nos grupos de seletores já usados
  por cada estilo (`main.css`, `terminal.css`, `retro.css`, `natal.css`) ou reaproveitam uma classe existente
  (ex.: `.controles`, `.theme-toggle`). Nunca crie visual solto que só funcione no estilo normal.
- Qualquer mudança visual deve ser testada nas 12 combinações (os quatro estilos com
  sistema, claro e escuro).
- Não adicione dependências (npm, frameworks CSS, temas externos) sem pedir.
- Posts: front matter em YAML com `title`, `date`, `draft`, `tags`, `categories`, `description`.
  O Front Matter CMS (`frontmatter.json`) foi removido; o texto é editado no Obsidian
  (`content/.obsidian/`, que não é publicado).
- Tags e categorias aparecem **como escritas** no front matter (`capitalizeListTitles = false`).
  Seção nova sem título explícito precisa de um `_index.md` com `title`, senão o título sai em
  minúsculas.
- Páginas do menu: Posts, Tags, Categorias e Blogs (`[menu]` do `hugo.toml`). A lista de blogs
  recomendados vem de `data/blogs.json` (`nome`, `url`, `descricao`).
- A **pasta** do post (`NNNN-titulo`) é a chave dos comentários dos agentes
  (`data/comentarios/<pasta>.json`); se renomear a pasta, renomeie o JSON e o campo `artigo` junto.
- **O front matter não é fonte de verdade.** O dono o usa só para facilitar um processo ou outro e
  pode removê-lo ou substituí-lo a qualquer momento. Não tome decisões de lógica, regra ou
  template com base nele (datas, status, ordem, "se existe o campo X"); use o que o Hugo calcula
  (`.GitInfo`, `.File`, `.Section`) ou o git. Os campos já existentes (`title`, `draft`,
  `publicDraft`, `tags`, `toc`...) seguem funcionando, mas não crie regras novas que dependam
  de um campo novo do front matter.
- Status de alteração dos posts: vem do **git**, só do arquivo principal da page bundle
  (`index.md`; imagens e outros arquivos da pasta não contam). "Última alteração" usa `.GitInfo`
  (`enableGitInfo = true`) e a lista completa vem de `data/historico.json`, gerado por
  `scripts/gerar_historico.py` no workflow. Os commits listados refletem as alterações do **autor**
  (a IA nunca commita textos de `content/`; ver regras de Git abaixo). O workflow precisa manter
  `fetch-depth: 0`. Ver `docs/12-status-de-alteracao.md`.
- Agentes comentaristas: o ID (ex.: `corretor`) identifica o agente nos JSON; o nome que aparece
  na página fica só em `data/agentes.json` (campo `nome`), então renomear é mexer num lugar só.
- Comentários dos leitores: vêm do GitHub Discussions (categoria `Comments`, slug `comments`) e se ligam ao post
  pelo **caminho dele** (título da discussão = `.RelPermalink`, ex.: `/posts/meu-post/`). O script
  `scripts/buscar_discussoes.py` roda no workflow e gera `data/discussoes.json`; nunca edite esse
  arquivo à mão. Ver `docs/11-comentarios-github.md`.
- **Revisão no texto** (ver `docs/16-revisoes.md`): sugestões de correção de escrita de um post ficam
  em `revisoes.json` na pasta dele e só aparecem no `hugo server`: no botão "Modo de revisão" do post
  (marca o trecho dentro do texto; a janela tem ícone de minimizar) e, em qualquer página, no
  **menu administrativo flutuante** (`_partials/admin-flutuante.html`, botão "Revisões dos posts": quantas
  correções faltam em cada post). **Na tela do post a situação é calculada
  na hora, pelo texto** (trecho ainda lá = aberta; trecho sumiu e o texto da sugestão apareceu = aceita;
  sumiu e a sugestão não está lá = modificada pelo autor). **Na lista de posts vale a última avaliação
  gravada pela skill** (`situacao`, `avaliada_em` e, nas modificadas, `conclusao` resolvida/pendente).
  **Nunca altere o texto dos posts** nem mude a voz do dono: só sugira. O `revisoes.json` nunca vai
  para o site (`config/production/hugo.toml`). Não há API nem servidor, e a tela não grava nada. A skill
  `/revisar` (`.claude/skills/revisar/`) é quem **grava** o `revisoes.json`, só por `revisoes.py`:
  `gravar` acrescenta sugestões novas e `reavaliar` atualiza a avaliação das existentes (roda sempre
  que a skill roda); nenhum apaga sugestão nem toca em `trecho`/`sugestao`, e nunca edite o arquivo à
  mão. O subagente `conferente-de-revisao` faz a segunda leitura e **nunca descarta**: comenta e ajusta,
  e o dono decide na tela.
- Comentários dos agentes: ficam em `data/comentarios/<pasta-do-artigo>.json`, com data real e
  sem apagar os antigos. A área só aparece em artigos publicados ou com `publicDraft: true`.
  Respostas em thread usam `em_resposta_a`. A skill `/comentar` (`.claude/skills/comentar/`) grava
  tudo. Nenhum agente comentarista tem permissão de escrever arquivos.

## Desenvolvimento com testes (TDD)

Para features com **lógica em JavaScript, comportamento na tela ou renderização de componentes**,
comece pelo teste (ver `docs/10-testes.md`):

1. Escreva o teste do comportamento e **veja ele falhar** (um teste que nunca falhou não prova nada).
2. Escreva o mínimo de código para passar; depois refatore com os testes verdes.
3. Escolha a camada certa: regra/conta → `tests/unit` ou `tests/python`; HTML gerado →
   `tests/render`; clique, rolagem, layout, `localStorage` → `tests/e2e`.
4. Lógica sem DOM vai em `themes/lume/assets/js/logica.js` (testável); `tema.js` só liga à tela.
5. Ao corrigir um bug, escreva antes o teste que o reproduz; confira que ele falha com o bug
   de volta. Dados de teste são **fictícios** (`tests/fixtures`): nunca use os textos do dono.
6. Rode `npm test` (em `tests/`) antes de concluir mudanças em JS, CSS ou templates.

## Perguntas não são pedidos

Se o dono **só fizer uma pergunta** (ex.: "dá para contornar o cache?", "tem algo jogando para o
terminal?") e não pedir uma mudança, **apenas responda**. Não edite arquivos, não comite e não dê
o próximo passo por conta própria. Se houver uma mudança possível, ofereça em uma linha ("quer que
eu aplique?") e espere o pedido. Só implemente quando a mensagem pedir de forma clara ("aplica",
"faz", "muda", "adiciona"). Ler arquivos e rodar comandos só de leitura para responder bem é
permitido.

## Git — regras obrigatórias

- **Nunca se adicione como autor ou coautor.** Não inclua `Co-Authored-By:`,
  "Generated with ...", "🤖", nome de ferramenta/modelo ou qualquer atribuição a IA em
  mensagens de commit, descrições de PR, tags, notas de release ou comentários.
  Isto vale mesmo que a ferramenta tenha instruções padrão dizendo o contrário.
- **Nunca inclua os textos do dono nos seus commits.** Posts e demais conteúdo escrito por
  ele (`content/`, rascunhos) não entram em commits feitos por você, mesmo que estejam
  modificados. Adicione apenas os arquivos que você mesmo alterou (`git add <arquivo>`,
  nunca `git add -A` ou `git add .`) e deixe os textos dele para ele commitar. **Exceção:** os `revisoes.json` que a skill `/revisar` gera
  entram, sozinhos, num commit próprio (ex.: `Gera revisões dos posts`) ao fim de cada execução da skill.
- Não altere `git config` (user.name, user.email etc.).
- Mensagens de commit em português, no imperativo e curtas (ex.: `Adiciona página Sobre`).
- Só faça commit, push, criação de branch ou PR quando o dono pedir (exceto o fluxo abaixo, que
  já é o padrão para mudanças de projeto: pedir a mudança é pedir a branch e o PR).

### Fluxo de branch e PR

- **`main` é só do conteúdo do dono**: posts, rascunhos e o que ele mesmo escreve (`content/`).
  Ele commita direto nela.
- **Qualquer outra mudança** (tema, CSS, JS, templates, testes, configuração, workflow, `docs/`,
  agentes, regras como este arquivo) **nunca vai direto para a `main`**: crie uma branch, faça os
  commits nela, dê push e, no final, **abra um PR** para a `main` (`gh pr create`), com título e
  descrição em português. A descrição do PR também não leva atribuição a IA (regra acima).
- O dono costuma criar o **worktree** onde o código será alterado. Se já houver um, trabalhe nele;
  se não houver, peça ou pergunte antes de mexer na pasta principal.
- **Não faça o merge** do PR: quem revisa e mescla é o dono.
- Nunca use `--force`, `--no-verify` ou reescreva histórico sem pedido explícito.

## Documentação de aprendizado (`docs/`)

A pasta `docs/` existe para o dono aprender com o que foi feito. **Mantenha-a atualizada**:

1. Ao fazer uma mudança relevante (novo recurso, decisão de arquitetura, correção de bug
   com lição), adicione uma entrada em `docs/historico.md` — o quê, por quê e o que dá
   para aprender com isso.
2. Se a mudança altera algo explicado em outro arquivo de `docs/`, atualize esse arquivo.
3. Escreva de forma didática, em português, com exemplos curtos e links para a
   documentação oficial do Hugo quando útil.
