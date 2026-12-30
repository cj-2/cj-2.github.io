# 17. Guia do plugin do Obsidian: tudo sobre o `revisoes.json`

Documento para quem vai **escrever o plugin** (pessoa ou agente). É autossuficiente: descreve o
arquivo, o que cada campo significa, o que o plugin pode e não pode gravar, como achar o trecho na
nota e os casos de borda. O contexto de por que o formato é assim está em
[16-revisoes.md](16-revisoes.md); aqui está só o que o plugin precisa saber.

## 1. Visão geral

- O blog é feito em Hugo e o texto é escrito no **Obsidian**. O vault é a pasta **`content/`** do
  repositório (a configuração do Obsidian está em `content/.obsidian/`).
- Cada post é uma pasta: `content/posts/NNNN-titulo-do-post/`, com `index.md` (o texto do dono) e,
  se houver revisão, **`revisoes.json`** ao lado dele.
- Duas IAs produzem as sugestões (uma busca, outra valida) por uma skill que roda fora do Obsidian.
  **O dono decide o destino de cada sugestão no plugin.**
- O plugin **lê** o `revisoes.json`, **marca o trecho** na nota e **grava o status** (e a data). Ao
  clicar em **Aceitar**, ele também **troca o trecho pela sugestão no texto da nota**.
- O `revisoes.json` nunca vai para o site; o Obsidian não mostra arquivos `.json` no explorador, então
  o plugin deve ler e gravar com a API de arquivos do vault (`app.vault.adapter.read/write`, ou
  `vault.read/modify` em um `TFile` obtido por caminho).

## 2. O arquivo

Caminho: `<vault>/posts/<pasta-do-post>/revisoes.json` (o vault já é `content/`). Codificação UTF-8,
indentação de 2 espaços, `ensure_ascii` desligado (acentos escritos como são) e uma quebra de linha no
final. O plugin deve **preservar esse formato** ao gravar, para o diff do git ficar limpo.

```json
{
  "versao": 2,
  "revisado_hash": "d56496cce45b",
  "sugestoes": [
    {
      "id": "s2",
      "trecho": "Depois de que esse projeto foi derrubado o desenvolvimento",
      "sugestao": "Depois que esse projeto foi derrubado, o desenvolvimento",
      "motivo": "Regência de 'depois que'; a vírgula ajuda a leitura.",
      "tipo": "regência",
      "categoria": "erro",
      "validacao": {
        "decisao": "alterada",
        "nota": "O revisor propôs 'Depois que o projeto foi derrubado o desenvolvimento'; mantive o 'esse' do autor.",
        "em": "2026-12-28"
      },
      "status": "aberta",
      "status_em": null
    }
  ]
}
```

### Campos do topo

| Campo | Tipo | Significado |
|---|---|---|
| `versao` | número | `2`. Se vier outro valor, **não grave**: avise o dono. |
| `revisado_hash` | texto | hash do `index.md` na última revisão feita pela skill. O plugin **só lê** (e pode usá-lo para avisar "o texto mudou desde a última revisão" comparando com o hash atual, mas o algoritmo é interno da skill: não tente recalculá-lo). |
| `sugestoes` | lista | as sugestões, na ordem de criação. |

### Campos de cada sugestão

| Campo | Tipo | Sempre existe? | Significado |
|---|---|---|---|
| `id` | texto | sim | `s1`, `s2`... Único no arquivo; nunca muda. Use como chave. |
| `trecho` | texto | sim | o texto **do autor** com o problema, **como aparece na página** (sem marcação do Markdown). É o que o plugin procura (seção 4). |
| `sugestao` | texto | sim | o mesmo trecho já corrigido, com a menor mudança possível. |
| `motivo` | texto | sim (pode ser `""`) | uma frase curta explicando o erro. |
| `tipo` | texto | sim (pode ser `""`) | uma palavra para agrupar: ortografia, acentuação, crase, concordância, regência, pontuação, repetição, digitação, clareza. Lista aberta: aceite valores novos. |
| `categoria` | texto | **não** (sugestões antigas não têm) | `erro`: a corrigir. `melhoria`: opcional, não é erro; mostre separado e não conte como "a corrigir". **Ausente = `erro`.** |
| `ocorrencia` | número | só se o trecho se repete | qual repetição do trecho no texto (1 = primeira). Ausente = o trecho é único. |
| `validacao` | objeto | sim | a decisão do segundo agente (veja abaixo). |
| `status` | texto | sim | a situação da sugestão (seção 3). |
| `status_em` | texto ou `null` | sim | data `AAAA-MM-DD` em que o `status` mudou; `null` enquanto está `aberta` desde a criação. |
| `reavaliacao` | objeto | só nas fechadas pela skill | `{ "nota": "...", "em": "AAAA-MM-DD" }`: por que a skill a considerou resolvida. |

`validacao`:

| Campo | Valores |
|---|---|
| `decisao` | `mantida` (o agente 2 concorda), `alterada` (ele ajustou a `sugestao`; a nota cita a proposta original), `nova` (ele achou o problema, o agente 1 não), `descartada` (ele acha que não é erro) |
| `nota` | explicação curta; pode ser `""` quando `mantida` |
| `em` | data `AAAA-MM-DD` |

Dica de interface: a `validacao.nota` vale ser mostrada (tooltip ou "detalhes"), principalmente
quando `decisao` é `alterada`, `nova` ou `descartada`. Quando for `mantida` com nota vazia, não há
nada a mostrar.

**Campos desconhecidos:** o arquivo pode ganhar campos no futuro (ou o dono pode ter acrescentado
algum). O plugin **deve preservar tudo o que não conhece** ao regravar: leia o objeto inteiro, mude só
`status` e `status_em` da sugestão escolhida e grave o objeto inteiro de volta.

## 3. Os status

| `status` | Quem grava | Significa | Conta como "a corrigir"? |
|---|---|---|---|
| `aberta` | skill (ou plugin, ao reabrir) | falta o dono decidir | **sim** |
| `aceita` | **plugin** | o dono clicou em Aceitar e o plugin aplicou a troca no texto | não |
| `descartada` | **plugin** | o dono viu e quer deixar como está | não |
| `resolvida` | skill | a reavaliação confirmou que o problema deixou de existir | não |
| `descartada_pela_revisao` | skill | o agente 2 achou que **não era erro** | não |

**O plugin só escreve `aceita`, `descartada` e `aberta`** (esta, ao "Reabrir"). Não existe botão para "corrigi de outro jeito": nesse caso o dono simplesmente **edita o texto**, a sugestão continua `aberta` e a próxima `/revisar` a reavalia (fecha como `resolvida` ou cria uma sugestão nova).
Nunca grave `resolvida` nem `descartada_pela_revisao`: pertencem à skill.

### Os botões e o que cada um faz

| Botão | De | Para | `status_em` | Mexe no texto da nota? |
|---|---|---|---|---|
| **Aceitar** | `aberta` | `aceita` | data de hoje | **sim: o plugin troca o `trecho` pela `sugestao`** |
| **Descartar** | `aberta` | `descartada` | data de hoje | não |
| **Reabrir** | `aceita`, `descartada`, `descartada_pela_revisao` | `aberta` | `null` | não |

`resolvida` não tem botão: foi a skill que a fechou.

### Aceitar: o plugin altera o texto

Aceitar é o único caso em que o plugin escreve no `index.md`. A ordem importa:

1. Ache o `trecho` na nota (seção 4). **Se não achar, ou se for ambíguo, o botão não faz nada** (avise o
   dono e não grave o status): sem lugar certo para trocar, não há como aceitar.
2. Substitua o intervalo achado pela `sugestao`, **pelo editor do Obsidian** (`editor.replaceRange`),
   para a troca entrar no desfazer (Ctrl+Z). Não regrave o arquivo inteiro por fora do editor.
3. **Só depois** de a troca ter dado certo, grave `status: "aceita"` e `status_em` no `revisoes.json`.
   Se o passo 2 falhar, nada é gravado.

Cuidado com a marcação do Markdown: o `trecho` é o texto sem marcação, mas o intervalo na nota pode
conter símbolos (por exemplo, `**não precisa**` tem asteriscos no meio). Troque **só o intervalo
mapeado** e preserve a marcação que ficou fora dele. Se a marcação cair **dentro** do intervalo e a
troca a destruiria (um link, um negrito que começa no meio), não aplique sozinho: mostre ao dono o
antes e o depois e peça confirmação.

Os outros botões nunca alteram o texto, e o plugin nunca troca nada sem um clique do dono em Aceitar.

A data é a **data local do dono**, em `AAAA-MM-DD` (sem hora e sem fuso).

## 4. Como achar o trecho na nota

Esta é a parte mais delicada: o `trecho` é o texto **como a página mostra**, e a nota que o dono vê é
**Markdown**. Quem criou o trecho (a skill) aplicou estas regras para tirar a marcação, e o plugin
deve aplicar as mesmas ao procurar:

1. Ignore o **front matter** (o bloco entre os dois `---` do topo).
2. Remova **shortcodes** do Hugo: `{{< ... >}}` e `{{% ... %}}` (inclusive em várias linhas).
3. Remova **imagens**: `![alt](url)`.
4. Em **links** `[texto](url)` fica só o `texto`.
5. Ignore as linhas que começam com ```` ``` ```` (cercas de código). O conteúdo do bloco em si
   não é protegido; mas a skill não sugere nada dentro de código.
6. Tire os marcadores de início de linha: citação (`>`), título (`#` a `######`) e lista (`-`, `*`, `+`,
   `1.`, `1)`).
7. Tire a ênfase mantendo o conteúdo: `**x**`, `__x__`, `*x*`, `_x_` (só quando a `_` não está no
   meio de uma palavra), `~~x~~`, `==x==` e `` `x` ``.
8. **Normalize os espaços**: qualquer sequência de espaços e quebras de linha vira **um espaço só**
   (por isso um trecho pode atravessar duas linhas).

Depois disso, procure o `trecho` (que já vem normalizado) **como texto exato, com diferença entre
maiúsculas e minúsculas e entre acentos**. Se o trecho aparecer mais de uma vez, use `ocorrencia`
(1 = a primeira, contando do começo do texto).

### Como mapear de volta para a posição na nota

O resultado da busca é um intervalo no texto **sem marcação**; o editor precisa de posições no texto
**original**. A forma mais robusta é construir o texto limpo junto com um **mapa**: um vetor em que,
para cada caractere do texto limpo, guarda a posição dele no original. Ao colapsar espaços, o
caractere de espaço aponta para o primeiro espaço da sequência. Com o mapa, `inicio_original =
mapa[inicio]` e `fim_original = mapa[fim - 1] + 1`. Foi assim que a versão anterior da tela fez
(procurar no texto renderizado e mapear de volta).

Plano B, mais simples e menos exato: montar uma expressão regular com as palavras do trecho
permitindo, entre elas, espaços, quebras de linha e os caracteres de marcação (`*`, `_`, `` ` ``,
`~`, `=`, `[`, `]`, `(`, `)`).

### Estado de cada sugestão ao abrir uma nota

Para cada sugestão com `status` `aberta`, procure o trecho:

| Achou o `trecho`? | O que fazer |
|---|---|
| sim | marque no texto (sublinhado, decoração do editor) e permita os botões (Aceitar, Descartar) |
| não | **a sugestão não aparece**: nem marcada no texto, nem no painel, nem na contagem. Não grave nada e não ofereça nada |

Por que não aparece: se o trecho sumiu, o dono provavelmente já escreveu a correção por conta própria
(com a sugestão ou de outro jeito) sem clicar em nada. **Quem atualiza o `revisoes.json` nesse caso
é a skill `/revisar`**, na próxima rodada: ela vê que o trecho sumiu e fecha a sugestão como
`resolvida` (ou cria uma sugestão nova, se o problema continua). O plugin não adivinha nem grava
status por conta própria; só o clique em Aceitar ou Descartar grava.

Sugestões `aceita`, `descartada`, `resolvida` e `descartada_pela_revisao` **não são marcadas** no
texto; só aparecem no painel (por exemplo, esmaecidas e agrupadas).

## 5. Contagens e agrupamentos sugeridos

- **A corrigir** = sugestões com `status === "aberta"` **cujo trecho foi achado na nota** (as de trecho sumido não aparecem, seção 4). É o número que o dono quer ver (por nota e no
  total do vault).
- Agrupe/filtre por `status` e por `tipo`. Os nomes em português para exibir: `aberta` "A corrigir",
  `aceita` "Sugestão aceita", `descartada` "Descartada",
  `resolvida` "Resolvida", `descartada_pela_revisao` "Descartada pela revisão".
- Uma `validacao.decisao` `alterada` ou `nova` merece um selinho discreto ("ajustada na 2ª leitura", "achada na 2ª leitura"); a `descartada` só existe em sugestões com `status` `descartada_pela_revisao`.

## 6. Regras de gravação (importantes)

1. **Leia o arquivo de novo imediatamente antes de gravar** e aplique a mudança nele. A skill pode ter
   acrescentado sugestões desde que o plugin carregou o arquivo; gravar um objeto antigo apagaria o
   trabalho dela.
2. **Mude só `status` e `status_em`** da sugestão escolhida (identificada por `id`). Não toque em
   `trecho`, `sugestao`, `motivo`, `tipo`, `validacao`, `reavaliacao`, nas outras sugestões nem no
   topo do arquivo.
3. **Nunca apague uma sugestão** nem reordene a lista.
4. **Grave de forma atômica**: escreva em um arquivo temporário e troque, ou use a API do Obsidian
   que já regrava o arquivo inteiro de uma vez. Um JSON pela metade quebra a skill.
5. **Preserve o formato** (seção 2: UTF-8, 2 espaços, acentos como são, quebra de linha final).
6. Se o arquivo **não for JSON válido**, tiver `versao` diferente de 2 ou não tiver a lista
   `sugestoes`, **não grave nada** e avise o dono. A skill faz o mesmo (recusa e não toca).
7. **O único momento em que o plugin escreve no `index.md` é o botão Aceitar** (seção 3), pelo editor
   do Obsidian, trocando só o `trecho` pela `sugestao` daquela sugestão. Fora isso, o texto é do dono.
8. Não crie o `revisoes.json`: quem cria é a skill. Nota sem o arquivo é nota sem revisão.

## 7. O que a skill faz (para o plugin entender o que vai ver)

- **`/revisar`** roda fora do Obsidian (no terminal do Claude Code). Ela lê os posts que mudaram,
  acrescenta sugestões `aberta` (ou `descartada_pela_revisao`) e **nunca** escreve `aceita`,
  `descartada`.
- Na rodada seguinte ela **reavalia** as sugestões `aberta` cujo trecho **sumiu** do
  texto: se o problema foi resolvido, fecha como `resolvida` (com `reavaliacao`); se continua, cria uma
  **sugestão nova** (`aberta`) e fecha a antiga como `resolvida`, com nota apontando a nova.
- Por isso uma sugestão `resolvida` pode ter uma nota como "Continua com problema; ver s12.": o plugin
  pode mostrar a `reavaliacao.nota` como está.
- Ela **não repete** uma sugestão que já existe (mesmo `trecho` e `sugestao`), em qualquer status.
  Descartar uma sugestão é, portanto, uma decisão que a skill respeita.
- Ids novos continuam do maior já usado (`s7` depois de `s6`), mesmo que existam buracos.

## 8. Casos de borda

| Situação | O que fazer |
|---|---|
| `sugestoes` vazia | nenhuma sugestão; a nota foi revisada e está limpa |
| `trecho` aparece mais de uma vez e não há `ocorrencia` | só ocorre em arquivo editado à mão; marque a primeira e não grave nada |
| `ocorrencia` maior que o número de repetições | trate como "não achou" |
| texto da nota mudou depois da revisão | siga a seção 4: as sugestões cujo trecho sumiu ficam escondidas até a skill fechá-las na próxima `/revisar` |
| duas sugestões sobre o mesmo trecho | possível (propostas diferentes); marque as duas e deixe o dono decidir uma de cada vez |
| `status` desconhecido | exiba como está, sem ações, e não grave nele |
| nota renomeada ou movida | o `revisoes.json` acompanha a pasta; a pasta é a chave, então renomear a pasta não quebra nada |
| a pasta do post está em `draft: true` | não importa: o plugin trabalha com qualquer nota |

## 9. Testes que valem escrever no plugin

- Ler o exemplo da seção 2 e produzir a contagem certa de "a corrigir".
- Achar um trecho com **negrito no meio**, **link**, **quebra de linha** e **título** (as regras da seção 4).
- `ocorrencia: 2` marca a segunda repetição.
- "Aceitar" troca o trecho pela sugestão na nota (e o Ctrl+Z desfaz) e regrava só `status` e
  `status_em`: o resto do arquivo, inclusive um campo inventado no teste, sai **idêntico**.
- "Aceitar" com o trecho que não existe mais não troca nada nem grava o status.
- Aceitar um trecho com negrito no meio preserva a marcação que ficou fora do intervalo.
- Gravar com o arquivo alterado por fora entre a leitura e a gravação não perde a sugestão nova.
- JSON inválido ou `versao: 3` não é sobrescrito.

Anterior: [16-revisoes.md](16-revisoes.md) · Índice: [README.md](README.md)
