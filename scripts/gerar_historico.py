#!/usr/bin/env python3
"""Gera data/historico.json: a lista de alterações (commits) do arquivo principal de cada post.

Roda no GitHub Actions ANTES do `hugo` (ver .github/workflows/hugo.yaml). Para cada
`content/posts/<pasta>/index.md` pergunta ao git quais commits mexeram NESSE arquivo (só nele:
imagens e outros arquivos da pasta não contam) e grava, por nome de pasta, do mais novo para o
mais antigo. O partial `historico-alteracoes.html` do tema lê esse JSON.

As datas vêm dos commits, nunca do front matter (que pode ser removido ou trocado a qualquer
momento). Os commits que contam são os do autor do blog: por regra do projeto (AGENTS.md), a IA
não commita textos de `content/`, então o histórico de um post só tem commits do dono.

Só usa a biblioteca padrão do Python. Se algo der errado (sem git, clone raso), o script avisa e
termina com sucesso SEM gravar nada: o site sai sem a lista, mas o deploy não é derrubado.

Uso local (da raiz do projeto):
    python scripts/gerar_historico.py
"""
import argparse
import json
import os
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

FUSO = timezone(timedelta(hours=-3))  # Brasília (o Brasil não tem mais horário de verão)
SEPARADOR = "\x1f"  # caractere de controle que não aparece em texto normal de commit
FORMATO_LOG = SEPARADOR.join(["%H", "%aI", "%s"])  # hash, data do autor (ISO) e assunto


class ErroHistorico(Exception):
    """Qualquer falha ao falar com o git."""


def _git(raiz, *args):
    try:
        r = subprocess.run(["git", *args], cwd=raiz, capture_output=True, text=True, encoding="utf-8")
    except FileNotFoundError as erro:
        raise ErroHistorico("o git não está instalado") from erro
    if r.returncode != 0:
        raise ErroHistorico(r.stderr.strip() or f"git {' '.join(args)} falhou")
    return r.stdout


def parsear_log(texto, repositorio_url):
    """Saída do `git log --format=FORMATO_LOG` -> lista de commits. Função pura (testada)."""
    commits = []
    for linha in texto.splitlines():
        if not linha.strip():
            continue
        hash_, data, assunto = linha.split(SEPARADOR, 2)  # o assunto pode conter o separador
        commits.append({
            "hash": hash_,
            "curto": hash_[:7],
            "data": datetime.fromisoformat(data).astimezone(FUSO).isoformat(),
            "assunto": assunto,
            "url": f"{repositorio_url}/commit/{hash_}" if repositorio_url else "",
        })
    return commits


def gerar(raiz, repositorio_url=""):
    """{nome da pasta do post: [commits do index.md, do mais novo para o mais antigo]}."""
    raiz = Path(raiz)
    historico = {}
    for arquivo in sorted(raiz.glob("content/posts/*/index.md")):
        relativo = arquivo.relative_to(raiz).as_posix()
        # --follow: continua o histórico mesmo se a pasta do post foi renomeada
        saida = _git(raiz, "log", "--follow", f"--format={FORMATO_LOG}", "--", relativo)
        commits = parsear_log(saida, repositorio_url)
        if commits:  # post ainda não commitado fica de fora
            historico[arquivo.parent.name] = commits
    return historico


def _aviso(texto):
    # "::warning::" vira uma anotação amarela na execução do GitHub Actions
    print(f"::warning::Histórico de alterações não gerado: {texto}")


def main(argv=None, env=None):
    env = os.environ if env is None else env
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--raiz", default=".", help="raiz do projeto (padrão: pasta atual)")
    p.add_argument("--saida", default=None, help="arquivo gerado (padrão: <raiz>/data/historico.json)")
    args = p.parse_args(argv)

    raiz = Path(args.raiz)
    destino = Path(args.saida) if args.saida else raiz / "data" / "historico.json"
    servidor, repo = env.get("GITHUB_SERVER_URL", ""), env.get("GITHUB_REPOSITORY", "")
    repositorio_url = f"{servidor}/{repo}" if servidor and repo else ""

    try:
        # Clone raso (sem o histórico todo) daria listas incompletas: melhor não mostrar nada.
        if _git(raiz, "rev-parse", "--is-shallow-repository").strip() == "true":
            raise ErroHistorico("o clone é raso (use fetch-depth: 0 no actions/checkout)")
        dados = gerar(raiz, repositorio_url)
    except ErroHistorico as erro:
        _aviso(str(erro))
        return 0

    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_text(json.dumps(dados, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    total = sum(len(v) for v in dados.values())
    print(f"{len(dados)} posts e {total} alterações gravados em {destino}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
