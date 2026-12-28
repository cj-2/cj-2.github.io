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
     própria, botão × para fechar e botão **−** para minimizar) com a **lista de todas as sugestões**, em
     qualquer situação;
   - **minimizar** (ícone −) recolhe a janela e deixa só o resumo com as contagens, **sem desligar o
     modo**: as marcas continuam no texto, e o ícone vira ˄ para restaurar (a escolha sobrevive ao
     recarregamento, via `sessionStorage`). O × continua desligando o modo;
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
5. **Cada sugestão** mostra à vista só o essencial: selo da situação, tipo, o trecho → a sugestão e o motivo.
   Ao lado vão **selinhos** com o que a skill concluiu: `2ª leitura: ajustada/duvidosa/nova/confirmada` (a
   segunda leitura) e, nas modificadas, `avaliação: resolvida/pendente`; o que foi **confirmado** (`confirmada`, `resolvida`) fica **verde com um check** (variável `--ok`, definida
   nos 4 estilos em claro e escuro) e o **pendente** ganha um **relógio** na cor de destaque; ajustada, duvidosa e
   nova usam só a cor de destaque. O resto fica recolhido num **Detalhes** (`<details>`, fechado de início): o comentário da segunda
   leitura, a sugestão original do primeiro agente, o comentário da avaliação, a explicação da situação e as
   datas (criada, avaliada, ocorrência). Nada é descartado, só dobrado.
6. A janela tem **filtros**, em três partes. O resumo do topo ("5 a corrigir (1 pendente) · 1 você corrigiu ·
   1 você reescreveu") conta por estado e cada parte é clicável (aplica o filtro, mesmo com a janela minimizada).
   - **Estado** (escolha única, com a contagem em cada botão): o estado junta a *situação* (calculada pelo texto)
     com a *conclusão* da skill nas modificadas.

     | Estado | Quando |
     |---|---|
     | **A corrigir** | aberta (trecho ainda no texto), ou modificada que a skill concluiu `pendente` |
     | **Você corrigiu** | o trecho sumiu e o texto da sugestão apareceu (você escreveu **como sugerido**) |
     | **Você reescreveu** | o trecho sumiu, escreveu **de outro jeito** e a skill concluiu `resolvida` |
     | **A conferir** | você mexeu, mas a skill `/revisar` ainda não avaliou |
     | **Todas** | tudo (padrão) |
   - **Segunda leitura** (só aparece se alguma sugestão passou por ela): `Confirmada`, `Ajustada`, `Duvidosa`,
     `Nova`, com a contagem. Clicar de novo desmarca. Duvidosa e Nova têm a borda de destaque (pedem atenção).
     Combina com o estado (ex.: "A corrigir" + "Duvidosa").
   - **Tipo**: o seletor, como antes.

   O filtro vale para a lista **e para as marcas no texto**. "Limpar filtros" aparece quando algo está filtrado,
   e os filtros sobrevivem ao recarregamento (`sessionStorage`). O formato do `revisoes.json` não mudou: tudo
   isso sai de `situacao`, `conclusao` e `conferencia`, que já existiam. A lógica está em `logica.js`
   (`estadoDaSugestao`, `passaNoFiltro`...), testada em `tests/unit`.
7. **Menu administrativo flutuante** (canto de baixo à esquerda, em **todas** as páginas do `hugo server`, sem
   precisar ir à lista de posts): uma barra pequena, igual à barra de controles de aparência, com o botão
   **Revisões dos posts** (o número no canto é o total de correções a fazer). Ele abre uma janela com, para
   cada post que tem `revisoes.json`, **quantas correções ainda faltam** ("5 a corrigir, 2 resolvidas"),
   link para o post e a data da última avaliação. Esses números **não são calculados na hora**: vêm do
   que a skill `/revisar` gravou na última vez que avaliou o post (veja "Avaliação conclusiva" abaixo),
   porque o Hugo, ao montar a página, não tem como olhar o texto de cada post como o navegador faz. As
   janelas ficam acima do menu, sem cobri-lo. Se a janela do post também estiver aberta, em tela larga (a partir
   de 900px) a lista abre **ao lado** dela (CSS com `:has()`, encostando mesmo quando a do post é minimizada);
   em tela estreita a janela do post fica por cima, e a lista reaparece ao minimizá-la ou fechá-la.
8. **No site publicado nada disso existe**: nem os botões, nem as listas, nem o arquivo.

O modo de revisão **não altera o texto do post** e **a tela não grava nada**: quem corrige é o dono, no
`index.md`, e a tela só reflete o que ele escreveu. Quem grava a avaliação é a skill.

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

Campos que a skill `/revisar` grava na **avaliação** (comando `reavaliar`; `gravar` já põe `situacao`
e `avaliada_em` nas sugestões novas):

| Campo | O que é |
|---|---|
| `situacao` | `aberta`, `aceita` ou `modificada`, calculada pelo texto no momento da avaliação. |
| `avaliada_em` | data ISO dessa avaliação. |
| `conclusao` | só em sugestão `modificada`: `{"resultado": "resolvida" ou "pendente", "comentario": "...", "hash": "..."}`. É o veredito da skill depois de **ler o que o autor escreveu no lugar** e comparar com a sugestão. O `hash` é o do texto naquele momento: se o texto mudar, a conclusão deixa de valer e a skill precisa avaliar de novo. |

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
- **Rolagem por dentro:** a janela (`.rev-painel`) é `overflow: hidden` com `border-radius`, e quem rola é um
  miolo (`.rev-rolagem`). Se a própria janela rolasse, a barra de rolagem ficaria por cima da borda e
  "comeria" o canto arredondado. A barra é fina e personalizada (`scrollbar-width`/`scrollbar-color` e
  `::-webkit-scrollbar`), com a cor do estilo: discreta no normal e no terminal, em relevo no retrô, pixel no natal.
- **Respeitar os estilos:** os botões da revisão e do menu administrativo **não têm visual próprio por
  estilo**: são listados nos mesmos grupos de seletores dos botões do tema (`.theme-toggle`...) em
  `main.css`, e nos blocos "Revisão e menu administrativo" de `terminal.css`, `retro.css` e `natal.css`
  (cantos do terminal, relevo do retrô, botão pixel do natal, janela com a moldura de cada um). Componente
  novo = entrar nesses grupos; nunca inventar cor, raio ou sombra fora do que o estilo já define. O menu
  reaproveita a classe `.controles` da barra de aparência pelo mesmo motivo. O teste
  `e2e/revisao.spec.js` confere o raio dos botões em cada estilo.
- **`_partials/revisao-contagem.html`** e **`_partials/admin-flutuante.html`**: o primeiro lê o
  `revisoes.json` de um post e **devolve um `dict`** com as contagens (`return`, um *partial que
  devolve valor*; o `return` precisa ser a última coisa do arquivo, por isso o resultado é guardado numa
  variável e devolvido no fim); o segundo, chamado pelo `baseof.html` (só em desenvolvimento), monta o menu
  administrativo e a janela da lista de posts. O JS dele (`assets/js/admin.js`) só abre e fecha. Os scripts
  da revisão usam `fingerprint` (o nome muda quando o conteúdo muda), para o navegador nunca usar um JS
  antigo guardado em cache com o HTML novo.
- **`themes/lume/assets/js/revisao.js`**: liga o botão, marca e desmarca o texto. A conta "onde está
  o trecho?" (`textoComMapa`, `localizarTrecho`, `situacaoDaSugestao`, os filtros) fica em `logica.js`, que
  não mexe na tela e por isso é testada em `tests/unit`. Ele só procura dentro de `.prose` (o texto
  do post).
- **Marcar texto que atravessa vários elementos**: o trecho é procurado no texto todo concatenado; a
  marca é então colocada nó de texto por nó de texto (`splitText` + `<mark>`), porque um trecho pode
  começar em negrito e terminar fora dele.
- **CSS** (`.rev*` e `mark.rev-marca` no `main.css`): só usa as variáveis de cor que já existem,
  então vale para os 4 estilos nas 3 cores sem blocos novos.

## Avaliação conclusiva (a contagem que se atualiza)

A tela do post calcula a situação na hora. Mas a **lista de posts** precisa de um número por post sem
abrir cada um, e o Hugo só enxerga o JSON. Por isso a skill `/revisar`, **toda vez que roda**, começa
reavaliando o que já existia (`revisoes.py reavaliar`): compara cada sugestão com o texto de agora e
grava a situação. Para as **modificadas** (o autor escreveu outra coisa que não a sugestão), ela lê o
trecho novo e conclui: **resolvida** (o problema sumiu, mesmo que de outro jeito) ou **pendente** (o
problema continua; exige um comentário do que falta). A conta da lista é:

| Na avaliação | Conta como |
|---|---|
| `aberta` | **a corrigir** |
| `modificada` + `pendente` | **a corrigir** |
| `aceita` | resolvida |
| `modificada` + `resolvida` | resolvida |
| `modificada` sem conclusão | a conferir |
| sem o campo `situacao` | sem avaliação (o post nunca passou pelo `reavaliar`) |

Os números da lista valem **até a próxima vez que você editar o texto sem rodar `/revisar`**: a janela
mostra a data da avaliação ("avaliado em ...") para isso. O modo de revisão dentro do post continua
exato, porque calcula na hora.

## A skill `/revisar`

A skill (`.claude/skills/revisar/SKILL.md`) e o script `revisoes.py` (só biblioteca padrão) gravam o
`revisoes.json`. O script tem quatro comandos:

- `listar`: os posts, com o `hash` do texto atual, se ele **mudou** desde a última revisão, quantas
  sugestões há e quantas estão **a corrigir** (`sugestoes_a_corrigir`). A "última revisão" é a última entrada de `rodadas` no próprio JSON.
- `anteriores <pasta>`: **todas** as sugestões do post, com a `situacao` (aberta, aceita ou modificada,
  calculada pelo texto como na tela), para o agente não repetir nada.
- `gravar <pasta>`: recebe um JSON pela entrada padrão e **acrescenta** as sugestões ao arquivo.
- `reavaliar <pasta> [--conclusoes]`: grava `situacao` e `avaliada_em` em todas as sugestões do post e,
  com `--conclusoes` (JSON na entrada padrão), a `conclusao` das modificadas. Só mexe nesses três campos
  (nunca em `trecho`, `sugestao`, `motivo`...); recusa conclusão para sugestão que não está modificada,
  resultado inválido ou `pendente` sem comentário (e então não grava nada); se uma sugestão deixa de
  estar modificada, a conclusão dela é removida. Imprime a contagem, quantas faltam a corrigir e as
  modificadas ainda sem conclusão.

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
  produção; build que falha com JSON errado; `status` antigo ignorado; a contagem da lista de posts.
- `tests/e2e/revisao.spec.js`: ligar, marcar, desligar sem deixar rastro, "Ver no texto", aberta/aceita/modificada,
  janela flutuante, minimizar, filtros, copiar o texto incorreto, o menu administrativo e o painel de revisões.
- `tests/python/test_revisoes.py`: o script da skill (`listar`, `anteriores`, `gravar`, `reavaliar`, o texto plano, a segunda leitura).
- Dados fictícios em `tests/fixtures/content/posts/com-revisao/` (s1 a s4 abertas, s5 aceita, s6 e s7 modificadas; a s6 com conclusão "resolvida" e a s7 com "pendente", ou seja, 5 a corrigir e 2 resolvidas na lista de posts).

## Próximos passos (ainda não feitos)

- Revisão dos textos do site (a ideia anterior de revisar `hugo.toml`, `data/*.json` e templates) não
  foi migrada.
- Mostrar na janela o `resumo` da última rodada.
- Um jeito de "descartar de propósito" uma sugestão que o autor não quer seguir (hoje ela fica como
  aberta enquanto o trecho existir).
