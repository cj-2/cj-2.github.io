# 16. Revisão no texto

> **Em transição.** A primeira versão das revisões (uma *página* por rodada, na seção `/revisoes/`,
> feita pela skill `/revisar`) foi **removida**. A ideia nova é guardar as sugestões de correção
> **num JSON ao lado de cada post** e mostrá-las **dentro do próprio post**, só para o dono, só no
> ambiente de desenvolvimento. Esta etapa fez só a **estrutura** (o formato do JSON e a tela). A
> skill `/revisar` e o subagente `conferente-de-revisao` continuam na pasta `.claude/`, mas ainda
> escrevem no formato antigo (`content/revisoes/`, que não existe mais): serão refeitos para gerar o
> `revisoes.json`. Até lá, o arquivo é escrito à mão.

## Como funciona

1. Cada post pode ter um arquivo **`revisoes.json`** na própria pasta
   (`content/posts/NNNN-titulo/revisoes.json`), ao lado do `index.md`.
2. No `hugo server`, o post que tem esse arquivo ganha o botão **Modo de revisão** logo abaixo do título.
3. Ao ligar o botão:
   - abre uma **janela flutuante** (canto de baixo à esquerda, fixa na tela mesmo rolando, com rolagem
     própria e botão × para fechar) com a **lista de todas as sugestões**, até as já aplicadas e as
     descartadas (é o histórico);
   - o **trecho** de cada sugestão aberta fica **marcado dentro do texto** (sublinhado ondulado);
   - "Ver no texto" leva até a marca; clicar numa marca destaca a sugestão na lista;
   - ao desligar, o texto volta ao que era (nada é gravado, as marcas são só enfeite).
4. **No site publicado nada disso existe**: nem o botão, nem a lista, nem o arquivo.

O modo de revisão **não altera o texto do post**: quem corrige é o dono, no `index.md`.

## O formato do `revisoes.json`

```json
{
  "versao": 1,
  "sugestoes": [
    {
      "id": "s1",
      "trecho": "eu fui na loja",
      "sugestao": "eu fui à loja",
      "tipo": "crase",
      "motivo": "ir a + a loja",
      "ocorrencia": 1,
      "status": "aberta",
      "criada_em": "2026-12-26T10:00:00-03:00",
      "atualizada_em": "2026-12-26T18:00:00-03:00"
    }
  ]
}
```

| Campo | Obrigatório | O que é |
|---|---|---|
| `id` | sim | nome curto e único dentro do arquivo (`s1`, `s2`...). Não reaproveite o de uma sugestão antiga. |
| `trecho` | sim | o pedaço do texto que está errado, **copiado exatamente** do que aparece na página (sem os símbolos do Markdown como `**` ou `#`). Quebras de linha e espaços repetidos não contam como diferença; maiúsculas, acentos e pontuação contam. |
| `sugestao` | sim | o mesmo trecho já corrigido, com a menor mudança possível. |
| `tipo` | não | uma palavra: crase, acentuação, concordância, regência, pontuação, digitação... |
| `motivo` | não | uma frase curta. |
| `ocorrencia` | não | se o trecho se repete no texto, qual repetição vale (1, 2, 3...). O padrão é a primeira. |
| `status` | não | `aberta` (padrão), `aplicada` (o dono corrigiu) ou `descartada` (o dono decidiu manter como está). |
| `criada_em`, `atualizada_em` | não | datas ISO. A segunda é a de quando o `status` mudou. |

**O histórico é o próprio arquivo:** sugestão resolvida **não se apaga**, muda de `status`. Assim a
lista mostra tudo o que já foi levantado e o que aconteceu com cada coisa. Se o dono reescrever um
trecho de uma sugestão aberta, ela continua na lista com o aviso *"o trecho não está mais no texto"*
(em vez de sumir sem explicação).

O build **falha com uma mensagem clara** (dizendo o post e a sugestão) se faltar `id`, `trecho` ou
`sugestao`, ou se o `status` não for um dos três. É melhor errar alto do que esconder uma sugestão.

## Como é feito (e por quê)

- **`themes/lume/layouts/_partials/revisao-do-post.html`**: lê o JSON com `.Resources.Get` (o
  arquivo é um *resource* da page bundle), valida, escreve o botão, a lista (já pronta no HTML) e os
  dados (`<script type="application/json" id="revisao-dados">`). Só roda se
  `not hugo.IsProduction`, ou seja, no `hugo server`. É chamado pelo `page.html`.
- **`config/production/hugo.toml`**: `ignoreFiles = ['revisoes\.json$']`. Mesmo sem o partial, o
  Hugo copiaria o JSON para o site (arquivos da pasta de um post são publicados junto). Esta linha,
  que só vale no build de produção, faz o Hugo fingir que o arquivo não existe. Os arquivos de
  `config/<ambiente>/` se juntam ao `hugo.toml` conforme o ambiente (`development` no `hugo server`,
  `production` no `hugo`, mesmo com `-D`).
- **`themes/lume/assets/js/revisao.js`**: liga o botão, marca e desmarca o texto. A conta "onde está
  o trecho?" (`textoComMapa`, `localizarTrecho`, `situacaoDaSugestao`) fica em `logica.js`, que
  não mexe na tela e por isso é testada em `tests/unit`. Ele só procura dentro de `.prose` (o texto
  do post).
- **Marcar texto que atravessa vários elementos**: o trecho é procurado no texto todo concatenado; a
  marca é então colocada nó de texto por nó de texto (`splitText` + `<mark>`), porque um trecho pode
  começar em negrito e terminar fora dele.
- **CSS** (`.rev*` e `mark.rev-marca` no `main.css`): só usa as variáveis de cor que já existem,
  então vale para os 4 estilos nas 3 cores sem blocos novos.

## Post de exemplo

`content/posts/9990-exemplo-de-revisao/` (é rascunho, só aparece no `hugo server -D`) tem um texto
com erros de propósito e um `revisoes.json` com sugestões de todos os tipos: abertas, uma aplicada,
uma descartada e uma aberta cujo trecho já não existe. Serve para desenvolver e testar a tela.

## Testes

- `tests/unit/logica.test.mjs`: as funções puras (achar trecho, ignorar quebra de linha, `ocorrencia`).
- `tests/render/revisao-no-texto.test.mjs`: botão e lista só em desenvolvimento; nada (nem o JSON) em
  produção; build que falha com JSON errado.
- `tests/e2e/revisao.spec.js`: ligar, marcar, desligar sem deixar rastro, "Ver no texto", sugestão sem lugar.
- Dados fictícios em `tests/fixtures/content/posts/com-revisao/`.

## Próximos passos (ainda não feitos)

- A skill `/revisar` passar a **gravar o `revisoes.json`** (e a atualizar os `status`), mantendo o
  histórico.
- Um jeito de mudar o `status` pela própria tela (hoje é editando o JSON).
- Revisão dos textos do site (a ideia anterior de revisar `hugo.toml`, `data/*.json` e templates) não
  foi migrada.
