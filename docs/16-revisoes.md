# 16. Revisão no texto

As sugestões de correção de escrita de um post ficam num **JSON ao lado dele** e aparecem **dentro do
próprio post**, só para o dono e só no ambiente de desenvolvimento. Quem levanta as sugestões é o
agente de código, pela skill `/revisar` (veja "A skill /revisar" mais abaixo). A voz do autor é
intocável: o agente só sugere.

(A primeira versão, que criava uma *página* de revisão por rodada em `/revisoes/`, foi removida.)

## Como funciona

1. Cada post pode ter um arquivo **`revisoes.json`** na própria pasta
   (`content/posts/NNNN-titulo/revisoes.json`), ao lado do `index.md`.
2. No `hugo server`, o post que tem esse arquivo ganha o botão **Modo de revisão** logo abaixo do título.
3. Ao ligar o botão:
   - abre uma **janela flutuante** (canto de baixo à esquerda, fixa na tela mesmo rolando, com rolagem
     própria e botão × para fechar) com a **lista de todas as sugestões**, em qualquer situação;
   - o **trecho** de cada sugestão aberta fica **marcado dentro do texto** (sublinhado ondulado);
   - "Ver no texto" leva até a marca; clicar numa marca destaca a sugestão na lista;
   - o **ícone de copiar** ao lado do texto incorreto manda o trecho para a área de transferência (um
     check aparece por um instante), para você colar na busca do seu editor. Usa
     `navigator.clipboard`, que funciona em `localhost`; há um plano B com `execCommand("copy")`;
   - ao desligar, o texto volta ao que era (nada é gravado, as marcas são só enfeite).
4. **A situação de cada sugestão vem do texto, não do arquivo.** Ninguém "marca" nada: o `revisao.js` olha o
   artigo na hora em que a página carrega e classifica cada sugestão:

   | Situação | Quando |
   |---|---|
   | **Aberta** | o `trecho` ainda está no texto |
   | **Aceita** | o `trecho` sumiu **e** o texto da `sugestao` apareceu no artigo (você corrigiu como sugerido) |
   | **Modificada pelo autor** | o `trecho` sumiu **e** a `sugestao` também não está lá (você mudou para outra coisa) |

   Editou o texto? O `hugo server` recarrega a página e as situações se atualizam sozinhas. (O trecho
   tem prioridade: se ele ainda está no texto, a sugestão é aberta mesmo que o texto da sugestão exista
   em outro lugar.)
5. A janela tem **filtros**: botões de situação (**Abertas**, **Aceitas**, **Modificadas pelo autor**,
   ligados/desligados) e um seletor de **tipo** (os tipos que existem no arquivo, mais "Sem tipo"). O
   filtro vale para a lista **e para as marcas no texto** (filtrar por `crase` deixa só as marcas de
   crase). O resumo do topo continua contando todas ("4 abertas, 1 aceita, 2 modificadas pelo autor").
   "Limpar filtros" aparece quando algo está filtrado, e os filtros sobrevivem ao recarregamento da
   página (`sessionStorage`).
6. **No site publicado nada disso existe**: nem o botão, nem a lista, nem o arquivo.

O modo de revisão **não altera o texto do post** e **não grava nada**: quem corrige é o dono, no
`index.md`, e a tela só reflete o que ele escreveu.

> **Sobre a API que existiu:** uma versão anterior tinha um servidor local (`scripts/revisao_servidor.py`)
> com botões para marcar sugestões como aplicadas ou descartadas, gravando um `status` no JSON. Foi
> removido: o texto já diz o que aconteceu, e assim não há dois lugares para manter em sincronia. Se
> um dia voltar a fazer sentido (por exemplo, para "descartar" de propósito uma sugestão que o autor
> não quer seguir), a ideia está no histórico do git e em `docs/historico.md`.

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
      "criada_em": "2026-12-26T10:00:00-03:00"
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
| `criada_em` | não | data ISO de quando a sugestão foi levantada. |
| `conferencia` | não | a segunda leitura (veja a seção da skill). |

Os campos `status` e `atualizada_em` do formato antigo, se ainda estiverem em algum arquivo, são
**ignorados**: a situação vem do texto.

**O histórico é o próprio arquivo:** sugestão nenhuma é apagada. Como a situação sai do texto, uma
sugestão aceita ou modificada continua na lista (com selo e um aviso explicando o que aconteceu) em
vez de sumir sem explicação.

O build **falha com uma mensagem clara** (dizendo o post e a sugestão) se faltar `id`, `trecho` ou
ou `sugestao`. É melhor errar alto do que esconder uma sugestão.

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
  o trecho?" (`textoComMapa`, `localizarTrecho`, `situacaoDaSugestao`, os filtros) fica em `logica.js`, que
  não mexe na tela e por isso é testada em `tests/unit`. Ele só procura dentro de `.prose` (o texto
  do post).
- **Marcar texto que atravessa vários elementos**: o trecho é procurado no texto todo concatenado; a
  marca é então colocada nó de texto por nó de texto (`splitText` + `<mark>`), porque um trecho pode
  começar em negrito e terminar fora dele.
- **CSS** (`.rev*` e `mark.rev-marca` no `main.css`): só usa as variáveis de cor que já existem,
  então vale para os 4 estilos nas 3 cores sem blocos novos.

## A skill `/revisar`

A skill (`.claude/skills/revisar/SKILL.md`) e o script `revisoes.py` (só biblioteca padrão) gravam o
`revisoes.json`. O script tem três comandos:

- `listar`: os posts, com o `hash` do texto atual, se ele **mudou** desde a última revisão e quantas
  sugestões há. A "última revisão" é a última entrada de `rodadas` no próprio JSON.
- `anteriores <pasta>`: **todas** as sugestões do post, com a `situacao` (aberta, aceita ou modificada,
  calculada pelo texto como na tela), para o agente não repetir nada.
- `gravar <pasta>`: recebe um JSON pela entrada padrão e **acrescenta** as sugestões ao arquivo.

Travas do `gravar`:
- só **acrescenta**: nunca apaga nem muda o que já existe e nunca toca no `index.md`;
- cria `id` (`s1`, `s2`...) e `criada_em`; e registra uma **rodada** em `rodadas`
  (data, hash do texto, resumo, ids novos, se houve segunda leitura);
- o `trecho` precisa existir no texto **como aparece na página**: o script tira a marcação do Markdown
  do artigo (`**`, `_`, links, títulos, listas...) antes de procurar. É uma aproximação (não roda o
  Hugo); a tela é quem decide. Trecho copiado com `**` é recusado com uma dica;
- trecho que se repete exige um trecho mais longo ou o campo `ocorrencia`;
- ignora (e avisa) a sugestão que **já existe**;
- se o `revisoes.json` existente estiver inválido, não o sobrescreve;
- grava de forma atômica (arquivo temporário + troca).

**Segunda leitura:** o subagente `conferente-de-revisao` confere cada sugestão e **nunca descarta**: o
veredito (`confirmada`, `ajustada`, `duvidosa` ou `nova`) vira o campo `conferencia` da sugestão, e a
janela do modo de revisão mostra o comentário dele e, nas ajustadas, a sugestão original. O dono vê
tudo e decide.

Exemplo de uma sugestão gravada pelo script:

```json
{
  "id": "s3",
  "trecho": "Depois de que cheguei",
  "sugestao": "Depois que cheguei",
  "motivo": "na norma-padrão não se usa \"de\" aqui",
  "tipo": "regência",
  "criada_em": "2026-12-26T21:00:00-03:00",
  "conferencia": { "veredito": "duvidosa", "comentario": "Pode ser a voz do autor." }
}
```

A revisão dos **textos do site** (`hugo.toml`, `data/*.json`, templates) que existia na versão antiga
**não foi migrada**: o modo de revisão só mostra sugestões dentro de posts.

## Post de exemplo

`content/posts/9990-exemplo-de-revisao/` (é rascunho, só aparece no `hugo server -D`) tem um texto
com erros de propósito e um `revisoes.json` com sugestões abertas, uma já aceita e uma cujo trecho
sumiu para algo diferente. Serve para desenvolver e testar a tela.

## Testes

- `tests/unit/logica.test.mjs`: as funções puras (achar trecho, ignorar quebra de linha, `ocorrencia`, a situação, filtros, contagem).
- `tests/render/revisao-no-texto.test.mjs`: botão e lista só em desenvolvimento; nada (nem o JSON) em
  produção; build que falha com JSON errado; `status` antigo ignorado.
- `tests/e2e/revisao.spec.js`: ligar, marcar, desligar sem deixar rastro, "Ver no texto", aberta/aceita/modificada,
  janela flutuante, filtros, copiar o texto incorreto.
- `tests/python/test_revisoes.py`: o script da skill (`listar`, `anteriores`, `gravar`, o texto plano, a segunda leitura).
- Dados fictícios em `tests/fixtures/content/posts/com-revisao/` (s1 a s4 abertas, s5 aceita, s6 e s7 modificadas).

## Próximos passos (ainda não feitos)

- Revisão dos textos do site (a ideia anterior de revisar `hugo.toml`, `data/*.json` e templates) não
  foi migrada.
- Mostrar na janela o `resumo` da última rodada.
- Um jeito de "descartar de propósito" uma sugestão que o autor não quer seguir (hoje ela fica como
  aberta enquanto o trecho existir).
