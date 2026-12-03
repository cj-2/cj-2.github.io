# 11. Comentários dos leitores (GitHub Discussions)

Além da área dos agentes ("Comentários Agênticos", ver [09](09-agentes-comentaristas.md)), cada
post pode ter uma área **"Comentários"** com o que os leitores de verdade escreveram. Os
comentários moram no **GitHub Discussions** do repositório; o site só os mostra.

## A ideia: o site é uma "foto" das discussões

O blog é estático: não existe servidor rodando para buscar comentários quando alguém abre a
página. Então fazemos isso **na hora do build**:

```
alguém comenta no GitHub ──▶ GitHub Actions roda o workflow
                               1. scripts/buscar_discussoes.py  ──▶ data/discussoes.json
                               2. hugo (lê o JSON e gera o HTML)
                               3. deploy no GitHub Pages
```

Consequência: o comentário aparece no blog **depois que o build termina** (1 a 3 minutos), não na
hora. Em troca, o site continua 100% estático: sem JavaScript novo, sem servidor, sem token no
navegador e funcionando mesmo com o JavaScript desligado.

Por que um script e não o Hugo direto? O Hugo só lê arquivos locais ou URLs simples
(`resources.GetRemote`), e a API de Discussions do GitHub só existe em GraphQL e **exige
token até para ler**. O script (Python, só biblioteca padrão) usa o `GITHUB_TOKEN` que o próprio
Actions já fornece.

## Como o post e a discussão se ligam: pelo caminho

O **título da discussão** é o **caminho do post**: `/posts/meu-post/`. Do lado do Hugo, esse
caminho é o `.RelPermalink` da página (o que vem do nome da pasta ou do `slug`); o partial
`comentarios-leitores.html` procura esse caminho dentro de `data/discussoes.json`.

- Título com barras a mais ou a menos (`posts/meu-post`, ` /posts/meu-post `) é aceito; o script
  normaliza para `/posts/meu-post/`.
- Site hospedado numa subpasta (`baseURL = 'https://x.github.io/blog/'`): o partial tira o `/blog`
  da frente, então o caminho continua `/posts/meu-post/`.
- Post **sem discussão**, ou sem o `data/discussoes.json`: a área nem aparece (e o build não dá aviso).
- Se houver duas discussões com o mesmo título, vale a mais antiga.

> **Ao mudar o endereço de um post** (renomear a pasta ou o `slug`), edite também o título da
> discussão no GitHub para o caminho novo. Os comentários pertencem à discussão, então não se
> perdem; só deixam de aparecer no post se o título ficar com o caminho antigo.

## Configuração única no GitHub (feita uma vez, por você)

1. **Settings → General → Features → Discussions**: marcar.
2. Aba **Discussions → ícone de lápis ao lado de "Categories"**: criar uma categoria chamada
   `Comments`. O GitHub cria o **slug** a partir do nome (`comments`), e é o slug que o script
   compara (`CATEGORIA_PADRAO`) e que o `if` do workflow usa. Um nome diferente gera um slug
   diferente (com acento, se o nome tiver acento), e aí o script e o workflow precisam acompanhar.
   Para ver o slug de uma categoria:
   `gh api graphql -f query='{repository(owner:"DONO",name:"REPO"){discussionCategories(first:20){nodes{name slug}}}}'`.
   O formato recomendado é **Announcement** (em tese só quem mantém o repositório abre discussões,
   e qualquer pessoa comenta). Se o GitHub não deixar comentar nesse formato, use **Open-ended
   discussion**; nesse caso convém o script aceitar só discussões criadas por você.
3. Para cada post publicado: **New discussion** → categoria `Comments` → título = caminho do
   post (ex.: `/posts/meu-post/`). O corpo pode ter o nome do artigo e um link; é livre.

O botão "Comentar no GitHub" do post leva a essa discussão.

## O script `scripts/buscar_discussoes.py`

- Pergunta ao GraphQL as discussões (50 por página) com seus comentários (até 100 por discussão)
  e respostas (até 50 por comentário). O GitHub só tem **um nível** de resposta.
- `converter()` (função pura, testada) filtra a categoria, normaliza o título, ordena por data,
  converte as datas para o horário de Brasília (`-03:00`) e **esconde comentários minimizados**
  pela moderação do GitHub (spam, off-topic, abusivo).
- Autor que apagou a conta aparece como `ghost`, como no GitHub.
- O texto vem como `bodyHTML`, que **o GitHub já entrega sanitizado**; por isso o template o
  insere sem escapar (`safeHTML`). Não troque isso por HTML vindo de outra fonte.
- **Nunca derruba o deploy**: sem token ou com a API fora do ar, ele imprime um `::warning::`
  (vira anotação amarela no Actions), não grava o arquivo e termina com sucesso. O site sai sem a
  área de comentários dos leitores naquele build, e o próximo build recupera.
- Rodar na sua máquina (precisa de um token com leitura de Discussions; `gh auth token` serve):

```bash
GITHUB_TOKEN=$(gh auth token) GITHUB_REPOSITORY=dono/repo python scripts/buscar_discussoes.py
```

`data/discussoes.json` é **gerado**, fica no `.gitignore` e não deve ser editado à mão. O GitHub
é a fonte da verdade: apagou o comentário lá, ele some do site no build seguinte.

## O workflow

`hugo.yaml` agora roda em quatro situações:

| Gatilho | Para quê |
|---|---|
| `push` na `main` | como sempre |
| `discussion` e `discussion_comment` (criado, editado, apagado) | comentário novo, editado ou apagado aparece em minutos |
| `schedule` (06:17 UTC, todo dia) | rede de segurança, caso algum evento se perca |
| `workflow_dispatch` | botão manual |

Detalhes que importam:

- `permissions` ganhou `discussions: read` (**só leitura**; o build não escreve nada no GitHub).
- O job `build` tem um `if` que ignora eventos de discussão de **outras categorias**: só
  `comments` refaz o site (push, agendamento e execução manual sempre rodam). O slug aparece nesse
  `if` e em `CATEGORIA_PADRAO` do script; se mudar um, mude o outro. Se o filtro um dia falhar em
  silêncio (por exemplo, categoria renomeada), o build diário ainda atualiza os comentários.
- Os gatilhos `discussion*` e `schedule` **só valem para o workflow que está na `main`**: depois
  de mesclar, é que passam a funcionar.
- O `concurrency: pages` que já existia garante um build de cada vez, mesmo com vários
  comentários seguidos.
- Eventos criados com o `GITHUB_TOKEN` não disparam novos workflows, então não há risco de loop.

## O visual

Reaproveita as classes `cw-*` da área dos agentes (moldura, barra, lista, thread), então já vale
para os quatro estilos × três cores. Só o que é novo está no fim do bloco "Comentários" do
`main.css`: avatar do GitHub (`<img>`), texto em HTML e o link-botão `.cw-botao`, com pequenos
ajustes em `terminal.css`, `retro.css` e `natal.css`. O avatar é decorativo (`alt=""`): o nome
de quem comentou está ao lado.

## Limites conhecidos

- Quem comenta precisa de conta no GitHub (também é o que segura o spam).
- Até 100 comentários por discussão e 50 respostas por comentário entram no site. Passou disso,
  os excedentes não aparecem (o que sobra continua visível no GitHub).
- A área dos agentes ainda tem uma caixa de comentar desativada ("Comentários de leitores chegam
  em breve…"); ela é da área dos agentes e não foi alterada.

## Testes

- `tests/python/test_discussoes.py`: conversão (categoria, título, ordem, moderação, autor apagado,
  fuso), paginação e "nunca derruba o build". Usa uma API falsa, sem rede.
- `tests/render/leitores.test.mjs`: o HTML que o Hugo gera, incluindo post sem discussão, sem o
  JSON e site em subpasta. Os dados são fictícios (`tests/fixtures/data/discussoes.json`).

Referências: [API GraphQL de Discussions](https://docs.github.com/en/graphql/guides/using-the-graphql-api-for-discussions),
[eventos `discussion` e `discussion_comment` do Actions](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#discussion).
