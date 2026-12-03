"""Testes do script que busca os comentários do GitHub Discussions (scripts/buscar_discussoes.py).

Rodar (da pasta tests/):  python -m unittest discover -s python -v
Usam só a biblioteca padrão e dados FICTÍCIOS: nunca falam com o GitHub de verdade.
"""
import contextlib
import importlib.util
import io
import json
import shutil
import tempfile
import unittest
from pathlib import Path

CAMINHO = Path(__file__).resolve().parents[2] / "scripts" / "buscar_discussoes.py"


def carregar_modulo():
    spec = importlib.util.spec_from_file_location("buscar_discussoes", CAMINHO)
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


def comentario(id="C1", quando="2026-12-01T15:00:00Z", html="<p>Oi</p>", login="ana", minimizado=False, respostas=()):
    """Um comentário no formato que o GraphQL do GitHub devolve."""
    return {
        "id": id,
        "createdAt": quando,
        "bodyHTML": html,
        "isMinimized": minimizado,
        "author": None if login is None else {
            "login": login,
            "url": f"https://github.com/{login}",
            "avatarUrl": f"https://avatars.example/{login}.png",
        },
        "replies": {"nodes": list(respostas)},
    }


def discussao(numero=1, titulo="/posts/um/", categoria="comentarios", comentarios=()):
    return {
        "number": numero,
        "title": titulo,
        "url": f"https://github.com/dono/repo/discussions/{numero}",
        "category": {"slug": categoria},
        "comments": {"nodes": list(comentarios)},
    }


class Converter(unittest.TestCase):
    def setUp(self):
        self.m = carregar_modulo()

    def test_usa_o_titulo_da_discussao_como_caminho_do_post(self):
        r = self.m.converter([discussao(7, "/posts/um/")], "comentarios")
        self.assertEqual(list(r), ["/posts/um/"])
        self.assertEqual(r["/posts/um/"]["numero"], 7)
        self.assertEqual(r["/posts/um/"]["url"], "https://github.com/dono/repo/discussions/7")

    def test_tolera_barras_e_espacos_a_mais_ou_a_menos_no_titulo(self):
        for titulo in ("posts/um", " /posts/um ", "/posts/um", "posts/um/"):
            r = self.m.converter([discussao(1, titulo)], "comentarios")
            self.assertEqual(list(r), ["/posts/um/"], titulo)

    def test_slug_com_acento_casa_mesmo_em_outra_forma_de_unicode(self):
        # O GitHub criou o slug "comentários" (com acento) a partir do nome da categoria. O "á" pode
        # vir como um caractere só (NFC) ou como "a" + acento solto (NFD): os dois têm de casar.
        nfc, nfd = "comentários", "comentários"
        for slug in (nfc, nfd):
            r = self.m.converter([discussao(1, "/posts/um/", slug)], nfc)
            self.assertEqual(list(r), ["/posts/um/"], repr(slug))

    def test_ignora_discussoes_de_outras_categorias(self):
        r = self.m.converter([discussao(1, "/posts/um/", "geral"), discussao(2, "/posts/dois/")], "comentarios")
        self.assertEqual(list(r), ["/posts/dois/"])

    def test_titulo_repetido_vence_a_discussao_mais_antiga(self):
        r = self.m.converter([discussao(9, "/posts/um/"), discussao(3, "/posts/um/")], "comentarios")
        self.assertEqual(r["/posts/um/"]["numero"], 3)

    def test_campos_do_comentario_e_data_no_fuso_de_brasilia(self):
        c = comentario("C1", "2026-12-01T15:00:00Z", "<p>Oi</p>", "ana")
        saida = self.m.converter([discussao(1, comentarios=[c])], "comentarios")["/posts/um/"]["comentarios"]
        self.assertEqual(saida, [{
            "id": "C1",
            "autor": {"login": "ana", "url": "https://github.com/ana", "avatar": "https://avatars.example/ana.png"},
            "data": "2026-12-01T12:00:00-03:00",
            "html": "<p>Oi</p>",
            "respostas": [],
        }])

    def test_comentarios_em_ordem_cronologica_e_respostas_dentro_do_comentario(self):
        r1 = comentario("R1", "2026-12-03T10:00:00Z", respostas=[])
        r0 = comentario("R0", "2026-12-02T10:00:00Z", respostas=[])
        novo = comentario("B", "2026-12-04T10:00:00Z")
        velho = comentario("A", "2026-12-01T10:00:00Z", respostas=[r1, r0])
        saida = self.m.converter([discussao(1, comentarios=[novo, velho])], "comentarios")["/posts/um/"]["comentarios"]
        self.assertEqual([c["id"] for c in saida], ["A", "B"])
        self.assertEqual([r["id"] for r in saida[0]["respostas"]], ["R0", "R1"])
        self.assertEqual(saida[0]["respostas"][0]["respostas"], [])  # o GitHub só tem um nível de resposta

    def test_comentario_minimizado_pela_moderacao_nao_aparece(self):
        ruim = comentario("RUIM", minimizado=True, respostas=[comentario("FILHA")])
        bom = comentario("BOM", respostas=[comentario("RESP-RUIM", minimizado=True), comentario("RESP-BOA")])
        saida = self.m.converter([discussao(1, comentarios=[ruim, bom])], "comentarios")["/posts/um/"]["comentarios"]
        self.assertEqual([c["id"] for c in saida], ["BOM"])
        self.assertEqual([r["id"] for r in saida[0]["respostas"]], ["RESP-BOA"])

    def test_autor_apagado_vira_ghost_sem_avatar(self):
        saida = self.m.converter([discussao(1, comentarios=[comentario(login=None)])], "comentarios")
        autor = saida["/posts/um/"]["comentarios"][0]["autor"]
        self.assertEqual(autor, {"login": "ghost", "url": "https://github.com/ghost", "avatar": ""})

    def test_discussao_sem_comentarios_continua_existindo(self):
        r = self.m.converter([discussao(1)], "comentarios")
        self.assertEqual(r["/posts/um/"]["comentarios"], [])


class Buscar(unittest.TestCase):
    def setUp(self):
        self.m = carregar_modulo()

    def test_percorre_todas_as_paginas_e_envia_o_token(self):
        paginas = [
            {"data": {"repository": {"discussions": {
                "pageInfo": {"hasNextPage": True, "endCursor": "X"}, "nodes": [discussao(1, "/posts/um/")]}}}},
            {"data": {"repository": {"discussions": {
                "pageInfo": {"hasNextPage": False, "endCursor": None}, "nodes": [discussao(2, "/posts/dois/")]}}}},
        ]
        chamadas = []

        def falso(query, variaveis, token):
            chamadas.append((variaveis, token))
            return paginas[len(chamadas) - 1]

        nos = self.m.buscar("dono", "repo", "segredo", falso)
        self.assertEqual([n["number"] for n in nos], [1, 2])
        self.assertEqual(chamadas[0][0], {"dono": "dono", "repo": "repo", "depois": None})
        self.assertEqual(chamadas[1][0]["depois"], "X")
        self.assertTrue(all(t == "segredo" for _, t in chamadas))

    def test_erro_do_graphql_vira_excecao(self):
        with self.assertRaises(self.m.ErroDiscussoes):
            self.m.buscar("dono", "repo", "t", lambda q, v, t: {"errors": [{"message": "sem permissão"}]})


class Principal(unittest.TestCase):
    def setUp(self):
        self.m = carregar_modulo()
        self.tmp = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.saida = self.tmp / "data" / "discussoes.json"

    def rodar(self, **extra):
        env = {"GITHUB_TOKEN": "t", "GITHUB_REPOSITORY": "dono/repo"}
        env.update(extra)
        saida = io.StringIO()
        with contextlib.redirect_stdout(saida):
            codigo = self.m.main(["--saida", str(self.saida)], env=env, requisicao=self.requisicao)
        return codigo, saida.getvalue()

    def test_grava_o_json_com_o_caminho_do_post_como_chave(self):
        self.requisicao = lambda q, v, t: {"data": {"repository": {"discussions": {
            "pageInfo": {"hasNextPage": False, "endCursor": None},
            "nodes": [discussao(4, "/posts/um/", "comentários", comentarios=[comentario()])]}}}}
        codigo, _ = self.rodar()
        self.assertEqual(codigo, 0)
        dados = json.loads(self.saida.read_text(encoding="utf-8"))
        self.assertEqual(list(dados), ["/posts/um/"])
        self.assertEqual(len(dados["/posts/um/"]["comentarios"]), 1)

    def test_sem_token_avisa_e_nao_derruba_o_build(self):
        self.requisicao = lambda q, v, t: self.fail("não devia buscar sem token")
        codigo, texto = self.rodar(GITHUB_TOKEN="")
        self.assertEqual(codigo, 0)
        self.assertIn("::warning::", texto)
        self.assertFalse(self.saida.exists())

    def test_falha_na_api_avisa_e_nao_derruba_o_build(self):
        def quebra(q, v, t):
            raise self.m.ErroDiscussoes("GitHub fora do ar")

        self.requisicao = quebra
        codigo, texto = self.rodar()
        self.assertEqual(codigo, 0)
        self.assertIn("::warning::", texto)
        self.assertFalse(self.saida.exists())


if __name__ == "__main__":
    unittest.main()
