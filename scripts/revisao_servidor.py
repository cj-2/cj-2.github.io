#!/usr/bin/env python3
"""Servidor local da revisão no texto: deixa o navegador mudar o `status` das sugestões.

O navegador não pode gravar arquivos, então o "Modo de revisão" (themes/lume/assets/js/revisao.js)
manda um pedido para este servidorzinho, que muda o `status` da sugestão no `revisoes.json` do post
(`content/posts/<pasta>/revisoes.json`) e grava o arquivo. Só serve ao DESENVOLVIMENTO: rode-o ao
lado do `hugo server`, nunca no deploy (o workflow não o chama).

    python scripts/revisao_servidor.py              # porta 1314
    python scripts/revisao_servidor.py --porta 1400

Cuidados (é um servidor que escreve em disco, mesmo que local):
- só escuta em 127.0.0.1 (nada de rede) e só aceita pedidos vindos de páginas em localhost
  (cabeçalho Origin) e com Host de localhost (contra DNS rebinding);
- só mexe em `content/posts/<pasta>/revisoes.json`, nunca no texto dos posts, e só no campo
  `status` (mais `atualizada_em`) da sugestão pedida;
- a gravação é atômica (arquivo temporário + troca), então um erro não deixa o JSON pela metade.

Só usa a biblioteca padrão do Python. Ver docs/16-revisoes.md.
"""
import argparse
import json
import os
import re
import sys
import tempfile
import threading
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

STATUS = ("aberta", "aplicada", "descartada")
HOSTS_LOCAIS = {"localhost", "127.0.0.1", "::1"}
NOME_DE_PASTA = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
LIMITE_DO_CORPO = 64 * 1024
TRAVA = threading.Lock()  # um pedido por vez mexe no arquivo


class ErroRevisao(Exception):
    """Pedido que não dá para atender; `codigo` é o status HTTP que volta para o navegador."""

    def __init__(self, mensagem, codigo=400):
        super().__init__(mensagem)
        self.codigo = codigo


def mudar_status(dados, id_, status, agora):
    """Muda o status da sugestão `id_` dentro de `dados` (o JSON já lido) e devolve a sugestão.

    Só o `status` e o `atualizada_em` mudam; o resto fica como está. Pedir o status que a sugestão
    já tem não faz nada (a data de atualização não é mexida à toa).
    """
    if status not in STATUS:
        raise ErroRevisao(f"status inválido: {status!r}; use {', '.join(STATUS)}", 400)
    sugestoes = dados.get("sugestoes") if isinstance(dados, dict) else None
    if not isinstance(sugestoes, list):
        raise ErroRevisao("o revisoes.json não tem a lista 'sugestoes'", 400)
    for s in sugestoes:
        if s.get("id") == id_:
            if s.get("status", "aberta") != status:
                s["status"] = status
                s["atualizada_em"] = agora
            return s
    raise ErroRevisao(f"não existe a sugestão {id_!r} neste revisoes.json", 404)


def caminho_do_json(raiz, post):
    """`<raiz>/content/posts/<post>/revisoes.json`, recusando nomes que tentem sair da pasta."""
    if not isinstance(post, str) or not NOME_DE_PASTA.match(post) or post.endswith("."):
        raise ErroRevisao(f"nome de post inválido: {post!r}", 400)
    caminho = Path(raiz) / "content" / "posts" / post / "revisoes.json"
    if not caminho.is_file():
        raise ErroRevisao(f"o post {post!r} não tem revisoes.json", 404)
    return caminho


def _host_de(valor):
    try:
        return urlparse(valor).hostname
    except ValueError:
        return None


def origem_permitida(origem):
    """A página que fez o pedido está em localhost (qualquer porta)?"""
    if not origem or origem == "null":
        return False
    p = urlparse(origem)
    return p.scheme in ("http", "https") and p.hostname in HOSTS_LOCAIS


def host_permitido(host):
    """O cabeçalho Host é de localhost? (barra o ataque em que um site de fora aponta o próprio nome para 127.0.0.1)"""
    return bool(host) and _host_de("//" + host) in HOSTS_LOCAIS


def gravar_json(caminho, dados):
    """Grava `dados` em `caminho` de forma atômica: escreve num temporário e troca pelo original."""
    texto = json.dumps(dados, ensure_ascii=False, indent=2) + "\n"
    fd, temporario = tempfile.mkstemp(dir=caminho.parent, prefix=".revisoes-", suffix=".tmp")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(texto.encode("utf-8"))
        os.replace(temporario, caminho)
    except BaseException:
        if os.path.exists(temporario):
            os.unlink(temporario)
        raise


def agora_iso():
    return datetime.now().astimezone().isoformat(timespec="seconds")


def criar_servidor(raiz, porta=1314):
    raiz = Path(raiz)

    class Pedido(BaseHTTPRequestHandler):
        server_version = "RevisaoLocal"

        def log_message(self, formato, *args):  # uma linha curta por pedido
            sys.stderr.write(f"[revisão] {self.command} {self.path} -> {args[1] if len(args) > 1 else ''}\n")

        # ---- respostas ----
        def responder(self, codigo, corpo=None, origem=None):
            dados = b"" if corpo is None else json.dumps(corpo, ensure_ascii=False).encode("utf-8")
            self.send_response(codigo)
            if origem:
                self.send_header("Access-Control-Allow-Origin", origem)
                self.send_header("Vary", "Origin")
            if corpo is not None:
                self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(dados)))
            self.end_headers()
            self.wfile.write(dados)

        def liberado(self, exigir_origem):
            """Confere Host e Origin. Devolve a origem liberada, ou None depois de já ter respondido 403."""
            origem = self.headers.get("Origin")
            if not host_permitido(self.headers.get("Host")) or (origem and not origem_permitida(origem)) or (exigir_origem and not origem):
                self.responder(403, {"ok": False, "erro": "pedido não permitido (só páginas em localhost)"})
                return None
            return origem or ""

        # ---- rotas ----
        def do_OPTIONS(self):  # "preflight" do navegador antes de um POST com JSON
            origem = self.liberado(True)
            if origem is None:
                return
            self.send_response(204)
            self.send_header("Access-Control-Allow-Origin", origem)
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Max-Age", "600")
            self.send_header("Vary", "Origin")
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_GET(self):
            origem = self.liberado(False)
            if origem is None:
                return
            if self.path == "/ping":
                self.responder(200, {"ok": True}, origem)
            else:
                self.responder(404, {"ok": False, "erro": "caminho desconhecido"}, origem)

        def do_POST(self):
            origem = self.liberado(True)
            if origem is None:
                return
            if self.path != "/status":
                return self.responder(404, {"ok": False, "erro": "caminho desconhecido"}, origem)
            try:
                tamanho = int(self.headers.get("Content-Length") or 0)
                if tamanho > LIMITE_DO_CORPO:
                    raise ErroRevisao("pedido grande demais", 400)
                try:
                    pedido = json.loads(self.rfile.read(tamanho) or b"")
                except ValueError:
                    raise ErroRevisao("o pedido não é um JSON válido", 400)
                if not isinstance(pedido, dict):
                    raise ErroRevisao("o pedido precisa ser um objeto JSON", 400)
                with TRAVA:
                    caminho = caminho_do_json(raiz, pedido.get("post"))
                    dados = json.loads(caminho.read_text(encoding="utf-8"))
                    sugestao = mudar_status(dados, pedido.get("id"), pedido.get("status"), agora_iso())
                    gravar_json(caminho, dados)
                self.responder(200, {"ok": True, "sugestao": sugestao}, origem)
            except ErroRevisao as e:
                self.responder(e.codigo, {"ok": False, "erro": str(e)}, origem)
            except (OSError, ValueError) as e:
                self.responder(500, {"ok": False, "erro": f"não consegui ler/gravar o revisoes.json: {e}"}, origem)

    return ThreadingHTTPServer(("127.0.0.1", porta), Pedido)


def main():
    ap = argparse.ArgumentParser(description="Servidor local da revisão no texto (só desenvolvimento).")
    ap.add_argument("--porta", type=int, default=1314)
    ap.add_argument("--raiz", default=str(Path(__file__).resolve().parents[1]), help="raiz do projeto Hugo")
    args = ap.parse_args()
    servidor = criar_servidor(args.raiz, args.porta)
    print(f"Servidor da revisão em http://127.0.0.1:{servidor.server_address[1]} (raiz: {args.raiz}). Ctrl+C para parar.")
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print("\nencerrado.")
    finally:
        servidor.server_close()


if __name__ == "__main__":
    main()
