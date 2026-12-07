# 12. Status de alteração dos posts

Cada post mostra, logo abaixo da data, quando foi **alterado pela última vez** e, num bloco que
abre ao clicar, a **lista de todas as alterações** (data, link do commit e a mensagem).

```
1 de novembro de 2026 · 3 min de leitura
Última alteração: 05/12/2026
▸ Histórico de alterações (3)
```

## A regra: a verdade está no git, não no front matter

O front matter é só um facilitador: pode ser removido ou trocado. Então as datas **nunca** vêm
dele. Elas vêm dos commits do git, e só do arquivo principal da *page bundle*: o `index.md`
(imagens e outros arquivos da mesma pasta não contam). Como a IA não commita os textos de
`content/` (regra do `AGENTS.md`), os commits listados são as alterações feitas pelo autor.

## Duas peças que se complementam

| Peça | O que entrega | De onde vem |
|------|---------------|-------------|
| `enableGitInfo = true` (`hugo.toml`) | "Última alteração" | O próprio Hugo: `.GitInfo` traz o **último** commit do arquivo |
| `scripts/gerar_historico.py` | A **lista** de todas as alterações | `git log --follow` por post, gravado em `data/historico.json` |

Por que as duas? O `.GitInfo` do Hugo só enxerga **o último commit**; ele não tem um "histórico
completo". Por isso o script cobre a lista. E por que não usar só o script? Porque o `.GitInfo` é
nativo, não precisa de passo extra e continua funcionando no `hugo server` local.

```
git push ──▶ GitHub Actions
               1. actions/checkout (fetch-depth: 0 = histórico inteiro)
               2. scripts/gerar_historico.py  ──▶ data/historico.json
               3. hugo (.GitInfo + o JSON)    ──▶ HTML
               4. deploy
```

## Detalhes do script

- Uma consulta por post: `git log --follow --format=... -- content/posts/<pasta>/index.md`. O
  `--follow` continua o histórico se a pasta do post for renomeada.
- O JSON é um mapa `pasta do post → lista de commits` (do mais novo ao mais antigo), com `hash`,
  `curto`, `data` (fuso de Brasília), `assunto` e `url` (link do commit no GitHub; vazio fora do
  Actions, onde `GITHUB_SERVER_URL` e `GITHUB_REPOSITORY` não existem).
- Clone **raso** (sem histórico completo) geraria listas incompletas. O script detecta isso, avisa
  (`::warning::`) e não grava nada, e o site sai só com a linha "Última alteração".
- Post ainda não commitado (rascunho novo) não aparece no JSON nem tem `.GitInfo`: nada é mostrado.
- Como os outros scripts do build, falha sem derrubar o deploy.

## No dia a dia

- `hugo server -D`: a linha "Última alteração" já funciona (só aparece para o que já foi commitado).
  Para ver a lista local, rode `python scripts/gerar_historico.py` na raiz e recarregue.
- `data/historico.json` é **gerado e não versionado** (está no `.gitignore`); nunca edite à mão.
- Corrigir um erro de digitação também é uma "alteração": a lista mostra tudo que passou pelo
  `index.md`.

## Testes

- `tests/python/test_historico.py`: o script, com um repositório git de verdade numa pasta
  temporária (ordem, só o `index.md`, renomeação, clone raso, sem git).
- `tests/render/historico.test.mjs`: o HTML gerado (data do commit e não a do front matter, lista,
  links, ausência de repositório ou do JSON).

## Referências

- `.GitInfo`: <https://gohugo.io/methods/page/gitinfo/>
- `enableGitInfo`: <https://gohugo.io/configuration/all/#enablegitinfo>
