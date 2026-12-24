---
title: Artigo com carrossel de teste
description: Artigo fictício com um carrossel de imagens, usado só nos testes.
date: 2026-11-03
draft: false
tags: ["teste"]
build:
  publishResources: false
---

Texto fictício antes do carrossel.

{{< carrossel titulo="Fotos fictícias" >}}
![Quadrado vermelho](grande.png "Primeira legenda")

![Quadrado verde](media.png)

![Retângulo alto amarelo](alta.png)

![Quadrado azul](pequena.png)
{{< /carrossel >}}

Texto fictício depois do carrossel.

![Imagem solta fora do carrossel](media.png#pequena)
