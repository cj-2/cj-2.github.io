# Carrossel de imagens

Várias imagens numa faixa que se rola de lado, com setas e bolinhas. Cada imagem continua
abrindo o [visualizador](14-visualizador-de-imagens.md) ao ser clicada.

## Como usar

Envolva as imagens (escritas como sempre, com os mesmos sufixos e legendas) no shortcode
`carrossel`, **com uma linha em branco entre elas**:

```markdown
{{< carrossel titulo="Fotos da viagem" >}}
![Praia ao amanhecer](praia.jpg "Legenda opcional")

![Rua da cidade](rua.jpg)

![Mercado](mercado.jpg#sem-zoom)
{{< /carrossel >}}
```

- `titulo` é opcional: dá nome ao carrossel para leitores de tela.
- Cada foto aparece na **sua própria proporção** (a em pé fica em pé), com no máximo 70% da
  altura da tela. A faixa tem a altura da maior foto e as menores ficam centralizadas.
- **Os sufixos de tamanho valem no carrossel.** O slide ocupa a largura toda, mas a imagem
  aparece no tamanho do arquivo gerado, centralizada: `#pequena` mostra a foto com 400px de
  largura, `#media` com 700px, e o padrão (1000px) ocupa a faixa inteira em telas largas. Para
  uma foto preencher o carrossel, deixe sem sufixo (ou `#cheia`).
- **Dois limites** valem para todas: a imagem nunca passa da largura do slide e nunca passa de
  70% da altura da tela (máximo de 40rem), sempre mantendo a proporção. Por isso uma foto em pé
  fica menor do que o tamanho pedido, e um original grande (`#original`) é reduzido para caber.
  O `#original` continua valendo para o arquivo (sem reduzir nem trocar o formato); para ver a
  foto em tamanho cheio, é só clicar e usar o visualizador.
- Com uma imagem só dentro do shortcode não há setas nem bolinhas.

| Ação | Como |
|---|---|
| Passar | setas `‹` `›`, bolinhas, dedo (celular), roda ou arrastar com o mouse, ou `←` `→` com a faixa focada |
| Ver grande | clicar na imagem (abre o visualizador na foto clicada) |

Setas e bolinhas **não dão a volta**: na primeira imagem a seta de voltar fica desabilitada, e na
última a de avançar. Se você navegar pelo visualizador e fechá-lo, o carrossel vai até a imagem
em que você parou.

## Como funciona (para quem está aprendendo)

1. **Shortcode** (`layouts/_shortcodes/carrossel.html`): recebe o Markdown de dentro
   (`.Inner`) e o transforma em HTML com `.Page.RenderString`. Assim o render hook de imagens
   roda em cada foto (webp, `srcset`, link do visualizador) e enxerga as imagens da pasta do
   post. Usamos a notação `{{< >}}`; a `{{% %}}` exigiria liberar HTML no Markdown
   (`unsafe = true`), o que não é necessário aqui.
2. **CSS** (fim do `main.css`): a faixa é um `display: flex` com `overflow-x: auto` e
   `scroll-snap-type: x mandatory`; cada slide tem `flex: 0 0 100%` e para sempre alinhado no
   começo. **Isso já funciona sem JavaScript.** Como o Markdown põe cada imagem num `<p>`, o
   `<p>` vira `display: contents` (some do layout) e o slide é o próprio `.img`.
3. **`carrossel.js`**: só acrescenta o que o CSS não faz. Cria as bolinhas, liga as setas e,
   a cada rolagem, descobre o slide à vista (`indiceVisivel`, em `logica.js`, com testes em
   `tests/unit`) para marcar a bolinha atual, desabilitar a seta da ponta e avisar "Imagem 2 de
   4" a leitores de tela (`aria-live`). Quem manda é a posição da rolagem: por isso dedo, roda do
   mouse e teclado ficam sincronizados sem código extra. O script só entra em páginas que usam o
   shortcode (`_partials/carrossel.html`).
4. **Animação:** a rolagem suave (`scroll-behavior: smooth`) só liga para quem não pediu
   "reduzir movimento" no sistema (`prefers-reduced-motion`).

**Estilos:** setas e ícones são os mesmos do visualizador (botão redondo no normal, quadrado no
terminal, em relevo no retrô, pixel no natal). As bolinhas viram quadradinhos nos três estilos
"quadrados"; no retrô a atual fica "apertada" e vermelha, no natal fica dourada.

## Limitações conhecidas

- Sem linha em branco entre as imagens o Markdown as junta num só parágrafo; o carrossel ainda
  funciona (cada imagem é um slide), mas separe-as por clareza.
- Imagens de outro post ou de fora do projeto (URL externa) funcionam, mas sem redimensionamento.
- Não há avanço automático (de propósito: mexe sozinho e atrapalha a leitura).

## Testes

- `tests/unit/logica.test.mjs`: `indiceVisivel` e `limitarIndice`.
- `tests/render/carrossel.test.mjs`: estrutura e acessibilidade do HTML, imagens passando pelo
  render hook, script só onde há carrossel.
- `tests/e2e/carrossel.spec.js`: setas, pontas desabilitadas, bolinhas, rolagem pelo teclado,
  proporção da foto em pé, integração com o visualizador, quatro estilos e celular.
- Post fictício: `tests/fixtures/content/posts/com-carrossel/`.

Referências: <https://developer.mozilla.org/pt-BR/docs/Web/CSS/CSS_scroll_snap> e
<https://gohugo.io/methods/shortcode/inner/>.
