"""Testes do ajudante da skill /revisar (.claude/skills/revisar/revisoes.py).

Rodar (da pasta tests/):  python -m unittest discover -s python -v
A skill grava as sugestões no `revisoes.json` da pasta de cada post (ver docs/16-revisoes.md).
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
AGORA_ISO = "2026-12-26T15:30:45-03:00"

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
        self.assertEqual((item["sugestoes_total"], item["sugestoes_abertas"]), (0, 0))
        self.assertEqual(item["titulo"], "Meu post")
        self.assertEqual(item["caminho"], "content/posts/0001-a/index.md")

    def test_depois_de_revisar_so_aparece_como_mudado_se_o_texto_mudar(self):
        arquivo = self.criar_post("0001-a")
        self.gravar("0001-a", {"resumo": "ok", "sugestoes": []})
        (item,) = self.listar()
        self.assertFalse(item["mudou"])
        arquivo.write_text(arquivo.read_text(encoding="utf-8") + "\nMais uma linha.\n", encoding="utf-8")
        (item,) = self.listar()
        self.assertTrue(item["mudou"])

    def test_conta_as_sugestoes_abertas_pelo_texto_e_o_total(self):
        # aberta = o trecho ainda está no texto; o campo "status" (formato antigo) não conta
        self.criar_post("0001-a")
        self.escrever_json({"versao": 1, "sugestoes": [
            {"id": "s1", "trecho": "Eu fui na loja", "sugestao": "Eu fui à loja", "status": "aplicada"},
            {"id": "s2", "trecho": "frase que sumiu", "sugestao": "Mais um parágrafo"},
            {"id": "s3", "trecho": "outra que sumiu", "sugestao": "algo diferente"},
        ]})
        (item,) = self.listar()
        self.assertEqual((item["sugestoes_total"], item["sugestoes_abertas"]), (3, 1))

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
        self.gravar("0001-a", {"resumo": "Um ponto.", "sugestoes": [SUGESTAO]})
        d = self.lido()
        self.assertEqual(d["versao"], 1)
        (s,) = d["sugestoes"]
        self.assertEqual((s["id"], s["criada_em"]), ("s1", AGORA_ISO))
        self.assertNotIn("status", s)  # a situação vem do texto, não do arquivo
        self.assertNotIn("atualizada_em", s)
        self.assertEqual((s["trecho"], s["sugestao"], s["tipo"], s["motivo"]), ("Eu fui na loja", "Eu fui à loja", "crase", "crase"))

    def test_registra_a_rodada_com_o_hash_do_texto_revisado(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"resumo": "Um ponto.", "sugestoes": [SUGESTAO]})
        (r,) = self.lido()["rodadas"]
        self.assertEqual(r["em"], AGORA_ISO)
        self.assertEqual(r["resumo"], "Um ponto.")
        self.assertEqual(r["ids"], ["s1"])
        self.assertEqual(r["hash"], self.m.hash_do_texto(self.m.POSTS / "0001-a" / "index.md"))
        self.assertFalse(r["segunda_leitura"])

    def test_nova_rodada_acrescenta_sem_mexer_no_que_ja_existe(self):
        self.criar_post("0001-a")
        self.escrever_json({"versao": 1, "sugestoes": [
            {"id": "s1", "trecho": "velho", "sugestao": "novo", "status": "aplicada", "atualizada_em": "2026-12-25T10:00:00-03:00", "extra": 1},
            {"id": "s2", "trecho": "outro", "sugestao": "algo", "status": "descartada"},
        ], "rodadas": [{"em": "x", "hash": "h", "resumo": "antiga", "ids": ["s1", "s2"]}], "campo_do_dono": "fica"})
        self.gravar("0001-a", {"resumo": "Nova.", "sugestoes": [SUGESTAO]})
        d = self.lido()
        self.assertEqual([s["id"] for s in d["sugestoes"]], ["s1", "s2", "s3"])
        self.assertEqual(d["sugestoes"][0]["status"], "aplicada")  # o que já estava no arquivo não é tocado
        self.assertEqual(d["sugestoes"][0]["extra"], 1)
        self.assertEqual(d["campo_do_dono"], "fica")
        self.assertEqual(len(d["rodadas"]), 2)

    def test_ids_continuam_depois_do_maior_mesmo_com_buracos(self):
        self.criar_post("0001-a")
        self.escrever_json({"versao": 1, "sugestoes": [{"id": "s7", "trecho": "x", "sugestao": "y"}]})
        self.gravar("0001-a", {"resumo": "r", "sugestoes": [SUGESTAO]})
        self.assertEqual([s["id"] for s in self.lido()["sugestoes"]], ["s7", "s8"])

    def test_sem_nada_a_corrigir_grava_a_rodada_e_marca_como_revisado(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"resumo": "Nada a corrigir.", "sugestoes": []})
        d = self.lido()
        self.assertEqual(d["sugestoes"], [])
        self.assertEqual(len(d["rodadas"]), 1)

    def test_trecho_que_nao_esta_no_artigo_nao_grava_nada(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit) as e:
            self.gravar("0001-a", {"resumo": "r", "sugestoes": [SUGESTAO, {"trecho": "isto não existe", "sugestao": "x"}]})
        self.assertIn("isto não existe", str(e.exception))
        self.assertFalse(self.arquivo_json().exists())

    def test_trecho_vale_como_aparece_na_pagina_sem_o_markdown(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"resumo": "r", "sugestoes": [{"trecho": "que não precisa revisar", "sugestao": "que não precisa de revisão"}]})
        self.assertEqual(len(self.lido()["sugestoes"]), 1)

    def test_trecho_com_a_marcacao_do_markdown_e_recusado_com_dica(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit) as e:
            self.gravar("0001-a", {"resumo": "r", "sugestoes": [{"trecho": "que **não precisa** revisar", "sugestao": "x"}]})
        self.assertIn("Markdown", str(e.exception))
        self.assertFalse(self.arquivo_json().exists())

    def test_trecho_pode_atravessar_quebra_de_linha(self):
        self.criar_post("0001-a", corpo="Uma frase que foi\nquebrada em duas linhas.\n")
        self.gravar("0001-a", {"resumo": "r", "sugestoes": [{"trecho": "foi quebrada em duas", "sugestao": "foi quebrada em dois"}]})
        self.assertEqual(self.lido()["sugestoes"][0]["trecho"], "foi quebrada em duas")

    def test_front_matter_nao_conta_como_texto_do_artigo(self):
        self.criar_post("0001-a", titulo="Titulo escondido")
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"resumo": "r", "sugestoes": [{"trecho": "Titulo escondido", "sugestao": "Título escondido"}]})

    def test_sugestao_igual_ao_trecho_e_recusada(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"resumo": "r", "sugestoes": [{"trecho": "Eu fui na loja", "sugestao": "Eu fui na loja"}]})

    def test_resumo_e_obrigatorio_e_sugestoes_precisa_ser_lista(self):
        self.criar_post("0001-a")
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"resumo": "", "sugestoes": []})
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"resumo": "r", "sugestoes": "não é lista"})
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", "{nao e json")

    def test_trecho_repetido_exige_ocorrencia(self):
        self.criar_post("0001-a", corpo="banana e banana de novo.\n")
        with self.assertRaises(SystemExit) as e:
            self.gravar("0001-a", {"resumo": "r", "sugestoes": [{"trecho": "banana", "sugestao": "bananas"}]})
        self.assertIn("ocorrencia", str(e.exception))
        self.gravar("0001-a", {"resumo": "r", "sugestoes": [{"trecho": "banana", "sugestao": "bananas", "ocorrencia": 2}]})
        self.assertEqual(self.lido()["sugestoes"][0]["ocorrencia"], 2)

    def test_ocorrencia_maior_que_as_repeticoes_e_recusada(self):
        self.criar_post("0001-a", corpo="banana e banana.\n")
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"resumo": "r", "sugestoes": [{"trecho": "banana", "sugestao": "bananas", "ocorrencia": 3}]})

    def test_ocorrencia_so_e_gravada_quando_o_trecho_se_repete(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"resumo": "r", "sugestoes": [{**SUGESTAO, "ocorrencia": 1}]})
        self.assertNotIn("ocorrencia", self.lido()["sugestoes"][0])

    def test_sugestao_repetida_nao_entra_de_novo_e_e_relatada(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"resumo": "r", "sugestoes": [SUGESTAO]})
        saida = self.gravar("0001-a", {"resumo": "r2", "sugestoes": [SUGESTAO]})
        self.assertEqual(len(self.lido()["sugestoes"]), 1)
        self.assertIn("já existia", saida)
        self.assertEqual(len(self.lido()["rodadas"]), 2)

    def test_nunca_mexe_no_texto_do_post_e_nao_deixa_temporario(self):
        arquivo = self.criar_post("0001-a")
        antes = arquivo.read_bytes()
        self.gravar("0001-a", {"resumo": "r", "sugestoes": [SUGESTAO]})
        self.assertEqual(arquivo.read_bytes(), antes)
        self.assertEqual(sorted(p.name for p in arquivo.parent.iterdir()), ["index.md", "revisoes.json"])

    def test_formato_do_arquivo_e_legivel_e_mantem_acentos(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"resumo": "r", "sugestoes": [SUGESTAO]})
        texto = self.arquivo_json().read_text(encoding="utf-8")
        self.assertIn("à loja", texto)
        self.assertIn('\n  "sugestoes": [\n', texto)
        self.assertTrue(texto.endswith("}\n"))

    def test_post_que_nao_existe_e_recusado(self):
        with self.assertRaises(SystemExit):
            self.gravar("9999-nao-existe", {"resumo": "r", "sugestoes": []})

    def test_nome_de_pasta_que_tenta_sair_de_content_posts_e_recusado(self):
        for ruim in ["../x", "a/b", "..", "site"]:
            with self.assertRaises(SystemExit, msg=ruim):
                self.gravar(ruim, {"resumo": "r", "sugestoes": []})

    def test_revisoes_json_existente_e_invalido_nao_e_sobrescrito(self):
        self.criar_post("0001-a")
        self.arquivo_json().write_text('{"versao": 1}', encoding="utf-8")  # sem a lista 'sugestoes'
        with self.assertRaises(SystemExit):
            self.gravar("0001-a", {"resumo": "r", "sugestoes": [SUGESTAO]})
        self.assertEqual(self.arquivo_json().read_text(encoding="utf-8"), '{"versao": 1}')

    def test_campos_de_texto_sao_normalizados(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"resumo": "r", "sugestoes": [{"trecho": "  Eu fui   na loja ", "sugestao": "Eu fui\nà loja", "motivo": " crase  ", "tipo": " Crase "}]})
        s = self.lido()["sugestoes"][0]
        self.assertEqual((s["trecho"], s["sugestao"], s["motivo"], s["tipo"]), ("Eu fui na loja", "Eu fui à loja", "crase", "Crase"))


class TestSegundaLeitura(Base):
    def gravar_com(self, conferencia, segunda=True, sugestao=None):
        s = {**(sugestao or SUGESTAO), "conferencia": conferencia}
        self.criar_post("0001-a")
        return self.gravar("0001-a", {"resumo": "r", "segunda_leitura": segunda, "sugestoes": [s]})

    def test_confirmada_nao_precisa_de_comentario(self):
        self.gravar_com({"veredito": "confirmada"})
        self.assertEqual(self.lido()["sugestoes"][0]["conferencia"], {"veredito": "confirmada", "comentario": ""})
        self.assertTrue(self.lido()["rodadas"][0]["segunda_leitura"])

    def test_duvidosa_exige_comentario_e_ele_vai_para_o_json(self):
        with self.assertRaises(SystemExit):
            self.gravar_com({"veredito": "duvidosa"})
        self.assertFalse(self.arquivo_json().exists())
        self.gravar_com({"veredito": "duvidosa", "comentario": "pode ser a voz do autor"})
        self.assertEqual(self.lido()["sugestoes"][0]["conferencia"]["comentario"], "pode ser a voz do autor")

    def test_ajustada_guarda_a_sugestao_original_do_primeiro_agente(self):
        self.gravar_com({"veredito": "ajustada", "comentario": "faltava a vírgula", "original": "Eu fui à loja"},
                        sugestao={**SUGESTAO, "sugestao": "Eu fui à loja,"})
        c = self.lido()["sugestoes"][0]
        self.assertEqual(c["sugestao"], "Eu fui à loja,")
        self.assertEqual(c["conferencia"], {"veredito": "ajustada", "comentario": "faltava a vírgula", "original": "Eu fui à loja"})

    def test_ajustada_exige_original_diferente_da_sugestao_atual(self):
        with self.assertRaises(SystemExit):
            self.gravar_com({"veredito": "ajustada", "comentario": "c"})
        with self.assertRaises(SystemExit):
            self.gravar_com({"veredito": "ajustada", "comentario": "c", "original": "Eu fui à loja"})

    def test_nova_exige_comentario(self):
        with self.assertRaises(SystemExit):
            self.gravar_com({"veredito": "nova"})
        self.gravar_com({"veredito": "nova", "comentario": "passou batido"})
        self.assertEqual(self.lido()["sugestoes"][0]["conferencia"]["veredito"], "nova")

    def test_conferencia_sem_segunda_leitura_true_e_recusada(self):
        with self.assertRaises(SystemExit):
            self.gravar_com({"veredito": "confirmada"}, segunda=False)

    def test_veredito_desconhecido_e_recusado(self):
        with self.assertRaises(SystemExit):
            self.gravar_com({"veredito": "descartar", "comentario": "x"})


class TestAnteriores(Base):
    def test_lista_todas_com_a_situacao_calculada_pelo_texto(self):
        self.criar_post("0001-a")
        self.escrever_json({"versao": 1, "sugestoes": [
            {"id": "s1", "trecho": "Eu fui na loja", "sugestao": "Eu fui à loja", "tipo": "crase"},
            {"id": "s2", "trecho": "frase que sumiu", "sugestao": "Mais um parágrafo"},
            {"id": "s3", "trecho": "outra que sumiu", "sugestao": "algo diferente", "status": "descartada"},
        ]})
        itens = {i["id"]: i for i in self.anteriores("0001-a")}
        self.assertEqual((itens["s1"]["situacao"], itens["s1"]["ainda_no_texto"]), ("aberta", True))
        self.assertEqual((itens["s2"]["situacao"], itens["s2"]["ainda_no_texto"]), ("aceita", False))
        self.assertEqual((itens["s3"]["situacao"], itens["s3"]["ainda_no_texto"]), ("modificada", False))
        self.assertEqual(itens["s1"]["tipo"], "crase")
        self.assertNotIn("status", itens["s1"])

    def test_sem_revisoes_json_devolve_lista_vazia(self):
        self.criar_post("0001-a")
        self.assertEqual(self.anteriores("0001-a"), [])

    def test_post_que_nao_existe_e_recusado(self):
        with self.assertRaises(SystemExit):
            self.anteriores("9999-nao-existe")


class TestReavaliar(Base):
    """`reavaliar` grava em cada sugestão a situação conclusiva (aberta, aceita, modificada) pelo texto de agora."""

    def preparar(self, extras=None):
        self.criar_post("0001-a")
        sugestoes = [
            {"id": "s1", "trecho": "Eu fui na loja", "sugestao": "Eu fui à loja", "tipo": "crase"},
            {"id": "s2", "trecho": "frase que sumiu", "sugestao": "Mais um parágrafo"},
            {"id": "s3", "trecho": "outra que sumiu", "sugestao": "algo diferente"},
        ]
        self.escrever_json({"versao": 1, "sugestoes": sugestoes, **(extras or {})})

    def reavaliar(self, pasta="0001-a", conclusoes=None):
        if conclusoes is not None:
            self.stdin({"conclusoes": conclusoes})
        saida = io.StringIO()
        with contextlib.redirect_stdout(saida):
            self.m.reavaliar(pasta, ler_conclusoes=conclusoes is not None)
        return json.loads(saida.getvalue())

    def por_id(self):
        return {s["id"]: s for s in self.lido()["sugestoes"]}

    def test_grava_a_situacao_e_a_data_de_cada_sugestao(self):
        self.preparar()
        self.reavaliar()
        s = self.por_id()
        self.assertEqual([s[i]["situacao"] for i in ("s1", "s2", "s3")], ["aberta", "aceita", "modificada"])
        for i in ("s1", "s2", "s3"):
            self.assertEqual(s[i]["avaliada_em"], AGORA_ISO)

    def test_nunca_mexe_no_trecho_na_sugestao_nem_nos_outros_campos(self):
        self.preparar({"campo_do_dono": "fica"})
        antes = self.lido()
        self.reavaliar()
        depois = self.lido()
        self.assertEqual(depois["campo_do_dono"], "fica")
        for velho, novo in zip(antes["sugestoes"], depois["sugestoes"]):
            for campo, valor in velho.items():
                self.assertEqual(novo[campo], valor)

    def test_devolve_a_contagem_e_quem_precisa_de_conclusao(self):
        self.preparar()
        r = self.reavaliar()
        self.assertEqual(r["contagem"], {"aberta": 1, "aceita": 1, "modificada": 1})
        self.assertEqual([x["id"] for x in r["modificadas_sem_conclusao"]], ["s3"])
        self.assertEqual(r["modificadas_sem_conclusao"][0]["trecho"], "outra que sumiu")
        self.assertEqual(r["a_corrigir"], 1)

    def test_conclusao_resolvida_ou_pendente_de_uma_modificada(self):
        self.preparar()
        self.reavaliar(conclusoes={"s3": {"resultado": "pendente", "comentario": "ainda falta a vírgula"}})
        c = self.por_id()["s3"]["conclusao"]
        self.assertEqual((c["resultado"], c["comentario"]), ("pendente", "ainda falta a vírgula"))
        self.assertEqual(c["hash"], self.m.hash_do_texto(self.m.POSTS / "0001-a" / "index.md"))
        r = self.reavaliar()
        self.assertEqual(r["modificadas_sem_conclusao"], [])
        self.assertEqual(r["a_corrigir"], 2)  # a aberta + a modificada que ainda tem problema

    def test_modificada_resolvida_nao_conta_como_a_corrigir(self):
        self.preparar()
        r = self.reavaliar(conclusoes={"s3": {"resultado": "resolvida", "comentario": "ficou bom"}})
        self.assertEqual(r["a_corrigir"], 1)

    def test_conclusao_so_vale_para_modificada(self):
        self.preparar()
        with self.assertRaises(SystemExit):
            self.reavaliar(conclusoes={"s1": {"resultado": "resolvida"}})
        self.assertNotIn("situacao", self.por_id()["s1"])  # nada foi gravado

    def test_conclusao_invalida_e_recusada_sem_gravar_nada(self):
        self.preparar()
        for ruim in ({"s9": {"resultado": "resolvida"}}, {"s3": {"resultado": "talvez"}}, {"s3": {"resultado": "pendente"}}):
            with self.assertRaises(SystemExit):
                self.reavaliar(conclusoes=ruim)
        self.assertNotIn("situacao", self.por_id()["s3"])

    def test_conclusao_antiga_vale_se_o_texto_nao_mudou_e_perde_a_validade_se_mudou(self):
        self.preparar()
        self.reavaliar(conclusoes={"s3": {"resultado": "resolvida", "comentario": "ok"}})
        self.assertEqual(self.reavaliar()["modificadas_sem_conclusao"], [])
        caminho = self.m.POSTS / "0001-a" / "index.md"
        caminho.write_text(caminho.read_text(encoding="utf-8") + "\nMais uma linha.\n", encoding="utf-8")
        self.assertEqual([x["id"] for x in self.reavaliar()["modificadas_sem_conclusao"]], ["s3"])

    def test_se_a_sugestao_deixa_de_ser_modificada_a_conclusao_some(self):
        self.preparar()
        self.reavaliar(conclusoes={"s3": {"resultado": "pendente", "comentario": "x"}})
        caminho = self.m.POSTS / "0001-a" / "index.md"
        caminho.write_text(caminho.read_text(encoding="utf-8") + "\nalgo diferente\n", encoding="utf-8")
        self.reavaliar()
        s3 = self.por_id()["s3"]
        self.assertEqual(s3["situacao"], "aceita")
        self.assertNotIn("conclusao", s3)

    def test_sem_revisoes_json_nao_cria_arquivo(self):
        self.criar_post("0001-a")
        r = self.reavaliar()
        self.assertEqual(r["a_corrigir"], 0)
        self.assertFalse(self.arquivo_json().exists())

    def test_revisoes_json_invalido_nao_e_sobrescrito(self):
        self.criar_post("0001-a")
        self.arquivo_json().write_text("{quebrado", encoding="utf-8")
        with self.assertRaises(SystemExit):
            self.reavaliar()
        self.assertEqual(self.arquivo_json().read_text(encoding="utf-8"), "{quebrado")

    def test_nunca_mexe_no_texto_do_post(self):
        self.preparar()
        caminho = self.m.POSTS / "0001-a" / "index.md"
        antes = caminho.read_bytes()
        self.reavaliar(conclusoes={"s3": {"resultado": "resolvida"}})
        self.assertEqual(caminho.read_bytes(), antes)

    def test_gravar_marca_as_sugestoes_novas_como_abertas(self):
        self.criar_post("0001-a")
        self.gravar("0001-a", {"resumo": "Um ponto.", "sugestoes": [SUGESTAO]})
        s = self.lido()["sugestoes"][0]
        self.assertEqual((s["situacao"], s["avaliada_em"]), ("aberta", AGORA_ISO))

    def test_listar_traz_quantas_sugestoes_ha_a_corrigir(self):
        self.preparar()
        self.reavaliar(conclusoes={"s3": {"resultado": "pendente", "comentario": "x"}})
        (item,) = self.listar()
        self.assertEqual(item["sugestoes_a_corrigir"], 2)


if __name__ == "__main__":
    unittest.main()
