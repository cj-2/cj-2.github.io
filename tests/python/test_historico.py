"""Testes do script que gera o histórico de alterações dos posts (scripts/gerar_historico.py).

Rodar (da pasta tests/):  python -m unittest discover -s python -v
Usam um repositório git de verdade, criado numa pasta temporária, com posts FICTÍCIOS.
"""
import contextlib
import importlib.util
import io
import json
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

CAMINHO = Path(__file__).resolve().parents[2] / "scripts" / "gerar_historico.py"


def carregar_modulo():
    spec = importlib.util.spec_from_file_location("gerar_historico", CAMINHO)
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


class RepositorioFalso:
    """Um repositório git temporário onde os testes fazem commits com data e assunto escolhidos."""

    def __init__(self):
        self.raiz = Path(tempfile.mkdtemp(prefix="historico-"))
        self.git("init", "-q", "-b", "main")
        self.git("config", "user.name", "Autor de Teste")
        self.git("config", "user.email", "autor@exemplo.test")
        self.git("config", "commit.gpgsign", "false")

    def git(self, *args, env=None):
        r = subprocess.run(["git", *args], cwd=self.raiz, capture_output=True, text=True, env={**os.environ, **(env or {})})
        if r.returncode != 0:
            raise AssertionError(f"git {' '.join(args)} falhou: {r.stderr}")
        return r.stdout

    def escrever(self, caminho, texto):
        arq = self.raiz / caminho
        arq.parent.mkdir(parents=True, exist_ok=True)
        arq.write_text(texto, encoding="utf-8")

    def commitar(self, assunto, quando):
        self.git("add", "-A")
        self.git("commit", "-q", "-m", assunto, env={"GIT_AUTHOR_DATE": quando, "GIT_COMMITTER_DATE": quando})

    def limpar(self):
        # no Windows os arquivos de .git são somente leitura
        shutil.rmtree(self.raiz, ignore_errors=True)


class ParsearLog(unittest.TestCase):
    def setUp(self):
        self.m = carregar_modulo()

    def test_cada_linha_vira_um_commit_com_hash_curto_data_e_assunto(self):
        h = "a" * 40
        texto = f"{h}\x1f2026-12-01T15:00:00+00:00\x1fAjusta a introdução\n"
        self.assertEqual(self.m.parsear_log(texto, ""), [{
            "hash": h,
            "curto": "aaaaaaa",
            "data": "2026-12-01T12:00:00-03:00",  # sempre no fuso de Brasília
            "assunto": "Ajusta a introdução",
            "url": "",
        }])

    def test_linhas_vazias_sao_ignoradas(self):
        self.assertEqual(self.m.parsear_log("\n\n", ""), [])

    def test_assunto_pode_ter_o_separador_de_campos_sem_quebrar(self):
        h = "b" * 40
        r = self.m.parsear_log(f"{h}\x1f2026-12-01T15:00:00+00:00\x1fum\x1fdois\n", "")
        self.assertEqual(r[0]["assunto"], "um\x1fdois")

    def test_com_endereco_do_repositorio_o_commit_ganha_link(self):
        h = "c" * 40
        r = self.m.parsear_log(f"{h}\x1f2026-12-01T15:00:00+00:00\x1fx\n", "https://github.com/dono/repo")
        self.assertEqual(r[0]["url"], f"https://github.com/dono/repo/commit/{h}")


class Gerar(unittest.TestCase):
    def setUp(self):
        self.m = carregar_modulo()
        self.repo = RepositorioFalso()
        self.addCleanup(self.repo.limpar)

    def test_chave_e_o_nome_da_pasta_do_post_e_a_lista_vem_do_mais_novo_para_o_mais_antigo(self):
        self.repo.escrever("content/posts/um/index.md", "v1")
        self.repo.commitar("Cria o post", "2026-12-01T10:00:00-03:00")
        self.repo.escrever("content/posts/um/index.md", "v2")
        self.repo.commitar("Corrige um erro", "2026-12-02T10:00:00-03:00")
        r = self.m.gerar(self.repo.raiz)
        self.assertEqual(list(r), ["um"])
        self.assertEqual([c["assunto"] for c in r["um"]], ["Corrige um erro", "Cria o post"])
        self.assertEqual(r["um"][0]["data"], "2026-12-02T10:00:00-03:00")

    def test_so_o_index_md_conta_outros_arquivos_da_pasta_nao(self):
        self.repo.escrever("content/posts/um/index.md", "v1")
        self.repo.commitar("Cria o post", "2026-12-01T10:00:00-03:00")
        self.repo.escrever("content/posts/um/imagem.txt", "capa")
        self.repo.commitar("Adiciona a imagem", "2026-12-02T10:00:00-03:00")
        r = self.m.gerar(self.repo.raiz)
        self.assertEqual([c["assunto"] for c in r["um"]], ["Cria o post"])

    def test_post_ainda_sem_commit_fica_de_fora(self):
        self.repo.escrever("content/posts/um/index.md", "v1")
        self.repo.commitar("Cria o post", "2026-12-01T10:00:00-03:00")
        self.repo.escrever("content/posts/novo/index.md", "rascunho local")  # não commitado
        self.assertEqual(list(self.m.gerar(self.repo.raiz)), ["um"])

    def test_renomear_a_pasta_do_post_nao_perde_o_historico_antigo(self):
        self.repo.escrever("content/posts/antigo/index.md", "texto longo o bastante para o git reconhecer a renomeação\n" * 5)
        self.repo.commitar("Cria o post", "2026-12-01T10:00:00-03:00")
        self.repo.git("mv", "content/posts/antigo", "content/posts/novo")
        self.repo.commitar("Renomeia a pasta", "2026-12-02T10:00:00-03:00")
        r = self.m.gerar(self.repo.raiz)
        self.assertEqual([c["assunto"] for c in r["novo"]], ["Renomeia a pasta", "Cria o post"])

    def test_sem_pasta_de_posts_devolve_vazio(self):
        self.assertEqual(self.m.gerar(self.repo.raiz), {})


class Principal(unittest.TestCase):
    def setUp(self):
        self.m = carregar_modulo()
        self.repo = RepositorioFalso()
        self.addCleanup(self.repo.limpar)
        self.saida = self.repo.raiz / "data" / "historico.json"
        self.repo.escrever("content/posts/um/index.md", "v1")
        self.repo.commitar("Cria o post", "2026-12-01T10:00:00-03:00")

    def rodar(self, env=None, *args):
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            codigo = self.m.main(["--raiz", str(self.repo.raiz), *args], env=env or {})
        return codigo, buf.getvalue()

    def test_grava_o_json_em_data(self):
        codigo, _ = self.rodar()
        self.assertEqual(codigo, 0)
        dados = json.loads(self.saida.read_text(encoding="utf-8"))
        self.assertEqual(list(dados), ["um"])
        self.assertEqual(dados["um"][0]["assunto"], "Cria o post")
        self.assertEqual(dados["um"][0]["url"], "")

    def test_no_actions_o_link_do_commit_vem_das_variaveis_do_github(self):
        env = {"GITHUB_SERVER_URL": "https://github.com", "GITHUB_REPOSITORY": "dono/repo"}
        self.rodar(env)
        dados = json.loads(self.saida.read_text(encoding="utf-8"))
        self.assertTrue(dados["um"][0]["url"].startswith("https://github.com/dono/repo/commit/"))

    def test_clone_raso_avisa_e_nao_grava_para_nao_mostrar_historico_incompleto(self):
        raso = Path(tempfile.mkdtemp(prefix="raso-"))
        self.addCleanup(shutil.rmtree, raso, ignore_errors=True)
        subprocess.run(["git", "clone", "-q", "--depth", "1", self.repo.raiz.as_uri(), str(raso / "c")], check=True, capture_output=True)
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            codigo = self.m.main(["--raiz", str(raso / "c")], env={})
        self.assertEqual(codigo, 0)
        self.assertIn("::warning::", buf.getvalue())
        self.assertFalse((raso / "c" / "data" / "historico.json").exists())

    def test_sem_git_avisa_e_nao_derruba_o_build(self):
        pasta = Path(tempfile.mkdtemp(prefix="sem-git-"))
        self.addCleanup(shutil.rmtree, pasta, ignore_errors=True)
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            codigo = self.m.main(["--raiz", str(pasta)], env={})
        self.assertEqual(codigo, 0)
        self.assertIn("::warning::", buf.getvalue())
        self.assertFalse((pasta / "data" / "historico.json").exists())


if __name__ == "__main__":
    unittest.main()
