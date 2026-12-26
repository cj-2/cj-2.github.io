"""Testes do servidor local da revisão no texto (scripts/revisao_servidor.py).

Rodar (da pasta tests/):  python -m unittest discover -s python -v
O servidor sobe de verdade numa porta livre, numa pasta temporária com um post FICTÍCIO.
"""
import http.client
import importlib.util
import json
import tempfile
import threading
import unittest
from pathlib import Path

CAMINHO = Path(__file__).resolve().parents[2] / "scripts" / "revisao_servidor.py"
spec = importlib.util.spec_from_file_location("revisao_servidor", CAMINHO)
rs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(rs)

AGORA = "2026-12-26T20:00:00-03:00"


def dados_de_exemplo():
    return {
        "versao": 1,
        "sugestoes": [
            {"id": "s1", "trecho": "na loja", "sugestao": "à loja", "tipo": "crase", "motivo": "ir a + a",
             "status": "aberta", "criada_em": "2026-12-25T10:00:00-03:00"},
            {"id": "s2", "trecho": "Voce", "sugestao": "Você", "status": "aplicada",
             "criada_em": "2026-12-25T10:00:00-03:00", "atualizada_em": "2026-12-25T12:00:00-03:00"},
        ],
    }


class TestMudarStatus(unittest.TestCase):
    def test_muda_o_status_e_registra_quando(self):
        d = dados_de_exemplo()
        s = rs.mudar_status(d, "s1", "aplicada", AGORA)
        self.assertEqual((s["status"], s["atualizada_em"]), ("aplicada", AGORA))
        self.assertEqual(d["sugestoes"][0]["status"], "aplicada")

    def test_nao_perde_nem_reordena_os_outros_campos(self):
        d = dados_de_exemplo()
        antes = list(d["sugestoes"][0].keys())
        rs.mudar_status(d, "s1", "descartada", AGORA)
        s = d["sugestoes"][0]
        self.assertEqual((s["trecho"], s["sugestao"], s["tipo"], s["motivo"]), ("na loja", "à loja", "crase", "ir a + a"))
        self.assertEqual(list(s.keys()), antes + ["atualizada_em"])
        self.assertEqual(d["sugestoes"][1]["status"], "aplicada")  # as outras não mudam

    def test_pode_reabrir_uma_sugestao_resolvida(self):
        d = dados_de_exemplo()
        rs.mudar_status(d, "s2", "aberta", AGORA)
        self.assertEqual(d["sugestoes"][1]["status"], "aberta")
        self.assertEqual(d["sugestoes"][1]["atualizada_em"], AGORA)

    def test_mesmo_status_nao_mexe_na_data(self):
        d = dados_de_exemplo()
        rs.mudar_status(d, "s2", "aplicada", AGORA)
        self.assertEqual(d["sugestoes"][1]["atualizada_em"], "2026-12-25T12:00:00-03:00")

    def test_id_que_nao_existe_e_recusado(self):
        with self.assertRaises(rs.ErroRevisao) as e:
            rs.mudar_status(dados_de_exemplo(), "s9", "aplicada", AGORA)
        self.assertEqual(e.exception.codigo, 404)
        self.assertIn("s9", str(e.exception))

    def test_status_invalido_e_recusado_sem_mexer_em_nada(self):
        d = dados_de_exemplo()
        with self.assertRaises(rs.ErroRevisao) as e:
            rs.mudar_status(d, "s1", "talvez", AGORA)
        self.assertEqual(e.exception.codigo, 400)
        self.assertEqual(d, dados_de_exemplo())

    def test_arquivo_sem_lista_de_sugestoes_e_recusado(self):
        with self.assertRaises(rs.ErroRevisao):
            rs.mudar_status({"versao": 1}, "s1", "aplicada", AGORA)


class TestCaminho(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.raiz = Path(self.tmp.name)
        (self.raiz / "content/posts/0001-a").mkdir(parents=True)
        (self.raiz / "content/posts/0001-a/revisoes.json").write_text("{}", encoding="utf-8")
        (self.raiz / "content/posts/0002-sem-json").mkdir()
        (self.raiz / "segredo.json").write_text("{}", encoding="utf-8")

    def tearDown(self):
        self.tmp.cleanup()

    def test_post_valido_aponta_para_o_revisoes_json_da_pasta(self):
        c = rs.caminho_do_json(self.raiz, "0001-a")
        self.assertEqual(c, self.raiz / "content/posts/0001-a/revisoes.json")

    def test_nomes_que_tentam_sair_da_pasta_sao_recusados(self):
        for ruim in ["", "..", "../..", "0001-a/..", "a/b", "a\\b", "/etc", "C:\\x", ".", "0001-a\x00", None, 5]:
            with self.assertRaises(rs.ErroRevisao, msg=repr(ruim)):
                rs.caminho_do_json(self.raiz, ruim)

    def test_post_sem_revisoes_json_da_404(self):
        with self.assertRaises(rs.ErroRevisao) as e:
            rs.caminho_do_json(self.raiz, "0002-sem-json")
        self.assertEqual(e.exception.codigo, 404)
        with self.assertRaises(rs.ErroRevisao):
            rs.caminho_do_json(self.raiz, "0003-nao-existe")


class TestOrigens(unittest.TestCase):
    def test_so_localhost_vale(self):
        for ok in ["http://localhost:1313", "http://127.0.0.1:1399", "http://localhost", "http://[::1]:1313"]:
            self.assertTrue(rs.origem_permitida(ok), ok)
        for ruim in ["https://exemplo.com", "http://localhost.evil.com", "http://127.0.0.1.evil.com:80", "null", "", None, "file://"]:
            self.assertFalse(rs.origem_permitida(ruim), ruim)

    def test_host_localhost_com_ou_sem_porta(self):
        for ok in ["localhost:1314", "127.0.0.1:1314", "localhost", "[::1]:1314"]:
            self.assertTrue(rs.host_permitido(ok), ok)
        for ruim in ["evil.com", "evil.com:1314", "localhost.evil.com:1314", "", None]:
            self.assertFalse(rs.host_permitido(ruim), ruim)


class TestServidor(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.raiz = Path(cls.tmp.name)
        cls.pasta = cls.raiz / "content/posts/0001-a"
        cls.pasta.mkdir(parents=True)
        (cls.pasta / "index.md").write_text("---\ntitle: A\n---\n\nTexto do dono.\n", encoding="utf-8")
        cls.servidor = rs.criar_servidor(cls.raiz, 0)
        cls.porta = cls.servidor.server_address[1]
        threading.Thread(target=cls.servidor.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.servidor.shutdown()
        cls.servidor.server_close()
        cls.tmp.cleanup()

    def setUp(self):
        (self.pasta / "revisoes.json").write_text(json.dumps(dados_de_exemplo(), ensure_ascii=False), encoding="utf-8")

    def pedir(self, metodo, caminho, corpo=None, origem="http://localhost:1313", host=None):
        c = http.client.HTTPConnection("127.0.0.1", self.porta, timeout=5)
        cab = {}
        if origem is not None:
            cab["Origin"] = origem
        if host:
            cab["Host"] = host
        dados = None
        if corpo is not None:
            dados = corpo if isinstance(corpo, bytes) else json.dumps(corpo).encode()
            cab["Content-Type"] = "application/json"
        c.request(metodo, caminho, body=dados, headers=cab)
        r = c.getresponse()
        texto = r.read().decode("utf-8")
        c.close()
        return r.status, dict(r.getheaders()), (json.loads(texto) if texto else None)

    def lido(self):
        return json.loads((self.pasta / "revisoes.json").read_text(encoding="utf-8"))

    def test_ping_responde_ok_e_libera_a_origem_do_hugo_server(self):
        status, cab, corpo = self.pedir("GET", "/ping")
        self.assertEqual((status, corpo["ok"]), (200, True))
        self.assertEqual(cab["Access-Control-Allow-Origin"], "http://localhost:1313")

    def test_origem_de_fora_nao_e_atendida(self):
        status, cab, _ = self.pedir("POST", "/status", {"post": "0001-a", "id": "s1", "status": "aplicada"}, origem="https://evil.com")
        self.assertEqual(status, 403)
        self.assertNotIn("Access-Control-Allow-Origin", cab)
        self.assertEqual(self.lido()["sugestoes"][0]["status"], "aberta")

    def test_sem_origem_tambem_e_recusado(self):
        status, _, _ = self.pedir("POST", "/status", {"post": "0001-a", "id": "s1", "status": "aplicada"}, origem=None)
        self.assertEqual(status, 403)

    def test_host_estranho_e_recusado_contra_dns_rebinding(self):
        status, _, _ = self.pedir("GET", "/ping", host="evil.com:80")
        self.assertEqual(status, 403)

    def test_preflight_libera_o_post_com_json(self):
        status, cab, _ = self.pedir("OPTIONS", "/status")
        self.assertEqual(status, 204)
        self.assertIn("POST", cab["Access-Control-Allow-Methods"])
        self.assertIn("Content-Type", cab["Access-Control-Allow-Headers"])

    def test_status_grava_no_json_do_post(self):
        status, _, corpo = self.pedir("POST", "/status", {"post": "0001-a", "id": "s1", "status": "aplicada"})
        self.assertEqual(status, 200)
        self.assertEqual(corpo["sugestao"]["status"], "aplicada")
        s = self.lido()["sugestoes"][0]
        self.assertEqual(s["status"], "aplicada")
        self.assertRegex(s["atualizada_em"], r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$")

    def test_formato_do_arquivo_e_legivel_e_mantem_acentos(self):
        self.pedir("POST", "/status", {"post": "0001-a", "id": "s1", "status": "descartada"})
        texto = (self.pasta / "revisoes.json").read_text(encoding="utf-8")
        self.assertIn("à loja", texto)  # nada de \u00e0
        self.assertIn('\n  "sugestoes": [\n', texto)  # indentado com 2 espaços
        self.assertTrue(texto.endswith("}\n"))

    def test_nunca_mexe_no_texto_do_post_e_nao_deixa_arquivo_temporario(self):
        self.pedir("POST", "/status", {"post": "0001-a", "id": "s1", "status": "aplicada"})
        self.assertEqual((self.pasta / "index.md").read_text(encoding="utf-8"), "---\ntitle: A\n---\n\nTexto do dono.\n")
        self.assertEqual(sorted(p.name for p in self.pasta.iterdir()), ["index.md", "revisoes.json"])

    def test_erros_voltam_com_codigo_e_mensagem_sem_gravar(self):
        casos = [
            ({"post": "0001-a", "id": "s9", "status": "aplicada"}, 404),
            ({"post": "0001-a", "id": "s1", "status": "talvez"}, 400),
            ({"post": "../x", "id": "s1", "status": "aplicada"}, 400),
            ({"post": "0009-nao-existe", "id": "s1", "status": "aplicada"}, 404),
            ({"id": "s1", "status": "aplicada"}, 400),
        ]
        for corpo, codigo in casos:
            status, _, resp = self.pedir("POST", "/status", corpo)
            self.assertEqual(status, codigo, corpo)
            self.assertFalse(resp["ok"])
            self.assertTrue(resp["erro"])
        self.assertEqual(self.lido(), dados_de_exemplo())

    def test_json_invalido_no_pedido_da_400(self):
        status, _, resp = self.pedir("POST", "/status", b"{nao e json")
        self.assertEqual(status, 400)
        self.assertFalse(resp["ok"])

    def test_caminho_desconhecido_da_404(self):
        self.assertEqual(self.pedir("GET", "/outra-coisa")[0], 404)
