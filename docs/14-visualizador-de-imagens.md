# Visualizador de imagens (lightbox)

Ao clicar numa imagem de um post, abre um visualizador em tela cheia com a versão ampliada.
Quando o post tem mais de uma imagem, elas formam uma **galeria**: setas do teclado e botões
passam de uma para outra.

## Como usar

Nada a fazer: toda imagem escrita com `![descrição](foto.jpg)` já abre o visualizador.
Para uma imagem **não** abrir, acrescente `sem-zoom` ao sufixo (vale junto com os outros):

```markdown
![Ícone](icone.png#pequena,sem-zoom)
```

A legenda (o texto entre aspas) aparece embaixo da imagem ampliada.

| Ação | Como |
|---|---|
| Abrir | clicar na imagem |
| Próxima / anterior | `→` / `←` ou os botões `›` / `‹` (dá a volta nas pontas) |
| Fechar | `Esc`, botão `×` ou clicar no fundo escuro |
| Abrir a imagem numa aba | `Ctrl`/`Cmd` + clique (o link continua sendo um link) |

## Qual imagem aparece no visualizador

O render hook (`layouts/_markup/render-image.html`) gera um `webp` de **até 1600px de
largura**, que nunca passa do tamanho do original. Com `#original`, o visualizador mostra o
próprio arquivo original. Imagens fora do projeto (URL externa, `static/`), GIFs e SVGs são
usadas como estão.

A imagem da página continua com o tamanho que você escolheu (`#media`, `#pequena`...): só o
visualizador usa a versão grande. Assim a página carrega leve e quem clica vê com detalhe.

## Como funciona (para quem está aprendendo)

São três peças, cada uma com um papel:

1. **Render hook**: envolve cada imagem num `<a class="img-zoom" href="ampliada.webp"
   data-legenda="...">`. Sozinho, sem JavaScript, o clique já abre a imagem grande: é o que
   chamamos de *degradação graciosa* (a página funciona sem o enfeite).
2. **Partial `lightbox.html`**: coloca no fim da página um `<dialog id="lightbox">` e o script.
   Só entra em páginas que têm pelo menos uma imagem com zoom (o Hugo confere o HTML do
   conteúdo), então a home, a lista de posts e os posts sem imagem não carregam nada disso.
3. **`lightbox.js`**: escuta cliques em qualquer `a.img-zoom`, impede o link de navegar e abre o
   `<dialog>` com `showModal()`. O elemento `<dialog>` nativo já dá de graça: fechar com `Esc`,
   fundo escurecido (`::backdrop`), foco preso dentro dele e leitor de tela avisado.

A conta de "qual é a próxima imagem" (`indiceVizinho`) é lógica pura e mora em `logica.js`,
com testes em `tests/unit`, como o resto do tema.

**Estilos:** o fundo escuro é o mesmo em todos; os botões usam as variáveis de cor (`--bg`,
`--text`, `--border`, `--accent`), então acompanham os quatro estilos e as duas cores sem
nenhuma variável nova.

## Visual em cada estilo

- **Normal:** botões redondos, legenda e contador em painéis arredondados.
- **Terminal:** cantos de 4px, painéis de console em fonte monoespaçada e a legenda com o `# `
  na frente, como nos posts.
- **Retrô:** botões e painéis em relevo, estilo Windows 95 (os painéis de legenda e contador
  ficam "afundados", como uma barra de status), moldura em relevo na imagem.
- **Natal:** botões pixel (verdes, com sombra dura que afunda ao clicar), moldura dourada na
  imagem, fundo de céu noturno.

Os ícones (fechar, anterior, próxima) são **SVG** e não caracteres como `‹` `›` `×`: cada fonte
desenha esses caracteres com um desvio diferente, e o SVG é centralizado pela geometria, igual
em qualquer estilo. Nos estilos "quadrados" (terminal, retrô, natal) o traço tem pontas retas.
A distância dos botões até a borda da tela é `--lb-gap` (1.5rem; 1rem no celular) e respeita o
recorte da tela de celulares (`env(safe-area-inset-*)`).

## Limitações conhecidas

- Uma imagem **dentro de um link** (`[![alt](foto.png)](https://...)`) geraria um `<a>` dentro
  de outro `<a>`, que é HTML inválido. Nesse caso use `#sem-zoom` na imagem.
- Não há gesto de deslizar (*swipe*) no celular: a navegação é por botões e teclado.
- A galeria é "todas as imagens com zoom da página, na ordem do texto" (as do [carrossel](15-carrossel.md) entram nela).

## Testes

- `tests/unit/logica.test.mjs`: `indiceVizinho`.
- `tests/render/lightbox.test.mjs`: link ao redor da imagem, tamanho real da versão ampliada
  (lido do cabeçalho do `webp`), `#sem-zoom`, `#original`, `<dialog>` só onde há imagem.
- `tests/e2e/lightbox.spec.js`: abrir, legenda, setas, voltas nas pontas, fechar de três
  jeitos, `Ctrl`+clique, quatro estilos × duas cores e tela de celular.
- Post fictício: `tests/fixtures/content/posts/com-imagens/` (imagens de cor sólida).

Documentação do elemento: <https://developer.mozilla.org/pt-BR/docs/Web/HTML/Element/dialog>.
