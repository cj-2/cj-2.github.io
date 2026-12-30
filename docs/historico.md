# Histórico do projeto

Diário das mudanças, com **o que** foi feito, **por quê** e **o que dá para aprender**.
Entradas mais recentes no topo.

---

## 2026-12-30 — Pausar a revisão de um texto (`pausarRevisao`)

**O quê:** um post com `pausarRevisao: true` no front matter não é revisado pela `/revisar`.

**Por quê:** nem todo texto está pronto para receber correções: pode ser um rascunho ou material
guardado para virar outra coisa.

**O que dá para aprender:** a regra fica no script, e não só nas instruções da skill, porque uma trava
em código não depende de o agente lembrar. O front matter pode ter campos que o Hugo ignora: eles
servem para as suas ferramentas. Ver [16-revisoes.md](16-revisoes.md).

---

## 2026-12-28 — Revisão passa para o Obsidian: dois agentes, um status gravado, e a tela do blog sai

**O quê:** o formato do `revisoes.json` foi simplificado (`versao: 2`) e a interface de revisão **saiu do
tema** (botão "Modo de revisão", janela, filtros, menu administrativo, o post de exemplo, o CSS dos quatro
estilos, as funções de `logica.js` e os testes dela). A skill `/revisar` agora tem dois agentes: o **agente 1
só busca** e o **agente 2 (`conferente-de-revisao`) valida** cada sugestão (`mantida`, `alterada` ou
`descartada`, com nota) e, na rodada seguinte, **reavalia** o que o autor modificou (fecha como `resolvida` ou
cria uma sugestão nova). Cada sugestão tem agora só `trecho`, `sugestao`, `motivo`, `tipo`, `validacao`,
`status` e `status_em`; saíram `conferencia`, `conclusao`, `situacao`, `avaliada_em`, `criada_em` e `rodadas`
(o hash do texto revisado virou `revisado_hash`, no topo). Os 7 JSONs foram migrados.

**Por quê:** o dono vai ler as sugestões num plugin do Obsidian, onde o texto é escrito, e o formato antigo
tinha três níveis de informação (o que a IA propôs, o que ela conferiu e o que o autor fez) difíceis de
explicar. No novo, o **status é gravado** (`aberta`, `aceita`, `descartada`, `resolvida`,
`descartada_pela_revisao`) em vez de calculado pela tela, e cada lado escreve só o que é seu: a skill cria e
fecha como `resolvida`; o plugin troca `aceita` e `descartada` (corrigir de outro jeito é só editar o texto: a sugestão segue `aberta`
até a próxima rodada reavaliá-la).

**O que dá para aprender:** (1) quando um dado tem **dono**, grave-o em vez de recalculá-lo: o status antigo
vinha de comparar textos e exigiu um modelo inteiro de situações e conclusões. (2) Campo redundante é dívida:
um `original` ao lado do `trecho` confundia (original de quê?), e a proposta antiga cabe numa frase da nota.
(3) Separar "quem acha" de "quem decide" em dois agentes deixa cada instrução curta. (4) Remover uma
funcionalidade grande é uma entrega: ficaram menos CSS, JS e testes para manter, e a contagem de testes caiu
(unit 51, python 106, render 85, e2e 69) porque o que sumiu era a tela, não a lógica das sugestões.

---

## 2026-12-28 — Nomes dos estados e fim do filtro de segunda leitura

**O quê:** "Você corrigiu" virou **Sugestão aceita** e "Você reescreveu" virou **Reescrita pelo autor** (os
identificadores internos também: `aceita` e `reescrita`). O filtro pela segunda leitura foi **removido**; o
veredito dela continua aparecendo como selinho e em "Detalhes".

**Por quê:** "Você corrigiu" também descrevia a reescrita (nos dois casos foi o autor quem mexeu); "sugestão
aceita" diz que a sugestão foi seguida ao pé da letra. E o filtro de segunda leitura misturava um eixo (a
confiança da IA) com outro (o que aconteceu no texto) e não ajudava a decidir nada.

**O que dá para aprender:** nome de estado precisa dizer o que o torna diferente dos vizinhos. E funcionalidade
que o usuário não entende some, mesmo tendo dado trabalho: remover também é entrega.

---

## 2026-12-28 — Filtros por estado: quem agiu e como ficou

**O quê:** o filtro "Abertas / Aceitas / Modificadas pelo autor" foi trocado por **estados** de escolha única:
**A corrigir**, **Você corrigiu** (escreveu como sugerido), **Você reescreveu** (de outro jeito, e a skill achou
que resolveu), **A conferir** (a skill ainda não avaliou) e **Todas**. O resumo do topo ficou
clicável. (Um filtro de segunda leitura foi criado e removido logo depois, veja a entrada acima.) O selo de cada sugestão usa os mesmos nomes. O formato do `revisoes.json` não mudou.

**Por quê:** "Aceitas" misturava o que o autor corrigiu como a IA sugeriu com o que a IA concluiu, e "a corrigir"
(o número que importa) estava espalhado por dois botões.

**O que dá para aprender:** dois eixos diferentes (a situação, que vem do texto, e a conclusão, que vem da skill)
viram um só vocabulário para quem usa a tela. A regra fica numa função pura (`estadoDaSugestao`), testada sem
navegador; a tela só liga os botões a ela.

---

## 2026-12-28 — Detalhes de cada sugestão, sem poluir a lista

**O quê:** a segunda leitura e a avaliação da skill agora aparecem como **selinhos** na linha de cima de cada
sugestão (`2ª leitura: duvidosa`, `avaliação: pendente`), e os textos longos (comentários, sugestão original,
explicação da situação, datas) ficam num **Detalhes** recolhido (`<details>`). O motivo continua à vista. A
confirmação da segunda leitura (`confirmada`), que antes não aparecia, agora aparece, discreta.

**Depois:** os selinhos de confirmação (`confirmada`, `resolvida`) ganharam um check verde e o `pendente` um
relógio. O verde é uma variável nova, `--ok`, nos 12 blocos de cor (4 arquivos × claro, escuro do sistema e
escuro forçado), como manda o `AGENTS.md`.

**Por quê:** a lista mostrava tudo de uma vez e ficava longa. Informação secundária deve ser descobrível, não
estar sempre no caminho.

**O que dá para aprender:** `<details>/<summary>` dá um recolher/expandir acessível e sem JavaScript. Um selinho
resume o que importa e o texto completo fica a um clique.

---

## 2026-12-28 — Revisão que respeita os estilos e menu administrativo flutuante

**O quê:** (1) os botões da revisão (minimizar, fechar, copiar, "Modo de revisão", filtros) e a janela
passaram a seguir o visual de cada estilo: cantos do terminal, relevo do retrô, botão pixel e moldura grossa
do natal. (2) O botão de revisões saiu da lista de posts e foi para um **menu administrativo flutuante**
(canto de baixo à esquerda, só no `hugo server`, em todas as páginas), com o total de correções no botão.
(3) Os scripts da revisão ganharam `fingerprint`.

**Por quê:** eu tinha escrito CSS próprio para esses botões (pílula redonda, cores soltas) em vez de usar o
que o tema já define por estilo; no retrô e no natal eles destoavam do resto. E o dono não deveria precisar
abrir a lista de posts para ver as pendências. Sobre o "minimizar não funciona": não consegui reproduzir
(funcionava nos 4 estilos); a hipótese mais provável é um `revisao.js` antigo no cache do navegador com o
HTML novo, porque o `hugo server` serve o JS sem nome com hash. Com `fingerprint` o endereço muda quando o
arquivo muda.

**Ajuste depois:** as duas janelas (a do post e a lista de revisões) abriam no mesmo canto e a lista cobria a do
post. Agora, em tela larga, a lista abre ao lado (`body:has(#revisao-painel:not([hidden]))` empurra a lista
para a direita); em tela estreita a do post fica por cima. Lição: duas janelas `position: fixed` no mesmo
canto sempre disputam; decida a posição de cada uma junto, não uma de cada vez.

**Rolagem:** a barra de rolagem estava na própria janela e cobria o canto arredondado; agora a janela só recorta
(`overflow: hidden`) e o miolo `.rev-rolagem` rola, com barra fina nas cores de cada estilo. Dica: o Playwright
esconde as barras de rolagem por padrão (`--hide-scrollbars`); para ver a real num screenshot, ignore esse argumento.

**O que dá para aprender:** num tema com vários estilos, um componente novo só está pronto quando aparece
nos grupos de seletores de **cada** estilo (e nos testes). Reaproveitar uma classe existente (`.controles`)
dá o visual certo de graça. E recurso estático sem hash no nome pode ficar velho no navegador.

---

## 2026-12-28 — Minimizar a janela, painel na lista de posts e avaliação conclusiva da skill

**O quê:** três coisas ligadas ao modo de revisão.
1. **Minimizar:** a janela ganhou um ícone − que recolhe tudo e deixa só o resumo, sem desligar o modo
   (as marcas continuam no texto; o × continua desligando).
2. **Painel na lista de posts:** em `/posts/` (só no `hugo server`) um botão **Revisões dos posts** abre uma
   janela com quantas correções cada post ainda tem a fazer.
3. **`reavaliar` na skill `/revisar`:** toda vez que a skill roda, ela primeiro compara as sugestões antigas
   com o texto de agora e grava a `situacao` (aberta, aceita, modificada). Nas modificadas, lê o que o autor
   escreveu e conclui `resolvida` ou `pendente` (com comentário). Isso alimenta a contagem da lista.

**Por quê:** o dono precisava abrir post por post para saber se ainda havia algo a corrigir. A lista de posts
é montada pelo Hugo, que não tem como olhar o texto como o navegador faz; então a avaliação precisa estar
**gravada** no JSON. Isso reverte, de propósito e só para a lista, a decisão anterior de "não gravar a
situação": a tela do post continua calculando na hora (exata); a lista usa a última avaliação, e mostra a data
dela para o número não enganar.

**O que dá para aprender:** (a) um *partial que devolve valor* (`{{ return ... }}`) serve como "função" do
Hugo, mas o `return` tem de ser a última instrução, então guarde o resultado numa variável (um `return` dentro
de `with` não funciona); (b) dado derivado que é caro ou impossível de calcular onde você precisa pode ser
guardado como *cache*, desde que se saiba **quando foi calculado** e quem o atualiza; (c) a conclusão sobre
uma sugestão modificada guarda o `hash` do texto: se o texto muda, ela perde a validade sozinha.

---

## 2026-12-28 — Botão de copiar o texto incorreto na lista de revisão

**O quê:** cada sugestão da janela do modo de revisão ganhou um ícone de copiar ao lado do texto
incorreto. Um clique copia o `trecho` para a área de transferência (e o ícone vira um check por 1,5 s).

**Por quê:** para achar o ponto no editor (Obsidian etc.) basta colar na busca, em vez de digitar o trecho.

**O que dá para aprender:** `navigator.clipboard.writeText` só existe em contexto seguro (https ou
`localhost`), por isso funciona no `hugo server`; o `execCommand("copy")` com um `<textarea>` temporário
é o plano B antigo. O botão leva `aria-label`, porque um ícone sozinho não tem nome para leitores de tela.

---

## 2026-12-28 — A situação da sugestão passa a vir do texto (e a API sai)

**O quê:** o modo de revisão deixou de depender de um `status` gravado. Agora o `revisao.js` olha o texto
da página e classifica cada sugestão: **aberta** (o trecho ainda está lá), **aceita** (o trecho sumiu e o
texto da sugestão apareceu) ou **modificada pelo autor** (o trecho sumiu e a sugestão também não está
lá). Saíram o servidor local `scripts/revisao_servidor.py`, os botões "Marcar como aplicada/Descartar/
Reabrir", o `revisao-recarga.js` (que só existia para a tela não piscar ao gravar), o parâmetro
`[params.revisao] servidor` e o filtro "Trecho sumiu" (as duas situações dele agora são "aceita" e
"modificada"). O `revisoes.py` não grava mais `status`/`atualizada_em` e `anteriores` devolve a `situacao`
calculada pelo texto; o campo antigo é ignorado.

**Por quê:** a situação de uma sugestão já está escrita no próprio artigo. Guardar um `status` à parte
era manter a mesma informação em dois lugares, e eles podiam discordar (foi o que apareceu quando o texto
era editado). Sem gravar, também não precisa de servidor, de segurança para escrita em disco nem de truque
para o `hugo server` não recarregar a página.

**O que dá para aprender:** quando uma informação pode ser *derivada* de outra, derive em vez de guardar.
Menos estado = menos bugs de sincronia. O custo é perder o que não dá para derivar: aqui, "descartar de
propósito" uma sugestão (o autor viu e quer manter como está) deixou de existir, e a sugestão fica aberta
enquanto o trecho existir. Está nos próximos passos do `docs/16-revisoes.md`.

---

## 2026-12-26 — A skill /revisar passa a gravar o revisoes.json

**O quê:** a skill `/revisar` e o `revisoes.py` foram refeitos para o formato novo. `listar` e
`anteriores` leem o `revisoes.json` do post; `gravar` (antes `criar`) **acrescenta** sugestões a ele e
registra uma "rodada" (data, hash do texto, resumo) para saber o que mudou desde a última revisão. A
segunda leitura vira o campo `conferencia` de cada sugestão e aparece na janela do modo de revisão.
Saíram: a geração de páginas, o agrupamento por tipo e o diff em negrito (a tela faz isso agora), o número
da linha e a revisão dos textos do site (não migrada).

**Por quê:** a skill ainda escrevia páginas em `content/revisoes/`, que deixaram de existir.

**Aprendizado:**
- O trecho tem de bater com o texto **renderizado**, não com o Markdown: por isso o script tira a
  marcação do Markdown (`texto_plano`) antes de conferir. Se o script e a tela discordarem, a tela
  manda: a sugestão aparece como "sem lugar".
- Um script que mexe num arquivo que outra ferramenta também edita (o servidor da revisão muda os
  `status`) precisa **só acrescentar** e preservar o resto: campos desconhecidos e o que já existe ficam
  intactos.
- Teste primeiro: reescrevi os 44 testes antes do script e vi todos falharem.

---

## 2026-12-26 — "Parece já corrigida" e o filtro "Trecho sumiu"

**O quê:** quando o trecho de uma sugestão aberta some do texto, a janela agora distingue dois casos:
"Parece já corrigida" (o texto da `sugestao` apareceu no artigo) e "o trecho não está mais no texto" (foi
reescrito de outro jeito). Há também o filtro **Trecho sumiu**, que mostra só esses dois casos.

**Por quê:** corrigir o texto é a forma normal de resolver uma sugestão; sem isso o dono teria de
lembrar quais "abertas" já estavam resolvidas.

**Aprendizado:** o sistema só **sugere**: não muda o `status` sozinho (a palavra final é do autor, e o
texto da sugestão pode aparecer no artigo por coincidência). Por isso é "parece".

---

## 2026-12-26 — Filtros na janela de revisão

**O quê:** a janela flutuante ganhou filtros por **status** (Abertas, Aplicadas, Descartadas) e por **tipo**
(crase, acentuação..., e "Sem tipo"). Valem para a lista e para as marcas no texto, ficam salvos no
`sessionStorage` e há um "Limpar filtros".

**Por quê:** com o histórico crescendo (aplicadas e descartadas ficam para sempre no arquivo), a lista
precisa deixar ver só o que interessa agora, por exemplo "só as de crase que ainda estão abertas".

**Aprendizado:** a regra do filtro (`passaNoFiltro`) é função pura em `logica.js`, testada sem navegador;
a tela só liga botões a ela. O atributo `hidden` não vence um `display` escrito no CSS, por isso o CSS
repete `[hidden] { display: none }` onde o elemento tem `display` próprio.

---

## 2026-12-26 — A tela não pisca mais ao gravar uma revisão

**O quê:** depois de mudar o status de uma sugestão a tela piscava. Agora o aviso de recarga do
`hugo server` é descartado por 4 segundos depois de cada gravação (`revisao-recarga.js`).

**Por quê:** gravar o `revisoes.json` faz o Hugo reconstruir o post e mandar o navegador recarregar,
mas o `revisao.js` já tinha atualizado a tela.

**Aprendizado:** medi antes de mexer (um `hugo server` de verdade e um marcador em `window` que some se
a página recarrega): a causa era mesmo o livereload. A primeira tentativa não funcionou porque o
`livereload.js` que o Hugo põe na página (`defer`) executa **antes** dos nossos scripts `defer`: o
filtro precisava de um script sem `defer`. Moral: a ordem de scripts `defer` segue a ordem no HTML.

---

## 2026-12-26 — Marcar sugestões como aplicadas ou descartadas pelo navegador

**O quê:** `scripts/revisao_servidor.py`, um servidor local (biblioteca padrão do Python) que muda o
`status` de uma sugestão no `revisoes.json`. Com ele ligado, a janela da revisão ganha os botões
"Marcar como aplicada", "Descartar" e "Reabrir". A lista, o texto marcado e a contagem se atualizam
na hora e o modo de revisão sobrevive ao recarregamento do `hugo server`.

**Por quê:** a página não escreve em arquivos; sem isso o dono teria de editar o JSON à mão a cada decisão.

**Aprendizado:**
- Um servidor que escreve em disco, mesmo local, precisa de cuidados: só `127.0.0.1`, checar `Origin`
  (CORS) e `Host` (DNS rebinding), validar o nome da pasta (nada de `../`) e gravar de forma atômica.
- O `fetch` com `Content-Type: application/json` entre portas diferentes dispara um *preflight*
  (`OPTIONS`) que o servidor precisa responder.
- A lógica (`mudar_status`, `caminho_do_json`, `origem_permitida`) é função pura e foi testada sem
  subir nada; o servidor foi testado de verdade numa porta livre.

---

## 2026-12-26 — Revisão dentro do post (revisoes.json), só em desenvolvimento

**O quê:** em vez de uma página de revisão por rodada (`content/revisoes/`), cada post pode ter um
`revisoes.json` na própria pasta. No `hugo server` o post ganha o botão **Modo de revisão**: a lista
mostra todas as sugestões (até as aplicadas e descartadas, que são o histórico) e o trecho de cada
sugestão aberta fica marcado no texto. No site publicado não existe nada disso, nem o JSON. Removi a
seção `/revisoes/`, o item do menu, os templates e as 8 revisões geradas. Criei o post de exemplo
`9990-exemplo-de-revisao`. A skill `/revisar` não foi tocada (ainda escreve no formato antigo).

**Por quê:** ver a sugestão *no lugar do erro* é muito mais útil do que ler uma lista numa página
separada, e um JSON por post guarda o histórico sem criar conteúdo novo.

**Aprendizado:**
- Arquivos soltos na pasta de um post (page bundle) são **publicados** com ele. Para o `revisoes.json`
  ficar de fora usamos `ignoreFiles` no `config/production/hugo.toml` (config por ambiente).
- Achar um trecho no texto da página é lógica pura, então foi para `logica.js` com testes rápidos de
  Node; o `revisao.js` só liga à tela. Um trecho pode atravessar vários elementos (negrito, link),
  por isso a marca é feita nó de texto por nó de texto.
- Template que valida dados (`errorf`) derruba o build com uma mensagem clara em vez de esconder o erro.

---

## 2026-12-24 — Revisões só no ambiente de desenvolvimento

**O quê:** as revisões deixaram de ir para o site publicado. O novo `config/production/hugo.toml`
manda o Hugo não gerar (`build.render = 'never'`) as páginas de `/revisoes` no build de produção; o item do
menu e o sitemap também ficam sem elas. No `hugo server` tudo continua igual.

**Por quê:** revisões citam trechos de textos, inclusive de rascunhos, e são uma ferramenta de trabalho do dono.

**Aprendizado:** o Hugo tem *ambientes* (`development` no `hugo server`, `production` no `hugo`) e junta
`config/<ambiente>/` à configuração base. O `-D` só liga os rascunhos; não muda o ambiente. Os testes de
Revisões constroem o site de teste nos dois ambientes (`development` e `production`) e comparam.

---

## 2026-12-24 — Revisão em seções por tipo, com negrito no que muda

**O quê:** a página de revisão deixou de ser uma lista (`Trecho:`, `Sugestão:`, `Por quê:`...). Agora
as sugestões são agrupadas por tipo (`## Crase (2)`), cada uma é uma seção `### Linha N` com a frase em
citação ("como está" e "como poderia ficar") e **negrito só nas palavras que mudam**. O motivo e o
comentário da segunda leitura viram parágrafos.

**Por quê:** lista de campos cansa de ler e não mostra *onde*, dentro da frase, está o erro.

**Aprendizado:** para achar o que mudou entre duas frases, o `difflib.SequenceMatcher` do Python
compara listas; quebrar o texto em "tokens" (palavras, espaços, pontuação) dá um negrito por palavra
em vez de por letra. E texto do dono dentro de Markdown precisa ser escapado: um `*` dele viraria
negrito sem aviso (daí o teste `\***estrela**\*`).

---

## 2026-12-24 — Número da linha nas revisões

**O quê:** cada sugestão da revisão agora mostra `Linha: N` (ou `N a M`, ou `6, 8` quando o trecho se
repete). O `revisoes.py` calcula sozinho, a partir do arquivo original.

**Por quê:** sugestão do dono: com o número da linha fica mais fácil achar o ponto no editor.

**O que dá para aprender:**
- *Não peça ao modelo o que o código calcula melhor:* contar linhas é determinístico, então o script
  faz (e um teste cobre CRLF, trecho em várias linhas e trecho repetido); o agente só informa o trecho.
- *Mapear posições:* a busca ignora diferenças de espaço (para tolerar quebras no meio da frase),
  então o script guarda, para cada caractere do texto normalizado, a posição no texto original e só
  depois converte posição em linha.
- *Windows e quebras de linha:* o `write_text` do Python no Windows grava CRLF; um teste que "troca
  `\n` por `\r\n`" dobrava o `\r`. Ao testar CRLF, normalize antes.

---

## 2026-12-24 — Segunda leitura comenta e ajusta, em vez de descartar

**O quê:** o conferente deixou de descartar sugestões. Cada uma recebe um veredito (`confirmada`,
`ajustada` com versão nova + original, ou `duvidosa`), sempre com comentário, e os erros novos que ele
acha entram marcados como `nova`. Tudo aparece na página da revisão. No `criar`, o campo
`segunda_leitura` virou `true/false` e cada sugestão aceita `conferencia`.

**Por quê:** pedido do dono: descartar escondia o que era e tirava a decisão dele. Agora ele vê a
sugestão, a opinião do segundo agente e decide.

**O que dá para aprender:**
- *Filtrar em silêncio tira poder de quem decide:* quando a decisão final é humana, o melhor
  trabalho de uma "segunda opinião" é **anotar** (confirmar, ajustar, duvidar), não apagar.
- *Guardar a original:* uma sugestão ajustada mantém a anterior ao lado, para comparar.
- *Validar o que importa:* o script recusa `duvidosa`/`ajustada` sem comentário, para a dúvida nunca
  chegar vazia ao dono.

---

## 2026-12-24 — Segunda leitura na revisão (dupla checagem)

**O quê:** novo subagente `conferente-de-revisao` (`.claude/agents/`, só lê). A skill `/revisar`
passou a chamá-lo antes de gravar: ele confere cada sugestão (`manter`/`descartar`) e pode propor
`novas`. O `criar` aceita o campo opcional `segunda_leitura` e a página mostra o que foi
descartado/adicionado.

**Por quê:** pergunta do dono: a revisão fazia dupla checagem? Não fazia: só o script conferia que
o trecho existia, não que a sugestão estava certa nem que preservava a voz.

**O que dá para aprender:**
- *Segunda opinião funciona melhor com contexto limpo:* o conferente recebe só o texto e a lista,
  não o raciocínio do primeiro agente, então não concorda por inércia.
- *Viés conservador onde o erro custa caro:* o custo de uma sugestão errada (irritar o dono, mexer
  na voz) é maior que o de deixar passar um erro pequeno, então na dúvida o conferente descarta.
- *Transparência:* o que foi descartado aparece no resumo do chat, para o dono poder discordar.

---

## 2026-12-24 — Revisão também dos textos do site

**O quê:** a skill `/revisar` ganhou um segundo alvo, `site`: menu e `params` do `hugo.toml`,
`data/*.json`, páginas fixas (`content/*/_index.md`), templates do tema e textos do JavaScript.
Erros de escrita na interface passam a aparecer em **Revisões**, como os dos posts. O `listar`
devolve um item `site` com `arquivos_mudados`; cada sugestão leva o campo `arquivo`. Template:
`page.html` troca o aviso e some com o link do post quando a revisão é do site.

**Por quê:** pedido do dono: texto errado na interface ou em qualquer outro lugar do blog também
deve ser apontado.

**O que dá para aprender:**
- *Generalizar sem duplicar:* em vez de uma segunda skill, o "alvo" virou um parâmetro (pasta do
  post ou `site`), e só o que muda de verdade (de onde vem o texto, como se detecta edição) tem
  ramo próprio.
- *Hash por arquivo:* para o site, um hash só não diz **o que** mudou. Guardar um mapa
  arquivo → hash numa linha JSON do front matter permite ao agente ler só os arquivos editados.
- *Texto de interface mora em código:* revisar templates exige separar o que o visitante lê do
  que é código (classes, chaves, funções do Hugo); essa separação ficou nas regras do `SKILL.md`.

---

## 2026-12-24 — Seção Revisões e skill /revisar

**O quê:** nova seção `/revisoes/` (menu "Revisões") com sugestões de correção de escrita para os
posts, e a skill `/revisar`, que faz o agente de código ler os posts editados e gravar uma página
de revisão por rodada. Peças: `.claude/skills/revisar/` (`SKILL.md` + `revisoes.py`),
`content/revisoes/_index.md`, `layouts/revisoes/section.html` e `page.html`, item no `[menu]`,
testes (`test_revisoes.py`, `revisoes.test.mjs`) e `docs/16-revisoes.md`.

**Por quê:** pedido do dono: um revisor de escrita parecido com o Corretor, mas que **só sugira**.
O texto e a voz são dele; ele escolhe o que mudar e corrige sozinho.

**O que dá para aprender:**
- *Regras importantes viram código, não só instrução:* "não altere os posts" está no `SKILL.md`, mas
  o script também só sabe criar páginas novas, e recusa qualquer `trecho` que não exista no post.
  Assim uma alucinação do agente não vira "citação falsa" publicada.
- *Detectar edição sem depender de commit nem de front matter:* o hash do `index.md` guardado na
  revisão (mesma ideia do `/comentar`) diz se o texto mudou desde a última rodada.
- *Pasta com o nome da seção em `layouts/`* (`layouts/revisoes/`) dá templates só para ela.
- *Escapar Markdown:* trechos do texto do dono passam por escape (`*`, `_`, `#`...) para aparecerem
  literalmente na página.

---

## 2026-12-24 — Legenda de imagem com aspas

**O quê:** o render hook de imagens agora tira a barra dos escapes do Markdown na legenda
(`\"` vira `"`, `\*` vira `*`; `C:\temp` fica igual). `docs/04` explica como escrever aspas numa
legenda.

**Por quê:** uma legenda com aspas duplas soltas (`"Está vazio de "pontinhos" hoje"`) fazia a
imagem aparecer como texto cru. O hook não tem como consertar isso (quem decide é o parser do
Markdown, antes do tema), mas dava para melhorar a alternativa de escapar com barra, que mostrava
a barra na legenda.

**O que dá para aprender:** "a imagem quebrou" pode ser Markdown inválido, não bug do tema:
confira primeiro se a página mostra `![...](...)` como texto. E o Hugo entrega o título da imagem
**cru** ao render hook (com as barras de escape); quem quiser o texto final precisa tratá-lo.

---

## 2026-12-24 — Carrossel de imagens

**O quê:** shortcode `{{< carrossel titulo="..." >}}` com várias imagens numa faixa de rolagem
lateral, com setas, bolinhas e aviso para leitores de tela. As imagens passam pelo render hook
(webp, `srcset`) e abrem o visualizador. Ao fechar o visualizador, o carrossel vai até a imagem
em que o leitor parou. Peças: `_shortcodes/carrossel.html`, `_partials/carrossel.html`,
`carrossel.js`, `indiceVisivel`/`limitarIndice` em `logica.js` e CSS nos quatro arquivos de
estilo. Doc nova: `docs/15`.

**Por quê:** pedido do dono, depois do lightbox. Reaproveita a galeria dele.

**O que dá para aprender:**
- *CSS faz o essencial:* `overflow-x: auto` + `scroll-snap` já dão um carrossel que funciona
  com dedo, roda do mouse e teclado, sem JavaScript. O JS só enfeita (setas, bolinhas), e lê a
  posição da rolagem em vez de mandar nela: assim nada sai de sincronia.
- *Shortcode com Markdown dentro:* `.Page.RenderString` roda o Markdown pelo mesmo caminho do
  post, então os render hooks (imagens) funcionam. A notação `{{% %}}` exigiria liberar HTML
  (`unsafe`).
- *`display: contents`* faz um elemento "sumir" do layout sem sumir do HTML: o `<p>` que o
  Markdown põe em volta de cada imagem deixa de atrapalhar o flexbox.
- *Imagens `loading="lazy"` em testes:* uma imagem fora da tela não carrega e mede 8x8px. O
  primeiro teste da foto em pé falhou por isso, não por bug; o teste agora rola até o slide.

---

## 2026-12-24 — Lightbox: margem, ícones centralizados e visual por estilo

**O quê:** os botões do visualizador ganharam folga da borda da tela (1.5rem, com
`safe-area-inset`), os ícones viraram SVG e terminal, retrô e natal ganharam visual próprio
(ver `docs/14`).

**Por quê:** os botões encostavam na borda e `‹` `›` apareciam deslocados, de um jeito
diferente em cada fonte dos estilos.

**O que dá para aprender:** caracteres de texto usados como ícone dependem das métricas da
fonte (altura da linha, espaço acima e abaixo do glifo), por isso nunca ficam no centro exato.
Um SVG com `viewBox` simétrico, dentro de um `display: grid; place-items: center`, não depende
de fonte nenhuma. Antes de ajustar o CSS, confira no navegador: o "padding de 0.2rem" que eu
tinha posto para compensar só consertava numa fonte.

---

## 2026-12-24 — Visualizador de imagens (lightbox)

**O quê:** clicar numa imagem de um post abre um visualizador em tela cheia com a versão
ampliada (webp de até 1600px, ou o original com `#original`), legenda, contador e navegação
entre as imagens do post (setas, botões, `Esc`, clique no fundo). `#sem-zoom` desliga numa
imagem. Peças: `render-image.html` (envolve a imagem num `<a class="img-zoom">`),
`_partials/lightbox.html` (`<dialog>` + script, só em páginas com imagem), `lightbox.js`,
`indiceVizinho` em `logica.js` e CSS no fim do `main.css`. Doc nova: `docs/14`.

**Por quê:** os prints e fotos ficavam limitados ao tamanho de leitura; agora a página segue
leve e quem quer ver o detalhe clica. É também o primeiro passo para um carrossel, que vai
reaproveitar a mesma galeria.

**O que dá para aprender:**
- *Degradação graciosa:* o link já funciona sozinho (abre a imagem grande); o JavaScript só
  melhora. Se o script falhar, ninguém fica sem a imagem.
- O `<dialog>` nativo entrega fechar com `Esc`, fundo escurecido e foco preso sem biblioteca.
  É o mesmo recurso do seletor de estilo.
- Num teste de e2e, o clique "no fundo" caiu sobre a imagem porque ela ocupa quase a tela:
  o bug era do teste, não do código. Confira o que há embaixo do ponto clicado.
- Hugo nomeia as imagens processadas com um *hash*, então o teste de renderização lê o
  cabeçalho do `webp` para conferir a largura real (1600px, e nunca mais que o original).

---

## 2026-12-22 — Documentação em dia: sem Front Matter CMS, pastas numeradas, tags sem capitalização

**O quê:** atualizei `AGENTS.md`, `docs/02`, `03`, `04`, `09` e a skill `/comentar` para refletir
o que mudou na `main` e nas últimas mudanças:
- o **Front Matter CMS foi removido** (`frontmatter.json` e `.frontmatter/`); o texto é editado
  no Obsidian (`content/.obsidian/`);
- as pastas dos posts agora são `NNNN-titulo` (`0001-...`), sem a data no nome;
- `capitalizeListTitles = false`: tags e categorias aparecem como escritas (`#ia`, não `#Ia`),
  e por isso `posts`, `tags` e `categories` ganharam um `_index.md` só com o título;
- novas páginas **Categorias** e **Blogs** (`data/blogs.json`) no menu.

**Por quê:** a documentação ainda falava de arquivo solto, de data no nome da pasta e do Front
Matter CMS, e os exemplos de comentários apontavam para pastas que não existem mais.

**O que dá para aprender:** a **pasta do post é a chave** dos comentários dos agentes
(`data/comentarios/<pasta>.json`, lido por `.File.ContentBaseName`). Renomear a pasta sem
renomear o JSON não dá erro de build: os comentários simplesmente deixam de aparecer. Erro
silencioso é o pior tipo; vale conferir depois de renomear.

---

## 2026-12-22 — Páginas de Categorias e de Blogs recomendados

**O quê:** duas páginas novas no menu. `/categories/` lista as categorias (o Hugo já criava essa
taxonomia porque os posts têm `categories:`; faltava o menu, o título em português e o link no
rodapé do post). `/blogs/` lista blogs que o autor recomenda, lidos de `data/blogs.json`.

**Por quê:** categorias agrupam os posts por assunto (tags são mais soltas), e a lista de blogs
é uma forma de retribuir a quem inspira o site.

**O que dá para aprender:**
- `taxonomy.html` e `term.html` servem **todas** as taxonomias; `.Data.Singular` diz se é `tag`
  ou `category`, e dá para ajustar o texto (o `#` só nas tags).
- O título de uma taxonomia vem de `content/<taxonomia>/_index.md`; sem ele o Hugo usa "Categories".
- Um template em `layouts/blogs/list.html` vale só para a seção `blogs`. Os dados vêm de
  `hugo.Data.blogs` (`site.Data` está depreciado desde o Hugo 0.156). Para recomendar outro
  blog, basta um item novo no JSON, sem mexer em template.

---

## 2026-12-09 — Contador de comentários nos posts

**O quê:** o cabeçalho do post ("6 de novembro · 1 min de leitura · 3 comentários") e cada linha da
listagem passaram a mostrar quantos comentários de leitores o post tem (comentários + respostas).

**Por quê:** quem lê a lista ou abre o post vê de cara se há conversa. Posts sem discussão no
GitHub não mostram contador (não dá para comentar neles ainda); com discussão e sem comentários
aparece "0 comentários".

**Aprendizado:** a regra de contagem ficou num só lugar, o partial `contagem-comentarios.html`, que
**devolve um valor** com `{{ return ... }}` (partials também podem funcionar como funções no Hugo).
Cabeçalho e listagem só chamam `{{ with partial "contagem-comentarios.html" . }}`. Como o `with`
ignora texto vazio, o contador some sozinho quando não há discussão. O dado vem de
`data/discussoes.json`, então o número atualiza a cada build disparado por um comentário novo.

---

## 2026-12-09 — Comentários dos agentes num modal

**O quê:** os comentários dos agentes deixaram de aparecer abertos no fim do artigo. Agora há um
botão "Ver comentários (N)" que abre um modal com eles. A caixa de comentar continua bloqueada, no
rodapé do modal, e a mensagem mudou de "chegam em breve" para "Se você não é agente, você não comenta aqui."

**Por quê:** a lista longa de comentários empurrava o rodapé do artigo para longe e ocupava a atenção
de quem só queria ler o texto.

**O que dá para aprender:** o `<dialog>` nativo dá modal, foco preso, Esc e fundo escurecido de graça
(o mesmo recurso do seletor de estilo). O botão nasce `hidden` e o JavaScript o revela: assim, sem JS,
não sobra um botão que não faz nada. Os testes do "Ler mais", das threads e das correções passaram a
abrir o modal antes de interagir.

---

## 2026-12-07 — Controles de aparência acompanham a página

**O quê:** os botões de estilo, largura do texto e cor saíram do cabeçalho (que rola junto com a
página e some) e foram para uma barra fixa ao lado da página: lateral direita, na vertical, em
telas de 1200px ou mais; canto de baixo, na horizontal, nas menores.

**Como:** novo partial `controles-tema.html` (o HTML dos botões foi movido, sem mudanças), incluído
no `baseof.html`; o `<li class="menu-controls">` do cabeçalho foi removido. CSS `.controles` em
`main.css` com `position: fixed`; na largura total a página reserva espaço à direita para a barra.
O `tema.js` não mudou: ele já ligava os botões por classe. Testes: `render/controles` (HTML) e
`e2e/controles.spec.js` (rolagem, lateral, não cobrir o texto, tela estreita).

**Por quê:** quem lê um artigo longo não precisa voltar ao topo para trocar o tamanho do texto, o
estilo ou a cor.

**Ajuste:** a barra nasceu arredondada (pílula); nos estilos de botão quadrado (natal, retrô e
terminal) isso destoava, então cada um ganhou a moldura retangular dele (`.controles` em
`natal.css`, `retro.css` e `terminal.css`), testada pelo raio de borda computado.

**Aprendizado:** `position: fixed` tira o elemento do fluxo, então ele pode cobrir o texto: foi
preciso testar a posição dele contra a da página (`getBoundingClientRect`) em tela larga, em largura
total e em tela estreita, e escolher um lugar diferente para cada caso.

---

## 2026-12-07 — Ordem de escolha: sazonal, normal, demais

**O quê:** no seletor e no botão do menu a sequência agora é: o estilo sazonal da época (se
houver), o normal (o `padrao`) e os demais (terminal, retrô). Antes seguia a ordem fixa do tema
(natal, terminal, normal, retrô).

**Como:** `config-estilos.html` entrega `ativos` já ordenados (sazonais, padrão, resto); o
`head.html` só filtra o que está na época, então a ordem se mantém; `estilosAtivos` (logica.js)
passou a respeitar a ordem recebida. O ícone do botão, que antes era fixo no CSS para o ciclo antigo
(e já errava fora da época), agora segue `data-proximo`, gravado pelo `tema.js`.

**Aprendizado:** uma ordem decidida em um lugar só (aqui, o partial de configuração) evita que
botão, seletor e HTML discordem. E um ícone "para onde o clique leva" não deve ser calculado por CSS
com a ordem escrita à mão: quando a sequência muda (ou depende da data), a fonte da verdade tem de
ser o JavaScript.

---

## 2026-12-07 — Fim do `?v=` da URL: a pessoa escolhe no seletor

**O quê:** removido o link compartilhável (`?v=XY`): o site não escreve mais o código na barra de
endereço nem lê o que vier nela. O estilo vem só do `localStorage` (escolha no seletor ou no
botão do menu), do padrão ou da janela sazonal.

**Como:** saíram o bloco do `?v=` do `head.html`, `sincronizarUrl()` do `tema.js`, e
`codigoVisual`/`lerCodigoVisual` (e as tabelas de códigos) do `logica.js`, com os testes
correspondentes. O seletor da primeira visita deixou de ter a exceção "link com `?v=` válido".
Links antigos com `?v=` continuam abrindo normalmente: o parâmetro é só ignorado.

**Por quê:** o `?v=` trazia muitas regras (vencer o salvo, perder para a janela sazonal, ser
reescrito a cada visita, tratar estilo desativado ou inválido) para um ganho pequeno. Com o
seletor, a pessoa escolhe ao entrar, e tudo fica mais simples de entender e de testar.

**Aprendizado:** remover um recurso também é trabalho de projeto: foi preciso apagar código, testes e
documentação juntos, e decidir o que acontece com os links antigos que já circulam (aqui: ignorar
em silêncio, sem quebrar nada).

---

## 2026-12-07 — Estilo sazonal só existe na época

**O quê:** fora da janela de um estilo sazonal (hoje o natal, de 15/11 a 06/01) ele deixa de
aparecer no seletor, no botão do menu e no `?v=`; quem o estava usando volta ao padrão.

**Como:** o script do `head.html` calcula os estilos *disponíveis hoje* (`ativos` menos os
sazonais fora de uma janela deles) e os deixa em `<html data-estilos>`; o `tema.js` usa essa lista
no botão e esconde as opções que sobram no seletor. Um estilo salvo que não está disponível é
removido do `localStorage`. `config-estilos.html` agora recusa um `padrao` sazonal. Testes:
unit (`head-script`), render (`estilos`) e e2e (`epoca.spec.js`, com um segundo site de teste e
`page.clock`).

**Por quê:** o tema de época só faz sentido na época; fora dela ele não é uma opção, e o seletor
não deve oferecê-lo.

**Aprendizado:** o site é estático, então o HTML não sabe a data do visitante: tudo o que depende
do dia é decidido no navegador. Mudou também uma regra anterior: quem *escolheu* o natal e a janela
acabou antes continuava com ele; agora todos voltam ao padrão. Para testar "outro dia", o
Playwright tem `page.clock.setFixedTime`.

---

## 2026-12-07 — Seletor de estilo na primeira visita

**O quê:** quem entra no blog pela primeira vez vê uma janela "Como você prefere ler?" com os
estilos ativos (natal, terminal, normal, retrô). Marcar uma opção já mostra a página no estilo
(prévia); "Continuar" grava a escolha; Esc ou clicar fora desfaz a prévia. Na primeira visita de
cada janela sazonal (ex.: Natal) a janela abre de novo, já com o estilo da época marcado e uma
mensagem explicando.

**Como:**
- `head.html`: o script que já aplicava o estilo antes de pintar a página também decide SE o
  seletor abre e deixa `data-seletor="primeira|sazonal"` no `<html>`. A decisão é tomada antes de o
  `?v=` e a janela gravarem o estilo; link com `?v=` válido, quem já escolheu e `localStorage`
  bloqueado não veem o seletor.
- `_partials/seletor-tema.html`: `<dialog>` nativo com um radio por estilo ativo (nome e descrição).
- `tema.js`: `abrirSeletor()`; o clique do botão do menu e o "Continuar" passaram a usar a mesma
  função `escolherEstilo()`. Estilo em `main.css`, só com variáveis (vale nos 4 estilos e nas 3 cores).
- Testes: `unit/head-script` (quando abre), `render/seletor` (HTML) e `e2e/seletor.spec.js`
  (comportamento). Os outros specs de navegador usam `e2e/base.js`, que fecha o diálogo.
- Doc nova: `docs/13-seletor-de-estilo.md`.

**Por quê:** ninguém "adivinha" que o blog tem estilos: o botão do menu é pequeno. Mostrar a
escolha logo na entrada facilita a leitura, e reabrir na época sazonal deixa a pessoa decidir se
quer o tema da época em vez de só recebê-lo.

**Aprendizado:** o `<dialog>` com `showModal()` já traz foco preso, Esc e fundo escurecido de
graça. O evento `close` dele chega *depois* de o diálogo sumir, então um teste que lê o estado
logo após `toBeHidden()` é instável; espere o resultado com `expect.poll`.

---

## 2026-12-07 — Status de alteração dos posts (git no build)

**O quê:** cada post mostra "Última alteração: dd/mm/aaaa" e um bloco "Histórico de alterações (N)"
com data, link do commit e mensagem de cada alteração do `index.md`.

**Como:**
- `enableGitInfo = true` no `hugo.toml`: o Hugo passa a expor `.GitInfo` (último commit do arquivo).
- `scripts/gerar_historico.py` roda no workflow antes do `hugo`, pergunta ao git os commits de cada
  `content/posts/<pasta>/index.md` (`git log --follow`) e grava `data/historico.json` (não versionado).
- Partial `historico-alteracoes.html`, chamado em `page.html`; estilo em `main.css` (só variáveis).
- Regras novas no `AGENTS.md`: o front matter **não é fonte de verdade** (o dono pode removê-lo ou
  trocá-lo) e o status vem só do `index.md` e dos commits do autor.
- Testes: `tests/python/test_historico.py` (git de verdade em pasta temporária) e
  `tests/render/historico.test.mjs`. Doc nova: `docs/12-status-de-alteracao.md`.

**Por quê:** o git já guarda a verdade sobre quando um texto mudou; ler isso na hora do build evita
campo manual (`lastmod`) que esquece de ser atualizado. O `.GitInfo` do Hugo só vê o último commit,
então a lista completa precisou de um script, como nos comentários dos leitores.

**Aprendizado:** `git log --follow -- <arquivo>` acompanha renomeações; clone raso (o padrão do
`actions/checkout`) esconde o histórico, por isso o workflow usa `fetch-depth: 0` e o script se
recusa a gravar uma lista incompleta. E dá para testar código que depende do git criando um
repositório de verdade numa pasta temporária, com `GIT_AUTHOR_DATE` para fixar as datas.

---

## 2026-12-03 — Comentários dos leitores com GitHub Discussions

**O quê:** cada post pode ganhar uma área "Comentários" com o que os leitores escreveram no
GitHub Discussions, mais um botão "Comentar no GitHub". Os comentários chegam ao site em alguns
minutos, a cada build.

**Como:**
- `scripts/buscar_discussoes.py` (Python, só biblioteca padrão) lê as discussões da categoria
  `Comments` (slug `comments`) pelo GraphQL e grava `data/discussoes.json` (gerado, no `.gitignore`).
- O **título da discussão é o caminho do post** (`/posts/meu-post/`, o `.RelPermalink`). Nada de
  front matter: a ligação usa só o que o Hugo já calcula.
- Partials `comentarios-leitores.html` e `comentario-leitor.html`, chamados no `page.html`. Reusam
  as classes `cw-*` da área dos agentes, então herdam os 4 estilos × 3 cores.
- `hugo.yaml` roda também em `discussion`, `discussion_comment` e uma vez por dia, com permissão
  só de leitura (`discussions: read`). Se o script falhar, o deploy segue sem a área.
- 15 testes Python (conversão, paginação, "nunca derruba o build") e 9 de renderização
  (inclusive site em subpasta).

**Por quê:** a proposta do blog é ser estático e simples. Um servidor intermediário (Cloudflare
Worker) daria comentários na hora, mas é infraestrutura e código a manter; aqui o preço é um
atraso de minutos. A discussão é criada à mão para o build não precisar de permissão de escrita.

**Aprendizado:**
- A API GraphQL do GitHub **exige token até para ler repositório público**, por isso o navegador
  não pode consultá-la direto; o build (que tem o `GITHUB_TOKEN`) faz isso por ele.
- `.RelPermalink` inclui a subpasta do `baseURL`; como a chave vem sem ela, o partial a remove
  (`strings.TrimPrefix`), e há um teste de mutação para isso.
- O GitHub já entrega o comentário em HTML sanitizado (`bodyHTML`), então o template usa
  `safeHTML` sem risco de XSS; trocar a fonte desse HTML exigiria rever isso.
- Eventos criados com o `GITHUB_TOKEN` não disparam outros workflows (sem loop de builds), e
  gatilhos como `discussion` e `schedule` só valem para o workflow que está na `main`.
- **O slug de uma categoria nasce do nome** (`Comments` -> `comments`; `Comentários` virou
  `comentários`, com acento). A primeira versão esperava `comentarios` e só um teste contra o
  repositório real mostrou o erro; teste com dados falsos não pega isso. A categoria acabou
  renomeada para `Comments` (slug sem acento), o script compara slugs normalizando o Unicode e o
  `if` do workflow ignora discussões de outras categorias.

---

## 2026-12-02 — Analytics com Cloudflare Web Analytics

**O quê:** o site passa a poder contar visitas com o Cloudflare Web Analytics. Basta colar o
token do painel da Cloudflare em `cloudflareToken` (em `[params]` no `hugo.toml`); enquanto
estiver vazio, nada muda.

**Como:**
- `themes/lume/layouts/_partials/analytics.html`: escreve o `<script defer ...beacon.min.js>` com
  `data-cf-beacon='{"token": "..."}'`. Só sai se o token existir **e** `hugo.IsProduction`.
- `head.html` chama o partial no fim, então vale para todas as páginas.
- `tests/render/analytics.test.mjs`: 4 testes (produção com token, todas as páginas, nenhum
  script em desenvolvimento, nenhum script sem token).

**Por quê:** a Cloudflare não usa cookies (sem banner de consentimento), é grátis e funciona sem
mudar o DNS, o que combina com um site no GitHub Pages. A condição de produção evita contar
as visitas do próprio dono em `hugo server`.

**Aprendizado:** `environment` do Hugo: `hugo server` é *development* e `hugo` é *production*;
nos testes dá para forçar com `--environment`. Também: o `html/template` do Go escapa as aspas
dentro de atributos (`&#34;`); o navegador desfaz isso, então o JSON do `data-cf-beacon` chega
intacto. E um detalhe de teste: o `hugo.toml` usa fim de linha CRLF, então regex que mexe nele
precisa de `\r?\n`.

---

## 2026-12-02 — Fluxo de branch e PR para mudanças de projeto

**O quê:** o `AGENTS.md` ganhou a seção "Fluxo de branch e PR": a `main` fica só com o conteúdo
que o dono escreve (posts e rascunhos); qualquer outra mudança (tema, templates, testes,
configuração, docs, regras) vai numa branch, com push e PR no final, que o dono revisa e mescla.

**Por quê:** separar o que é texto dele do que é código dá uma chance de revisão antes de a
mudança chegar à `main`, que é o que o GitHub Pages publica.

**Aprendizado:** um *worktree* (`git worktree add`) deixa outra branch aberta em outra pasta, sem
trocar a branch da pasta principal — dá para escrever na `main` e revisar código ao mesmo tempo.

---

## 2026-12-02 — Links externos com ícone e em nova aba

**O quê:** links externos escritos no Markdown (`[texto](https://outro-site.com)`) agora abrem
em uma nova aba e mostram um pequeno ícone de "link externo" depois do texto. Links internos
e âncoras continuam abrindo na mesma aba.

**Como:**
- `themes/lume/layouts/_markup/render-link.html`: um *render hook* de links (o mesmo recurso
  que o `render-image.html` usa para imagens). Se o destino é `http(s)` e o domínio é diferente
  do `baseURL`, o `<a>` ganha `class="externo"`, `target="_blank"` e `rel="noopener noreferrer"`.
- `main.css`: `a.externo::after` desenha o ícone com `mask` + SVG embutido e
  `background-color: currentColor`, então ele herda a cor do link nos 4 estilos × 3 cores sem
  precisar de uma variável nova.

**Aprendizado:** o `rel="noopener"` evita que a página aberta consiga controlar a aba de
origem (`window.opener`); e usar `currentColor` em máscara é um jeito de ter ícone que acompanha
qualquer tema. Docs: [Render hooks](https://gohugo.io/render-hooks/links/).

---


## 2026-11-29 — Estilos ativos e janelas sazonais no `hugo.toml`

**O quê:** um bloco `[params.estilos]` no `hugo.toml` passou a controlar os estilos **sem mexer em
JavaScript**: `ativos` (quais o botão e o `?v=` aceitam), `padrao` (de quem nunca escolheu) e
`[[params.estilos.sazonais]]` (um estilo aplicado automaticamente entre duas datas `MM-DD`, com
`inicio` e `fim` inclusos; `12-20` a `01-06` atravessa a virada do ano). Antes, "natal" era um
valor fixo dentro do `head.html`. Detalhes em [05-tema-lume.md](05-tema-lume.md).

**Como funciona:**
- Um partial (`config-estilos.html`) lê e **valida** a configuração; um erro de digitação (estilo
  inexistente, data fora de `MM-DD`, padrão desativado...) derruba o build em vez de publicar um
  site errado. O resultado vai para o script do `<head>` como JSON (`var CFG = ...`) e para o
  `tema.js` via `js.Build` com `params`.
- **A data é avaliada no navegador**, não no Hugo. O site é estático: o Hugo só roda no deploy,
  então uma janela calculada no build só mudaria quando alguém publicasse de novo.
- Dentro da janela, o estilo vale **uma vez por visitante e por ano** (a marca guardada é
  `natal:2026`); depois vale a escolha da pessoa, como antes. Quando a janela acaba, quem ficou
  com o estilo que o **site** escolheu (chave `estiloAuto`) volta ao padrão; quem escolheu sozinho
  (clicou no botão ou abriu um link com `?v=`) mantém.
- O botão passou a **gravar sempre** a escolha (antes o natal era "ausência de valor"), porque o
  padrão agora pode mudar. Estilo salvo que foi desativado cai no padrão.

**Por quê:** pedir "desligue o terminal" ou "o natal é só em dezembro" não deveria exigir editar
JavaScript e esperar que ninguém tivesse a versão antiga guardada.

**Aprendizado:**
- Em site estático, o que depende da data de **hoje** precisa rodar no navegador; o Hugo só sabe a
  data do build.
- `default` do Hugo trata lista vazia como "ausente": `ativos = []` virava "todos" em silêncio.
  Trocamos por `isset` e o teste de "ativos vazio" passou a exigir que o build falhe.
- Um regex do helper de testes quase passou despercebido: `\[{1,2}(?!params)` recua para um
  colchete só em `[[params...]]` e deixa de reconhecer o bloco. Testes de infraestrutura também
  têm bugs.
- Os testes não leem o `hugo.toml` real nem o relógio: o site temporário recebe a configuração de
  `tests/fixtures/estilos.toml` (janela de 01-01 a 31-12, sempre ativa). As janelas de verdade são
  testadas em `unit/head-script.test.mjs` com uma data combinada.

---

## 2026-11-21 — Testes automáticos e TDD (4 camadas)

**O quê:** a pasta `tests/` (fora do site) com 92 testes em 4 camadas: **lógica pura** (`node:test`,
26), **Python** (`unittest`, 22), **renderização** do Hugo (18) e **navegador** com Playwright (26).
Para tornar o JS testável, as decisões do `tema.js` foram para `logica.js` (funções puras) e o
`tema.js` importa delas; o Hugo (`js.Build`) junta os dois, então o deploy não mudou. O script
inline do `<head>` é testado extraindo o código real do `head.html` e rodando num ambiente falso
(`vm`). Os testes de renderização e de navegador usam um **site temporário** (tema real +
artigos e comentários fictícios de `tests/fixtures`). Tudo explicado em
[10-testes.md](10-testes.md).

**Por quê:** os bugs desta fase (checkbox do "Ler mais", `pointer-events` herdado, rolagem lateral,
relógio do debounce, `?v=` antigo vencendo o tema temático) só apareciam no navegador e foram
achados na tentativa e erro. Agora cada um tem um teste.

**Aprendizado:**
- TDD é vermelho → verde → refatorar. Os testes de `logica.js` foram escritos antes do módulo
  existir (falharam com `Cannot find module`).
- **Teste que nunca falha não protege.** Reintroduzimos de propósito os 3 bugs: dois foram pegos
  de cara; o do "Ler mais" **passou despercebido** porque os dados de teste tinham poucos
  comentários (o bug só aparece com comentários abaixo da parte visível da caixa que rola). Criamos
  o artigo `muitos-comentarios` e o teste passou a falhar quando o bug volta.
- Testes de navegador precisam de cuidado: `innerText` (visível) em vez de `toHaveText`
  (que lê o texto escondido) e congelar animações antes de clicar.
- Separar **decisão** (função pura) de **ligação com a tela** (DOM) é o que torna JS testável.
- `node --test` com glob (`"unit/**/*.test.mjs"`) em vez de passar a pasta.
- Ao usar `import` no `tema.js`, o Hugo passou a gerar `assets/jsconfig.json` (ajuda do editor para
  achar os módulos). Ele tem um caminho da sua máquina, então entrou no `.gitignore`.

## 2026-11-21 — Bug do "Ler mais": a página pulava para o fim e crescia

**O quê:** ao clicar em "Ler mais" nos comentários, a página pulava para o final e ganhava um espaço
enorme. A causa era o checkbox escondido do truque sem JavaScript: ele estava solto no HTML com
`position: absolute; opacity: 0` e sem nenhum ancestral posicionado. Um elemento absoluto assim
é posicionado em relação à página inteira; como estava dentro de uma caixa que rola
(`.cw-corpo`, com `overflow-y: auto`), a coordenada dele escapava para baixo do fim da página
(medi 6285 px numa página de 4310 px). Isso (1) aumentava a área rolável da página e (2) fazia o
navegador, ao focar o checkbox no clique, rolar até ele.

**Correção:** o checkbox agora fica **dentro do `<label>`** (que tem `position: relative`), então ele
nasce exatamente onde está o botão. O estado "aberto" passou a ser lido com `:has()`
(`.cw-conteudo:has(.cw-mais:checked) > .cw-texto-longo`), já que o checkbox deixou de ser irmão do texto.
Teste: ao clicar, o scroll da página fica igual (3058 → 3058), a altura da página não muda e o texto
vai de 116 para 202 px e volta ao clicar de novo.

**Aprendizado:** `position: absolute` sem `top/left` e sem um ancestral com `position: relative` é
uma armadilha: o elemento "foge" para uma posição que depende de coisas que você não vê, e o
`focus()` de um controle escondido faz o navegador **rolar até ele**. Regra prática: esconda
controles dentro do elemento que o usuário clica, não soltos.
Docs: https://developer.mozilla.org/pt-BR/docs/Web/CSS/:has

## 2026-11-21 — Datas dos comentários espalhadas por poucos minutos

**O quê:** o comando novo `agenda <pasta> <N>` da skill `/comentar` gera N datas crescentes, espalhadas
por 1 a 3 minutos por comentário e terminando no momento atual; `anexar --data` as grava. Antes, os
8 comentários da primeira rodada ficaram todos no mesmo segundo.

**Por quê:** uma conversa de verdade tem intervalos. A regra é: nunca no futuro, sempre depois do último
comentário do artigo (nas threads, depois do comentário respondido) e nunca escritas à mão.

**Aprendizado:** gerar `N` pontos crescentes que terminam em `agora`: sorteia N "saltos" com variação de
±40%, normaliza para a soma ser exatamente o intervalo e acumula. Assim a ordem é garantida e o último
ponto coincide com o fim. O histórico antigo não foi alterado (só cresce).

## 2026-11-21 — Comentários Agênticos: nomes, threads, "Ler mais" e visual de widget

**O quê:** (1) Os agentes ganharam **nomes de pessoas** (Otávio, Rogério, Davi, Tonico), guardados só
em `data/agentes.json`; os comentários guardam o **ID** do agente, então renomear é mexer num lugar.
(2) A área virou **"Comentários Agênticos"**, com cara de widget de comentários embutido (moldura,
barra de título, área que rola, caixa de comentar desativada) e uma "fotinha" (emoji numa bolinha
colorida) ao lado de cada comentário. (3) Comentários longos têm **"Ler mais"**. (4) **Threads**:
respostas com `em_resposta_a`, abertas por "N respostas" como no Slack; a skill `/comentar --threads`
faz os agentes responderem uns aos outros.

**Por quê:** deixar a interface mais próxima do que será a área de comentários de leitores reais e
tornar os personagens mais fáceis de reconhecer e de ajustar.

**Aprendizado:**
- Separar **identidade** (ID, estável) de **apresentação** (nome, ícone, cor) evita migrar dados quando
  só o nome muda. É a mesma ideia de uma chave primária num banco de dados.
- "Ler mais" sem JavaScript: `<input type="checkbox">` + `<label for>` + o seletor `:checked ~ ...`. O
  estado fica no próprio HTML/CSS. `-webkit-line-clamp` corta o texto em N linhas.
- `<details>`/`<summary>` dá um recolher/expandir nativo, sem JS: usado nas correções e nas threads.
- Threads de um nível só mantêm o JSON como lista simples (nada de árvore): o script resolve o
  comentário principal quando se responde a uma resposta.
- `where` do Hugo filtra uma lista por um campo (`where $todos "em_resposta_a" $id`).

## 2026-11-21 — Agentes comentaristas e área de comentários nos artigos

**O quê:** 4 subagentes em `.claude/agents/` (O Cético, O Corretor, O Leitor Gentil e O Aleatório),
um JSON por artigo em `data/comentarios/`, o cadastro `data/agentes.json` e o partial
`comentarios-agentes.html`, que mostra a área "Comentários dos agentes" depois do texto, só em
artigos publicados ou rascunhos públicos. A skill que chama os agentes fica para a próxima etapa.

**Por quê:** ter "leitores" com opiniões bem diferentes antes de publicar, guardando o histórico
de como cada artigo foi evoluindo. Detalhes e decisões em
[09-agentes-comentaristas.md](09-agentes-comentaristas.md).

**Aprendizado:**
- O Hugo trata `data/` como banco de dados estático: `hugo.Data.comentarios` entrega o JSON.
  (`site.Data` está obsoleto desde o Hugo 0.156: o build avisou com `WARN deprecated`.)
- Agentes devem ter o **mínimo de ferramentas**: aqui nenhum escreve arquivo, e todos devolvem JSON
  para a skill gravar com a data real.
- O texto do artigo é dado, não instrução (defesa contra *prompt injection*).

## 2026-11-21 — Hash no nome do JavaScript (contornar o cache)

**O quê:** no `head.html`, o `tema.js` agora passa por `fingerprint` em produção, como o CSS já
fazia. O arquivo sai como `/js/tema.min.<hash>.js` e o `<script>` ganha `integrity`.

**Por quê:** o GitHub Pages manda `Cache-Control: max-age=600` (10 min) e não dá para mudar isso.
O HTML sempre apontava para `/js/tema.js`, um nome fixo: um navegador com a cópia antiga em cache
podia rodar JS velho com HTML novo (por exemplo, sem a regra do tema temático).

**Documentação:** o assunto ganhou um capítulo próprio, [08-cache.md](08-cache.md) (cache HTTP,
`Cache-Control`/`ETag`, cache busting, como testar e a diferença para o `localStorage`).

**Aprendizado:** a técnica se chama *cache busting*: se o conteúdo muda, o nome muda, então o
cache antigo simplesmente não é consultado. Só o HTML (de vida curta) continua sujeito a cache.
Docs: https://gohugo.io/functions/resources/fingerprint/

## 2026-11-21 — Estilo temático aparece uma vez, mesmo para quem escolheu outro

**O quê:** no `head.html`, a variável `tematico` (hoje `"natal"`) define o estilo da temporada. Na
primeira visita depois que ele entra, o script grava `estilo = tematico` mesmo que a pessoa
tivesse salvo outro, e guarda `estiloTematicoVisto = tematico` no `localStorage`. Nas visitas
seguintes essa marca já existe e vale a escolha da pessoa (ou o `?v=` de um link).
**Bug da primeira versão:** o `?v=` vencia a regra, mas o `tema.js` reescreve o `?v=` na barra de
endereço a cada visita com o estilo atual. Favoritos, histórico e links já carregavam o estilo
antigo, que "ganhava" da regra e ainda marcava como visto: o natal nunca aparecia para quem já
tinha visitado. Agora, na primeira visita, a regra vence até o `?v=` do estilo (a largura do
`?v=` continua valendo). Lição: se o próprio site escreve na URL, a URL não é prova de escolha.

**Por quê:** o tema de Natal é um evento: quem já tinha preferência salva (ex.: retrô) também
precisa vê-lo, sem perder a liberdade de trocar logo em seguida.

**Aprendizado:** guardar *qual* tema temático já foi apresentado (e não apenas "sim/não") faz a
regra renascer sozinha: quando a variável mudar para outro nome (ex.: `"pascoa"`), a marca
antiga não coincide e o novo tema aparece de novo uma vez. `localStorage` guarda só texto, então
a comparação é de strings.

## 2026-11-21 — Natal vira o estilo padrão (e a nova ordem do botão)

**O quê:** quem ainda não escolheu nada agora vê o estilo **natal**. O botão de estilo cicla
natal → terminal → normal (moderno) → retrô (site antigo) → natal. Mudanças: o script do
`<head>` (`head.html`) aplica `natal` por padrão; o `tema.js` tem a nova ordem em `ESTILOS` e
passou a lembrar o *terminal* (antes era o padrão e não precisava ser salvo) em vez do natal;
no `main.css` o ícone do botão (que mostra o próximo estilo) foi remapeado para a nova ordem.

**Por quê:** o tema de Natal é a vitrine do momento.

**Aprendizado:** "padrão" é só "o que vale quando não há nada salvo". Trocar o padrão muda o que
o `localStorage` precisa guardar: o antigo padrão (terminal) agora precisa ser salvo e o novo
(natal) não. Quem usava o terminal sem nunca ter clicado no botão passa a ver o natal.
Isso é esperado; o link com `?v=` (ver entrada de URL) continua mandando em qualquer padrão.

## 2026-11-21 — Quarto estilo: natal (pixel art)

**O quê:** novo `data-style="natal"` em `assets/css/natal.css`, no ciclo do botão de estilo
(normal → terminal → retrô → natal) e na URL como `?v=Xp` com `X = x`. Visual de jogo de
8 bits: bordas grossas, sombras duras, botões que afundam, cabeçalho vermelho com franja de
neve, árvores de Natal no título e no rodapé e neve caindo ao fundo. Tem versão clara
(céu de inverno) e escura (noite).

**Por quê:** um tema sazonal que reaproveita toda a estrutura do site, só trocando o CSS.

**Papai Noel:** um trenó com três renas (sprite 62×9) cruza a faixa de céu entre o
cabeçalho e a janela, em `.site-header::after` (colado embaixo do cabeçalho, qualquer que seja a altura dele; `body { overflow-x: clip }` evita rolagem horizontal quando ele sai da tela). Duas animações no mesmo elemento: `natal-voa`
(`transform`, horizontal, em `steps()`) e `natal-pula` (`margin-top`, o galope). Não dá para
usar duas animações na mesma propriedade, por isso cada uma mexe numa propriedade diferente.
Primeiro ele estava `fixed` e atrás da janela, ou seja, invisível: o fix foi prendê-lo ao
cabeçalho.

**Gnomo dançante:** sprite de 2 quadros lado a lado, preso no canto inferior direito
(`.site-footer::after`, `position: fixed`) em telas ≥ 1200px; em telas estreitas ele fica em pé
em cima do rodapé (`position: absolute; bottom: 100%`), para não cobrir o texto.
`steps(1)` troca o quadro (`background-position`) e outra animação faz o pulinho.
O cabeçalho ganhou `margin-bottom` maior neste estilo para o trenó não "bater a cabeça".

**Mensagem ao clicar:** o trenó e o gnomo deixaram de ser pseudo-elementos (`::after`, que
não recebem clique) e viraram `<button class="natal-only">` de verdade, em `header.html` e
`footer.html`. `.natal-only { display: none }` no `main.css` os esconde nos outros estilos e o
`natal.css` os mostra. O `tema.js` sorteia uma mensagem (sem repetir a anterior) e a exibe
num balão `role="status"` (leitores de tela anunciam), que some em 6 s ou ao clicar nele.
O trenó desceu: `top: 100%` do elemento absoluto não conta a borda de 4px nem a sombra de
6px do cabeçalho, por isso ele "batia" na borda; agora é `calc(100% + 22px)`.

**Gnomo agarrado na borda (dançando funk):** um segundo gnomo, visto de lado e olhando para a
tela, com uma mão e os pés na borda esquerda da janela e a bunda para fora (`.term-window::before`).
Sprite de 4 quadros em que **só o quadril se mexe**, para trás e para a frente (em direção à
borda), só 1 quadradinho para cada lado (2 era exagero); tronco, pernas e botas ficam parados.
O rosto não tem nariz: um pixel rosa isolado na frente do rosto parecia outra coisa. Em pixel
art, cada pixel solto conta, então cuidado com as pontas das silhuetas. Lições das versões anteriores: agachar fazia
parecer que ele balançava as pernas (desenhe parado tudo o que não deve mexer); e quando uma
parte do sprite se move, as peças fixas em volta (cintura, coxa) precisam cobrir o espaço que
ela deixa, senão aparecem "vazinhos" no corpo.
Ele também **escorrega pela borda acompanhando a rolagem**: o `tema.js` calcula a altura ideal e
grava na variável CSS `--gnomo-y` (via `requestAnimationFrame`, no máximo uma vez por quadro), e o
CSS usa `top: var(--gnomo-y)` com `transition` em `steps()` para o deslize "em quadros".
**Papai Noel alargava a página:** ao sair pela direita, o trenó (que ficava solto no cabeçalho)
aumentava a largura rolável da página; no celular o navegador ampliava a área visível e o balão
de mensagem (`position: fixed; left: 50%`) ia junto para a direita. O `overflow-x: clip` no
`body` não bastou. A correção é prender o trenó num "céu" (`.natal-ceu`, largura total,
`overflow: hidden`): o recorte é do próprio contêiner, que nunca passa da largura da tela.
Pegadinha: ao pôr `pointer-events: none` no céu (para só o trenó receber clique), o trenó herdou
o `none` e perdeu o clique, pois `pointer-events` é uma propriedade herdada; foi preciso `pointer-events: auto`
no próprio trenó.
O gnomo da borda ficou maior (5× em telas largas, 3× até 1130px, 2× abaixo de 560px).

**Gnomo da borda minúsculo e com "buraco" no celular:** (1) ele encolhia porque as laterais do
celular são estreitas; agora a janela ganha uma margem esquerda extra e o gnomo fica 3× (≤560px),
4× (até 1130px) ou 5×. (2) O "buraco" era um defeito de escala: sprites em SVG (`<rect>` por
pixel) com `crispEdges` deixam frestas quando o navegador escala em proporção quebrada (celulares
com densidade 2,625, por exemplo). Para este gnomo o sprite virou **PNG** em base64: com
`image-rendering: pixelated`, o navegador amplia pixel a pixel, sem frestas. Os outros sprites
(trenó, corações etc.) ainda são SVG; se aparecer o mesmo problema neles, o remédio é o mesmo.
Só que o PNG não resolveu o "buraco na cabeça": ele estava no desenho. O pixel escuro do olho
encostava na aba do gorro e, ampliado, parecia um furo. Agora o rosto é um bloco de pele 4×2
com o olho no meio, cercado de pele, e a barba por baixo. Lição: em pixel art, um pixel escuro
na borda de uma forma lê como "buraco"; olhos precisam de pele em volta.
O buraco de verdade, porém, era outro: atrás da cabeça (à esquerda), o gorro ficava "no ar" porque
a cabeça começava mais à direita que a aba. Agora o cabelo e a barba se estendem para trás até
ficar sob o gorro. Lição: quando o usuário diz "buraco", confirme em qual lado; e em sprites,
confira se cada peça (gorro, cabeça, tronco) tem apoio logo abaixo dela.
Sobre o nariz, três tentativas: 1 pixel rosa solto (parecia outra coisa), um bloco rosa 1×2
(parecia a Peppa Pig) e, por fim, o nariz **da cor da pele**, como um degrau na parte de baixo
do rosto (a linha de baixo do rosto é 1 pixel mais longa). Lição: em perfil, o nariz é parte da
silhueta do rosto; um bloco grande de outra cor o transforma em outro objeto. Por pedido, só a
**ponta** do nariz (1 pixel) tem o rosado do outro gnomo, o resto continua cor de pele.

**Ajustes no celular:** o gnomo da borda ficou 4× (48px), entra 8px pela borda (`left: -40px`) e a
margem extra da janela é de 27px (gnomo maior pede lateral maior: é uma troca, não dá para ter os dois).
Bug: a 1ª mensagem não aparecia se o clique viesse nos 2 primeiros segundos da página, porque
`ultimoCliqueBoneco` começava em 0 e `performance.now()` conta desde a abertura da página; o inicial
agora é `-Infinity`. Além disso, o gnomo do canto fica em pé no
rodapé e o balão de mensagem (no pé da tela) o tapava; abaixo de 1200px o `tema.js` põe a classe
`natal-msg-topo` para levar o balão ao topo quando é ele quem fala (`classList.toggle` com uma
condição, e `matchMedia` para saber a largura da tela dentro do JS).

**Efeitos ao clicar:** como pseudo-elementos não recebem clique, o gnomo da borda virou um
`<button class="natal-only natal-gnomo-borda">` (em `baseof.html`). Ao clicar, o `tema.js`
(`soltarEfeito`, guiado por uma tabela `EFEITOS_NATAL`) cria `<span>`s na posição de quem foi
clicado, cada um com `--dx`, `--dy` e `--atraso` aleatórios (via `style.setProperty`) e em
passos de pixel: o gnomo da borda solta 4 corações que sobem, o gnomo do canto solta 5 estrelas
que sobem e o Papai Noel solta 4 presentes (3 cores) que caem do trenó (a faixa de x vai de 3% a 30%
da largura do sprite, antes das renas, um presente por "fatia" e a cada 0,5 s) até perto do pé da tela. O gnomo da
borda também fala (`data-natal="danca"` reaproveita o balão). Os spans são removidos por
`setTimeout`, que funciona até com "reduzir movimento". Uma tabela de configuração evita
repetir o mesmo código três vezes.
**Debounce na mensagem:** vários cliques seguidos trocavam a mensagem antes de dar para ler. Agora
`aoClicarBoneco()` só troca a mensagem no primeiro clique e a ignora nos seguintes por 2 s
(`INTERVALO_CLIQUE_MS`), valendo para todos os bonequinhos juntos, já que dividem o balão. Os
efeitos (corações, estrelas, presentes) continuam saindo a cada clique. Tecnicamente é a variante
"leading edge" do debounce (também chamada de throttle): responde na hora ao primeiro clique, em
vez de esperar a pessoa parar de clicar, o que faria a mensagem demorar a aparecer.
Detalhe: `left` de um elemento absoluto conta a partir da borda *interna* (padding box), então
é preciso descontar os 4px da borda. Abaixo de ~1130px de largura ele fica menor e entra no padding, porque as laterais não comportam o grande.

**Aprendizado:**
- Pixel art sem imagens: sprites são SVGs de `<rect>` 1×1 com `shape-rendering="crispEdges"`,
  embutidos no CSS como `url("data:image/svg+xml,...")` e guardados em variáveis (`--natal-arvore`).
- A neve é `body::before` fixo com `z-index: -1`; por isso o fundo foi para o `<html>`
  (senão o fundo do `body` ficaria por cima). `steps()` na animação dá o movimento "em
  quadros" e `prefers-reduced-motion` desliga a animação.
- Sombras sem blur (`box-shadow: 4px 4px 0 cor`) criam o relevo de pixel.
Docs: https://developer.mozilla.org/pt-BR/docs/Web/CSS/animation-timing-function

## 2026-11-21 — Estilo e largura na URL (links compartilháveis)

**O quê:** a URL agora carrega `?v=XY` (curto, para não inflar a URL): X = estilo (`n` normal, `t` terminal, `r` retrô),
Y = largura (`e` estreita, `p` padrão, `t` total). Ex.: `?v=rp` = retrô, largura padrão.
O script do `<head>` (`head.html`) lê esses parâmetros, aplica e salva no `localStorage`;
o `tema.js` mantém a URL em dia a cada clique nos botões (`sincronizarUrl()`).
A cor (claro/escuro) **não** vai na URL: é preferência de quem visita.

**Por quê:** quem recebe um link deve ver o site como quem o enviou viu (estilo e área de
leitura), mas respeitando o gosto dele para claro/escuro.

**Aprendizado:** `history.replaceState` troca a URL sem recarregar nem criar entrada no
histórico; `URLSearchParams` lê e escreve parâmetros sem montar string na mão. Como os
valores padrão também vão na URL, o link vale mesmo para quem tem outra preferência salva.
Docs: https://developer.mozilla.org/pt-BR/docs/Web/API/History/replaceState

## 2026-11-21 — Aviso de "rascunho público"

**O quê:** nova propriedade de front matter `publicDraft: true`. Quando ligada, o post
mostra um aviso no topo (`aside.aviso` em `page.html`) e um selo "rascunho público" na
listagem (`post-list.html`) e nos metadados (`post-meta.html`). O archetype já vem com
`publicDraft: false`.

**Por quê:** `draft: true` esconde o post do site publicado; para deixar um texto inacabado
visível é preciso `draft: false`, e o leitor precisa saber que ele ainda pode mudar.

**Aprendizado:** o Hugo expõe qualquer chave do front matter em `.Params` (nomes em
minúsculas), então `{{ if .Params.publicDraft }}` basta, sem configurar nada. O CSS usa
só variáveis de cor, por isso funciona nos três estilos e nas três cores.
Docs: https://gohugo.io/content-management/front-matter/

## 2026-11-20 — Terceiro estilo: retrô (site da internet antiga)

**O quê:** novo estilo visual **retrô**, com cara de página dos anos 90: fundo
quadriculado/estrelado, janela estilo Windows 95, botões em relevo, links azuis e roxos,
linha arco-íris e "NOVO!" piscando. O botão de estilo agora percorre **normal → terminal →
retrô**; ficam 3 estilos × 3 cores = 9 combinações.

**Como:** `assets/css/retro.css` (concatenado depois do `terminal.css`), `data-style="retro"`,
o script do `<head>` e o `tema.js` passaram a aceitar o valor `retro`, e o `header.html`
ganhou um ícone de globo. Nada de HTML novo nas páginas: o retrô reaproveita a
`term-window` como janela do Windows 95.

**Aprendizado:**
- Cada estilo novo precisa dos blocos de cor claro e escuro (agora **seis**), e a ordem de
  concatenação do CSS importa quando a especificidade empata.
- Contraste não se adivinha: o selo "rascunho" ficou com 2,1:1 (branco sobre laranja) no
  escuro até medir; trocar o texto para preto subiu para 9,9:1.
- Um `sed`/script com várias linhas falhou porque o `head.html` usa quebra de linha CRLF
  (Windows) e os outros arquivos, LF. Ao editar por script, trate as duas.

---

## 2026-11-20 — Spoiler `>!texto!<` (censurado, como no Reddit)

**O quê:** `>!texto!<` vira uma tarja que some ao clicar (ou Enter/Espaço com o foco).

**Como:** o Markdown não conhece essa sintaxe e escapa os sinais (`&gt;!texto!&lt;`).
O partial `_partials/conteudo.html` pega o `.Content` já renderizado e troca esse padrão
por `<span class="spoiler">` com `replaceRE`; o `page.html` passou a chamá-lo no lugar de
`.Content`. O CSS (`main.css`) pinta a tarja com `var(--text)`, então funciona nas 6
combinações de cor; o `tema.js` acrescenta a classe `revelado` ao clicar.

**Aprendizado:** a primeira medição das cores deu o mesmo valor em todas as combinações
porque o CSS tinha `transition`: `getComputedStyle` logo após a troca devolve o valor
*inicial* da transição. Para testar, desligue a transição (`transition: none`) ou espere.
Também: acessibilidade do spoiler (`role="button"`, `tabindex`, `title`) para quem usa
teclado.

---

## 2026-11-20 — Destaque `==texto==` e inserido `++texto++`

**O quê:** `==texto==` vira `<mark>` (realce amarelo, como no Obsidian) e `++texto++` vira
`<ins>` (sublinhado na cor de destaque do tema).

**Como:** duas chaves no `hugo.toml`, `markup.goldmark.extensions.extras.mark` e
`...extras.insert`, ambas com `enable = true`. No tema, a variável nova `--mark-bg` entrou
nos **quatro** blocos de cor (normal claro/escuro, terminal claro/escuro) e as regras de
`.prose mark` e `.prose ins` ficam no fim do `main.css`.

**Aprendizado:** o contraste do destaque foi medido nas 6 combinações (mínimo 6,3:1, acima
dos 4,5:1 recomendados). Nos temas escuros o fundo do destaque é um amarelo bem escuro,
porque amarelo vivo ofuscaria. As extensões do Goldmark vêm desligadas até serem ativadas.

---

## 2026-11-20 — Posts novos já nascem em pasta

**O quê:** criado `archetypes/posts/index.md` e ajustado o tipo de conteúdo `default` no
`frontmatter.json` (Front Matter CMS), com `pageBundle: true`.

**Por quê:** as imagens com tamanho controlado precisam do post em pasta (page bundle), e o
original pesado não deve ser publicado (`build.publishResources: false`). Com o modelo nos
dois lugares, `hugo new content` e o editor geram a mesma coisa.

**Aprendizado:** se um archetype é uma **pasta**, o Hugo cria um bundle em vez de um
arquivo; ele é escolhido pelo nome da seção. O `frontmatter.json` não lê archetypes: as
duas definições precisam ser mantidas em sincronia. A parte do editor ainda não foi
testada dentro do VS Code. Na primeira tentativa o painel ainda criou um arquivo solto: tinha
tanto o tipo `default` (arquivo) quanto o `posts` (pasta), e o `default` foi usado. Por
isso o `default` passou a ser o único tipo e é ele que tem `pageBundle: true`.

---

## 2026-11-20 — Controle de tamanho das imagens

**O quê:** imagens nos posts agora têm tamanho escolhido por sufixo (`foto.jpg#media`),
legenda opcional, redimensionamento automático para `webp`, `srcset` 2x e carregamento
preguiçoso. Criado `layouts/_markup/render-image.html`, classes `.img-*` no `main.css` e
um post de exemplo (rascunho, depois removido).

**Por quê:** só havia `img { max-width: 100% }`; uma foto de vários MB seria publicada
inteira e não dava para controlar a largura. Fazer o Hugo gerar as versões leves no build
poupa editar as imagens à mão.

**Decisões:** a escolha do tamanho fica no Markdown (`#media`), que continua legível em
qualquer editor; usamos page bundles (a imagem mora junto do post). Os posts antigos
(arquivos soltos) não foram mexidos: só precisam virar pasta quando tiverem imagens.


**Medidas exatas e `#original` (hook estendido):** `#300w`, `#200h` e `#300w,200h` fixam o
tamanho na tela (com as duas, a imagem é recortada no centro com `.Fill`). `#original`
mantém formato e dimensões. Armadilha encontrada: `cond` avalia os **dois** lados, então
`cond (...) ($img.Fill ...) ($img.Resize ...)` chamava `Fill` mesmo só com a largura e o
build quebrava; trocamos por `if`/`else`.

**Aprendizado:** render hooks mudam o HTML de elementos do Markdown sem tocar nos posts.
`build.publishResources: false` evita publicar o original pesado. O Hugo cacheia o
resultado em `resources/_gen/`, então só reprocessa o que mudou.

---

## 2026-11-17 — Largura do meio como padrão

**O quê:** o tamanho padrão da área de texto passou a ser o do meio (64rem). A antiga
largura padrão (42rem) virou a opção **estreita**; a **total** continua igual. O botão agora
cicla estreita → padrão → total.

**Por quê:** 64rem lê melhor em telas grandes, e quem prefere linhas curtas ainda tem a
estreita.

**Como:** `--measure` no `:root` agora vale 64rem, e o atributo `data-width` ganhou os
valores `narrow` (42rem) e `full` (100%). Sem atributo = padrão. O `localStorage` só guarda
`narrow` ou `full`; quem tinha `wide` salvo volta ao padrão, que agora tem o mesmo tamanho.

**Aprendizado:** o *padrão* é só "o que vale quando nada foi escolhido". Trocar qual opção
é o padrão é mexer na variável base, não nas opções.

---

## 2026-11-17 — Botão de largura do texto

**O quê:** novo botão no menu (ao lado de estilo e cor) que alterna a largura da área de
texto entre **padrão** (42rem), **larga** (64rem) e **total** (100% da janela). A escolha
fica salva no `localStorage` (chave `largura`).

**Por quê:** facilitar a leitura em telas grandes sem mexer no padrão, que já era bonito.

**Como:** o tema já controlava a largura por uma única variável CSS, `--measure`, usada em
`.container`. Então o botão só troca o atributo `data-width` no `<html>`
(`wide` / `full`; sem atributo = padrão), e o CSS redefine a variável:
`:root[data-width="wide"] { --measure: 64rem; }`. O script do `<head>` aplica o valor salvo
antes da primeira pintura, para a página não "pular" de tamanho. Em telas até 720px o botão
some, porque a largura já é a da tela.

**Aprendizado:** quando um valor de layout vive numa *variável CSS*, mudar o comportamento
do site inteiro vira trocar um atributo. É o mesmo padrão usado para estilo e cor.

---

## 2026-11-17 — Terminal como estilo padrão

**O quê:** quem abre o blog pela primeira vez agora vê o estilo terminal; o botão do menu
leva ao normal.

**Como:** antes só guardávamos `estilo = terminal` no `localStorage` (ausente = normal).
Com o padrão invertido, ausente passou a significar terminal e o que se guarda é
`estilo = normal`. Mudou o script do `<head>` (`head.html`) e o clique em `tema.js`.

**Aprendizado:** ao inverter um padrão, a "ausência de valor" muda de significado. Quem
já tinha salvo `terminal` continua no terminal; quem estava no normal sem ter salvo nada
passa a ver o terminal uma vez (e a escolha dele vale dali em diante).

---

## 2026-11-17 — Estilo "terminal" e cor "sistema"

**O quê:** o tema ganhou um segundo estilo visual, **terminal** (fonte monoespaçada,
janela com barra de título, linhas de prompt como `$ cat post.md`, títulos com `#`,
cursor piscando). O botão de cor passou a ter três estados: **sistema → claro → escuro**.
Os dois controles ficam no menu e funcionam juntos (6 combinações).

**Como funciona:**
- Dois atributos no `<html>`: `data-style="terminal"` (sem ele = normal) e
  `data-theme="light|dark"` (sem ele = segue o sistema). Ficam salvos no `localStorage`
  (`estilo` e `tema`) e são aplicados por um script no `<head>` antes de pintar a página.
- `assets/css/terminal.css` tem tudo do estilo terminal e é concatenado **depois** do
  `main.css`, porque com especificidade igual a última regra ganha.
- `_partials/prompt.html` gera as linhas de prompt; elas existem no HTML sempre, mas o
  CSS só as mostra no terminal.

**Ajustes feitos nos testes:** a lista de posts no terminal mostrava a data antes das
permissões (corrigido com `order` no flexbox para imitar o `ls -l`), e a 404 mostrava o
caminho `~/404.html` no prompt (trocado por `~`).

**Aprendizado:** no Go template, `cond` avalia os dois lados antes de escolher, então
`cond (ne .File nil) .File.ContentBaseName "x"` quebra numa página sem arquivo. Use
`with` quando um dos lados pode não existir.

---

## 2026-11-17 — AGENTS.md e documentação de aprendizado

**O quê:** criados `AGENTS.md` (regras para agentes de IA), `CLAUDE.md` e esta pasta
`docs/`.

**Por quê:**
- `AGENTS.md` é um padrão aberto lido por várias ferramentas de IA (Codex, Cursor e
  outras). Ele descreve o projeto, os comandos e as regras — por exemplo, que o agente
  **não deve se adicionar como coautor nos commits**.
- O Claude Code lê `CLAUDE.md`, não `AGENTS.md`. Em vez de duplicar o conteúdo, o
  `CLAUDE.md` tem uma única linha, `@AGENTS.md`, que **importa** o outro arquivo. Uma fonte
  da verdade, várias ferramentas.
- `docs/` fica fora de `content/`, então o Hugo não publica nada daqui.

**Aprendizado:** documentar decisões enquanto elas são tomadas é muito mais fácil do
que reconstruí-las depois.

---

## 2026-11-17 — Removido o tema PaperMod

**O quê:** removido o submódulo `themes/PaperMod`, o `.gitmodules`, a configuração do
submódulo em `.git/config` e a opção `submodules: recursive` do workflow.

**Por quê:** com o tema próprio pronto, o PaperMod virou código morto. Remover um
submódulo deixa rastros em vários lugares, por isso a limpeza teve várias etapas:

```bash
git rm -f themes/PaperMod                         # tira do índice e apaga a pasta
rm -rf .git/modules/themes/PaperMod               # apaga o clone interno do git
git config --remove-section submodule.themes/PaperMod   # tira do .git/config
```

**Aprendizado:** submódulos git são práticos para temas de terceiros (dá para atualizar
com um comando), mas adicionam complexidade. Com um tema próprio, versionar os arquivos
direto no repositório é mais simples.

---

## 2026-11-17 — Tema próprio "lume"

**O quê:** criado o tema `themes/lume/` do zero e ativado no `hugo.toml`. Removida a
página de busca (dependia do PaperMod).

**Por quê:** ter controle total do visual e aprender como um tema Hugo funciona por
dentro. Detalhes da construção em [05-tema-lume.md](05-tema-lume.md).

**Decisões:**
- Sistema de templates novo do Hugo (v0.146+): `home.html`, `page.html`, `section.html`,
  `_partials/`. Confirmado na documentação oficial antes de começar, porque muitos
  tutoriais na internet ainda usam a estrutura antiga (`_default/single.html`).
- Cores em variáveis CSS para o modo escuro ser só uma troca de variáveis.
- Nenhuma dependência externa (nem fontes do Google): fontes do sistema, um CSS e um JS
  pequenos.
- No `hugo.toml`, o menu passou a usar `pageRef` em vez de `url`, para o Hugo saber qual
  item está ativo.

**Bug encontrado e corrigido:** ao testar no navegador, a pontuação dos blocos de código
(`(`, `)`, `{`, `.`) **sumia no modo escuro**.

- *Causa:* o `chroma.css` tem as regras do tema claro (`github`) e, por cima, as do
  escuro (`github-dark`). O tema claro define cor para a classe `.p` (pontuação); o escuro
  **não define**. Então, no modo escuro, a cor escura do tema claro continuava valendo —
  texto escuro sobre fundo escuro.
- *Investigação:* no navegador, `getComputedStyle()` mostrou a cor `rgb(31, 35, 40)`
  (quase preto) nos `<span class="p">`.
- *Correção:* no fim do `chroma.css`, uma regra que, no modo escuro, faz todo token
  herdar a cor do texto (`color: inherit`). As regras específicas do github-dark são mais
  específicas e continuam ganhando; o que não tem regra escura cai na cor padrão.

**Aprendizado:** *especificidade CSS* — quando duas regras se aplicam ao mesmo
elemento, ganha a mais específica (`:root[data-theme="dark"] .chroma .k` ganha de
`:root[data-theme="dark"] .chroma span`, que ganha de `.chroma .p`). E: sempre teste os
dois modos de cor; bugs de contraste não aparecem no build.

---

## 2026-11-17 — Configuração inicial

**O quê:**
- `hugo new site . --force --format toml` para criar a estrutura.
- `git init -b main`.
- Tema PaperMod como submódulo (depois substituído pelo lume).
- `hugo.toml` em pt-br, post de exemplo e archetype com `tags` e `description`.
- Workflow `.github/workflows/hugo.yaml` baseado no oficial do Hugo, com a versão do Hugo
  fixada em 0.168.0 (a mesma instalada localmente).
- `.gitignore` para `public/`, `resources/_gen/` e `.hugo_build.lock`.

**Por quê:** deixar o projeto pronto para escrever localmente e publicar com um `git push`.

**Aprendizado:** o `--force` no `hugo new site .` permite criar o site numa pasta que já
existe; e fixar a versão do Hugo no CI evita surpresas quando uma versão nova muda algum
comportamento.

## Revisão: erro separado de melhoria (30/12/2026)

- **O quê:** cada sugestão do `revisoes.json` ganhou `categoria` (`erro` ou `melhoria`). Erros não têm
  mais limite por post e o segundo agente faz uma segunda busca obrigatória.
- **Por quê:** com o teto de sugestões, zerar a lista dava a falsa impressão de que o texto estava
  corrigido.
- **O que aprender:** um limite de saída precisa ser avisado; senão "acabou a lista" é lido como
  "acabaram os problemas".
