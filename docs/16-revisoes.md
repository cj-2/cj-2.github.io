# 16. Revisão de escrita (`/revisar` + `revisoes.json`)

Sugestões de correção de escrita de um post ficam num **JSON ao lado dele**. Dois agentes de IA
trabalham juntos para produzi-las (pela skill `/revisar`), e quem decide o destino de cada uma é o
dono, em um **plugin do Obsidian** (ainda a ser feito; o contrato completo para ele está em [17-plugin-revisoes.md](17-plugin-revisoes.md)).
O blog em si **não mostra nada disso**: o `revisoes.json` nunca vai para o site, e a interface de
revisão que existia dentro do tema (botão "Modo de revisão", janela, menu administrativo) foi
removida. A voz do autor é intocável: ninguém reescreve o texto do dono.

## Quem faz o quê

| Quem | Papel | O que escreve |
|---|---|---|
| **Agente 1** (o agente de código, na skill) | **busca** problemas no texto | `trecho`, `sugestao`, `motivo`, `tipo` |
| **Agente 2** (`conferente-de-revisao`) | **valida**: mantém, altera ou descarta cada sugestão, e acha o que passou batido | `validacao` |
| **Você** (plugin do Obsidian) | decide o destino | `status`: `aceita` ou `descartada` (ou volta para `aberta`). Para corrigir de outro jeito, basta editar o texto |
| **Agente 2**, na rodada seguinte | **reavalia** o que o autor mexeu | fecha como `resolvida` ou cria uma sugestão nova |

## Erro x melhoria

Antes a skill mirava até 15 sugestões por post. Zerar a lista passava a impressão de texto limpo, e a
rodada seguinte trazia mais coisa. Agora **os erros não têm limite** e o agente 2 faz uma segunda
busca obrigatória, parágrafo por parágrafo. O limite (5 por post) vale só para `melhoria`, que não é
erro. Ainda assim, nenhuma leitura garante pegar tudo.

## O ciclo de vida

```
 agente 1 busca ──► agente 2 valida ──► aberta ───────────────► aceita       (você, no plugin)
                         │                 │      ├───────────► descartada   (você)
                         └─► descartada_pela_revisao
                             (continua no arquivo)

 próxima /revisar: aberta com o trecho sumido do texto (você editou)  ──►  agente 2 reavalia
       ├─ resolvida  (o autor corrigiu, mesmo de outro jeito)
       └─ problema continua  →  sugestão nova (aberta) e a antiga fecha como resolvida, com nota
```

## O formato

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
      "validacao": { "decisao": "alterada", "nota": "O revisor propôs 'Depois que o projeto...'; mantive o 'esse' do autor.", "em": "2026-12-28" },
      "status": "aberta",
      "status_em": null
    }
  ]
}
```

| Campo | Quem escreve | O que é |
|---|---|---|
| `versao` | skill | sempre `2` |
| `revisado_hash` | skill | hash do `index.md` na última revisão (o `listar` usa para saber se o texto mudou) |
| `id` | skill | `s1`, `s2`... (continua do maior, nunca reaproveita) |
| `trecho` | skill | o texto **como aparece na página** (sem a marcação do Markdown); é o que o plugin procura na nota |
| `sugestao` | skill | o mesmo trecho corrigido, com a menor mudança possível |
| `motivo`, `tipo` | skill | uma frase e uma palavra (crase, concordância...); opcionais |
| `categoria` | skill | `erro` (a corrigir) ou `melhoria` (opcional); é por aqui que o plugin separa |
| `ocorrencia` | skill | só quando o trecho se repete: qual repetição (1, 2...) |
| `validacao` | skill (agente 2) | `decisao` (`mantida`, `alterada`, `nova` ou `descartada`), `nota` e `em` (data) |
| `status`, `status_em` | skill **e plugin** | veja a tabela abaixo; `status_em` é a data (`AAAA-MM-DD`) em que o status mudou |
| `reavaliacao` | skill | só nas fechadas pela reavaliação: `nota` e `em` |

**Não há campo `original`:** quando o agente 2 **altera** a sugestão, a proposta antiga é citada na
`nota` da validação. O `trecho` é sempre o texto do autor; a `sugestao` é sempre a correção.

### Os status

| `status` | Quem grava | Significa |
|---|---|---|
| `aberta` | skill | falta decidir (é a contagem de "correções a fazer") |
| `aceita` | **plugin** | o dono aplicou a sugestão |
| `descartada` | **plugin** | o dono viu e quer deixar como está |
| `resolvida` | skill | a reavaliação confirmou que o problema deixou de existir |
| `descartada_pela_revisao` | skill | o agente 2 achou que **não era erro** (a sugestão continua no arquivo, com a nota) |

Cada lado só mexe no que é seu: a skill acrescenta sugestões, preenche a validação e fecha como
`resolvida`; no `revisoes.json` o plugin só troca `status` e `status_em` (`Aceitar`, `Descartar`,
`Reabrir`); o botão **Aceitar** também troca o `trecho` pela `sugestao` no texto da nota, e é o único
momento em que algo além do JSON é escrito. Isso evita conflito de escrita no mesmo arquivo. Se o dono escrever a correção sem clicar em
nada, o trecho some da nota: o plugin esconde a sugestão e a próxima `/revisar` a fecha.

## Pausar a revisão de um texto

Um rascunho, ou um texto guardado para virar outra coisa, pode ficar fora da revisão. No Obsidian,
adicione a propriedade `pausarRevisao` (tipo caixa de seleção) e marque. No Markdown fica assim:

```yaml
---
title: Uma ideia solta
draft: true
pausarRevisao: true
---
```

- Só `true` pausa. Sem a propriedade, ou com ela desmarcada, o texto é revisado normalmente.
- A `/revisar` pula o texto inteiro, mesmo com `--forcar`, e avisa que pulou. O script também
  recusa `gravar` e `reavaliar --fechamentos`, então não depende só de o agente lembrar.
- As sugestões que já existiam continuam no `revisoes.json` (o plugin ainda as mostra).
- Para voltar a revisar, desmarque ou apague a propriedade.

## A skill `/revisar`

Arquivos: `.claude/skills/revisar/SKILL.md` (as instruções), `revisoes.py` (a parte mecânica e as
travas de segurança) e `.claude/agents/conferente-de-revisao.md` (o agente 2, que só lê arquivos).

Comandos do `revisoes.py` (da raiz do projeto):

| Comando | O que faz |
|---|---|
| `listar` | os posts, se o texto mudou desde a última revisão (`mudou`), quantas sugestões, quantas `aberta` e quantas `a_reavaliar` |
| `anteriores <pasta>` | todas as sugestões do post, com `status` e se o trecho ainda está no texto (para não repetir nada) |
| `gravar <pasta>` | acrescenta sugestões novas (entrada: `{"sugestoes": [...]}`, cada uma com `validacao`) e atualiza o `revisado_hash` |
| `reavaliar <pasta>` | só lê: as sugestões `aberta` cujo trecho sumiu do texto |
| `reavaliar <pasta> --fechamentos` | fecha as sugestões indicadas como `resolvida` (entrada: `{"fechamentos": {"s3": {"nota": "..."}}}`) |

Travas: nunca escreve nos `index.md`; recusa (e não grava nada) se um `trecho` não existir de verdade
no texto, se a sugestão for igual ao trecho, se faltar a `categoria` ou a `validacao` (ou a `nota` de `alterada`,
`nova` e `descartada`), ou se o trecho se repetir sem `ocorrencia`; nunca apaga nem altera o que já
está no arquivo (exceto os campos de fechamento); a gravação é atômica. A skill ainda commita os
`revisoes.json` que gerou, sozinhos, num commit próprio (`Gera revisões dos posts`), e nunca o texto
do dono.

## Como migrou do formato antigo

Antes (formato `versao: 1`) cada sugestão tinha `conferencia`, `conclusao`, `situacao`, `avaliada_em`,
`criada_em` e o arquivo tinha a lista `rodadas`, e a tela do `hugo server` calculava a situação
olhando o texto. Isso criava três níveis de informação (o que a IA propôs, o que ela conferiu e o que
o autor fez) que a gente não conseguia explicar com poucas palavras. O formato novo guarda **uma
decisão por agente** e **um status**, e a situação é **gravada**, não adivinhada.

## Testes

`tests/python/test_revisoes.py`: texto plano, `listar`, `gravar` (trechos, ocorrências, repetidas,
atomicidade), `validacao` (as quatro decisões e o descarte que não volta), `anteriores` e `reavaliar`
(o que entra na lista, o fechamento e as travas). Ver [10-testes.md](10-testes.md).

## Próximos passos (ainda não feitos)

- O **plugin do Obsidian** que lê o `revisoes.json`, marca o trecho na nota e grava `status`
  e `status_em`. O contrato é este documento.
- O plugin deve tratar `descartada_pela_revisao` como "não contar nem destacar", mas poder mostrar a
  nota do agente 2 sob demanda.

Para quem vai escrever o plugin: [17-plugin-revisoes.md](17-plugin-revisoes.md).

Anterior: [15-carrossel.md](15-carrossel.md) · Índice: [README.md](README.md)
