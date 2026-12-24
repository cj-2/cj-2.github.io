#!/usr/bin/env python3
"""Ajudante da skill /revisar (somente biblioteca padrão do Python).

A skill lê os artigos e levanta SUGESTÕES de correção de escrita. Este script cuida da parte
mecânica e das travas de segurança: nunca escreve nos artigos, só cria páginas novas em
content/revisoes/. Comandos (rode a partir da raiz do projeto):

  python .claude/skills/revisar/revisoes.py listar
      Lista em JSON o que pode ser revisado, com o hash da versão atual do texto e se ele mudou
      desde a última revisão: os artigos (publicados, rascunhos públicos e rascunhos comuns) e,
      como um item à parte chamado "site", os textos do site (interface, menu, páginas fixas,
      templates e dados), com a lista dos arquivos que mudaram.

  python .claude/skills/revisar/revisoes.py anteriores <pasta-do-artigo | site>
      Mostra as sugestões já feitas em revisões anteriores do artigo e se o trecho ainda está no
      texto (se está, o dono viu a sugestão e escolheu não aplicar: não repita).

  python .claude/skills/revisar/revisoes.py criar <pasta-do-artigo | site>
      Lê da entrada padrão um JSON {"resumo": "...", "sugestoes": [{"trecho", "sugestao",
      "motivo", "tipo"}]} (para "site", cada sugestão traz também "arquivo"; opcional:
      "segunda_leitura": {"descartadas": N, "adicionadas": N}, o que o segundo agente conferiu), confere se cada trecho existe MESMO no artigo e cria a página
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
SITE = "site"  # alvo especial: os textos do site, em vez de um artigo

# Onde ficam os textos do SITE (relativo à raiz). Só o que o visitante pode ler: configuração e
# menu, páginas fixas, dados, templates e os textos do JavaScript do tema. Fora: posts (têm
# revisão própria), docs, tests, CSS, comentários dos agentes.
SITE_PADROES = [
    "hugo.toml",
    "data/*.json",
    "content/_index.md",
    "content/*/_index.md",
    "themes/lume/hugo.toml",
    "themes/lume/layouts/**/*.html",
    "themes/lume/assets/js/*.js",
]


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


def arquivos_do_site():
    """Os arquivos de texto do site, como caminhos relativos à raiz (com /), em ordem alfabética."""
    achados = set()
    for padrao in SITE_PADROES:
        for caminho in RAIZ.glob(padrao):
            if caminho.is_file():
                achados.add(caminho.relative_to(RAIZ).as_posix())
    # data/ também guarda arquivos GERADOS ou crescentes; nada disso é texto de interface
    return sorted(a for a in achados if not a.startswith(("data/comentarios/", "data/discussoes", "data/historico")))


def revisoes_do_post(pasta):
    """As páginas de revisão já criadas para o alvo (pasta do artigo ou "site"), da mais antiga à mais nova."""
    if not REVISOES.exists():
        return []
    chave = "alvo" if pasta == SITE else "post"
    achadas = []
    for caminho in REVISOES.glob("*/index.md"):
        fm = front_matter(caminho.read_text(encoding="utf-8"))
        if valor_texto(fm, chave) == pasta:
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
    item_site = item_do_site()
    if item_site:
        saida.append(item_site)
    print(json.dumps(saida, ensure_ascii=False, indent=2))


def hashes_do_site():
    return {a: hash_do_texto(RAIZ / a) for a in arquivos_do_site()}


def item_do_site():
    """O item "site" do listar: None se não houver nenhum arquivo de texto do site."""
    atuais = hashes_do_site()
    if not atuais:
        return None
    revisoes = revisoes_do_post(SITE)
    ultimos = {}
    if revisoes:
        try:
            ultimos = json.loads(valor_texto(revisoes[-1][1], "hashes") or "{}")
        except json.JSONDecodeError:
            ultimos = {}
    mudados = [a for a, h in atuais.items() if ultimos.get(a) != h]
    return {
        "pasta": SITE,
        "titulo": "Textos do site",
        "caminho": None,
        "tipo": "site",
        "arquivos": list(atuais),
        "arquivos_mudados": mudados,
        "mudou": bool(mudados),
        "revisoes_existentes": len(revisoes),
    }


# ---------------------------------------------------------------- páginas de revisão

_ESPECIAIS = set("\\`*_[]<>#|~=+&")


def escapar(texto):
    """Põe uma barra antes dos caracteres que o Markdown trataria como formatação."""
    return "".join("\\" + c if c in _ESPECIAIS else c for c in normalizar(texto))


def desescapar(texto):
    return re.sub(r"\\(.)", r"\1", texto).strip()


def textos_do_alvo(alvo):
    """{arquivo: texto normalizado} do alvo. Artigo: uma chave só (None). Site: um por arquivo."""
    if alvo == SITE:
        return {a: normalizar((RAIZ / a).read_text(encoding="utf-8")) for a in arquivos_do_site()}
    caminho = POSTS / alvo / "index.md"
    if not caminho.exists():
        sys.exit(f"artigo não encontrado: {caminho}")
    return {None: normalizar(caminho.read_text(encoding="utf-8"))}


def anteriores(alvo):
    textos = textos_do_alvo(alvo)
    saida = []
    for caminho, fm in revisoes_do_post(alvo):
        blocos = re.split(r"^### ", caminho.read_text(encoding="utf-8"), flags=re.M)[1:]
        for bloco in blocos:
            trecho = re.search(r"^- \*\*Trecho:\*\* (.+)$", bloco, re.M)
            sugestao = re.search(r"^- \*\*Sugestão:\*\* (.+)$", bloco, re.M)
            arquivo = re.search(r"^- \*\*Arquivo:\*\* (.+)$", bloco, re.M)
            if not trecho:
                continue
            t = desescapar(trecho.group(1))
            item = {"revisao": caminho.parent.name}
            if alvo == SITE:
                nome = desescapar(arquivo.group(1)) if arquivo else ""
                item["arquivo"] = nome
                ainda = t in textos.get(nome, "")
            else:
                ainda = t in textos[None]
            item.update({"trecho": t, "sugestao": desescapar(sugestao.group(1)) if sugestao else "",
                         "ainda_no_texto": ainda})
            saida.append(item)
    print(json.dumps(saida, ensure_ascii=False, indent=2))


def validar(dados, textos, site):
    """Devolve (resumo, sugestoes limpas). Qualquer problema vira SystemExit (nada é gravado)."""
    if not isinstance(dados, dict):
        sys.exit("o JSON precisa ser um objeto com 'resumo' e 'sugestoes'")
    resumo = str(dados.get("resumo", "")).strip()
    if not resumo:
        sys.exit("falta o campo 'resumo' (uma frase sobre o que foi visto, mesmo que não haja sugestões)")
    brutas = dados.get("sugestoes", [])
    if not isinstance(brutas, list):
        sys.exit("'sugestoes' precisa ser uma lista")
    segunda = dados.get("segunda_leitura")
    if segunda is not None:
        conta = lambda k: segunda.get(k) if isinstance(segunda, dict) else None
        if not all(isinstance(conta(k), int) and not isinstance(conta(k), bool) and conta(k) >= 0
                   for k in ("descartadas", "adicionadas")):
            sys.exit("'segunda_leitura' precisa ser {\"descartadas\": N, \"adicionadas\": N} com números inteiros >= 0")
    limpas, erros = [], []
    for i, s in enumerate(brutas, 1):
        ok = isinstance(s, dict)
        trecho = normalizar(str(s.get("trecho", ""))) if ok else ""
        sugestao = normalizar(str(s.get("sugestao", ""))) if ok else ""
        arquivo = str(s.get("arquivo", "")).strip().replace("\\", "/") if ok and site else None
        if not trecho or not sugestao:
            erros.append(f"sugestão {i}: faltam 'trecho' e/ou 'sugestao'")
            continue
        if site:
            if arquivo not in textos:
                erros.append(f"sugestão {i}: 'arquivo' precisa ser um dos arquivos do site (veja 'listar'): {arquivo!r}")
                continue
            texto, onde = textos[arquivo], f"no arquivo {arquivo}"
        else:
            texto, onde = textos[None], "no artigo"
        if trecho not in texto:
            erros.append(f"sugestão {i}: o trecho não está {onde} (copie exatamente como está): {trecho!r}")
        elif trecho == sugestao:
            erros.append(f"sugestão {i}: a sugestão é igual ao trecho: {trecho!r}")
        else:
            item = {
                "trecho": trecho,
                "sugestao": sugestao,
                "motivo": normalizar(str(s.get("motivo", ""))),
                "tipo": normalizar(str(s.get("tipo", ""))),
            }
            if site:
                item["arquivo"] = arquivo
            limpas.append(item)
    if erros:
        sys.exit("nada foi gravado:\n- " + "\n- ".join(erros))
    return resumo, limpas, segunda


def texto_da_segunda_leitura(segunda):
    """Frase que a página mostra quando um segundo agente conferiu as sugestões."""
    d, a = segunda["descartadas"], segunda["adicionadas"]
    if not d and not a:
        return "Um segundo agente releu o texto e a lista e confirmou todas as sugestões (segunda leitura)."
    partes = []
    if d:
        partes.append(f"{d} {'sugestão descartada' if d == 1 else 'sugestões descartadas'} por estar{'em' if d != 1 else ''} duvidosa{'s' if d != 1 else ''}")
    if a:
        partes.append(f"{a} {'adicionada' if a == 1 else 'adicionadas'}")
    return "Passou por uma segunda leitura de outro agente: " + " e ".join(partes) + "."


def montar_pagina(titulo, alvo, rascunho, momento, hash_ou_hashes, resumo, sugestoes, segunda=None):
    n = len(sugestoes)
    de_que = "para os textos do site" if alvo == SITE else "para o post"
    descricao = f"{n} sugestões de escrita {de_que}." if n != 1 else f"1 sugestão de escrita {de_que}."
    cabecalho = [
        "---",
        f"title: {json.dumps('Revisão: ' + titulo, ensure_ascii=False)}",
        f"date: {momento.isoformat()}",
        f"draft: {'true' if rascunho else 'false'}",
    ]
    if alvo == SITE:
        # uma linha só (JSON é YAML válido): o script lê de volta com json.loads
        cabecalho += [f'alvo: "{SITE}"', f"hashes: {json.dumps(hash_ou_hashes, ensure_ascii=False, sort_keys=True)}"]
    else:
        cabecalho += [f"post: {json.dumps(alvo)}", f"hash: {json.dumps(hash_ou_hashes)}"]
    cabecalho += [f"description: {json.dumps(descricao, ensure_ascii=False)}", "---", ""]
    corpo = [escapar(resumo), ""]
    if segunda is not None:
        corpo += [f"_{texto_da_segunda_leitura(segunda)}_", ""]
    if sugestoes:
        for i, sg in enumerate(sugestoes, 1):
            etiqueta = f" ({escapar(sg['tipo'])})" if sg["tipo"] else ""
            corpo += [f"### {i}{etiqueta}", ""]
            if "arquivo" in sg:
                corpo.append(f"- **Arquivo:** {escapar(sg['arquivo'])}")
            corpo += [f"- **Trecho:** {escapar(sg['trecho'])}", f"- **Sugestão:** {escapar(sg['sugestao'])}"]
            if sg["motivo"]:
                corpo.append(f"- **Por quê:** {escapar(sg['motivo'])}")
            corpo.append("")
    else:
        corpo += ["Nenhuma sugestão desta vez.", ""]
    return "\n".join(cabecalho + corpo)


def criar(alvo):
    textos = textos_do_alvo(alvo)  # também confere se o artigo existe
    try:
        dados = json.loads(sys.stdin.read())
    except json.JSONDecodeError as erro:
        sys.exit(f"JSON inválido: {erro}")

    resumo, sugestoes, segunda = validar(dados, textos, alvo == SITE)
    momento = agora()
    if alvo == SITE:
        # Texto do site já é público (está no repositório e no ar): a revisão nasce publicada.
        titulo, rascunho, marca = "textos do site", False, hashes_do_site()
    else:
        caminho_post = POSTS / alvo / "index.md"
        fm = front_matter(caminho_post.read_text(encoding="utf-8"))
        titulo, marca = valor_texto(fm, "title") or alvo, hash_do_texto(caminho_post)
        # Revisão de rascunho comum nasce como rascunho: não vai ao ar com trechos de um texto
        # que o dono ainda não decidiu publicar.
        rascunho = tipo_do_post(fm) == "rascunho"

    pagina = montar_pagina(titulo, alvo, rascunho, momento, marca, resumo, sugestoes, segunda)
    base = f"{momento.strftime('%Y-%m-%d-%H%M%S')}-{alvo}"
    destino, n = REVISOES / base, 2
    while destino.exists():  # duas revisões no mesmo segundo: nunca sobrescreve
        destino = REVISOES / f"{base}-{n}"
        n += 1
    destino.mkdir(parents=True)
    (destino / "index.md").write_text(pagina, encoding="utf-8")
    print(f"ok: revisão de '{alvo}' gravada em {destino.relative_to(RAIZ).as_posix()}/index.md "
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
