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
        self.assertIn(r"a\_b\_c e \*estrela\*", texto)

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


if __name__ == "__main__":
    unittest.main()
