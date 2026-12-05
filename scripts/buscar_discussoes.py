#!/usr/bin/env python3
"""Busca os comentários dos leitores no GitHub Discussions e grava em data/discussoes.json.

Roda no GitHub Actions ANTES do `hugo` (ver .github/workflows/hugo.yaml). O site é estático, então
os comentários são uma "foto" tirada a cada build: o Hugo lê o JSON e gera o HTML.

Como as discussões se ligam aos posts: o TÍTULO da discussão é o caminho do post, por exemplo
`/posts/meu-post/` (o mesmo que `.RelPermalink` no Hugo). Só entram discussões da categoria
configurada (padrão: `comments`, o slug da categoria "Comments"). Ver docs/11-comentarios-github.md.

Só usa a biblioteca padrão do Python. Se algo der errado (sem token, API fora do ar), o script
avisa e termina com sucesso SEM gravar nada: o site sai sem a área de comentários dos leitores,
mas o deploy não é derrubado.

Uso local (precisa de um token com leitura de Discussions):
    GITHUB_TOKEN=... GITHUB_REPOSITORY=dono/repo python scripts/buscar_discussoes.py
"""
import argparse
import json
import os
import sys
import unicodedata
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

API = "https://api.github.com/graphql"
# Slug da categoria no GitHub. Ele nasce do NOME da categoria ("Comments" -> "comments"; um nome com
# acento gera slug com acento): confira com a consulta do docs/11. O workflow (hugo.yaml) tem o mesmo
# slug no `if` do job; se mudar um, mude o outro.
CATEGORIA_PADRAO = "comments"
# O Brasil não tem horário de verão desde 2019, então um deslocamento fixo basta (e não depende de
# banco de fusos instalado, que o Python do Windows não traz).
FUSO = timezone(timedelta(hours=-3))
LIMITE_PAGINAS = 100  # trava de segurança contra loop infinito

CAMPOS_COMENTARIO = """
  id createdAt bodyHTML isMinimized
  author { login url avatarUrl }
"""
CONSULTA = """
query($dono: String!, $repo: String!, $depois: String) {
  repository(owner: $dono, name: $repo) {
    discussions(first: 50, after: $depois, orderBy: {field: CREATED_AT, direction: ASC}) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number title url
        category { slug }
        comments(first: 100) {
          nodes {
            %(campos)s
            replies(first: 50) { nodes { %(campos)s } }
          }
        }
      }
    }
  }
}
""" % {"campos": CAMPOS_COMENTARIO}


class ErroDiscussoes(Exception):
    """Qualquer falha ao falar com o GitHub (rede, permissão, resposta estranha)."""


def _mesmo_slug(a, b):
    """Compara slugs com acento sem depender da forma do Unicode ("á" inteiro ou "a" + acento solto)."""
    return unicodedata.normalize("NFC", a) == unicodedata.normalize("NFC", b)


def normalizar_caminho(titulo):
    """'posts/um', ' /posts/um ' e '/posts/um/' viram '/posts/um/' (tolera erro de digitação)."""
    return "/" + titulo.strip().strip("/") + "/"


def _data_brasilia(iso):
    return datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(FUSO).isoformat()


def _autor(autor):
    if not autor:  # usuário que apagou a conta: o GitHub mostra "ghost"
        return {"login": "ghost", "url": "https://github.com/ghost", "avatar": ""}
    return {"login": autor["login"], "url": autor["url"], "avatar": autor.get("avatarUrl", "")}


def _converter_comentario(c):
    respostas = sorted(
        (_converter_comentario(r) for r in c.get("replies", {}).get("nodes", []) if not r["isMinimized"]),
        key=lambda r: r["data"],
    )
    return {
        "id": c["id"],
        "autor": _autor(c["author"]),
        "data": _data_brasilia(c["createdAt"]),
        "html": c["bodyHTML"],
        "respostas": respostas,
    }


def converter(discussoes, categoria):
    """Lista de discussões (formato GraphQL) -> {caminho do post: {numero, url, comentarios}}.

    Função pura, testada em tests/python/test_discussoes.py.
    """
    saida = {}
    for d in sorted(discussoes, key=lambda d: d["number"]):  # a mais antiga vence título repetido
        if not _mesmo_slug(d["category"]["slug"], categoria):
            continue
        caminho = normalizar_caminho(d["title"])
        if caminho in saida:
            continue
        comentarios = sorted(
            (_converter_comentario(c) for c in d["comments"]["nodes"] if not c["isMinimized"]),
            key=lambda c: c["data"],
        )
        saida[caminho] = {"numero": d["number"], "url": d["url"], "comentarios": comentarios}
    return saida


def requisicao_http(consulta, variaveis, token):
    """Faz a chamada ao GraphQL do GitHub. É trocada por uma falsa nos testes."""
    corpo = json.dumps({"query": consulta, "variables": variaveis}).encode("utf-8")
    req = urllib.request.Request(
        API,
        data=corpo,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
            "User-Agent": "blog-buscar-discussoes",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.load(resp)
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as erro:
        raise ErroDiscussoes(f"falha ao falar com o GitHub: {erro}") from erro


def buscar(dono, repo, token, requisitar=requisicao_http):
    """Devolve todas as discussões do repositório, página a página."""
    nos, depois = [], None
    for _ in range(LIMITE_PAGINAS):
        resposta = requisitar(CONSULTA, {"dono": dono, "repo": repo, "depois": depois}, token)
        if resposta.get("errors"):
            mensagens = "; ".join(e.get("message", "?") for e in resposta["errors"])
            raise ErroDiscussoes(f"o GitHub respondeu com erro: {mensagens}")
        try:
            pagina = resposta["data"]["repository"]["discussions"]
        except (KeyError, TypeError) as erro:
            raise ErroDiscussoes("resposta inesperada do GitHub (o repositório existe?)") from erro
        nos.extend(pagina["nodes"])
        if not pagina["pageInfo"]["hasNextPage"]:
            return nos
        depois = pagina["pageInfo"]["endCursor"]
    raise ErroDiscussoes("discussões demais: passou do limite de páginas")


def _aviso(texto):
    # "::warning::" vira uma anotação amarela na execução do GitHub Actions
    print(f"::warning::Comentários dos leitores não atualizados: {texto}")


def main(argv=None, env=None, requisicao=requisicao_http):
    env = os.environ if env is None else env
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--saida", default="data/discussoes.json", help="arquivo gerado (padrão: data/discussoes.json)")
    p.add_argument("--categoria", default=CATEGORIA_PADRAO, help=f"slug da categoria das discussões (padrão: {CATEGORIA_PADRAO})")
    args = p.parse_args(argv)

    token = env.get("GITHUB_TOKEN", "")
    repositorio = env.get("GITHUB_REPOSITORY", "")
    if not token or "/" not in repositorio:
        _aviso("faltam GITHUB_TOKEN e/ou GITHUB_REPOSITORY.")
        return 0
    dono, repo = repositorio.split("/", 1)
    try:
        dados = converter(buscar(dono, repo, token, requisicao), args.categoria)
    except ErroDiscussoes as erro:
        _aviso(str(erro))
        return 0

    destino = Path(args.saida)
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps(dados, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    total = sum(len(v["comentarios"]) for v in dados.values())
    print(f"{len(dados)} discussões e {total} comentários gravados em {destino}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
