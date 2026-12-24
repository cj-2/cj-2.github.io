"""Testes do ajudante da skill /revisar (.claude/skills/revisar/revisoes.py).

Rodar (da pasta tests/):  python -m unittest discover -s python -v
Usam só a biblioteca padrão do Python (unittest) e uma pasta temporária: nunca mexem nos
seus artigos nem nas revisões reais.
"""
import contextlib
import importlib.util
import io
import json
import shutil
import sys
import tempfile
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

CAMINHO = Path(__file__).resolve().parents[2] / ".claude" / "skills" / "revisar" / "revisoes.py"
FUSO = timezone(timedelta(hours=-3))
AGORA = datetime(2026, 12, 24, 15, 30, 45, tzinfo=FUSO)

TEXTO = "Eu fui na loja ontem.\n\nTem muita gente que acha que **não precisa** revisar. Mais um parágrafo.\n"


def carregar_modulo():
    spec = importlib.util.spec_from_file_location("revisoes", CAMINHO)
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


class Base(unittest.TestCase):
    """Cria um "projeto" temporário e aponta o módulo para ele."""

    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.m = carregar_modulo()
        self.m.RAIZ = self.tmp
        self.m.POSTS = self.tmp / "content" / "posts"
        self.m.REVISOES = self.tmp / "content" / "revisoes"
        self.m.agora = lambda: AGORA  # relógio congelado
        self.m.POSTS.mkdir(parents=True)

    def criar_post(self, pasta, front="draft: false", corpo=TEXTO, titulo="Meu post"):
        d = self.m.POSTS / pasta
        d.mkdir(parents=True, exist_ok=True)
        (d / "index.md").write_text(f"---\ntitle: {titulo}\n{front}\n---\n\n{corpo}", encoding="utf-8")
        return d / "index.md"

    def stdin(self, dados):
        texto = dados if isinstance(dados, str) else json.dumps(dados, ensure_ascii=False)
        antigo = sys.stdin
        sys.stdin = io.StringIO(texto)
        self.addCleanup(setattr, sys, "stdin", antigo)

    def criar(self, pasta, dados):
        self.stdin(dados)
        saida = io.StringIO()
        with contextlib.redirect_stdout(saida):
            self.m.criar(pasta)
        return saida.getvalue()

    def listar(self):
        saida = io.StringIO()
        with contextlib.redirect_stdout(saida):
            self.m.listar()
        return json.loads(saida.getvalue())

    def anteriores(self, pasta):
        saida = io.StringIO()
        with contextlib.redirect_stdout(saida):
            self.m.anteriores(pasta)
        return json.loads(saida.getvalue())

    def paginas(self):
        return sorted(self.m.REVISOES.glob("*/index.md")) if self.m.REVISOES.exists() else []


SUGESTAO = {"trecho": "Eu fui na loja", "sugestao": "Eu fui à loja", "motivo": "crase", "tipo": "crase"}


class TestListar(Base):
    def test_inclui_publicado_publico_e_rascunho_com_o_tipo(self):
        self.criar_post("0001-a", "draft: false")
        self.criar_post("0002-b", "draft: true\npublicDraft: true")
        self.criar_post("0003-c", "draft: true")
        tipos = {p["pasta"]: p["tipo"] for p in self.listar()}
        self.assertEqual(tipos, {"0001-a": "publicado", "0002-b": "rascunho público", "0003-c": "rascunho"})

    def test_sem_revisao_o_texto_conta_como_mudado(self):
        self.criar_post("0001-a")
        (item,) = self.listar()
        self.assertTrue(item["mudou"])
        self.assertEqual(item["revisoes_existentes"], 0)
        self.assertEqual(item["titulo"], "Meu post")
        self.assertEqual(item["caminho"], "content/posts/0001-a/index.md")

    def test_depois_de_revisar_so_aparece_como_mudado_se_o_texto_mudar(self):
        arquivo = self.criar_post("0001-a")
        self.criar("0001-a", {"resumo": "ok", "sugestoes": []})
        (item,) = self.listar()
        self.assertFalse(item["mudou"])
        self.assertEqual(item["revisoes_existentes"], 1)
        arquivo.write_text(arquivo.read_text(encoding="utf-8") + "\nMais uma linha.\n", encoding="utf-8")
        (item,) = self.listar()
        self.assertTrue(item["mudou"])


class TestCriar(Base):
    def test_grava_a_pagina_com_data_real_e_o_hash_do_texto(self):
        self.criar_post("0001-a")
        self.criar("0001-a", {"resumo": "Achei uma coisa.", "sugestoes": [SUGESTAO]})
        (pagina,) = self.paginas()
        self.assertEqual(pagina.parent.name, "2026-12-24-153045-0001-a")
        texto = pagina.read_text(encoding="utf-8")
        self.assertIn('title: "Revisão: Meu post"', texto)
        self.assertIn("date: 2026-12-24T15:30:45-03:00", texto)
        self.assertIn('post: "0001-a"', texto)
        self.assertIn("draft: false", texto)
        self.assertIn(f'hash: "{self.m.hash_do_texto(self.m.POSTS / "0001-a" / "index.md")}"', texto)
        self.assertIn("Achei uma coisa.", texto)
        self.assertIn("Eu fui na loja", texto)
        self.assertIn("Eu fui à loja", texto)
        self.assertIn("crase", texto)

    def test_nunca_altera_o_texto_do_post(self):
        arquivo = self.criar_post("0001-a")
        antes = arquivo.read_bytes()
        self.criar("0001-a", {"resumo": "x", "sugestoes": [SUGESTAO]})
        self.assertEqual(arquivo.read_bytes(), antes)

    def test_revisao_de_rascunho_comum_nasce_como_rascunho(self):
        self.criar_post("0001-a", "draft: true")
        self.criar("0001-a", {"resumo": "x", "sugestoes": []})
        self.assertIn("draft: true", self.paginas()[0].read_text(encoding="utf-8"))

    def test_revisao_de_rascunho_publico_nasce_publicada(self):
        self.criar_post("0001-a", "draft: true\npublicDraft: true")
        self.criar("0001-a", {"resumo": "x", "sugestoes": []})
        self.assertIn("draft: false", self.paginas()[0].read_text(encoding="utf-8"))

    def test_sem_sugestoes_tambem_grava_para_nao_revisar_de_novo(self):
        self.criar_post("0001-a")
        self.criar("0001-a", {"resumo": "Nada a corrigir.", "sugestoes": []})
        self.assertEqual(len(self.paginas()), 1)
        self.assertFalse(self.listar()[0]["mudou"])

    def test_trecho_que_nao_esta_no_texto_derruba_tudo_e_nao_grava_nada(self):
        self.criar_post("0001-a")
        ruim = {"trecho": "frase inventada que não existe", "sugestao": "outra", "motivo": "x"}
        with self.assertRaises(SystemExit) as e:
            self.criar("0001-a", {"resumo": "x", "sugestoes": [SUGESTAO, ruim]})
        self.assertIn("frase inventada", str(e.exception))
        self.assertEqual(self.paginas(), [])

    def test_trecho_com_quebra_de_linha_ou_espacos_diferentes_ainda_confere(self):
        self.criar_post("0001-a", corpo="Uma frase que foi\nquebrada em duas linhas.\n")
        s = {"trecho": "frase que foi quebrada", "sugestao": "frase que foi dividida", "motivo": "x"}
        self.criar("0001-a", {"resumo": "x", "sugestoes": [s]})
        self.assertEqual(len(self.paginas()), 1)

    def test_sugestao_igual_ao_trecho_e_recusada(self):
        self.criar_post("0001-a")
        s = {"trecho": "Eu fui na loja", "sugestao": "Eu fui na loja", "motivo": "x"}
        with self.assertRaises(SystemExit):
            self.criar("0001-a", {"resumo": "x", "sugestoes": [s]})

    def test_resumo_e_obrigatorio(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit):
            self.criar("0001-a", {"resumo": "  ", "sugestoes": []})

    def test_json_invalido_e_recusado(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit):
            self.criar("0001-a", "isto não é json")

    def test_post_inexistente_e_recusado(self):
        with self.assertRaises(SystemExit):
            self.criar("9999-nao-existe", {"resumo": "x", "sugestoes": []})

    def test_caracteres_do_markdown_no_trecho_sao_escapados(self):
        self.criar_post("0001-a", corpo="Use a_b_c e *estrela* aqui.\n")
        s = {"trecho": "a_b_c e *estrela*", "sugestao": "a_b_c e *estrelas*", "motivo": "plural"}
        self.criar("0001-a", {"resumo": "x", "sugestoes": [s]})
        texto = self.paginas()[0].read_text(encoding="utf-8")
        self.assertIn(r"a\_b\_c e \***estrela**\*", texto)

    def test_tipo_e_motivo_sao_opcionais(self):
        self.criar_post("0001-a")
        s = {"trecho": "Eu fui na loja", "sugestao": "Eu fui à loja"}
        self.criar("0001-a", {"resumo": "x", "sugestoes": [s]})
        self.assertEqual(len(self.paginas()), 1)

    def test_duas_revisoes_no_mesmo_segundo_nao_se_sobrescrevem(self):
        self.criar_post("0001-a")
        self.criar("0001-a", {"resumo": "primeira", "sugestoes": []})
        self.criar("0001-a", {"resumo": "segunda", "sugestoes": []})
        self.assertEqual(len(self.paginas()), 2)


class TestAnteriores(Base):
    def test_marca_quais_sugestoes_antigas_ainda_estao_no_texto(self):
        arquivo = self.criar_post("0001-a")
        outra = {"trecho": "Mais um parágrafo", "sugestao": "Mais um trecho", "motivo": "x"}
        self.criar("0001-a", {"resumo": "x", "sugestoes": [SUGESTAO, outra]})
        # o dono aplicou a primeira sugestão por conta própria
        arquivo.write_text(arquivo.read_text(encoding="utf-8").replace("Eu fui na loja", "Eu fui à loja"), encoding="utf-8")
        resultado = self.anteriores("0001-a")
        por_trecho = {s["trecho"]: s["ainda_no_texto"] for s in resultado}
        self.assertEqual(por_trecho, {"Eu fui na loja": False, "Mais um parágrafo": True})

    def test_sem_revisoes_devolve_lista_vazia(self):
        self.criar_post("0001-a")
        self.assertEqual(self.anteriores("0001-a"), [])

    def test_so_olha_as_revisoes_do_proprio_post(self):
        self.criar_post("0001-a")
        self.criar_post("0002-b")
        self.criar("0002-b", {"resumo": "x", "sugestoes": [SUGESTAO]})
        self.assertEqual(self.anteriores("0001-a"), [])


class TestSite(Base):
    """Revisão dos textos do SITE (interface, menu, páginas fixas, templates), não só dos posts."""

    def arquivo(self, relativo, texto):
        caminho = self.tmp / relativo
        caminho.parent.mkdir(parents=True, exist_ok=True)
        caminho.write_text(texto, encoding="utf-8")
        return caminho

    def montar_site(self):
        self.criar_post("0001-a")
        self.arquivo("hugo.toml", "title = 'Meu blog'\nname = 'Revisoes'\n")
        self.arquivo("data/blogs.json", '[{"nome": "Blog Legal", "descricao": "Um blog muito legall"}]')
        self.arquivo("content/blogs/_index.md", "---\ntitle: Blogs\n---\n\nRecomendações de Blogs.\n")
        self.arquivo("themes/lume/layouts/_partials/footer.html", "<footer>Feito com carinho e hugo.</footer>")
        self.arquivo("themes/lume/assets/js/tema.js", "const msg = 'Escolha um estilo';")
        # fora do conjunto: texto de post, docs, testes, CSS
        self.arquivo("docs/01.md", "Erro de documentação.")
        self.arquivo("tests/fixtures/x.html", "<p>fictício</p>")
        self.arquivo("themes/lume/assets/css/main.css", "a { color: red }")

    def item_site(self):
        itens = [i for i in self.listar() if i["pasta"] == "site"]
        return itens[0] if itens else None

    def test_o_conjunto_de_arquivos_do_site(self):
        self.montar_site()
        self.assertEqual(self.m.arquivos_do_site(), [
            "content/blogs/_index.md",
            "data/blogs.json",
            "hugo.toml",
            "themes/lume/assets/js/tema.js",
            "themes/lume/layouts/_partials/footer.html",
        ])

    def test_sem_nenhum_arquivo_de_site_nao_ha_item_site(self):
        self.criar_post("0001-a")
        self.assertIsNone(self.item_site())

    def test_listar_traz_o_item_site_com_todos_os_arquivos_na_primeira_vez(self):
        self.montar_site()
        item = self.item_site()
        self.assertEqual(item["tipo"], "site")
        self.assertTrue(item["mudou"])
        self.assertEqual(item["arquivos_mudados"], self.m.arquivos_do_site())

    def test_criar_site_grava_pagina_com_arquivo_por_sugestao(self):
        self.montar_site()
        s = {"arquivo": "data/blogs.json", "trecho": "muito legall", "sugestao": "muito legal",
             "motivo": "digitação", "tipo": "digitação"}
        self.criar("site", {"resumo": "Um erro de digitação.", "sugestoes": [s]})
        (pagina,) = self.paginas()
        self.assertEqual(pagina.parent.name, "2026-12-24-153045-site")
        texto = pagina.read_text(encoding="utf-8")
        self.assertIn('title: "Revisão: textos do site"', texto)
        self.assertIn('alvo: "site"', texto)
        self.assertNotIn("post:", texto)
        self.assertIn("draft: false", texto)
        self.assertIn("### Linha 1 em `data/blogs.json`", texto)
        self.assertIn("muito legal", texto)

    def test_arquivo_com_caracteres_especiais_e_escapado(self):
        self.montar_site()
        s = {"arquivo": "themes/lume/layouts/_partials/footer.html", "trecho": "Feito com carinho e hugo",
             "sugestao": "Feito com carinho e Hugo"}
        self.criar("site", {"resumo": "x", "sugestoes": [s]})
        self.assertIn("em `themes/lume/layouts/_partials/footer.html`", self.paginas()[0].read_text(encoding="utf-8"))

    def test_so_mudou_o_que_foi_editado_depois_da_revisao(self):
        self.montar_site()
        self.criar("site", {"resumo": "ok", "sugestoes": []})
        self.assertFalse(self.item_site()["mudou"])
        self.assertEqual(self.item_site()["arquivos_mudados"], [])
        self.arquivo("hugo.toml", "title = 'Meu blog novo'\n")
        item = self.item_site()
        self.assertTrue(item["mudou"])
        self.assertEqual(item["arquivos_mudados"], ["hugo.toml"])

    def test_arquivo_novo_depois_da_revisao_conta_como_mudado(self):
        self.montar_site()
        self.criar("site", {"resumo": "ok", "sugestoes": []})
        self.arquivo("content/revisoes/_index.md", "---\ntitle: Revisões\n---\n")
        self.assertEqual(self.item_site()["arquivos_mudados"], ["content/revisoes/_index.md"])

    def test_trecho_precisa_estar_no_arquivo_indicado(self):
        self.montar_site()
        s = {"arquivo": "hugo.toml", "trecho": "muito legall", "sugestao": "muito legal"}  # está em blogs.json
        with self.assertRaises(SystemExit):
            self.criar("site", {"resumo": "x", "sugestoes": [s]})
        self.assertEqual(self.paginas(), [])

    def test_arquivo_fora_do_conjunto_do_site_e_recusado(self):
        self.montar_site()
        s = {"arquivo": "docs/01.md", "trecho": "Erro de documentação", "sugestao": "Erro de documentacao"}
        with self.assertRaises(SystemExit):
            self.criar("site", {"resumo": "x", "sugestoes": [s]})

    def test_site_exige_o_campo_arquivo(self):
        self.montar_site()
        with self.assertRaises(SystemExit):
            self.criar("site", {"resumo": "x", "sugestoes": [{"trecho": "Meu blog", "sugestao": "Meu Blog"}]})

    def test_nao_altera_nenhum_arquivo_do_site(self):
        self.montar_site()
        antes = {a: (self.tmp / a).read_bytes() for a in self.m.arquivos_do_site()}
        s = {"arquivo": "hugo.toml", "trecho": "Meu blog", "sugestao": "Meu Blog"}
        self.criar("site", {"resumo": "x", "sugestoes": [s]})
        self.assertEqual({a: (self.tmp / a).read_bytes() for a in antes}, antes)

    def test_anteriores_do_site_marcam_por_arquivo_se_ainda_vale(self):
        self.montar_site()
        a = {"arquivo": "data/blogs.json", "trecho": "muito legall", "sugestao": "muito legal"}
        b = {"arquivo": "hugo.toml", "trecho": "Meu blog", "sugestao": "Meu Blog"}
        self.criar("site", {"resumo": "x", "sugestoes": [a, b]})
        self.arquivo("hugo.toml", "title = 'Meu Blog'\n")  # o dono aplicou a segunda
        r = {(x["arquivo"], x["trecho"]): x["ainda_no_texto"] for x in self.anteriores("site")}
        self.assertEqual(r, {("data/blogs.json", "muito legall"): True, ("hugo.toml", "Meu blog"): False})

    def test_revisao_do_site_nao_conta_como_revisao_de_post(self):
        self.montar_site()
        self.criar("site", {"resumo": "x", "sugestoes": []})
        self.assertEqual(self.listar()[0]["revisoes_existentes"], 0)
        self.assertTrue(self.listar()[0]["mudou"])


class TestSegundaLeitura(Base):
    """Um segundo agente confere as sugestões, mas NÃO descarta nada: confirma, ajusta ou marca como
    duvidosa, sempre com comentário, e tudo aparece na página para o dono decidir."""

    def texto_da_pagina(self):
        return self.paginas()[0].read_text(encoding="utf-8")

    def revisar(self, sugestoes, segunda=True):
        dados = {"resumo": "x", "sugestoes": sugestoes}
        if segunda is not None:
            dados["segunda_leitura"] = segunda
        self.criar("0001-a", dados)

    def com(self, conferencia):
        return {**SUGESTAO, "conferencia": conferencia}

    def test_sem_segunda_leitura_a_pagina_nao_menciona(self):
        self.criar_post("0001-a")
        self.revisar([SUGESTAO], segunda=None)
        self.assertNotIn("segunda leitura", self.texto_da_pagina())

    def test_confirmada_entra_como_esta_e_a_pagina_diz_que_confirmou_tudo(self):
        self.criar_post("0001-a")
        self.revisar([self.com({"veredito": "confirmada"})])
        texto = self.texto_da_pagina()
        self.assertIn("confirmou todas", texto)
        self.assertIn("Eu fui à loja", texto)

    def test_ajustada_mostra_a_sugestao_nova_a_original_e_o_comentario(self):
        self.criar_post("0001-a")
        ajustada = {**SUGESTAO, "sugestao": "Eu fui à loja,",
                    "conferencia": {"veredito": "ajustada", "original": "Eu fui à loja", "comentario": "faltava a vírgula"}}
        self.revisar([ajustada])
        texto = self.texto_da_pagina()
        self.assertIn("> Eu fui **à** loja**,** ontem.", texto)
        self.assertIn("Sugestão original do primeiro agente:", texto)
        self.assertIn("Segunda leitura (ajustada):** faltava a vírgula", texto)
        self.assertIn("1 ajustada", texto)

    def test_duvidosa_continua_na_pagina_com_o_aviso_e_o_comentario(self):
        self.criar_post("0001-a")
        self.revisar([self.com({"veredito": "duvidosa", "comentario": "pode ser a sua voz; decida você"})])
        texto = self.texto_da_pagina()
        self.assertIn("> Eu fui **à** loja ontem.", texto)
        self.assertIn("Segunda leitura (duvidosa):** pode ser a sua voz; decida você", texto)
        self.assertIn("1 duvidosa", texto)

    def test_nova_sugestao_do_conferente_fica_marcada_como_tal(self):
        self.criar_post("0001-a")
        self.revisar([SUGESTAO, {"trecho": "Mais um parágrafo", "sugestao": "Mais um trecho", "motivo": "x",
                                  "conferencia": {"veredito": "nova", "comentario": "passou batido na primeira leitura"}}])
        texto = self.texto_da_pagina()
        self.assertIn("Segunda leitura (nova):** passou batido na primeira leitura", texto)
        self.assertIn("1 nova", texto)

    def test_resumo_conta_cada_tipo(self):
        self.criar_post("0001-a")
        a = {"veredito": "duvidosa", "comentario": "c"}
        self.revisar([self.com(a), self.com(a), self.com({"veredito": "confirmada"})])
        self.assertIn("2 duvidosas", self.texto_da_pagina())

    def test_comentario_com_markdown_e_escapado(self):
        self.criar_post("0001-a")
        self.revisar([self.com({"veredito": "duvidosa", "comentario": "talvez *ênfase* de propósito"})])
        self.assertIn(r"talvez \*ênfase\* de propósito", self.texto_da_pagina())

    def test_vereditos_invalidos_derrubam_tudo_e_nao_gravam_nada(self):
        self.criar_post("0001-a")
        ruins = [
            {"veredito": "descartada", "comentario": "x"},                       # não existe: nada é descartado
            {"veredito": "duvidosa"},                                            # exige comentário
            {"veredito": "ajustada", "comentario": "x"},                         # exige a original
            {"veredito": "ajustada", "original": SUGESTAO["sugestao"], "comentario": "x"},  # igual à atual
            {"veredito": "ajustada", "original": "outra", "comentario": ""},     # exige comentário
            "confirmada",                                                        # precisa ser objeto
        ]
        for ruim in ruins:
            with self.assertRaises(SystemExit, msg=str(ruim)):
                self.revisar([self.com(ruim)])
        self.assertEqual(self.paginas(), [])

    def test_segunda_leitura_precisa_ser_verdadeiro_ou_falso(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit):
            self.revisar([SUGESTAO], segunda={"descartadas": 1})
        self.assertEqual(self.paginas(), [])

    def test_conferencia_sem_segunda_leitura_declarada_e_recusada(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit):
            self.revisar([self.com({"veredito": "confirmada"})], segunda=None)

    def test_anteriores_ainda_le_a_sugestao_ajustada_e_nao_a_original(self):
        self.criar_post("0001-a")
        ajustada = {**SUGESTAO, "sugestao": "Eu fui à loja,",
                    "conferencia": {"veredito": "ajustada", "original": "Eu fui à loja", "comentario": "vírgula"}}
        self.revisar([ajustada])
        (item,) = self.anteriores("0001-a")
        self.assertEqual(item["sugestao"], "Eu fui à loja,")


class TestLinhas(Base):
    """A página mostra a linha (do arquivo, como o editor mostra) de cada trecho, calculada pelo script."""

    def pagina(self):
        return self.paginas()[0].read_text(encoding="utf-8")

    def sug(self, trecho, sugestao="outra coisa", **extra):
        return {"trecho": trecho, "sugestao": sugestao, **extra}

    def test_mostra_a_linha_do_trecho_contando_o_front_matter(self):
        self.criar_post("0001-a")  # linhas 1-4: front matter, 5: vazia, 6: "Eu fui na loja ontem."
        self.criar("0001-a", {"resumo": "x", "sugestoes": [SUGESTAO]})
        self.assertIn("### Linha 6\n", self.pagina())

    def test_trecho_que_atravessa_linhas_mostra_o_intervalo(self):
        self.criar_post("0001-a", corpo="Uma frase que foi\nquebrada em duas linhas.\n")
        self.criar("0001-a", {"resumo": "x", "sugestoes": [self.sug("frase que foi quebrada")]})
        self.assertIn("### Linhas 6 a 7\n", self.pagina())

    def test_trecho_repetido_lista_as_linhas_sem_repetir_a_mesma(self):
        self.criar_post("0001-a", corpo="banana e banana\n\noutra banana aqui.\n")
        self.criar("0001-a", {"resumo": "x", "sugestoes": [self.sug("banana")]})
        self.assertIn("### Linhas 6, 8\n", self.pagina())

    def test_muitas_ocorrencias_mostram_so_as_primeiras(self):
        self.criar_post("0001-a", corpo="\n".join(["ponto"] * 8) + "\n")
        self.criar("0001-a", {"resumo": "x", "sugestoes": [self.sug("ponto")]})
        self.assertIn("### Linhas 6, 7, 8, 9, 10 (e mais 3)", self.pagina())

    def test_arquivo_com_crlf_conta_certo(self):
        caminho = self.criar_post("0001-a")
        caminho.write_bytes(caminho.read_bytes().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n"))  # CRLF de verdade, sem dobrar
        self.criar("0001-a", {"resumo": "x", "sugestoes": [SUGESTAO]})
        self.assertIn("### Linha 6\n", self.pagina())

    def test_site_mostra_a_linha_dentro_do_arquivo_indicado(self):
        self.criar_post("0001-a")
        arq = self.tmp / "hugo.toml"
        arq.write_text("title = 'Meu blog'\nname = 'Revisoes'\n", encoding="utf-8")
        self.criar("site", {"resumo": "x", "sugestoes": [self.sug("Revisoes", "Revisões", arquivo="hugo.toml")]})
        texto = self.pagina()
        self.assertIn("### Linha 2 em `hugo.toml`", texto)

    def test_anteriores_continua_lendo_trecho_e_sugestao(self):
        self.criar_post("0001-a")
        self.criar("0001-a", {"resumo": "x", "sugestoes": [SUGESTAO]})
        (item,) = self.anteriores("0001-a")
        self.assertEqual((item["trecho"], item["sugestao"]), ("Eu fui na loja", "Eu fui à loja"))


class TestLayout(Base):
    """A página não é uma lista: agrupa por tipo, mostra a frase em citação e põe em negrito só o que muda."""

    def pagina(self):
        return self.paginas()[0].read_text(encoding="utf-8")

    def rev(self, corpo, sugestoes, pasta="0001-a"):
        self.criar_post(pasta, corpo=corpo)
        self.criar(pasta, {"resumo": "x", "sugestoes": sugestoes})
        return self.pagina()

    def test_agrupa_por_tipo_com_contagem_e_deixa_sem_tipo_por_ultimo(self):
        corpo = "Eu fui na loja ontem.\n\nVoce sabe disso.\n\nEla chegou ontem a noite.\n\nMais um parágrafo.\n"
        sugs = [
            {"trecho": "Mais um parágrafo", "sugestao": "Mais um trecho"},
            {"trecho": "Eu fui na loja", "sugestao": "Eu fui à loja", "tipo": "crase"},
            {"trecho": "Voce sabe", "sugestao": "Você sabe", "tipo": "acentuação"},
            {"trecho": "ontem a noite", "sugestao": "ontem à noite", "tipo": "Crase"},
        ]
        t = self.rev(corpo, sugs)
        ordem = [t.index(x) for x in ("## Crase (2)", "## Acentuação (1)", "## Outros (1)")]
        self.assertEqual(ordem, sorted(ordem))
        self.assertLess(t.index("Eu fui **na** loja"), t.index("ontem **a** noite"))  # linha crescente no grupo

    def test_titulo_da_sugestao_e_a_linha(self):
        t = self.rev(TEXTO, [{**SUGESTAO}])
        self.assertIn("### Linha 6\n", t)

    def test_nao_usa_mais_lista_trecho_sugestao(self):
        t = self.rev(TEXTO, [{**SUGESTAO}])
        self.assertNotIn("- **Trecho:**", t)
        self.assertNotIn("- **Sugestão:**", t)

    def test_negrito_so_na_parte_que_muda_antes_e_depois(self):
        t = self.rev(TEXTO, [{**SUGESTAO}])
        self.assertIn("> Eu fui **na** loja ontem.\n", t)
        self.assertIn("> Eu fui **à** loja ontem.\n", t)

    def test_contexto_e_so_a_frase_do_trecho(self):
        corpo = "Primeira frase longa. Eu fui na loja ontem. Terceira frase.\n"
        t = self.rev(corpo, [{**SUGESTAO}])
        self.assertIn("> Eu fui **na** loja ontem.\n", t)
        self.assertNotIn("Primeira frase", t)
        self.assertNotIn("Terceira frase", t)

    def test_contexto_longo_e_cortado_com_reticencias(self):
        antes = "palavra " * 30
        depois = " outra" * 30
        t = self.rev(f"{antes}Eu fui na loja{depois}.\n", [{**SUGESTAO}])
        self.assertIn("> …", t)
        self.assertIn("…\n", t)
        self.assertIn("**na**", t)

    def test_so_apagar_uma_palavra_marca_so_o_original(self):
        corpo = "Ele conta como funciona por de trás dos panos hoje.\n"
        s = {"trecho": "por de trás dos panos", "sugestao": "por trás dos panos", "tipo": "ortografia"}
        t = self.rev(corpo, [s])
        self.assertIn("funciona por **de** trás dos panos hoje.", t)
        self.assertIn("> Ele conta como funciona por trás dos panos hoje.", t)

    def test_motivo_vira_paragrafo(self):
        t = self.rev(TEXTO, [{**SUGESTAO}])
        self.assertIn("\n**Por quê:** crase\n", t)

    def test_markdown_do_texto_do_dono_e_escapado_na_citacao(self):
        corpo = "Use a_b_c e *estrela* aqui.\n"
        s = {"trecho": "a_b_c e *estrela*", "sugestao": "a_b_c e *estrelas*"}
        t = self.rev(corpo, [s])
        self.assertIn(r"a\_b\_c", t)
        self.assertIn(r"\***estrela**\*", t)  # asteriscos do dono escapados; negrito só no que muda

    def test_inicio_de_lista_dentro_da_citacao_e_protegido(self):
        corpo = "1. Eu fui na loja ontem.\n"
        t = self.rev(corpo, [{**SUGESTAO}])
        self.assertIn("> 1\\. Eu fui **na** loja", t)

    def test_site_mostra_arquivo_no_titulo(self):
        self.criar_post("0001-a")
        (self.tmp / "hugo.toml").write_text("title = 'Meu blog'\nname = 'Revisoes'\n", encoding="utf-8")
        s = {"arquivo": "hugo.toml", "trecho": "Revisoes", "sugestao": "Revisões", "tipo": "acentuação"}
        self.criar("site", {"resumo": "x", "sugestoes": [s]})
        t = self.pagina()
        self.assertIn("### Linha 2 em `hugo.toml`", t)
        self.assertIn("name = '**Revisoes**'", t.replace("\\", ""))

    def test_ajustada_mostra_a_sugestao_do_primeiro_agente_em_citacao(self):
        ajustada = {**SUGESTAO, "sugestao": "Eu fui à loja,",
                    "conferencia": {"veredito": "ajustada", "original": "Eu fui na loja!", "comentario": "mais simples"}}
        self.criar_post("0001-a")
        self.criar("0001-a", {"resumo": "x", "sugestoes": [ajustada], "segunda_leitura": True})
        t = self.pagina()
        self.assertIn("Sugestão original do primeiro agente:", t)
        self.assertIn("> Eu fui na loja**!** ontem.", t)
        self.assertIn("**Segunda leitura (ajustada):** mais simples", t)

    def test_dados_estruturados_ficam_no_front_matter_e_anteriores_le_de_la(self):
        t = self.rev(TEXTO, [{**SUGESTAO}])
        self.assertIn('sugestoes: [{"trecho": "Eu fui na loja"', t)
        (item,) = self.anteriores("0001-a")
        self.assertEqual((item["trecho"], item["sugestao"], item["ainda_no_texto"]), ("Eu fui na loja", "Eu fui à loja", True))

    def test_anteriores_ainda_le_paginas_no_formato_antigo(self):
        self.criar_post("0001-a")
        antiga = self.m.REVISOES / "2026-12-01-100000-0001-a"
        antiga.mkdir(parents=True)
        (antiga / "index.md").write_text(
            '---\ntitle: "Revisão: Meu post"\ndate: 2026-12-01T10:00:00-03:00\ndraft: false\n'
            'post: "0001-a"\nhash: "abc"\n---\n\nresumo\n\n### 1 (crase)\n\n'
            '- **Trecho:** Eu fui na loja\n- **Sugestão:** Eu fui à loja\n', encoding="utf-8")
        (item,) = self.anteriores("0001-a")
        self.assertEqual((item["trecho"], item["sugestao"]), ("Eu fui na loja", "Eu fui à loja"))


if __name__ == "__main__":
    unittest.main()
