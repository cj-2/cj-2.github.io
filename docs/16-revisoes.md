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
     própria e botão × para fechar) com a **lista de todas as sugestões**, até as já aplicadas e as
     descartadas (é o histórico);
   - o **trecho** de cada sugestão aberta fica **marcado dentro do texto** (sublinhado ondulado);
   - "Ver no texto" leva até a marca; clicar numa marca destaca a sugestão na lista;
   - ao desligar, o texto volta ao que era (nada é gravado, as marcas são só enfeite).
4. A janela tem **filtros**: botões de status (**Abertas**, **Aplicadas**, **Descartadas**, ligados/desligados)
   e um seletor de **tipo** (os tipos que existem no arquivo, mais "Sem tipo"). O filtro vale para a lista
   **e para as marcas no texto** (filtrar por `crase` deixa só as marcas de crase). O resumo do topo
   continua contando todas. Um quarto botão, **Trecho sumiu**, deixa só as abertas cujo trecho não está
   mais no texto (veja abaixo). "Limpar filtros" aparece quando algo está filtrado, e os filtros sobrevivem
   ao recarregamento da página (`sessionStorage`).
5. Com o **servidor local** ligado (próxima seção), cada sugestão ganha botões **Marcar como aplicada**,
   **Descartar** e **Reabrir**, que mudam o `status` direto no `revisoes.json`.
6. **No site publicado nada disso existe**: nem o botão, nem a lista, nem o arquivo.

O modo de revisão **não altera o texto do post**: quem corrige é o dono, no `index.md`.

## Marcar como aplicada ou descartada pelo navegador

O navegador **não consegue gravar arquivos**, e o `hugo server` só serve páginas. Por isso existe um
servidorzinho à parte, `scripts/revisao_servidor.py` (só a biblioteca padrão do Python). Rode-o
**ao lado** do `hugo server`, em outro terminal:

```bash
python scripts/revisao_servidor.py            # porta 1314 (mude com --porta)
```

- Com ele ligado, a janela da revisão diz "Servidor da revisão ligado" e mostra os botões. Clicar
  manda `POST /status` com `{post, id, status}`; o servidor muda o `status` e o `atualizada_em`
  daquela sugestão, regrava o arquivo e devolve a sugestão. A tela se atualiza sozinha (selo,
  marca no texto, contagem, data) e o `hugo server` recarrega a página; o modo de revisão
  **continua ligado** depois do recarregamento (o `sessionStorage` guarda isso).
- **A tela não pisca ao gravar.** O `hugo server` costuma recarregar a página quando um arquivo muda, e o
  `revisoes.json` é um deles. Como o `revisao.js` já atualizou a tela, o aviso de recarga (livereload) é
  descartado por 4 segundos depois de cada gravação (`revisao-recarga.js`). Editar o texto do post
  continua recarregando normalmente. Detalhe importante: esse script roda **sem `defer`**, porque o
  `livereload.js` do Hugo guarda o `window.WebSocket` quando executa e precisamos embrulhá-lo antes.
- Desligado, a janela explica como ligar e não mostra os botões. O resto (marcar o texto, ver a
  lista) funciona igual.
- Mudar para o status que a sugestão já tem não mexe em nada (a data não é atualizada à toa).
  Reabrir é só mudar para `aberta`. Nada é apagado: o histórico continua no arquivo.
- Se o servidor estiver em outra porta: `[params.revisao] servidor = "http://127.0.0.1:1400"` no `hugo.toml`.
- **Segurança** (é um servidor que escreve em disco): escuta só em `127.0.0.1`; só atende páginas
  de `localhost` (cabeçalho `Origin`) com `Host` de localhost (contra *DNS rebinding*); só mexe em
  `content/posts/<pasta>/revisoes.json`, nunca no texto dos posts nem em outro caminho (o nome da pasta
  é validado); e grava de forma atômica (arquivo temporário + troca), então uma falha não deixa o
  JSON pela metade. O deploy não o chama: ele só existe no seu computador.
- Por que um servidor em vez da API de arquivos do navegador? Funciona em qualquer navegador, não
  pede permissão a cada sessão e a regra de validação fica num lugar só, testada em Python.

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
trecho de uma sugestão aberta, ela continua na lista (em vez de sumir sem explicação), com um destes avisos:

- **"Parece já corrigida"**: o trecho sumiu **e** o texto da `sugestao` aparece no artigo, ou seja, você
  provavelmente já corrigiu. É só um palpite: o status não muda sozinho. Com o servidor local ligado,
  "Marcar como aplicada" confirma num clique.
- **"O trecho não está mais no texto"**: o trecho sumiu e a sugestão também não aparece (a frase foi
  reescrita de outro jeito). Decida se aplicou ou descarta.

O filtro **Trecho sumiu** mostra só essas duas situações, para você resolver tudo de uma vez.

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

## A skill `/revisar`

A skill (`.claude/skills/revisar/SKILL.md`) e o script `revisoes.py` (só biblioteca padrão) gravam o
`revisoes.json`. O script tem três comandos:

- `listar`: os posts, com o `hash` do texto atual, se ele **mudou** desde a última revisão e quantas
  sugestões há. A "última revisão" é a última entrada de `rodadas` no próprio JSON.
- `anteriores <pasta>`: **todas** as sugestões do post (abertas, aplicadas e descartadas) e se o trecho
  ainda está no texto, para o agente não repetir nada.
- `gravar <pasta>`: recebe um JSON pela entrada padrão e **acrescenta** as sugestões ao arquivo.

Travas do `gravar`:
- só **acrescenta**: nunca apaga nem muda o que já existe (o `status` é do dono) e nunca toca no `index.md`;
- cria `id` (`s1`, `s2`...), `status: "aberta"` e `criada_em`; e registra uma **rodada** em `rodadas`
  (data, hash do texto, resumo, ids novos, se houve segunda leitura);
- o `trecho` precisa existir no texto **como aparece na página**: o script tira a marcação do Markdown
  do artigo (`**`, `_`, links, títulos, listas...) antes de procurar. É uma aproximação (não roda o
  Hugo); a tela é quem decide. Trecho copiado com `**` é recusado com uma dica;
- trecho que se repete exige um trecho mais longo ou o campo `ocorrencia`;
- ignora (e avisa) a sugestão que **já existe** e qualquer trecho que o dono **descartou** antes;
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
  "status": "aberta",
  "criada_em": "2026-12-26T21:00:00-03:00",
  "conferencia": { "veredito": "duvidosa", "comentario": "Pode ser a voz do autor." }
}
```

A revisão dos **textos do site** (`hugo.toml`, `data/*.json`, templates) que existia na versão antiga
**não foi migrada**: o modo de revisão só mostra sugestões dentro de posts.

## Post de exemplo

`content/posts/9990-exemplo-de-revisao/` (é rascunho, só aparece no `hugo server -D`) tem um texto
com erros de propósito e um `revisoes.json` com sugestões de todos os tipos: abertas, uma aplicada,
uma descartada e uma aberta cujo trecho já não existe. Serve para desenvolver e testar a tela.

## Testes

- `tests/unit/logica.test.mjs`: as funções puras (achar trecho, ignorar quebra de linha, `ocorrencia`, filtros).
- `tests/render/revisao-no-texto.test.mjs`: botão e lista só em desenvolvimento; nada (nem o JSON) em
  produção; build que falha com JSON errado.
- `tests/e2e/revisao.spec.js`: ligar, marcar, desligar sem deixar rastro, "Ver no texto", sugestão sem lugar, janela flutuante.
- `tests/python/test_revisao_servidor.py`: a regra de mudar o status, a validação do nome do post, as origens
  permitidas e o servidor de verdade (porta livre, post fictício).
- `tests/e2e/revisao-gravar.spec.js`: os botões com o servidor ligado (gravam o JSON), desligado e com erro.
  O `helpers/servidor-e2e.mjs` sobe o `revisao_servidor.py` na porta 1397 junto com o Hugo de teste.
- `tests/python/test_revisoes.py`: o script da skill (`listar`, `anteriores`, `gravar`, o texto plano, a segunda leitura).
- Dados fictícios em `tests/fixtures/content/posts/com-revisao/` (e `-gravar`, `-corrigida`).

## Próximos passos (ainda não feitos)

- Revisão dos textos do site (a ideia anterior de revisar `hugo.toml`, `data/*.json` e templates) não
  foi migrada.
- Mostrar na janela o `resumo` da última rodada.
