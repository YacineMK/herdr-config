"""Run with: python3 -m unittest discover tests"""
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).parent.parent / "fresh"


def ask(uri, text, line, character):
    """Runs the server as an editor would and returns its completions."""
    def frame(**message):
        body = json.dumps({"jsonrpc": "2.0", **message}).encode()
        return b"Content-Length: %d\r\n\r\n" % len(body) + body

    document = {"uri": uri}
    sent = (
        frame(id=1, method="initialize", params={})
        + frame(method="textDocument/didOpen", params={"textDocument": {**document, "text": ""}})
        + frame(method="textDocument/didChange", params={"textDocument": document, "contentChanges": [{"text": text}]})
        + frame(id=2, method="textDocument/completion", params={"textDocument": document, "position": {"line": line, "character": character}})
        + frame(method="exit")
    )
    with tempfile.TemporaryDirectory() as home:
        os.symlink(ROOT, f"{home}/fresh")
        out = subprocess.run([ROOT / "snippets-ls"], input=sent, capture_output=True, check=True, timeout=10,
                             env={**os.environ, "XDG_CONFIG_HOME": home}).stdout
    return json.loads(out.split(b"\r\n\r\n")[-1])["result"]


class Snippets(unittest.TestCase):
    def test_go_keeps_indentation(self):
        items = ask("file:///a.go", "func f() {\n\tiferr", 1, 6)
        self.assertEqual([i["label"] for i in items], ["iferr", "iferrw"])
        self.assertEqual(items[0]["textEdit"]["newText"], "if err != nil {\n\t\treturn ${1:err}$0\n\t}")
        self.assertEqual(items[0]["textEdit"]["range"]["start"], {"line": 1, "character": 1})

    def test_python_uses_spaces(self):
        self.assertIn("\n    ", ask("file:///a.py", "ifmain", 0, 6)[0]["textEdit"]["newText"])

    def test_wide_characters_before_the_word(self):
        self.assertEqual(ask("file:///a.py", '"😀"; ifmain', 0, 12)[0]["label"], "ifmain")

    def test_silent_where_snippets_do_not_fit(self):
        self.assertEqual(ask("file:///a.go", "x.iferr", 0, 7), [])
        self.assertEqual(ask("file:///a.go", "", 0, 0), [])
        self.assertEqual(ask("file:///a.rs", "iferr", 0, 5), [])


if __name__ == "__main__":
    unittest.main()
