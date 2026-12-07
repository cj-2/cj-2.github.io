# 13. Seletor de estilo da primeira visita

O blog tem estilos visuais (natal, terminal, normal, retrô; ver [05](05-tema-lume.md)), mas o botão
que os troca fica pequeno no menu: quem chega pela primeira vez não tem como "adivinhar" que ele
existe. Por isso, na **primeira visita** abre uma janela **"Como você prefere ler?"**:

```
┌──────────────────────────────────────────┐
│ Como você prefere ler?                   │
│ Este blog tem alguns estilos visuais...  │
│ ( ) Natal      (•) Terminal              │
│ ( ) Normal     ( ) Retrô                 │
│ Dá para mudar depois na barra ao lado.   │
│                            [ Continuar ] │
└──────────────────────────────────────────┘
```

## Como se comporta

- **Marcar uma opção** mostra uma **prévia**: a própria página muda na hora. Nada é gravado ainda.
- **Continuar** grava a escolha (mesmo que seja o estilo já marcado: confirmar é escolher).
- **Esc** ou clicar no fundo escuro **desfaz a prévia** e volta ao estilo de antes.
- Nos três casos a janela **não reabre** nas próximas páginas e visitas.
- **Época sazonal:** na primeira visita de cada janela de `[params.estilos.sazonais]` (ex.: Natal,
  de 15/11 a 06/01), a janela abre de novo, mesmo para quem já escolheu outro estilo. O estilo da
  época já vem marcado, com uma mensagem ("Estamos na época do estilo natal..."). Se a pessoa
  confirmar, vira escolha dela e não volta ao padrão quando a janela acaba (a marca `estiloAuto`
  é apagada). Se só fechar com Esc, vale a regra de sempre da janela sazonal.

## Ordem das opções

A mesma ordem vale no seletor e no botão de estilo da barra de controles: **o estilo sazonal da época (se houver), o normal
(o `padrao`) e os demais** (terminal, retrô). Na época do natal: Natal, Normal, Terminal, Retrô.
Fora dela: Normal, Terminal, Retrô. Quem monta a ordem é o `config-estilos.html` (sazonais na ordem
das janelas, depois o `padrao`, depois o resto), e o `head.html` só tira o que não está na época.

## Estilo sazonal só existe na época

Um estilo que aparece em `[[params.estilos.sazonais]]` (hoje o natal) só está disponível dentro da
janela dele. **Fora da época ele não aparece no seletor, nem na barra de controles.** Quem o estava usando (recebido do site ou escolhido por conta própria)
**volta ao padrão**, e o `estilo` salvo é limpo. Quando a janela volta no ano seguinte, a regra da primeira
visita da janela se aplica de novo. Por isso o `padrao` do `hugo.toml` não pode ser um estilo
sazonal (o build falha explicando).

O site é estático e não sabe a data do visitante, então o `<dialog>` traz todos os estilos ativos no
HTML. O script do `head.html` calcula quais estão disponíveis **hoje** (data do navegador) e
os deixa em `<html data-estilos="terminal,normal,retro">`; o `tema.js` esconde do seletor e do
botão o que não está na lista. O seletor só abre se houver mais de um estilo disponível.

## Quem decide e quem abre

| Peça | Papel |
|------|-------|
| `head.html` (script inline) | Decide **se** abre e deixa `<html data-seletor="primeira">` ou `"sazonal"`. Roda antes de a página pintar, junto com a aplicação do estilo. |
| `_partials/seletor-tema.html` | O `<dialog>` com um radio por estilo **ativo**, com nome e descrição. Sem JavaScript nunca aparece. |
| `tema.js` (`abrirSeletor`) | Abre com `showModal()`, controla prévia, "Continuar" e desfazer. Grava `seletorVisto` ao abrir. |

Quando abre ("primeira"): nada salvo no `localStorage` (nem `estilo` nem `seletorVisto`) . A URL
não influencia nada: o antigo `?v=` foi removido, e um `?v=` que sobrou em algum link é ignorado.
Quando abre
("sazonal"): a janela de hoje ainda não foi vista (a mesma regra do estilo sazonal). Nunca abre com
um estilo só ativo, nem com o `localStorage` bloqueado (não daria para lembrar e abriria em toda
página). Quem já tinha escolhido um estilo antes desta funcionalidade não é incomodado.

O `<dialog>` é um recurso nativo do HTML: `showModal()` já dá fundo escurecido, foco preso
dentro da janela e fechar com Esc. Os estilos usam só variáveis de cor, então a janela acompanha
cada estilo e cada cor (claro/escuro).

## Para adicionar um estilo novo

O seletor lista os estilos de `[params.estilos] ativos`. Ao criar um estilo, acrescente o nome e
a descrição dele nos dois dicionários no topo de `seletor-tema.html`.

## Testes

- `tests/unit/head-script.test.mjs` (seção "seletor"): quando abre e quando não abre.
- `tests/render/seletor.test.mjs`: o HTML (um radio por estilo ativo, só os ativos, sem `<dialog>`
  com um estilo só).
- `tests/e2e/seletor.spec.js`: prévia, Continuar, Esc, sazonal, quem já escolheu, foco.
- `tests/e2e/epoca.spec.js`: fora e dentro da época do natal (relógio fixado com `page.clock`, num
  segundo site de teste na porta 1398 com o natal só de 15 a 20 de dezembro).
- Os outros specs de navegador usam `tests/e2e/base.js`, que fecha o diálogo ao carregar.

## Referências

- `<dialog>`: <https://developer.mozilla.org/pt-BR/docs/Web/HTML/Element/dialog>
