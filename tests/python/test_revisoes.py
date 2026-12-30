"""Testes do ajudante da skill /revisar (.claude/skills/revisar/revisoes.py).

Rodar (da pasta tests/):  python -m unittest discover -s python -v
A skill grava as sugestões no `revisoes.json` da pasta de cada post (ver docs/16-revisoes.md);
o plugin do Obsidian é quem grava `aceita` e `descartada` (e `aberta`, ao reabrir).
Usam só a biblioteca padrão do Python (unittest) e uma pasta temporária: nunca mexem nos
seus artigos nem nos revisoes.json reais.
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
AGORA = datetime(2026, 12, 26, 15, 30, 45, tzinfo=FUSO)
HOJE = "2026-12-26"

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

    def gravar(self, pasta, dados):
        self.stdin(dados)
        saida = io.StringIO()
        with contextlib.redirect_stdout(saida):
            self.m.gravar(pasta)
        return saida.getvalue()

    def listar(self):
        saida = io.StringIO()
        with contextlib.redirect_stdout(saida):
            self.m.listar()
        return json.loads(saida.getvalue())

    def reavaliar(self, pasta, fechamentos=None):
        if fechamentos is not None:
            self.stdin({"fechamentos": fechamentos})
        saida = io.StringIO()
        with contextlib.redirect_stdout(saida):
            self.m.reavaliar(pasta, fechamentos is not None)
        return json.loads(saida.getvalue())

    def anteriores(self, pasta):
        saida = io.StringIO()
        with contextlib.redirect_stdout(saida):
            self.m.anteriores(pasta)
        return json.loads(saida.getvalue())

    def arquivo_json(self, pasta="0001-a"):
        return self.m.POSTS / pasta / "revisoes.json"

    def lido(self, pasta="0001-a"):
        return json.loads(self.arquivo_json(pasta).read_text(encoding="utf-8"))

    def escrever_json(self, dados, pasta="0001-a"):
        self.arquivo_json(pasta).write_text(json.dumps(dados, ensure_ascii=False, indent=2), encoding="utf-8")


SUGESTAO = {"trecho": "Eu fui na loja", "sugestao": "Eu fui à loja", "motivo": "crase", "tipo": "crase"}


MANTIDA = {"decisao": "mantida"}
SUGESTAO = {"trecho": "Eu fui na loja", "sugestao": "Eu fui à loja", "motivo": "crase", "tipo": "crase", "categoria": "erro", "validacao": MANTIDA}


def sug(**mudancas):
    """Uma sugestão válida para o `gravar`, com os campos trocados."""
    return {**SUGESTAO, **mudancas}


def no_arquivo(id_, trecho, sugestao="x", status="aberta", **extra):
    """Uma sugestão como ela fica no revisoes.json (para montar o arquivo à mão nos testes)."""
    return {"id": id_, "trecho": trecho, "sugestao": sugestao, "validacao": MANTIDA, "status": status, "status_em": None, **extra}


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
        self.assertEqual((item["sugestoes_total"], item["sugestoes_abertas"], item["a_reavaliar"]), (0, 0, 0))
        self.assertEqual(item["titulo"], "Meu post")
        self.assertEqual(item["caminho"], "content/posts/0001-a/index.md")

    def test_depois_de_revisar_so_aparece_como_mudado_se_o_texto_mudar(self):
        arquivo = self.criar_post("0001-a")
        self.gravar("0001-a", {"sugestoes": []})
        (item,) = self.listar()
        self.assertFalse(item["mudou"])
        arquivo.write_text(arquivo.read_text(encoding="utf-8") + "\nMais uma linha.\n", encoding="utf-8")
        (item,) = self.listar()
        self.assertTrue(item["mudou"])

    def test_conta_o_total_as_abertas_e_as_que_pedem_reavaliacao(self):
        # abertas = status "aberta" (quem grava o status é a skill ou o plugin; o texto não decide aqui);
        # a reavaliar = aberta cujo trecho sumiu do texto (o autor mexeu ali)
        self.criar_post("0001-a")
        self.escrever_json({"versao": 2, "revisado_hash": "x", "sugestoes": [
            no_arquivo("s1", "Eu fui na loja"),
            no_arquivo("s2", "frase que sumiu"),
            no_arquivo("s3", "outra que sumiu", status="aceita", status_em="2026-12-25"),
            no_arquivo("s4", "Eu fui na loja", status="aceita", status_em="2026-12-25"),
            no_arquivo("s5", "ainda não", status="descartada", status_em="2026-12-25"),
        ]})
        (item,) = self.listar()
        self.assertEqual((item["sugestoes_total"], item["sugestoes_abertas"], item["a_reavaliar"]), (5, 2, 1))

    def test_revisoes_json_quebrado_nao_derruba_o_listar(self):
        self.criar_post("0001-a")
        self.arquivo_json().write_text("{nao e json", encoding="utf-8")
        (item,) = self.listar()
        self.assertTrue(item["mudou"])
        self.assertIn("revisoes_json_invalido", item)


class TestTextoPlano(Base):
    """O trecho é procurado no texto COMO APARECE NA PÁGINA (sem a marcação do Markdown)."""

    def plano(self, md):
        return self.m.texto_plano(md)

    def test_tira_negrito_italico_e_codigo_inline(self):
        self.assertEqual(self.plano("um **forte** e _suave_ e *outro* e `cod`"), "um forte e suave e outro e cod")

    def test_nao_estraga_underscore_no_meio_de_palavra(self):
        self.assertIn("snake_case_aqui", self.plano("use snake_case_aqui"))

    def test_links_ficam_so_com_o_texto_e_imagens_somem(self):
        self.assertEqual(self.plano("veja [este site](https://x.com) agora"), "veja este site agora")
        self.assertNotIn("img", self.plano("antes ![img](a.png) depois"))

    def test_tira_marcadores_de_titulo_lista_e_citacao(self):
        plano = self.plano("# Título\n\n- item um\n1. item dois\n> citação\n")
        self.assertEqual([l for l in plano.splitlines() if l.strip()], ["Título", "item um", "item dois", "citação"])

    def test_tira_o_front_matter_e_os_shortcodes(self):
        plano = self.plano("---\ntitle: Segredo\n---\n\nTexto {{< carrossel >}} fim\n")
        self.assertNotIn("Segredo", plano)
        self.assertNotIn("carrossel", plano)
        self.assertIn("Texto", plano)

    def test_tira_marcador_de_destaque_do_hugo(self):
        self.assertEqual(self.plano("um ==destaque== e ~~riscado~~"), "um destaque e riscado")




class TestGravar(Base):
    def test_cria_o_revisoes_json_na_pasta_do_post(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"sugestoes": [SUGESTAO]})
        d = self.lido()
        self.assertEqual(d["versao"], 2)
        (s,) = d["sugestoes"]
        self.assertEqual((s["id"], s["status"], s["status_em"]), ("s1", "aberta", None))
        self.assertEqual((s["trecho"], s["sugestao"], s["tipo"], s["motivo"]), ("Eu fui na loja", "Eu fui à loja", "crase", "crase"))

    def test_so_grava_o_que_o_formato_pede(self):
        # nada de situacao, avaliada_em, conclusao, conferencia, criada_em nem rodadas: o formato é enxuto
        self.criar_post("0001-a")
        self.gravar("0001-a", {"sugestoes": [SUGESTAO]})
        d = self.lido()
        self.assertEqual(set(d), {"versao", "revisado_hash", "sugestoes"})
        self.assertEqual(set(d["sugestoes"][0]), {"id", "trecho", "sugestao", "motivo", "tipo", "categoria", "validacao", "status", "status_em"})

    def test_guarda_o_hash_do_texto_revisado_no_topo(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"sugestoes": [SUGESTAO]})
        self.assertEqual(self.lido()["revisado_hash"], self.m.hash_do_texto(self.m.POSTS / "0001-a" / "index.md"))

    def test_nova_rodada_acrescenta_sem_mexer_no_que_ja_existe(self):
        self.criar_post("0001-a")
        self.escrever_json({"versao": 2, "revisado_hash": "antigo", "sugestoes": [
            no_arquivo("s1", "velho", "novo", status="aceita", status_em="2026-12-25", extra=1),
            no_arquivo("s2", "outro", "algo", status="descartada", status_em="2026-12-25"),
        ], "campo_do_dono": "fica"})
        self.gravar("0001-a", {"sugestoes": [SUGESTAO]})
        d = self.lido()
        self.assertEqual([s["id"] for s in d["sugestoes"]], ["s1", "s2", "s3"])
        self.assertEqual((d["sugestoes"][0]["status"], d["sugestoes"][0]["status_em"], d["sugestoes"][0]["extra"]), ("aceita", "2026-12-25", 1))
        self.assertEqual(d["sugestoes"][1]["status"], "descartada")
        self.assertEqual(d["campo_do_dono"], "fica")
        self.assertNotEqual(d["revisado_hash"], "antigo")

    def test_ids_continuam_depois_do_maior_mesmo_com_buracos(self):
        self.criar_post("0001-a")
        self.escrever_json({"versao": 2, "sugestoes": [no_arquivo("s7", "x", "y")]})
        self.gravar("0001-a", {"sugestoes": [SUGESTAO]})
        self.assertEqual([s["id"] for s in self.lido()["sugestoes"]], ["s7", "s8"])

    def test_sem_nada_a_corrigir_grava_o_hash_e_marca_como_revisado(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"sugestoes": []})
        d = self.lido()
        self.assertEqual(d["sugestoes"], [])
        self.assertTrue(d["revisado_hash"])

    def test_trecho_que_nao_esta_no_artigo_nao_grava_nada(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"sugestoes": [SUGESTAO, sug(trecho="isso não existe")]})
        self.assertFalse(self.arquivo_json().exists())

    def test_trecho_vale_como_aparece_na_pagina_sem_o_markdown(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"sugestoes": [sug(trecho="não precisa", sugestao="não precisam")]})
        self.assertEqual(self.lido()["sugestoes"][0]["trecho"], "não precisa")

    def test_trecho_com_a_marcacao_do_markdown_e_recusado_com_dica(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit) as e:
            self.gravar("0001-a", {"sugestoes": [sug(trecho="**não precisa**", sugestao="**não precisam**")]})
        self.assertIn("Markdown", str(e.exception))

    def test_trecho_pode_atravessar_quebra_de_linha(self):
        self.criar_post("0001-a", corpo="Primeira linha\ncontinua aqui.\n")
        self.gravar("0001-a", {"sugestoes": [sug(trecho="Primeira linha continua", sugestao="Primeira linha, continua")]})
        self.assertEqual(self.lido()["sugestoes"][0]["trecho"], "Primeira linha continua")

    def test_front_matter_nao_conta_como_texto_do_artigo(self):
        self.criar_post("0001-a", titulo="Título único")
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"sugestoes": [sug(trecho="Título único", sugestao="Titulo único")]})

    def test_sugestao_igual_ao_trecho_e_recusada(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"sugestoes": [sug(sugestao="Eu fui na loja")]})

    def test_sugestoes_precisa_ser_lista(self):
        self.criar_post("0001-a")
        for ruim in ("texto", {"sugestoes": "x"}, [1, 2]):
            with self.assertRaises(SystemExit, msg=str(ruim)):
                self.gravar("0001-a", ruim)

    def test_trecho_repetido_exige_ocorrencia(self):
        self.criar_post("0001-a", corpo="O gato dormiu. O gato comeu.\n")
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"sugestoes": [sug(trecho="O gato", sugestao="Um gato")]})
        self.gravar("0001-a", {"sugestoes": [sug(trecho="O gato", sugestao="Um gato", ocorrencia=2)]})
        self.assertEqual(self.lido()["sugestoes"][0]["ocorrencia"], 2)

    def test_ocorrencia_maior_que_as_repeticoes_e_recusada(self):
        self.criar_post("0001-a", corpo="O gato dormiu. O gato comeu.\n")
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"sugestoes": [sug(trecho="O gato", sugestao="Um gato", ocorrencia=3)]})

    def test_ocorrencia_so_e_gravada_quando_o_trecho_se_repete(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"sugestoes": [sug(ocorrencia=1)]})
        self.assertNotIn("ocorrencia", self.lido()["sugestoes"][0])

    def test_sugestao_repetida_nao_entra_de_novo_e_e_relatada(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"sugestoes": [SUGESTAO]})
        saida = self.gravar("0001-a", {"sugestoes": [SUGESTAO]})
        self.assertEqual(len(self.lido()["sugestoes"]), 1)
        self.assertIn("já existia", saida)

    def test_nunca_mexe_no_texto_do_post_e_nao_deixa_temporario(self):
        arquivo = self.criar_post("0001-a")
        antes = arquivo.read_bytes()
        self.gravar("0001-a", {"sugestoes": [SUGESTAO]})
        self.assertEqual(arquivo.read_bytes(), antes)
        self.assertEqual(sorted(p.name for p in arquivo.parent.iterdir()), ["index.md", "revisoes.json"])

    def test_formato_do_arquivo_e_legivel_e_mantem_acentos(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"sugestoes": [SUGESTAO]})
        texto = self.arquivo_json().read_text(encoding="utf-8")
        self.assertIn("à loja", texto)
        self.assertIn('\n  "sugestoes": [\n', texto)
        self.assertTrue(texto.endswith("}\n"))

    def test_post_que_nao_existe_e_recusado(self):
        with self.assertRaises(SystemExit):
            self.gravar("9999-nao-existe", {"sugestoes": []})

    def test_nome_de_pasta_que_tenta_sair_de_content_posts_e_recusado(self):
        for ruim in ["../x", "a/b", "..", "site"]:
            with self.assertRaises(SystemExit, msg=ruim):
                self.gravar(ruim, {"sugestoes": []})

    def test_revisoes_json_existente_e_invalido_nao_e_sobrescrito(self):
        self.criar_post("0001-a")
        self.arquivo_json().write_text('{"versao": 2}', encoding="utf-8")  # sem a lista 'sugestoes'
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"sugestoes": [SUGESTAO]})
        self.assertEqual(self.arquivo_json().read_text(encoding="utf-8"), '{"versao": 2}')

    def test_campos_de_texto_sao_normalizados(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"sugestoes": [sug(trecho="  Eu fui   na loja ", sugestao="Eu fui\nà loja", motivo=" crase  ", tipo=" Crase ")]})
        s = self.lido()["sugestoes"][0]
        self.assertEqual((s["trecho"], s["sugestao"], s["motivo"], s["tipo"]), ("Eu fui na loja", "Eu fui à loja", "crase", "Crase"))


class TestCategoria(Base):
    """Separa o que é erro (a corrigir) do que é melhoria opcional; o plugin usa o campo."""

    def test_guarda_erro_e_melhoria(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"sugestoes": [SUGESTAO, sug(trecho="muita gente", sugestao="muitas pessoas", categoria="melhoria")]})
        self.assertEqual([s["categoria"] for s in self.lido()["sugestoes"]], ["erro", "melhoria"])

    def test_sem_categoria_ou_com_outra_nao_grava_nada(self):
        self.criar_post("0001-a")
        sem = {k: v for k, v in SUGESTAO.items() if k != "categoria"}
        for ruim in (sem, sug(categoria="opcional"), sug(categoria=None)):
            with self.assertRaises(SystemExit) as erro:
                self.gravar("0001-a", {"sugestoes": [ruim]})
            self.assertIn("categoria", str(erro.exception))
        self.assertFalse(self.arquivo_json().exists())


class TestPausarRevisao(Base):
    """`pausarRevisao: true` no front matter: o dono não quer correções nesse texto por enquanto."""

    PAUSADO = "draft: true\npausarRevisao: true"

    def pedido(self):
        return {"sugestoes": [{"trecho": "Eu fui na loja", "sugestao": "Eu fui à loja",
                               "categoria": "erro", "validacao": {"decisao": "mantida"}}]}

    def test_listar_marca_so_os_posts_pausados(self):
        self.criar_post("0001-a", front=self.PAUSADO)
        self.criar_post("0002-b", front="draft: true\npausarRevisao: false")
        self.criar_post("0003-c")
        pausadas = {p["pasta"]: p["pausada"] for p in self.listar()}
        self.assertEqual(pausadas, {"0001-a": True, "0002-b": False, "0003-c": False})

    def test_gravar_recusa_post_pausado(self):
        self.criar_post("0001-a", front=self.PAUSADO)
        with self.assertRaises(SystemExit) as erro:
            self.gravar("0001-a", self.pedido())
        self.assertIn("pausarRevisao", str(erro.exception))
        self.assertFalse(self.arquivo_json().exists())

    def test_fechamentos_recusa_post_pausado_e_nao_mexe_no_arquivo(self):
        post = self.criar_post("0001-a")
        self.gravar("0001-a", self.pedido())
        post.write_text(f"---\ntitle: Meu post\n{self.PAUSADO}\n---\n\nOutro texto.\n", encoding="utf-8")
        antes = self.arquivo_json().read_bytes()
        with self.assertRaises(SystemExit):
            self.reavaliar("0001-a", {"s1": {"nota": "resolvida"}})
        self.assertEqual(self.arquivo_json().read_bytes(), antes)


class TestValidacao(Base):
    """O segundo agente decide sobre cada sugestão do primeiro: manter, alterar ou descartar."""

    def uma(self, **mudancas):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"sugestoes": [sug(**mudancas)]})
        return self.lido()["sugestoes"][0]

    def test_toda_sugestao_precisa_da_validacao(self):
        self.criar_post("0001-a")
        sem = {k: v for k, v in SUGESTAO.items() if k != "validacao"}
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"sugestoes": [sem]})
        self.assertFalse(self.arquivo_json().exists())

    def test_mantida_nao_precisa_de_nota_e_fica_aberta(self):
        s = self.uma(validacao={"decisao": "mantida"})
        self.assertEqual(s["validacao"], {"decisao": "mantida", "nota": "", "em": HOJE})
        self.assertEqual((s["status"], s["status_em"]), ("aberta", None))

    def test_alterada_exige_nota_que_conta_o_que_mudou(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"sugestoes": [sug(validacao={"decisao": "alterada"})]})
        s = self.uma(validacao={"decisao": "alterada", "nota": "A proposta era 'Eu fui a loja'; pus a crase."})
        self.assertEqual(s["validacao"]["decisao"], "alterada")
        self.assertIn("pus a crase", s["validacao"]["nota"])
        self.assertEqual(s["status"], "aberta")

    def test_nova_e_a_que_o_segundo_agente_achou_e_exige_nota(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"sugestoes": [sug(validacao={"decisao": "nova"})]})
        s = self.uma(validacao={"decisao": "nova", "nota": "Passou batido na primeira leitura."})
        self.assertEqual((s["validacao"]["decisao"], s["status"]), ("nova", "aberta"))

    def test_descartada_pela_revisao_continua_no_arquivo_com_status_proprio(self):
        s = self.uma(validacao={"decisao": "descartada", "nota": "É a voz do autor."})
        self.assertEqual((s["status"], s["status_em"]), ("descartada_pela_revisao", HOJE))
        self.assertEqual(s["validacao"]["nota"], "É a voz do autor.")

    def test_descartada_exige_nota(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"sugestoes": [sug(validacao={"decisao": "descartada"})]})

    def test_decisao_desconhecida_e_recusada(self):
        self.criar_post("0001-a")
        for ruim in ({"decisao": "talvez"}, {}, "mantida", None):
            with self.assertRaises(SystemExit, msg=str(ruim)):
                self.gravar("0001-a", {"sugestoes": [sug(validacao=ruim)]})

    def test_uma_descartada_pela_revisao_nao_volta_a_ser_proposta(self):
        self.uma(validacao={"decisao": "descartada", "nota": "voz do autor"})
        saida = self.gravar("0001-a", {"sugestoes": [SUGESTAO]})
        self.assertEqual(len(self.lido()["sugestoes"]), 1)
        self.assertIn("já existia", saida)


class TestAnteriores(Base):
    def test_lista_todas_com_o_status_gravado_e_se_o_trecho_ainda_esta_no_texto(self):
        self.criar_post("0001-a")
        self.escrever_json({"versao": 2, "sugestoes": [
            no_arquivo("s1", "Eu fui na loja", "Eu fui à loja", tipo="crase"),
            no_arquivo("s2", "frase que sumiu", "Mais um parágrafo", status="aceita", status_em="2026-12-25"),
            no_arquivo("s3", "outra", "algo", status="descartada", status_em="2026-12-25"),
        ]})
        itens = {i["id"]: i for i in self.anteriores("0001-a")}
        self.assertEqual({k: v["status"] for k, v in itens.items()}, {"s1": "aberta", "s2": "aceita", "s3": "descartada"})
        self.assertEqual({k: v["ainda_no_texto"] for k, v in itens.items()}, {"s1": True, "s2": False, "s3": False})
        self.assertEqual(itens["s1"]["tipo"], "crase")

    def test_sem_revisoes_json_devolve_lista_vazia(self):
        self.criar_post("0001-a")
        self.assertEqual(self.anteriores("0001-a"), [])

    def test_post_que_nao_existe_e_recusado(self):
        with self.assertRaises(SystemExit):
            self.anteriores("9999-nao-existe")


class TestReavaliar(Base):
    """O que o autor mexeu e sumiu do texto volta para o agente decidir: fechar ou propor outra correção."""

    def setUp(self):
        super().setUp()
        self.criar_post("0001-a", corpo="Eu fui na loja ontem.\n\nO texto que o autor reescreveu ficou bom.\n")
        self.escrever_json({"versao": 2, "revisado_hash": "x", "sugestoes": [
            no_arquivo("s1", "Eu fui na loja", "Eu fui à loja"),                                     # trecho ainda lá
            no_arquivo("s2", "frase que sumiu", "outra versão"),                                     # aberta e sumiu
            no_arquivo("s3", "texto que o autor reescreveu", "algo"),                                 # aberta, trecho ainda lá
            no_arquivo("s4", "trecho reescrito e sumido", "algo"),                                   # aberta e sumiu
            no_arquivo("s5", "outro sumido", "algo", status="aceita", status_em="2026-12-25"),
            no_arquivo("s6", "mais um sumido", "algo", status="descartada", status_em="2026-12-25"),
            no_arquivo("s7", "e mais um", "algo", status="descartada_pela_revisao", status_em="2026-12-25"),
        ]})

    def test_sem_fechamentos_so_lista_as_abertas_cujo_trecho_sumiu(self):
        r = self.reavaliar("0001-a")
        self.assertEqual([c["id"] for c in r["a_reavaliar"]], ["s2", "s4"])
        self.assertEqual(r["a_corrigir"], 4)  # s1 a s4 estão abertas
        self.assertEqual(r["a_reavaliar"][0]["sugestao"], "outra versão")
        self.assertFalse(r["a_reavaliar"][0]["sugestao_no_texto"])

    def test_status_que_o_plugin_nao_grava_mais_nao_entra_na_reavaliacao(self):
        # "reescrita" existiu em rascunhos do formato; hoje o dono só edita o texto e a sugestão segue aberta
        self.escrever_json({"versao": 2, "sugestoes": [no_arquivo("s1", "sumiu", status="reescrita", status_em="2026-12-25")]})
        self.assertEqual(self.reavaliar("0001-a")["a_reavaliar"], [])

    def test_sem_fechamentos_nao_escreve_nada(self):
        antes = self.arquivo_json().read_bytes()
        self.reavaliar("0001-a")
        self.assertEqual(self.arquivo_json().read_bytes(), antes)

    def test_avisa_se_o_texto_da_sugestao_apareceu_no_artigo(self):
        self.escrever_json({"versao": 2, "sugestoes": [no_arquivo("s1", "sumiu", "Eu fui na loja")]})
        (c,) = self.reavaliar("0001-a")["a_reavaliar"]
        self.assertTrue(c["sugestao_no_texto"])

    def test_fechar_marca_resolvida_com_data_e_nota(self):
        r = self.reavaliar("0001-a", {"s2": {"nota": "O autor reescreveu e ficou correto."}})
        self.assertEqual([c["id"] for c in r["a_reavaliar"]], ["s4"])
        s = {x["id"]: x for x in self.lido()["sugestoes"]}["s2"]
        self.assertEqual((s["status"], s["status_em"]), ("resolvida", HOJE))
        self.assertEqual(s["reavaliacao"], {"nota": "O autor reescreveu e ficou correto.", "em": HOJE})

    def test_so_mexe_em_status_status_em_e_reavaliacao(self):
        antes = {x["id"]: x for x in self.lido()["sugestoes"]}
        self.reavaliar("0001-a", {"s2": {"nota": "ok"}})
        depois = {x["id"]: x for x in self.lido()["sugestoes"]}
        self.assertEqual(depois["s2"]["trecho"], antes["s2"]["trecho"])
        self.assertEqual(depois["s2"]["sugestao"], antes["s2"]["sugestao"])
        self.assertEqual(depois["s2"]["validacao"], antes["s2"]["validacao"])
        for outro in ("s1", "s3", "s4", "s5", "s6", "s7"):
            self.assertEqual(depois[outro], antes[outro])

    def test_fechar_exige_nota(self):
        for ruim in ({"s2": {}}, {"s2": {"nota": "  "}}, {"s2": "ok"}):
            with self.assertRaises(SystemExit, msg=str(ruim)):
                self.reavaliar("0001-a", ruim)

    def test_so_fecha_o_que_esta_na_lista_de_reavaliacao(self):
        for ruim in ("s1", "s5", "s6", "s9"):  # trecho ainda lá, aceita, descartada, inexistente
            with self.assertRaises(SystemExit, msg=ruim):
                self.reavaliar("0001-a", {ruim: {"nota": "x"}})

    def test_fechamento_invalido_nao_grava_nada_nem_o_que_estava_certo(self):
        antes = self.arquivo_json().read_bytes()
        with self.assertRaises(SystemExit):
            self.reavaliar("0001-a", {"s2": {"nota": "ok"}, "s1": {"nota": "x"}})
        self.assertEqual(self.arquivo_json().read_bytes(), antes)

    def test_sem_revisoes_json_nao_cria_arquivo(self):
        self.arquivo_json().unlink()
        self.assertEqual(self.reavaliar("0001-a"), {"a_corrigir": 0, "a_reavaliar": []})
        self.assertFalse(self.arquivo_json().exists())

    def test_revisoes_json_invalido_nao_e_sobrescrito(self):
        self.arquivo_json().write_text("{nao e json", encoding="utf-8")
        with self.assertRaises(SystemExit):
            self.reavaliar("0001-a", {"s1": {"nota": "x"}})
        self.assertEqual(self.arquivo_json().read_text(encoding="utf-8"), "{nao e json")

    def test_nunca_mexe_no_texto_do_post(self):
        arquivo = self.m.POSTS / "0001-a" / "index.md"
        antes = arquivo.read_bytes()
        self.reavaliar("0001-a", {"s2": {"nota": "ok"}})
        self.assertEqual(arquivo.read_bytes(), antes)

