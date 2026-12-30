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

Para mim, o que também veio com esse lado positivo foi uma sensação de que algumas tarefas do dia a dia começaram a acumular uma **complexidade sutil** que antes não existia. 

Um exemplo disso é que muitas vezes por falta de tempo, ao escrevermos códigos mais simples, não sentíamos a obrigação de escrever algum tipo de teste já que "entendíamos" o que o código deveria fazer.

Isso não era totalmente verdade, apesar da simplicidade dos códigos, afirmar uma compreensão mais profunda dos seus funcionamentos sem testes sempre pecou um pouco com a verdade. 

Agora o jogo mudou e a necessidade de testes se tornou ainda maior, considerando o uso de IA constante nos projetos, é praticamente obrigatório ter uma suíte de testes "parruda" entre nós, o que pode desencorajar alterações simples na mão, já que obriga os programadores que mexerem nos códigos (aquelas alterações simples que a gente sempre fez) que já são mantidos por agentes a revisarem e corrigirem dezenas de testes, e de quebra ainda terem a chance real de travar algum CI/CD no caminho. 

Se pensar bem, isso não é tão ruim, certo? Temos mais testes, mais "segurança", mas o outro lado da moeda é que isso faz a dependência de sempre utilizar IA aumentar a cada evolução de um projeto.

Mas tudo bem, entender as mudanças que acontecem e a nossa nova realidade é uma habilidade importante para não ficar para trás.

Porém, contrariando um pouco o novo "jeito certo de fazer as coisas", sem nadar muito contra a corrente, me dou a liberdade de cultivar um certo questionamento que sempre volta à minha cabeça:

> _O que posso fazer para não ficar tão dependente de todos esses novos processos?_

Não consegui até agora encontrar uma resposta simples, mas suspeito que uma alternativa seja usar a mesma tática dos treinamentos dos agentes e tentar "roubar um pouco do processo" o conhecimento que importa.

## Roubando o ladrão

Aproveitando as assinaturas comuns com _tokens_ quase de graça que temos disponíveis hoje, comecei a gerar projetos que ==não tinha tempo ou conhecimento técnico para construir==, já que num passado não tão distante, aprender algo novo podia demandar um bom tempo. 

Construir algo em uma "área diferente" forçava em certos contextos a absorver muitos _conhecimentos intermediários_ antes mesmo de começar a quebrar a cabeça tentando implementar a _primeira versão útil do novo programa_.

Mas gerar por gerar não faz muita diferença para o conhecimento de quem está atrás da cadeira do computador, e de certa forma, com gerações passivas só criamos algo que _"funciona"_, mas acabamos não sabendo explicar com muita certeza o _"como funciona"_. 

Aqui pode acabar surgindo a opinião comum de algumas pessoas que simplesmente ==não ligam por que algo funciona ou não==, e não vou ser hipócrita, às vezes também sou assim, e seria hipócrita em dizer que me interesso em saber 100% das decisões que fizeram meu projeto funcionar. 

_Mas tem partes que importam, e outras ++partes que importam muito mais!++_

## Abstração

A abstração é importante, é o que faz o desenvolvimento andar. 

Se em todo projeto de um novo sistema fosse necessário implementar do topo ao _uga uga_ da linguagem de máquina, seria melhor _continuar usando o bom e velho papel e a caneta_.

Tenho de admitir, muita coisa ficou mais simples e seria idiotice tentar argumentar o contrário, mas justamente por entender essas facilidades que a gente pode tentar ++surfar em toda essa geração contínua++ de linhas de códigos e textos.

## Geração de documentações contínuas

Não consigo ver vantagem em gerar qualquer tipo de programa desde o nível de estudos ou até mesmo de produção sem orientar os agentes para que criem uma documentação "explicativa" da arquitetura, tomadas de decisões importantes e implementações específicas que garantiram o funcionamento de todo o projeto. 

Eu não estou me referindo aqui a apenas _regras de negócio_, ou algo do gênero. Algumas abordagens como o `SDD` já criam algo do tipo, e suprem o objetivo delas. O que tento criar aqui **é um pouco diferente.**

No meu dia a dia, sempre que começo algo, ou logo após ter feito alguma coisa sair do papel e funcionar, imponho uma regra direta para que o agente "escreva uma documentação de como as coisas estão funcionando. Quero conseguir aprender com a evolução do projeto, considerando que eu trabalho como desenvolvedor". 

Não são sempre essas exatas palavras que entram em meus _prompts_, não replico isso como um pedido perfeito e sim como uma referência, algo que adapto dependendo do projeto e às vezes tenho que repetir mais de uma vez (mesmo estando nas regras). Os agentes têm a mania de deixar de fazer certas coisas quando o contexto aumenta. 

O resultado costuma ser parecido entre os projetos, mudando apenas o formato de estrutura de pastas às vezes, nada surpreendente, mas ajuda! A evolução natural disso é concretizar esse pedido em alguma _skill_ global, mas tenho preguiça e venho empurrando com a barriga. Quando fizer isso, volto aqui e coloco o link do repositório. 

O lado bom disso tudo é que o gasto com `tokens` no final é quase irrelevante (não posso provar isso com números, já que não testei, é mais por intuição), e sendo sincero, hoje é o melhor momento para não se preocupar muito com isso. Vamos nos aproveitar da situação e queimar a maior quantidade de `tokens`!

### Exemplo real

Caso tenha curiosidade, esse blog foi gerado utilizando [Hugo](https://gohugo.io/), meu agente fez quase tudo, menos os textos, dos quais não pretendo abrir mão, faz parte do meu hobby escrever os textos.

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

Segue esse [link](https://github.com/cj-2/cj-2.github.io/tree/main/docs) para visualizar essa parte da documentação.

Desde já, antes que uma ideia surja na sua cabeça para tentar me desestabilizar emocionalmente ~~contradizer~~, faço algumas ressalvas para não me vender como um hipócrita (reforçando novamente). 

> Não, ==eu não volto de forma instantânea== em cada projeto que crio e estudo tudo de uma vez.

Faço isso apenas quando arranjo tempo suficiente para tratar essas documentações com o carinho necessário exigido quando queremos entender e aprender algo de verdade. Caso contrário, só iria bater o olho em um amontoado de textos e converter todo esse esforço em algo "inútil". 

Seria uma perda de tempo.

Falando em tempo, outra coisa que podemos fazer é tentar economizar nosso tempo extraindo só o conteúdo mais relevante das documentações oficiais que já existem. Ideia essa que me leva a outro tipo de abordagem que estou tentando utilizar no meu dia a dia quando quero aprender algo novo.

## Documentações pessoais

Essa outra abordagem também não é nada muito fora da curva, se trata de criar uma espécie de documentação pessoal à medida que surge a necessidade de entender sobre um novo assunto, linguagem ou ferramenta.

A ideia aqui é matar a necessidade de ter de encarar enormes documentações, gerando o "resumo" do que sei que preciso ~~ou acho que sei~~. 

De certa forma, essa abordagem acaba necessitando de um pouco mais de experiência que a anterior, pois à medida que avançamos em um assunto, começamos a entender em qual ponto "falta conhecimento".

Considerando o meu caso (e de outros programadores), depois que aprendemos uma ou duas linguagens de programação, já temos uma boa noção do que precisamos saber para absorver bem mais uma.

Nesse caso, também tenho um repositório de exemplo, o **[personal-docs](https://github.com/cj-2/personal-docs)**.

Simples? Sim. Entretanto, as coisas simples costumam funcionar bem para mim.

### Nem sempre tudo é verdade

Uma grande ressalva aqui, por segurança de todos que estão lendo o artigo (e para mim também). 

Não confiem 100% nessas documentações geradas pelos agentes de IA, eles podem inventar coisas que não existem e até argumentar bem, justificando uma informação A ou B que tiraram ~~da bunda~~ de seus treinamentos. 

Usem de base, e sempre que encontrarem algo que não parece certo, ==é bem provável que não esteja mesmo.== 

Então questionem os textos e comparem com outras fontes, se necessário, peçam sempre que as suas documentações venham com links de referências e explicações externas de sites confiáveis e oficiais.

## Antes do texto acabar

Olha, o que funciona para mim pode não funcionar tão bem para você, estou ciente disso. Mas a ideia aqui é simples, é ==criar âncoras e artefatos pessoais== que te ajudem a aprender como caminhar nessa bagunça geral.

Lidar com todas essas mudanças que a IA fez ao entrar no meio do jogo não está sendo fácil para mim, e acredito que não esteja sendo fácil para você (considerando que tenha chegado nessa parte do texto).

As novas tecnologias que estão surgindo não são perfeitas e nunca serão, e continuar aprendendo sempre foi a chave para libertar as pessoas das correntes que vão surgindo.

Então continuem em movimento amigos. Não deixem a peteca cair!