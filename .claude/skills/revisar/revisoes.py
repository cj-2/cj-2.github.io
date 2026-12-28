#!/usr/bin/env python3
"""Ajudante da skill /revisar (somente biblioteca padrão do Python).

A skill lê os artigos e levanta SUGESTÕES de correção de escrita. Este script cuida da parte
mecânica e das travas de segurança: nunca escreve nos artigos; a única coisa que grava é o
`revisoes.json` da pasta de cada post (content/posts/<pasta>/revisoes.json), que o tema mostra
no "Modo de revisão" do `hugo server` (ver docs/16-revisoes.md). Comandos (da raiz do projeto):

  python .claude/skills/revisar/revisoes.py listar
      Lista em JSON os artigos (publicados, rascunhos públicos e rascunhos comuns), com o hash da
      versão atual do texto e se ele mudou desde a última revisão, e quantas sugestões há.

  python .claude/skills/revisar/revisoes.py anteriores <pasta-do-artigo>
      Mostra TODAS as sugestões que o artigo já tem e a situação de cada uma, calculada pelo texto
      de agora: "aberta" (o trecho ainda está lá), "aceita" (o trecho sumiu e o texto da sugestão
      apareceu) ou "modificada" (o trecho sumiu e a sugestão também não está lá: o dono mudou para
      outra coisa). Não repita o que já foi sugerido.

  python .claude/skills/revisar/revisoes.py gravar <pasta-do-artigo>
      Lê da entrada padrão um JSON {"resumo": "...", "sugestoes": [{"trecho", "sugestao", "motivo",
      "tipo", "ocorrencia"}]} e ACRESCENTA as sugestões ao revisoes.json (cria o arquivo se não
      existir). Opcional: "segunda_leitura": true, e em cada sugestão "conferencia": {"veredito":
      confirmada|ajustada|duvidosa|nova, "comentario", "original"}. Confere que cada trecho existe
      MESMO no texto da página; id e data são postos aqui, nunca inventados.
      Nunca apaga nem altera o que já está no arquivo. Se algo estiver errado, não grava nada.
      As sugestões novas já nascem com "situacao": "aberta".

  python .claude/skills/revisar/revisoes.py reavaliar <pasta-do-artigo> [--conclusoes]
      Compara cada sugestão que o artigo já tem com o texto de agora e GRAVA a situação conclusiva
      ("situacao": aberta | aceita | modificada, mais "avaliada_em") em cada uma: é com isso que a lista
      de posts do `hugo server` conta quantas correções ainda faltam. Para as "modificadas" (o autor
      trocou o trecho por outra coisa que não é a sugestão), quem decide se o problema ficou resolvido é a
      skill, depois de ler o texto: com --conclusoes lê da entrada padrão
      {"conclusoes": {"s3": {"resultado": "resolvida|pendente", "comentario": "..."}}}.
      Só acrescenta/atualiza esses campos (situacao, avaliada_em, conclusao): trecho, sugestão e o resto
      nunca são tocados. Imprime a contagem, quantas faltam a corrigir e as modificadas sem conclusão.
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
VEREDITOS = ("confirmada", "ajustada", "duvidosa", "nova")
RESULTADOS = ("resolvida", "pendente")  # conclusão da skill sobre uma sugestão modificada pelo autor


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


def situacao_de(sugestao, texto):
    """"aberta", "aceita" ou "modificada", olhando o texto de agora (já normalizado). O campo
    "status" de arquivos antigos é ignorado: o que vale é o que está escrito no artigo."""
    if normalizar(str(sugestao.get("trecho", ""))) in texto:
        return "aberta"
    return "aceita" if normalizar(str(sugestao.get("sugestao", ""))) in texto else "modificada"


def situacao_conclusiva(sugestao, texto, hash_atual):
    """A situação final da sugestão: aberta, aceita, resolvida/pendente (modificada com conclusão da skill
    ainda válida para o texto de agora) ou "modificada" (ninguém concluiu ainda)."""
    situacao = situacao_de(sugestao, texto)
    if situacao != "modificada":
        return situacao
    c = sugestao.get("conclusao")
    if isinstance(c, dict) and c.get("hash") == hash_atual and c.get("resultado") in RESULTADOS:
        return c["resultado"]
    return "modificada"


def a_corrigir(conclusivas):
    """Quantas ainda pedem atenção do dono: as abertas e as modificadas que continuam com problema."""
    return sum(1 for x in conclusivas if x in ("aberta", "pendente"))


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
        }
        ultimo, sugestoes = None, []
        texto = texto_do_artigo(pasta)
        try:
            dados = ler_revisoes(pasta)
            if dados:
                sugestoes = dados["sugestoes"]
                rodadas = dados.get("rodadas") or []
                ultimo = rodadas[-1].get("hash") if rodadas and isinstance(rodadas[-1], dict) else None
        except (ValueError, OSError):
            item["revisoes_json_invalido"] = True
        atual = hash_do_texto(caminho)
        item.update({
            "hash_atual": atual,
            "hash_ultima_revisao": ultimo,
            "mudou": atual != ultimo,
            "sugestoes_total": len(sugestoes),
            "sugestoes_abertas": sum(1 for s in sugestoes if situacao_de(s, texto) == "aberta"),
            "sugestoes_a_corrigir": a_corrigir([situacao_conclusiva(s, texto, atual) for s in sugestoes]),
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
            "situacao": situacao_de(s, texto),
            "trecho": s.get("trecho"),
            "sugestao": s.get("sugestao"),
            "tipo": s.get("tipo", ""),
            "ainda_no_texto": normalizar(str(s.get("trecho", ""))) in texto,
        })
    print(json.dumps(itens, ensure_ascii=False, indent=2))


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


def validar(dados, texto, bruto):
    """Devolve (resumo, sugestoes limpas, segunda_leitura). Qualquer problema vira SystemExit (nada é gravado).

    `texto` é o texto da página (sem Markdown, espaços normalizados); `bruto` o texto do arquivo,
    só para dar uma dica melhor quando o trecho foi copiado com a marcação.
    """
    if not isinstance(dados, dict):
        sys.exit("o JSON precisa ser um objeto com 'resumo' e 'sugestoes'")
    resumo = normalizar(str(dados.get("resumo", "")))
    if not resumo:
        sys.exit("falta o campo 'resumo' (uma frase sobre o que foi visto, mesmo que não haja sugestões)")
    brutas = dados.get("sugestoes", [])
    if not isinstance(brutas, list):
        sys.exit("'sugestoes' precisa ser uma lista")
    segunda = dados.get("segunda_leitura", False)
    if not isinstance(segunda, bool):
        sys.exit("'segunda_leitura' precisa ser true ou false")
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
        item = {
            "trecho": trecho,
            "sugestao": sugestao,
            "motivo": normalizar(str(s.get("motivo", ""))),
            "tipo": normalizar(str(s.get("tipo", ""))),
        }
        if vezes > 1:
            item["ocorrencia"] = ocorrencia
        if "conferencia" in s:
            problema = validar_conferencia(s["conferencia"], sugestao, segunda)
            if problema:
                erros.append(f"sugestão {i}: {problema}")
                continue
            item["conferencia"] = limpar_conferencia(s["conferencia"])
        limpas.append(item)
    if erros:
        sys.exit("nada foi gravado:\n- " + "\n- ".join(erros))
    return resumo, limpas, segunda


def proximo_id(sugestoes):
    numeros = [int(m.group(1)) for s in sugestoes if (m := re.fullmatch(r"s(\d+)", str(s.get("id", ""))))]
    return max(numeros, default=0) + 1


def gravar(pasta):
    caminho = caminho_do_post(pasta)
    try:
        dados_pedido = json.loads(sys.stdin.read())
    except json.JSONDecodeError as erro:
        sys.exit(f"JSON inválido: {erro}")
    bruto = caminho.read_text(encoding="utf-8")
    resumo, novas, segunda = validar(dados_pedido, normalizar(texto_plano(bruto)), bruto)
    try:
        existente = ler_revisoes(pasta)
    except (ValueError, OSError) as e:
        sys.exit(f"o revisoes.json que já existe é inválido, não vou mexer nele: {e}")
    dados = existente if existente is not None else {"versao": 1, "sugestoes": []}

    momento = agora().isoformat()
    ids, ignoradas = [], []
    numero = proximo_id(dados["sugestoes"])
    for s in novas:
        repetida = next((e for e in dados["sugestoes"] if normalizar(str(e.get("trecho", ""))) == s["trecho"]
                         and normalizar(str(e.get("sugestao", ""))) == s["sugestao"]), None)
        if repetida:
            ignoradas.append(f"ignorada (já existia como {repetida.get('id')}): {s['trecho']!r}")
            continue
        s_id = f"s{numero}"
        numero += 1
        dados["sugestoes"].append({"id": s_id, **s, "criada_em": momento, "situacao": "aberta", "avaliada_em": momento})
        ids.append(s_id)

    dados.setdefault("rodadas", []).append({
        "em": momento,
        "hash": hash_do_texto(caminho),
        "resumo": resumo,
        "segunda_leitura": segunda,
        "ids": ids,
    })
    gravar_revisoes(arquivo_de_revisoes(pasta), dados)
    for linha in ignoradas:
        print(linha)
    print(f"ok: {len(ids)} sugestões novas gravadas em {arquivo_de_revisoes(pasta).relative_to(RAIZ).as_posix()}"
          + (f" (ids: {', '.join(ids)})" if ids else ""))


def reavaliar(pasta, ler_conclusoes=False):
    caminho = caminho_do_post(pasta)
    try:
        dados = ler_revisoes(pasta)
    except (ValueError, OSError) as e:
        sys.exit(f"o revisoes.json que já existe é inválido, não vou mexer nele: {e}")
    if dados is None:
        print(json.dumps({"contagem": {"aberta": 0, "aceita": 0, "modificada": 0}, "a_corrigir": 0,
                          "modificadas_sem_conclusao": []}, ensure_ascii=False, indent=2))
        return
    conclusoes = {}
    if ler_conclusoes:
        try:
            pedido = json.loads(sys.stdin.read())
        except json.JSONDecodeError as erro:
            sys.exit(f"JSON inválido: {erro}")
        conclusoes = pedido.get("conclusoes") if isinstance(pedido, dict) else None
        if not isinstance(conclusoes, dict):
            sys.exit("o JSON precisa ser {\"conclusoes\": {\"s3\": {\"resultado\": ..., \"comentario\": ...}}}")

    texto = texto_do_artigo(pasta)
    hash_atual = hash_do_texto(caminho)
    por_id = {str(s.get("id")): s for s in dados["sugestoes"]}
    erros = []
    for s_id, c in conclusoes.items():
        s = por_id.get(s_id)
        if s is None:
            erros.append(f"{s_id}: não existe essa sugestão")
        elif situacao_de(s, texto) != "modificada":
            erros.append(f"{s_id}: só sugestão modificada pelo autor recebe conclusão (esta está {situacao_de(s, texto)})")
        elif not isinstance(c, dict) or c.get("resultado") not in RESULTADOS:
            erros.append(f"{s_id}: 'resultado' precisa ser {' ou '.join(RESULTADOS)}")
        elif c["resultado"] == "pendente" and not normalizar(str(c.get("comentario", ""))):
            erros.append(f"{s_id}: 'pendente' exige um 'comentario' dizendo o que ainda falta")
    if erros:
        sys.exit("nada foi gravado:\n- " + "\n- ".join(erros))

    momento = agora().isoformat()
    contagem = {"aberta": 0, "aceita": 0, "modificada": 0}
    conclusivas, sem_conclusao = [], []
    for s in dados["sugestoes"]:
        situacao = situacao_de(s, texto)
        s["situacao"], s["avaliada_em"] = situacao, momento
        contagem[situacao] += 1
        if situacao != "modificada":
            s.pop("conclusao", None)  # a conclusão só faz sentido enquanto o autor tiver mudado para outra coisa
        elif str(s.get("id")) in conclusoes:
            c = conclusoes[str(s["id"])]
            s["conclusao"] = {"resultado": c["resultado"], "comentario": normalizar(str(c.get("comentario", ""))), "hash": hash_atual}
        conclusivas.append(situacao_conclusiva(s, texto, hash_atual))
        if conclusivas[-1] == "modificada":
            sem_conclusao.append({"id": s.get("id"), "trecho": s.get("trecho"), "sugestao": s.get("sugestao"), "tipo": s.get("tipo", "")})
    gravar_revisoes(arquivo_de_revisoes(pasta), dados)
    print(json.dumps({"contagem": contagem, "a_corrigir": a_corrigir(conclusivas),
                      "modificadas_sem_conclusao": sem_conclusao}, ensure_ascii=False, indent=2))


def main():
    ap = argparse.ArgumentParser(description="Ajudante da skill /revisar")
    sub = ap.add_subparsers(dest="comando", required=True)
    sub.add_parser("listar")
    sub.add_parser("anteriores").add_argument("pasta")
    sub.add_parser("gravar").add_argument("pasta")
    rea = sub.add_parser("reavaliar")
    rea.add_argument("pasta")
    rea.add_argument("--conclusoes", action="store_true", help="lê as conclusões das modificadas da entrada padrão")
    args = ap.parse_args()
    if args.comando == "listar":
        listar()
    elif args.comando == "anteriores":
        anteriores(args.pasta)
    elif args.comando == "reavaliar":
        reavaliar(args.pasta, args.conclusoes)
    else:
        gravar(args.pasta)


if __name__ == "__main__":
    main()
