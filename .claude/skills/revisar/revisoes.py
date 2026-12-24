#!/usr/bin/env python3
"""Ajudante da skill /revisar (somente biblioteca padrão do Python).

A skill lê os artigos e levanta SUGESTÕES de correção de escrita. Este script cuida da parte
mecânica e das travas de segurança: nunca escreve nos artigos, só cria páginas novas em
content/revisoes/. Comandos (rode a partir da raiz do projeto):

  python .claude/skills/revisar/revisoes.py listar
      Lista em JSON os artigos que podem ser revisados (publicados, rascunhos públicos e
      rascunhos comuns), com o hash da versão atual do texto e se ele mudou desde a última revisão.

  python .claude/skills/revisar/revisoes.py anteriores <pasta-do-artigo>
      Mostra as sugestões já feitas em revisões anteriores do artigo e se o trecho ainda está no
      texto (se está, o dono viu a sugestão e escolheu não aplicar: não repita).

  python .claude/skills/revisar/revisoes.py criar <pasta-do-artigo>
      Lê da entrada padrão um JSON {"resumo": "...", "sugestoes": [{"trecho", "sugestao",
      "motivo", "tipo"}]}, confere se cada trecho existe MESMO no artigo e cria a página
      content/revisoes/<data>-<pasta-do-artigo>/index.md. A data é a do relógio (nunca inventada).
      Se algo estiver errado, não grava nada.
"""
import argparse
import hashlib
import json
import re
import sys
from datetime import datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
POSTS = RAIZ / "content" / "posts"
REVISOES = RAIZ / "content" / "revisoes"


def agora():
    return datetime.now().astimezone().replace(microsecond=0)


def front_matter(texto):
    """Devolve o texto do front matter YAML (entre os dois '---' do topo), ou ''."""
    m = re.match(r"^---\s*\n(.*?)\n---\s*(\n|$)", texto, re.S)
    return m.group(1) if m else ""


def valor_bool(fm, chave):
    m = re.search(rf"^{chave}:\s*(\S+)", fm, re.M)
    return bool(m) and m.group(1).strip("\"'").lower() == "true"


def valor_texto(fm, chave):
    m = re.search(rf"^{chave}:\s*(.+)$", fm, re.M)
    return m.group(1).strip().strip("\"'") if m else ""


def hash_do_texto(caminho):
    return hashlib.sha256(Path(caminho).read_bytes()).hexdigest()[:12]


def normalizar(texto):
    """Junta qualquer sequência de espaços e quebras de linha em um espaço só (para comparar trechos)."""
    return re.sub(r"\s+", " ", texto).strip()


def tipo_do_post(fm):
    if not valor_bool(fm, "draft"):
        return "publicado"
    return "rascunho público" if valor_bool(fm, "publicDraft") else "rascunho"


def revisoes_do_post(pasta):
    """As páginas de revisão já criadas para o artigo, da mais antiga para a mais nova."""
    if not REVISOES.exists():
        return []
    achadas = []
    for caminho in REVISOES.glob("*/index.md"):
        fm = front_matter(caminho.read_text(encoding="utf-8"))
        if valor_texto(fm, "post") == pasta:
            achadas.append((valor_texto(fm, "date"), caminho, fm))
    return [(c, fm) for _, c, fm in sorted(achadas, key=lambda x: (x[0], x[1].parent.name))]


def listar():
    saida = []
    for caminho in sorted(POSTS.glob("*/index.md")):
        fm = front_matter(caminho.read_text(encoding="utf-8"))
        pasta = caminho.parent.name
        revisoes = revisoes_do_post(pasta)
        ultimo = valor_texto(revisoes[-1][1], "hash") if revisoes else None
        atual = hash_do_texto(caminho)
        saida.append({
            "pasta": pasta,
            "titulo": valor_texto(fm, "title"),
            "caminho": caminho.relative_to(RAIZ).as_posix(),
            "tipo": tipo_do_post(fm),
            "hash_atual": atual,
            "hash_ultima_revisao": ultimo,
            "mudou": atual != ultimo,
            "revisoes_existentes": len(revisoes),
        })
    print(json.dumps(saida, ensure_ascii=False, indent=2))


# ---------------------------------------------------------------- páginas de revisão

_ESPECIAIS = set("\\`*_[]<>#|~=+&")


def escapar(texto):
    """Põe uma barra antes dos caracteres que o Markdown trataria como formatação."""
    return "".join("\\" + c if c in _ESPECIAIS else c for c in normalizar(texto))


def desescapar(texto):
    return re.sub(r"\\(.)", r"\1", texto).strip()


def anteriores(pasta):
    caminho_post = POSTS / pasta / "index.md"
    if not caminho_post.exists():
        sys.exit(f"artigo não encontrado: {caminho_post}")
    texto = normalizar(caminho_post.read_text(encoding="utf-8"))
    saida = []
    for caminho, fm in revisoes_do_post(pasta):
        blocos = re.split(r"^### ", caminho.read_text(encoding="utf-8"), flags=re.M)[1:]
        for bloco in blocos:
            trecho = re.search(r"^- \*\*Trecho:\*\* (.+)$", bloco, re.M)
            sugestao = re.search(r"^- \*\*Sugestão:\*\* (.+)$", bloco, re.M)
            if not trecho:
                continue
            t = desescapar(trecho.group(1))
            saida.append({
                "revisao": caminho.parent.name,
                "trecho": t,
                "sugestao": desescapar(sugestao.group(1)) if sugestao else "",
                "ainda_no_texto": t in texto,
            })
    print(json.dumps(saida, ensure_ascii=False, indent=2))


def validar(dados, texto_do_post):
    """Devolve (resumo, sugestoes limpas). Qualquer problema vira SystemExit (nada é gravado)."""
    if not isinstance(dados, dict):
        sys.exit("o JSON precisa ser um objeto com 'resumo' e 'sugestoes'")
    resumo = str(dados.get("resumo", "")).strip()
    if not resumo:
        sys.exit("falta o campo 'resumo' (uma frase sobre o que foi visto, mesmo que não haja sugestões)")
    brutas = dados.get("sugestoes", [])
    if not isinstance(brutas, list):
        sys.exit("'sugestoes' precisa ser uma lista")
    texto = normalizar(texto_do_post)
    limpas, erros = [], []
    for i, s in enumerate(brutas, 1):
        trecho = normalizar(str(s.get("trecho", ""))) if isinstance(s, dict) else ""
        sugestao = normalizar(str(s.get("sugestao", ""))) if isinstance(s, dict) else ""
        if not trecho or not sugestao:
            erros.append(f"sugestão {i}: faltam 'trecho' e/ou 'sugestao'")
        elif trecho not in texto:
            erros.append(f"sugestão {i}: o trecho não está no artigo (copie exatamente como está): {trecho!r}")
        elif trecho == sugestao:
            erros.append(f"sugestão {i}: a sugestão é igual ao trecho: {trecho!r}")
        else:
            limpas.append({
                "trecho": trecho,
                "sugestao": sugestao,
                "motivo": normalizar(str(s.get("motivo", ""))),
                "tipo": normalizar(str(s.get("tipo", ""))),
            })
    if erros:
        sys.exit("nada foi gravado:\n- " + "\n- ".join(erros))
    return resumo, limpas


def montar_pagina(titulo_post, pasta, rascunho, momento, hash_, resumo, sugestoes):
    cabecalho = [
        "---",
        f"title: {json.dumps('Revisão: ' + titulo_post, ensure_ascii=False)}",
        f"date: {momento.isoformat()}",
        f"draft: {'true' if rascunho else 'false'}",
        f"post: {json.dumps(pasta)}",
        f"hash: {json.dumps(hash_)}",
        f"description: {json.dumps(f'{len(sugestoes)} sugestões de escrita para o post.' if len(sugestoes) != 1 else '1 sugestão de escrita para o post.', ensure_ascii=False)}",
        "---",
        "",
    ]
    corpo = [escapar(resumo), ""]
    if sugestoes:
        for n, s in enumerate(sugestoes, 1):
            etiqueta = f" ({escapar(s['tipo'])})" if s["tipo"] else ""
            corpo += [f"### {n}{etiqueta}", "", f"- **Trecho:** {escapar(s['trecho'])}",
                      f"- **Sugestão:** {escapar(s['sugestao'])}"]
            if s["motivo"]:
                corpo.append(f"- **Por quê:** {escapar(s['motivo'])}")
            corpo.append("")
    else:
        corpo += ["Nenhuma sugestão desta vez.", ""]
    return "\n".join(cabecalho + corpo)


def criar(pasta):
    caminho_post = POSTS / pasta / "index.md"
    if not caminho_post.exists():
        sys.exit(f"artigo não encontrado: {caminho_post}")
    try:
        dados = json.loads(sys.stdin.read())
    except json.JSONDecodeError as erro:
        sys.exit(f"JSON inválido: {erro}")

    texto_post = caminho_post.read_text(encoding="utf-8")
    resumo, sugestoes = validar(dados, texto_post)
    fm = front_matter(texto_post)
    momento = agora()
    # Revisão de rascunho comum nasce como rascunho: não vai ao ar com trechos de um texto que
    # o dono ainda não decidiu publicar.
    rascunho = tipo_do_post(fm) == "rascunho"

    pagina = montar_pagina(valor_texto(fm, "title") or pasta, pasta, rascunho, momento,
                           hash_do_texto(caminho_post), resumo, sugestoes)
    base = f"{momento.strftime('%Y-%m-%d-%H%M%S')}-{pasta}"
    destino, n = REVISOES / base, 2
    while destino.exists():  # duas revisões no mesmo segundo: nunca sobrescreve
        destino = REVISOES / f"{base}-{n}"
        n += 1
    destino.mkdir(parents=True)
    (destino / "index.md").write_text(pagina, encoding="utf-8")
    print(f"ok: revisão de '{pasta}' gravada em {destino.relative_to(RAIZ).as_posix()}/index.md "
          f"({len(sugestoes)} sugestões, {'rascunho' if rascunho else 'publicada'})")


if __name__ == "__main__":
    # No Windows o console usa cp1252: sem isto, acentos saem trocados (e a entrada também).
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    sys.stdin.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="Ajudante da skill /revisar", usage=__doc__)
    sp = ap.add_subparsers(dest="cmd", required=True)
    sp.add_parser("listar")
    p_ant = sp.add_parser("anteriores")
    p_ant.add_argument("pasta")
    p_cr = sp.add_parser("criar")
    p_cr.add_argument("pasta")
    a = ap.parse_args()
    if a.cmd == "listar":
        listar()
    elif a.cmd == "anteriores":
        anteriores(a.pasta)
    else:
        criar(a.pasta)
