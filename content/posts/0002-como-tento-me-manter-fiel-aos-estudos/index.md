---
title: Como "tento" me manter fiel aos estudos.
description: É cada dia mais difícil não se entregar às facilidades.
date: 2026-12-09T14:09:11Z
preview: ""
draft: false
publicDraft: false
tags:
  - estudos
  - ia
categories:
  - Estudos
slug: como-tento-me-manter-fiel-aos-estudos
---

# Tentando estudar

Bom, não é novidade para ninguém que a IA deixou praticamente todas as tarefas repetitivas mais fáceis de executar e validar, e com essa nova realidade podemos começar a acreditar que a necessidade de se aprender certos assuntos pode acabar morrendo. 

Para mim, o que também veio com esse lado positivo foi uma sensação de que algumas tarefas do dia a dia começaram a acumular uma **complexidade sutil** que antes não existia. Um exemplo disso é que muitas vezes por falta de tempo, ao escrevermos códigos mais simples não sentíamos a obrigação de escrever algum tipo de teste já que "entendíamos" o que o código deveria fazer.

Isso não era totalmente verdade, apesar da simplicidade dos códigos, afirmar uma compreensão mais profunda dos seus funcionamentos sem testes sempre pecou com a verdade. 

Juntando com isso com a necessidade real de se escrever testes antes de implementar algo com o uso de agentes de IA, modificar algo em códigos já mantidos por nosso amigos agentes pode quebrar algo e desatualizar testes. O que faz a dependência da utilizar IA aumentar a cada evolução de um projeto ou código.

Mas tudo bem, entender que isso se tornou a nossa nova realidade é uma habilidade necessária para não ficar para trás.

Porém, apesar de não estar mais tentando nadar contra essa corrente, uma dúvida sempre volta na minha cabeça:

_"O que posso fazer para não ficar tão dependente em todos esses novos processos?"_

Não consegui até agora encontrar uma resposta simples, mas suspeito que uma alternativa seja tentar "roubar do processo" o que conhecimento que importa.

## Roubando o ladrão

Aproveitando das assinaturas com _tokens_ quase de graça que temos disponíveis hoje, comecei a gerar projetos que ==não tinha tempo ou conhecimento técnico para construir==, já que num passado não tão distante, aprender algo novo podia demandar um bom tempo. 

Construir algo em uma "área diferente" forçava em certos contextos absorver muitos _conhecimentos intermediários_ antes mesmo de começar a quebrar a cabeça tentando implementar a _primeira versão útil do novo programa_.

<!-- A revisão parou aqui -->

Mas gerar por gerar não faz muita diferença para a construção de um novo conhecimento, e de certa forma, com gerações passiva só criamos algo que "funciona", mas acabamos não sabendo explicar com muita certeza o "como funciona". 

Aqui pode entrar a opinião de ==algumas pessoas que simplesmente não ligam por que algo funciona ou não==, e não vou ser hipócrita em dizer que me interesso em saber 100% das decisões que fizeram o meu projeto funcionar... _Mas tem partes que importam. ++Partes que importam muito mais que outras!++_

A abstração é importante, já que se toda a vez que fosse necessário criar um sistema, fosse também necessário implementar até o _uga uga_ da linguagem de máquina, seria melhor _continuar usando o papel e a caneta_ para controlar as vendas dos seus clientes. >!*Supondo que você ++tenha algum cliente.++* !<

Tenho de admitir, muita coisa ficou mais simples e seria idiotice tentar argumentar o contrário, mas justamente por entender essa facilidade que a gente pode tentar ++surfar em toda essa geração contínua++ de linhas de códigos e textos.

## Geração de documentações contínuas

Não consigo ver vantagem em gerar qualquer tipo de programa sem pedir que também seja gerado uma documentação "explicativa" do funcionamento da "coisa". 

Não me refiro aqui à apenas _regras de negócio_, ou algo do gênero. Algumas abordagens como o `SDD` já criam algo do tipo, e suprem o objetivo delas. O que tento criar aqui **é um pouco diferente.**

No meu dia a dia, sempre que começo algo, adiciono uma regra direta para que o agente de IA "escreva uma documentação de como as coisas estão funcionando. Quero conseguir aprender com a evolução do projeto, considerando que eu trabalho como desenvolvedor". 

Não são sempre essas exatas palavras que entram nos meus _prompts_, eu não replico isso _como um prompt perfeito_ e uso sim como uma referência de algo que adapto dependendo de projeto para projeto. O resultado costuma ser parecido, mudando apenas o formato de estrutura de pastas, nada surpreendente, mas ajuda!

O lado bom, é que o gasto com `tokens` no final é quase irrelevante (não posso provar isso com números, já que não testei, é mais por intuição) e sendo sincero aqui, hoje é o melhor momento para não se preocupar com isso. Vamos nos aproveitar da situação!

### Exemplo real

Caso tenha curiosidade, esse blog foi gerado utilizando [Hugo](https://gohugo.io/), meu agente fez quase tudo, menos os textos que não abro mão.

Aqui é um bom exemplo da "documentação contínua" que citei no texto. O blog tem a sua própria documentação de _decisões tomadas_ na geração da **estrutura, temas e configurações** como mostra o exemplo:

```
docs:
    01-visao-geral.md
    02-estrutura-de-pastas.md
    03-configuracao.md
    04-conteudo.md
    05-tema-lume.md
    06-deploy.md
    07-comandos.md
    historico.md
    README.md
```

Siga esse [link](https://github.com/cj-2/cj-2.github.io/tree/main/docs) para visualizar a documentação.

Desde já, antes que uma ideia surja na sua cabeça para me ~~desestabilizar emocionalmente~~ contradizer, já faço algumas ressalvas para não me vender como um hipócrita. 

> Não, eu não volto de forma instantânea em cada projeto que crio e estudo tudo de uma vez.

Faço isso com o tempo e carinho necessário que temos de dar quando estamos dispostos a aprender algo de verdade. 

Tempo esse que podemos tentar otimizar extraindo só o conteúdo mais relevante de certas documentações oficiais extensas... Situação que me leva a outro tipo de abordagem que estou tentando utilizar hoje quando quero aprender algo novo.

## As minhas documentações pessoais

Essa outra abordagem, também não tão genial, não que a última tenha passado perto disso, é criar as minhas próprias documentações pessoais  à medida que surge a necessidade de entender sobre alguma linguagem ou ferramenta.

A ideia aqui é matar a necessidade de ter de encarar enormes documentações, e já ter o "resumo" do que sei que preciso ~~ou acho que sei~~.

Nesse caso, também tenho um repositório de exemplo: **[personal-docs](https://github.com/cj-2/personal-docs)**. Nada muito requintado e fora do comum, as coisas simples costumam funcionar para mim.

### Nem sempre tudo é verdade

Uma grande ressalva aqui, por segurança para mim e para você. Não confie 100% nessas documentações. Use de base, e sempre que encontrar algo que não parece certo, eé provável de não esteja mesmo. 

Então questione os textos e compare com outras fontes, se necessário peça sempre que as suas documentações venham com links de referências e explicações externas de sites confiáveis e oficiais.

## Antes de o texto acabar

Olha, o que funciona para mim pode não funcionar tão bem para você, estou ciente disso. Mas a ideia aqui é simples, é ==criar âncoras e artefatos pessoais== que te ajude a aprender como caminhar nessa bagunça das nossas vidas.

Lidar com essa mudança não está sendo fácil para mim, e acredito que não esteja sendo fácil para você (considerando que tenha chegado nessa parte do texto).

As novas tecnologias que estão surgindo não são perfeitas e nunca serão, e continuar aprendendo sempre foi a chave para libertar as pessoas das correntes que vão surgindo.

Então continuem em movimento amigos e amigas! Não deixem a peteca cair.