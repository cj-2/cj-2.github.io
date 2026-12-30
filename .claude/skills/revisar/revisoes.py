#!/usr/bin/env python3
"""Ajudante da skill /revisar (somente biblioteca padrão do Python).

A skill lê os artigos e levanta SUGESTÕES de correção de escrita; um segundo agente (o
`conferente-de-revisao`) valida cada uma. Este script cuida da parte mecânica e das travas de
segurança: nunca escreve nos artigos; a única coisa que grava é o `revisoes.json` da pasta de
cada post (content/posts/<pasta>/revisoes.json). Quem lê esse arquivo e marca `aceita`,
`descartada` é o plugin do Obsidian (ver docs/16-revisoes.md).
Comandos (da raiz do projeto):

  python .claude/skills/revisar/revisoes.py listar
      Lista em JSON os artigos (publicados, rascunhos públicos e rascunhos comuns), com o hash da
      versão atual do texto, se ele mudou desde a última revisão e quantas sugestões há.
      `pausada: true` = o post tem `pausarRevisao: true` no front matter: `gravar` e
      `reavaliar --fechamentos` recusam mexer nele.

  python .claude/skills/revisar/revisoes.py anteriores <pasta-do-artigo>
      Mostra TODAS as sugestões que o artigo já tem (qualquer status) e se o trecho ainda está no
      texto. Não repita o que já foi sugerido.

  python .claude/skills/revisar/revisoes.py gravar <pasta-do-artigo>
      Lê da entrada padrão {"sugestoes": [{"trecho", "sugestao", "motivo", "tipo", "categoria": erro|melhoria, "ocorrencia",
      "validacao": {"decisao": mantida|alterada|nova|descartada, "nota"}}]} e ACRESCENTA as
      sugestões ao revisoes.json (cria o arquivo se não existir). A `validacao` é a decisão do
      segundo agente; "descartada" grava a sugestão com status "descartada_pela_revisao" (ela
      continua no arquivo), as demais nascem "aberta". Confere que cada trecho existe MESMO no
      texto da página; id e datas vêm daqui. Nunca apaga nem altera o que já está no arquivo.
      Se algo estiver errado, não grava nada.

  python .claude/skills/revisar/revisoes.py reavaliar <pasta-do-artigo> [--fechamentos]
      Sem opção, só LÊ: devolve as sugestões "aberta" cujo trecho sumiu do texto (o
      autor mexeu ali) para o agente avaliar. Com --fechamentos lê da entrada padrão
      {"fechamentos": {"s3": {"nota": "..."}}} e fecha essas sugestões como "resolvida". Só mexe em
      status, status_em e reavaliacao: o resto nunca é tocado. Se o problema continua, grave uma
      sugestão nova (gravar) antes de fechar a antiga.
"""
import argparse
import hashlib
import json
import os
import re
import sys
import tempfile
from datetime import datetime
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
POSTS = RAIZ / "content" / "posts"
NOME_DE_PASTA = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
VERSAO = 2
CHAVE_PAUSA = "pausarRevisao"  # propriedade do front matter
DECISOES = ("mantida", "alterada", "nova", "descartada")
DECISOES_COM_NOTA = ("alterada", "nova", "descartada")  # a mantida não precisa explicar
CATEGORIAS = ("erro", "melhoria")  # erro = a corrigir; melhoria = opcional (o plugin separa por aqui)
STATUS_PARA_REAVALIAR = ("aberta",)  # se o trecho sumiu, o autor mexeu ali (não há botão: ele só edita o texto)


def agora():
    return datetime.now().astimezone().replace(microsecond=0)


def front_matter(texto):
    """Devolve o texto do front matter YAML (entre os dois '---' do topo), ou ''."""
    m = re.match(r"^---\s*\n(.*?)\n---\s*(\n|$)", texto, re.S)
    return m.group(1) if m else ""


def sem_front_matter(texto):
    return re.sub(r"\A---\s*\n.*?\n---\s*(\n|$)", "", texto, count=1, flags=re.S)


def valor_bool(fm, chave):
    m = re.search(rf"^{chave}:\s*(\S+)", fm, re.M)
    return bool(m) and m.group(1).strip("\"'").lower() == "true"


def valor_texto(fm, chave):
    m = re.search(rf"^{chave}:\s*(.+)$", fm, re.M)
    return m.group(1).strip().strip("\"'") if m else ""


def pausada(caminho):
    """O dono pediu para não revisar este texto por enquanto (`pausarRevisao: true`)."""
    return valor_bool(front_matter(Path(caminho).read_text(encoding="utf-8")), CHAVE_PAUSA)


def recusar_se_pausada(caminho):
    if pausada(caminho):
        sys.exit(f"nada foi gravado: o artigo está com '{CHAVE_PAUSA}: true' (o dono não quer correções nele agora)")


def hash_do_texto(caminho):
    return hashlib.sha256(Path(caminho).read_bytes()).hexdigest()[:12]


def normalizar(texto):
    """Junta qualquer sequência de espaços e quebras de linha em um espaço só (para comparar trechos)."""
    return re.sub(r"\s+", " ", texto).strip()


def tipo_do_post(fm):
    if not valor_bool(fm, "draft"):
        return "publicado"
    return "rascunho público" if valor_bool(fm, "publicDraft") else "rascunho"


# ---------------------------------------------------------------- texto como aparece na página

def texto_plano(markdown):
    """O texto do artigo sem a marcação do Markdown, aproximando o que o leitor vê na página.

    O "Modo de revisão" procura o trecho no texto renderizado, onde não existem `**`, `[..](..)`,
    `#` etc. É uma aproximação (não roda o Hugo): a tela é quem decide, no fim.
    """
    t = sem_front_matter(markdown)
    t = re.sub(r"\{\{[<%].*?[>%]\}\}", "", t, flags=re.S)  # shortcodes
    t = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", t)  # imagens
    t = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", t)  # links: fica só o texto
    linhas = []
    for linha in t.splitlines():
        if linha.lstrip().startswith("```"):
            continue
        linha = re.sub(r"^\s*(?:>\s?)+", "", linha)
        linha = re.sub(r"^\s*#{1,6}\s+", "", linha)
        linha = re.sub(r"^\s*(?:[-*+]|\d+[.)])\s+", "", linha)
        linhas.append(linha)
    t = "\n".join(linhas)
    for padrao in (r"\*\*(.+?)\*\*", r"__(.+?)__", r"\*(.+?)\*", r"(?<!\w)_(.+?)_(?!\w)", r"~~(.+?)~~", r"==(.+?)==", r"`([^`]+)`"):
        t = re.sub(padrao, r"\1", t)
    return t


def texto_do_artigo(pasta):
    return normalizar(texto_plano((POSTS / pasta / "index.md").read_text(encoding="utf-8")))


# ---------------------------------------------------------------- revisoes.json

def caminho_do_post(pasta):
    """content/posts/<pasta>/index.md; encerra com erro se o nome for inválido ou o post não existir."""
    if not isinstance(pasta, str) or not NOME_DE_PASTA.match(pasta):
        sys.exit(f"nome de artigo inválido: {pasta!r}")
    caminho = POSTS / pasta / "index.md"
    if not caminho.is_file():
        sys.exit(f"não existe o artigo {pasta!r} (veja 'listar')")
    return caminho


def arquivo_de_revisoes(pasta):
    return POSTS / pasta / "revisoes.json"


def ler_revisoes(pasta):
    """O revisoes.json do artigo já lido, ou None se não existir. ValueError se estiver quebrado."""
    arquivo = arquivo_de_revisoes(pasta)
    if not arquivo.exists():
        return None
    dados = json.loads(arquivo.read_text(encoding="utf-8"))
    if not isinstance(dados, dict) or not isinstance(dados.get("sugestoes"), list):
        raise ValueError("o revisoes.json precisa ser um objeto com a lista 'sugestoes'")
    return dados


def gravar_revisoes(arquivo, dados):
    """Grava de forma atômica (temporário + troca): uma falha não deixa o JSON pela metade."""
    texto = json.dumps(dados, ensure_ascii=False, indent=2) + "\n"
    fd, temporario = tempfile.mkstemp(dir=arquivo.parent, prefix=".revisoes-", suffix=".tmp")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(texto.encode("utf-8"))
        os.replace(temporario, arquivo)
    except BaseException:
        if os.path.exists(temporario):
            os.unlink(temporario)
        raise


def hoje():
    return agora().date().isoformat()


def no_texto(texto, campo):
    """O trecho (ou a sugestão) ainda está no texto de agora (já normalizado)?"""
    valor = normalizar(str(campo or ""))
    return bool(valor) and valor in texto


def a_reavaliar(sugestoes, texto):
    """As sugestões abertas cujo trecho sumiu: o autor mexeu ali e alguém precisa olhar."""
    return [s for s in sugestoes if s.get("status") in STATUS_PARA_REAVALIAR and not no_texto(texto, s.get("trecho"))]


# ---------------------------------------------------------------- comandos

def listar():
    saida = []
    for caminho in sorted(POSTS.glob("*/index.md")):
        pasta = caminho.parent.name
        fm = front_matter(caminho.read_text(encoding="utf-8"))
        item = {
            "pasta": pasta,
            "titulo": valor_texto(fm, "title"),
            "caminho": caminho.relative_to(RAIZ).as_posix(),
            "tipo": tipo_do_post(fm),
            "pausada": valor_bool(fm, CHAVE_PAUSA),
        }
        ultimo, sugestoes = None, []
        texto = texto_do_artigo(pasta)
        try:
            dados = ler_revisoes(pasta)
            if dados:
                sugestoes = dados["sugestoes"]
                ultimo = dados.get("revisado_hash")
        except (ValueError, OSError):
            item["revisoes_json_invalido"] = True
        atual = hash_do_texto(caminho)
        item.update({
            "hash_atual": atual,
            "hash_ultima_revisao": ultimo,
            "mudou": atual != ultimo,
            "sugestoes_total": len(sugestoes),
            "sugestoes_abertas": sum(1 for s in sugestoes if s.get("status") == "aberta"),
            "a_reavaliar": len(a_reavaliar(sugestoes, texto)),
        })
        saida.append(item)
    print(json.dumps(saida, ensure_ascii=False, indent=2))


def anteriores(pasta):
    caminho_do_post(pasta)
    try:
        dados = ler_revisoes(pasta)
    except (ValueError, OSError) as e:
        sys.exit(f"revisoes.json inválido: {e}")
    texto = texto_do_artigo(pasta)
    itens = []
    for s in (dados or {}).get("sugestoes", []):
        itens.append({
            "id": s.get("id"),
            "status": s.get("status"),
            "trecho": s.get("trecho"),
            "sugestao": s.get("sugestao"),
            "tipo": s.get("tipo", ""),
            "ainda_no_texto": no_texto(texto, s.get("trecho")),
        })
    print(json.dumps(itens, ensure_ascii=False, indent=2))


def validar_validacao(v):
    """Devolve (validação limpa, None) ou (None, mensagem do problema)."""
    if not isinstance(v, dict) or v.get("decisao") not in DECISOES:
        return None, f"falta a 'validacao' do segundo agente: {{\"decisao\": {'|'.join(DECISOES)}, \"nota\": ...}}"
    nota = normalizar(str(v.get("nota", "")))
    if v["decisao"] in DECISOES_COM_NOTA and not nota:
        return None, f"decisão '{v['decisao']}' exige uma 'nota' explicando"
    return {"decisao": v["decisao"], "nota": nota, "em": hoje()}, None


def validar(dados, texto, bruto):
    """Devolve a lista de sugestões limpas. Qualquer problema vira SystemExit (nada é gravado).

    `texto` é o texto da página (sem Markdown, espaços normalizados); `bruto` o texto do arquivo,
    só para dar uma dica melhor quando o trecho foi copiado com a marcação.
    """
    if not isinstance(dados, dict):
        sys.exit("o JSON precisa ser um objeto com a lista 'sugestoes'")
    brutas = dados.get("sugestoes", [])
    if not isinstance(brutas, list):
        sys.exit("'sugestoes' precisa ser uma lista")
    bruto = normalizar(bruto)
    limpas, erros = [], []
    for i, s in enumerate(brutas, 1):
        ok = isinstance(s, dict)
        trecho = normalizar(str(s.get("trecho", ""))) if ok else ""
        sugestao = normalizar(str(s.get("sugestao", ""))) if ok else ""
        if not trecho or not sugestao:
            erros.append(f"sugestão {i}: faltam 'trecho' e/ou 'sugestao'")
            continue
        vezes = texto.count(trecho)
        if vezes == 0:
            dica = " (o trecho tem a marcação do Markdown: copie como aparece na página, sem **, _, [], # etc.)" if trecho in bruto else " (copie exatamente como está)"
            erros.append(f"sugestão {i}: o trecho não está no texto do artigo{dica}: {trecho!r}")
            continue
        if trecho == sugestao:
            erros.append(f"sugestão {i}: a sugestão é igual ao trecho: {trecho!r}")
            continue
        ocorrencia = s.get("ocorrencia")
        if vezes > 1:
            if not isinstance(ocorrencia, int) or isinstance(ocorrencia, bool):
                erros.append(f"sugestão {i}: o trecho aparece {vezes} vezes; use um trecho mais longo ou informe 'ocorrencia' (1 a {vezes}): {trecho!r}")
                continue
            if not 1 <= ocorrencia <= vezes:
                erros.append(f"sugestão {i}: 'ocorrencia' {ocorrencia} fora do intervalo 1 a {vezes}: {trecho!r}")
                continue
        if s.get("categoria") not in CATEGORIAS:
            erros.append(f"sugestão {i}: falta a 'categoria' ({'|'.join(CATEGORIAS)}): {trecho!r}")
            continue
        validacao, problema = validar_validacao(s.get("validacao"))
        if problema:
            erros.append(f"sugestão {i}: {problema}")
            continue
        item = {
            "trecho": trecho,
            "sugestao": sugestao,
            "motivo": normalizar(str(s.get("motivo", ""))),
            "tipo": normalizar(str(s.get("tipo", ""))),
            "categoria": s["categoria"],
            "validacao": validacao,
        }
        if vezes > 1:
            item["ocorrencia"] = ocorrencia
        limpas.append(item)
    if erros:
        sys.exit("nada foi gravado:\n- " + "\n- ".join(erros))
    return limpas


def proximo_id(sugestoes):
    numeros = [int(m.group(1)) for s in sugestoes if (m := re.fullmatch(r"s(\d+)", str(s.get("id", ""))))]
    return max(numeros, default=0) + 1


def gravar(pasta):
    caminho = caminho_do_post(pasta)
    recusar_se_pausada(caminho)
    try:
        dados_pedido = json.loads(sys.stdin.read())
    except json.JSONDecodeError as erro:
        sys.exit(f"JSON inválido: {erro}")
    bruto = caminho.read_text(encoding="utf-8")
    novas = validar(dados_pedido, normalizar(texto_plano(bruto)), bruto)
    try:
        existente = ler_revisoes(pasta)
    except (ValueError, OSError) as e:
        sys.exit(f"o revisoes.json que já existe é inválido, não vou mexer nele: {e}")
    dados = existente if existente is not None else {"versao": VERSAO, "sugestoes": []}

    ids, ignoradas = [], []
    numero = proximo_id(dados["sugestoes"])
    for s in novas:
        repetida = next((e for e in dados["sugestoes"] if normalizar(str(e.get("trecho", ""))) == s["trecho"]
                         and normalizar(str(e.get("sugestao", ""))) == s["sugestao"]), None)
        if repetida:
            ignoradas.append(f"ignorada (já existia como {repetida.get('id')}): {s['trecho']!r}")
            continue
        descartada = s["validacao"]["decisao"] == "descartada"
        s_id = f"s{numero}"
        numero += 1
        dados["sugestoes"].append({
            "id": s_id, **s,
            "status": "descartada_pela_revisao" if descartada else "aberta",
            "status_em": hoje() if descartada else None,
        })
        ids.append(s_id)

    dados["revisado_hash"] = hash_do_texto(caminho)
    gravar_revisoes(arquivo_de_revisoes(pasta), dados)
    for linha in ignoradas:
        print(linha)
    print(f"ok: {len(ids)} sugestões novas gravadas em {arquivo_de_revisoes(pasta).relative_to(RAIZ).as_posix()}"
          + (f" (ids: {', '.join(ids)})" if ids else ""))


def reavaliar(pasta, ler_fechamentos=False):
    caminho = caminho_do_post(pasta)
    if ler_fechamentos:
        recusar_se_pausada(caminho)
    try:
        dados = ler_revisoes(pasta)
    except (ValueError, OSError) as e:
        sys.exit(f"o revisoes.json que já existe é inválido, não vou mexer nele: {e}")
    if dados is None:
        print(json.dumps({"a_corrigir": 0, "a_reavaliar": []}, ensure_ascii=False, indent=2))
        return
    texto = texto_do_artigo(pasta)
    candidatas = a_reavaliar(dados["sugestoes"], texto)

    if ler_fechamentos:
        try:
            pedido = json.loads(sys.stdin.read())
        except json.JSONDecodeError as erro:
            sys.exit(f"JSON inválido: {erro}")
        fechamentos = pedido.get("fechamentos") if isinstance(pedido, dict) else None
        if not isinstance(fechamentos, dict):
            sys.exit("o JSON precisa ser {\"fechamentos\": {\"s3\": {\"nota\": ...}}}")
        validas = {str(s.get("id")) for s in candidatas}
        erros = []
        for s_id, f in fechamentos.items():
            if s_id not in validas:
                erros.append(f"{s_id}: só se fecha sugestão aberta cujo trecho sumiu do texto")
            elif not isinstance(f, dict) or not normalizar(str(f.get("nota", ""))):
                erros.append(f"{s_id}: falta a 'nota' dizendo por que está resolvida")
        if erros:
            sys.exit("nada foi gravado:\n- " + "\n- ".join(erros))
        for s in dados["sugestoes"]:
            f = fechamentos.get(str(s.get("id")))
            if f is not None:
                s["status"], s["status_em"] = "resolvida", hoje()
                s["reavaliacao"] = {"nota": normalizar(str(f["nota"])), "em": hoje()}
        gravar_revisoes(arquivo_de_revisoes(pasta), dados)
        candidatas = a_reavaliar(dados["sugestoes"], texto)

    print(json.dumps({
        "a_corrigir": sum(1 for s in dados["sugestoes"] if s.get("status") == "aberta"),
        "a_reavaliar": [{"id": s.get("id"), "status": s.get("status"), "trecho": s.get("trecho"), "sugestao": s.get("sugestao"),
                         "tipo": s.get("tipo", ""), "sugestao_no_texto": no_texto(texto, s.get("sugestao"))} for s in candidatas],
    }, ensure_ascii=False, indent=2))


def main():
    ap = argparse.ArgumentParser(description="Ajudante da skill /revisar")
    sub = ap.add_subparsers(dest="comando", required=True)
    sub.add_parser("listar")
    sub.add_parser("anteriores").add_argument("pasta")
    sub.add_parser("gravar").add_argument("pasta")
    rea = sub.add_parser("reavaliar")
    rea.add_argument("pasta")
    rea.add_argument("--fechamentos", action="store_true", help="lê da entrada padrão as sugestões a fechar como resolvidas")
    args = ap.parse_args()
    if args.comando == "listar":
        listar()
    elif args.comando == "anteriores":
        anteriores(args.pasta)
    elif args.comando == "reavaliar":
        reavaliar(args.pasta, args.fechamentos)
    else:
        gravar(args.pasta)


if __name__ == "__main__":
    main()
