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
      "motivo", "tipo"}]} (a linha de cada trecho é calculada aqui, não informada) (para "site", cada sugestão traz também "arquivo"; opcional:
      "segunda_leitura": true, quando um segundo agente conferiu as sugestões, e então cada sugestão
      pode trazer "conferencia": {"veredito": confirmada|ajustada|duvidosa|nova, "comentario",
      "original"}; nada é descartado, tudo aparece na página), confere se cada trecho existe MESMO no artigo e cria a página
      content/revisoes/<data>-<pasta-do-artigo>/index.md. A data é a do relógio (nunca inventada).
      Se algo estiver errado, não grava nada.
"""
import argparse
import difflib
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


def ocorrencias(bruto, trecho):
    """Onde o trecho aparece no texto original: lista de (inicio, fim_inclusivo, linha_ini, linha_fim).

    A busca ignora diferenças de espaço e quebra de linha (como a validação do trecho). As linhas são
    numeradas como um editor numera (a partir de 1, contando o front matter)."""
    letras, posicoes, espaco_antes = [], [], True
    for i, c in enumerate(bruto):
        if c.isspace():
            if not espaco_antes:
                letras.append(" ")
                posicoes.append(i)
            espaco_antes = True
        else:
            letras.append(c)
            posicoes.append(i)
            espaco_antes = False
    normal = "".join(letras)
    achadas, inicio = [], normal.find(trecho)
    while inicio != -1 and trecho:
        ini, fim = posicoes[inicio], posicoes[inicio + len(trecho) - 1]
        achadas.append((ini, fim, bruto.count("\n", 0, ini) + 1, bruto.count("\n", 0, fim) + 1))
        inicio = normal.find(trecho, inicio + len(trecho))
    return achadas


def texto_das_linhas(achadas):
    """"6", "6 a 7" ou "6, 8" (até 5 ocorrências, depois "(e mais N)"), sem repetir a mesma linha."""
    pares = []
    for _, _, a, b in achadas:
        if (a, b) not in pares:
            pares.append((a, b))
    nomes = [str(a) if a == b else f"{a} a {b}" for a, b in pares]
    texto = ", ".join(nomes[:5])
    return texto + (f" (e mais {len(nomes) - 5})" if len(nomes) > 5 else "")


def contexto_da_frase(bruto, ini, fim, limite=90):
    """(antes, depois): o pedaço da frase em volta do trecho, com "…" onde foi cortado por ser longo."""
    colapsa = lambda t: re.sub(r"\s+", " ", t)
    inicio_linha = bruto.rfind("\n", 0, ini) + 1
    fim_linha = bruto.find("\n", fim)
    fim_linha = len(bruto) if fim_linha == -1 else fim_linha
    antes, depois = colapsa(bruto[inicio_linha:ini]).lstrip(), colapsa(bruto[fim + 1:fim_linha]).rstrip()
    fins = list(re.finditer(r"(?<!\b\d)[.!?…]\s+", antes))  # "1. " de lista não termina frase
    if fins:
        antes = antes[fins[-1].end():]
    m = re.search(r"(?<!\b\d)[.!?…](\s|$)", depois)
    if m:
        depois = depois[:m.start() + 1]
    if len(antes) > limite:
        corte = antes[-limite:]
        antes = "…" + (corte.split(" ", 1)[1] if " " in corte else corte)  # começa numa palavra inteira
    if len(depois) > limite:
        depois = depois[:limite].rsplit(" ", 1)[0] + "…"
    return antes, depois


TOKENS = re.compile(r"\s+|\w+|[^\w\s]")


def escapar_literal(texto):
    """Como escapar(), mas sem mexer nos espaços (usado em pedaços de uma frase)."""
    return "".join("\\" + c if c in _ESPECIAIS else c for c in texto)


def em_negrito(texto):
    """**texto** sem deixar espaço colado nos asteriscos (o Markdown não aceitaria)."""
    miolo = texto.strip()
    if not miolo:
        return escapar_literal(texto)
    esq, dir_ = texto[:len(texto) - len(texto.lstrip())], texto[len(texto.rstrip()):]
    return f"{escapar_literal(esq)}**{escapar_literal(miolo)}**{escapar_literal(dir_)}"


def marcar_diferencas(a, b):
    """(a, b) em Markdown, com **negrito** só nas palavras que mudam de um para o outro."""
    ta, tb = TOKENS.findall(a), TOKENS.findall(b)
    saida_a, saida_b = [], []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, ta, tb, autojunk=False).get_opcodes():
        pa, pb = "".join(ta[i1:i2]), "".join(tb[j1:j2])
        if op == "equal":
            saida_a.append(escapar_literal(pa))
            saida_b.append(escapar_literal(pb))
        else:
            saida_a.append(em_negrito(pa))
            saida_b.append(em_negrito(pb))
    return "".join(saida_a), "".join(saida_b)


def citacao(antes, marcado, depois):
    """Uma citação (>) com o trecho no meio da frase. Protege começo que viraria lista."""
    texto = escapar_literal(antes) + marcado + escapar_literal(depois)
    texto = re.sub(r"^(\d+)([.)])", lambda m: m.group(1) + "\\" + m.group(2), texto)
    texto = re.sub(r"^([-:])", lambda m: "\\" + m.group(1), texto)
    return "> " + texto


def textos_do_alvo(alvo):
    """{arquivo: texto normalizado} do alvo. Artigo: uma chave só (None). Site: um por arquivo."""
    if alvo == SITE:
        return {a: normalizar((RAIZ / a).read_text(encoding="utf-8")) for a in arquivos_do_site()}
    caminho = POSTS / alvo / "index.md"
    if not caminho.exists():
        sys.exit(f"artigo não encontrado: {caminho}")
    return {None: normalizar(caminho.read_text(encoding="utf-8"))}


def sugestoes_da_pagina(caminho, fm):
    """As sugestões de uma revisão já gravada. Páginas novas guardam tudo no front matter
    (`sugestoes:`, JSON); as primeiras revisões, que usavam lista no corpo, ainda são lidas."""
    bruto = valor_texto(fm, "sugestoes")
    if bruto:
        try:
            return json.loads(bruto)
        except json.JSONDecodeError:
            pass
    saida = []
    for bloco in re.split(r"^### ", caminho.read_text(encoding="utf-8"), flags=re.M)[1:]:
        trecho = re.search(r"^- \*\*Trecho:\*\* (.+)$", bloco, re.M)
        if not trecho:
            continue
        sugestao = re.search(r"^- \*\*Sugestão:\*\* (.+)$", bloco, re.M)
        arquivo = re.search(r"^- \*\*Arquivo:\*\* (.+)$", bloco, re.M)
        item = {"trecho": desescapar(trecho.group(1)), "sugestao": desescapar(sugestao.group(1)) if sugestao else ""}
        if arquivo:
            item["arquivo"] = desescapar(arquivo.group(1))
        saida.append(item)
    return saida


def anteriores(alvo):
    textos = textos_do_alvo(alvo)
    saida = []
    for caminho, fm in revisoes_do_post(alvo):
        for sg in sugestoes_da_pagina(caminho, fm):
            item = {"revisao": caminho.parent.name}
            if alvo == SITE:
                item["arquivo"] = sg.get("arquivo", "")
                ainda = sg["trecho"] in textos.get(item["arquivo"], "")
            else:
                ainda = sg["trecho"] in textos[None]
            item.update({"trecho": sg["trecho"], "sugestao": sg.get("sugestao", ""), "ainda_no_texto": ainda})
            saida.append(item)
    print(json.dumps(saida, ensure_ascii=False, indent=2))


VEREDITOS = ("confirmada", "ajustada", "duvidosa", "nova")


def validar_conferencia(c, sugestao_atual, segunda):
    """Devolve a mensagem do problema, ou None se a conferência da segunda leitura está certa."""
    if not segunda:
        return "'conferencia' só vale com \"segunda_leitura\": true"
    if not isinstance(c, dict) or c.get("veredito") not in VEREDITOS:
        return f"'conferencia' precisa ser {{\"veredito\": {'|'.join(VEREDITOS)}, ...}} (nada é descartado)"
    comentario = normalizar(str(c.get("comentario", "")))
    if c["veredito"] in ("ajustada", "duvidosa", "nova") and not comentario:
        return f"veredito '{c['veredito']}' exige um 'comentario' explicando"
    if c["veredito"] == "ajustada":
        original = normalizar(str(c.get("original", "")))
        if not original:
            return "veredito 'ajustada' exige a sugestão 'original' do primeiro agente"
        if original == sugestao_atual:
            return "a sugestão 'ajustada' é igual à 'original'"
    return None


def limpar_conferencia(c):
    saida = {"veredito": c["veredito"], "comentario": normalizar(str(c.get("comentario", "")))}
    if c["veredito"] == "ajustada":
        saida["original"] = normalizar(str(c["original"]))
    return saida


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
    segunda = dados.get("segunda_leitura", False)
    if not isinstance(segunda, bool):
        sys.exit("'segunda_leitura' precisa ser true ou false")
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
            if "conferencia" in s:
                problema = validar_conferencia(s["conferencia"], item["sugestao"], segunda)
                if problema:
                    erros.append(f"sugestão {i}: {problema}")
                    continue
                item["conferencia"] = limpar_conferencia(s["conferencia"])
            limpas.append(item)
    if erros:
        sys.exit("nada foi gravado:\n- " + "\n- ".join(erros))
    return resumo, limpas, segunda


def texto_da_segunda_leitura(sugestoes):
    """Frase que a página mostra quando um segundo agente conferiu as sugestões."""
    contagem = {v: sum(1 for x in sugestoes if x.get("conferencia", {}).get("veredito") == v)
                for v in ("ajustada", "duvidosa", "nova")}
    plural = {"ajustada": "ajustadas", "duvidosa": "duvidosas", "nova": "novas"}
    partes = [f"{n} {v if n == 1 else plural[v]}" for v, n in contagem.items() if n]
    if not partes:
        return "Um segundo agente releu o texto e a lista e confirmou todas as sugestões (segunda leitura)."
    return ("Passou por uma segunda leitura de outro agente: " + ", ".join(partes) +
            ". Nada foi descartado: cada comentário dele aparece abaixo, e a decisão é sua.")


# Ordem em que os tipos aparecem na página; o que não está aqui vem depois, em ordem alfabética,
# e as sugestões sem tipo (ou "outro") ficam por último, em "Outros".
ORDEM_DOS_TIPOS = ["ortografia", "acentuação", "crase", "concordância", "regência", "pontuação",
                   "digitação", "repetição", "clareza"]


def nome_do_tipo(tipo):
    t = normalizar(tipo).lower()
    return "Outros" if t in ("", "outro", "outros") else t[:1].upper() + t[1:]


def chave_do_tipo(nome):
    t = nome.lower()
    if nome == "Outros":
        return (2, 0, "")
    return (0, ORDEM_DOS_TIPOS.index(t), "") if t in ORDEM_DOS_TIPOS else (1, 0, t)


def bloco_da_sugestao(sg):
    """O trecho da sugestão como seção: título com a linha, a frase em citação (antes e depois, com
    negrito no que muda), o motivo e, se houver, a segunda leitura."""
    achadas, ctx = sg.get("_ocorrencias") or [], ("", "")
    if achadas:
        ctx = contexto_da_frase(sg["_bruto"], achadas[0][0], achadas[0][1])
    antes, depois = ctx
    em_a, em_b = marcar_diferencas(sg["trecho"], sg["sugestao"])
    linhas = sg.get("linhas", "")
    rotulo = ("Linhas " if ("," in linhas or " a " in linhas) else "Linha ") + linhas if linhas else "Trecho"
    titulo = f"### {rotulo}" + (f" em `{sg['arquivo']}`" if sg.get("arquivo") else "")
    conf = sg.get("conferencia")
    bloco = [titulo, "", "Como está:", "", citacao(antes, em_a, depois), "", "Como poderia ficar:", "",
             citacao(antes, em_b, depois), ""]
    if conf and conf["veredito"] == "ajustada":
        original_a, original_b = marcar_diferencas(sg["trecho"], conf["original"])
        bloco += ["Sugestão original do primeiro agente:", "", citacao(antes, original_b, depois), ""]
    if sg.get("motivo"):
        bloco += [f"**Por quê:** {escapar(sg['motivo'])}", ""]
    if conf and conf["veredito"] != "confirmada":
        bloco += [f"**Segunda leitura ({conf['veredito']}):** {escapar(conf['comentario'])}", ""]
    return bloco


def montar_pagina(titulo, alvo, rascunho, momento, hash_ou_hashes, resumo, sugestoes, segunda=False):
    n = len(sugestoes)
    de_que = "para os textos do site" if alvo == SITE else "para o post"
    descricao = f"{n} sugestões de escrita {de_que}." if n != 1 else f"1 sugestão de escrita {de_que}."
    dados = [{k: v for k, v in sg.items() if not k.startswith("_")} for sg in sugestoes]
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
    cabecalho += [f"description: {json.dumps(descricao, ensure_ascii=False)}",
                  f"sugestoes: {json.dumps(dados, ensure_ascii=False)}", "---", ""]
    corpo = [escapar(resumo), ""]
    if segunda:
        corpo += [f"_{texto_da_segunda_leitura(sugestoes)}_", ""]
    if sugestoes:
        grupos = {}
        for sg in sugestoes:
            grupos.setdefault(nome_do_tipo(sg.get("tipo", "")), []).append(sg)
        # os tipos com mais sugestões primeiro; empate pela ordem fixa; "Outros" sempre por último
        for nome in sorted(grupos, key=lambda n: (n == "Outros", -len(grupos[n]), chave_do_tipo(n))):
            itens = sorted(grupos[nome], key=lambda x: (x.get("arquivo", ""), (x.get("_ocorrencias") or [(0, 0, 0, 0)])[0][2]))
            corpo += [f"## {escapar(nome)} ({len(itens)})", ""]
            for sg in itens:
                corpo += bloco_da_sugestao(sg)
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
    brutos = {}  # texto original de cada arquivo (com as quebras de linha), para numerar as linhas
    for sg in sugestoes:
        arquivo = sg.get("arquivo")
        if arquivo not in brutos:
            caminho = RAIZ / arquivo if arquivo else POSTS / alvo / "index.md"
            brutos[arquivo] = caminho.read_text(encoding="utf-8")
        sg["_bruto"] = brutos[arquivo]
        sg["_ocorrencias"] = ocorrencias(brutos[arquivo], sg["trecho"])
        sg["linhas"] = texto_das_linhas(sg["_ocorrencias"])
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
