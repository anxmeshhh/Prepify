"""What a hostile website, link or file can try against the copy on a student's PC. Everything runs locally.
Run: python -m pytest tests"""
import io
import os
import sys
import threading
import time
import zipfile
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src'))

import app as prepify  # noqa: E402
import jd  # noqa: E402


@pytest.fixture
def client():
    return prepify.app.test_client()


def test_a_website_pointed_at_this_pc_gets_nothing(client):
    for path in ('/', '/api/setup', '/api/auth/config'):
        r = client.get(path, headers={'Host': 'evil.example:5000'})
        assert r.status_code == 400 and b'email' not in r.data
    evil = {'Host': 'evil.example:5000', 'Origin': 'http://evil.example:5000'}
    assert client.post('/api/setup/groq', json={'key': 'x'}, headers=evil).status_code == 400
    for host in ('localhost:5000', '127.0.0.1:5000', 'localhost:5077'):
        assert client.get('/api/setup', headers={'Host': host}).status_code == 200


def test_other_websites_cannot_post(client):
    form = {'data': {'jd_text': 'x'}, 'content_type': 'multipart/form-data'}
    for origin in ('https://evil.example', 'http://localhost:3000', 'null'):
        assert client.post('/api/jd', headers={'Host': 'localhost:5000', 'Origin': origin}, **form).status_code == 403
    r = client.post('/api/jd', headers={'Host': 'localhost:5000', 'Origin': 'http://localhost:5000'}, **form)
    assert r.status_code == 400 and 'too short' in r.get_json()['error']          # our own page gets through


def docx(xml):
    b = io.BytesIO()
    with zipfile.ZipFile(b, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('word/document.xml', xml)
    return b.getvalue()


def test_sign_ins_survive_a_restart(tmp_path):
    path = tmp_path / '.prepify-secret'
    key = prepify.kept_secret(str(path))
    assert len(key) == 64 and prepify.kept_secret(str(path)) == key
    path.write_text('')                                             # damaged: a new one, never an empty key
    again = prepify.kept_secret(str(path))
    assert len(again) == 64 and again != key and prepify.kept_secret(str(path)) == again
    assert len(prepify.kept_secret(str(tmp_path / 'missing' / 'x'))) == 64          # can't be written: still starts


def test_a_word_file_that_unpacks_to_too_much_is_refused():
    bomb = docx(' ' * (jd.MAX_XML + 1))
    assert len(bomb) < 100_000
    with pytest.raises(jd.JDError):
        jd.text_from_upload('jd.docx', bomb)
    assert jd.text_from_upload('jd.docx', docx('<w:p><w:t>R&amp;D</w:t></w:p>')) == 'R&D\n'


def test_crafted_text_cannot_hang_the_reader(client):
    start = time.time()
    jd.text_from_upload('jd.docx', docx('<' * 1_000_000))
    jd.analyze('\n' * 50_000 + 'Java developer role. ' * 10)
    client.get('/api/parse', query_string={'q': 'for a ' * 10_000})
    assert time.time() - start < 5


@pytest.fixture
def local_site():
    """A web server on this PC standing in for a careers site."""
    seen = []

    class H(BaseHTTPRequestHandler):
        def do_GET(self):
            seen.append(self.headers['Host'])
            self.send_response(200)
            self.send_header('Content-Type', 'text/html')
            self.end_headers()
            try:
                for _ in range(20):
                    self.wfile.write(b'x' * 1024 * 1024)
            except OSError:
                pass                                 # the reader had enough

        def log_message(self, *a):
            pass
    server = HTTPServer(('127.0.0.1', 0), H)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield server.server_port, seen
    server.shutdown()


def test_the_checked_address_is_the_one_connected_to(monkeypatch, local_site):
    port, seen = local_site
    # the name is only known to the check: a second lookup would fail (or, for an attacker's name, point elsewhere)
    monkeypatch.setattr(prepify, '_check_public', lambda u: '127.0.0.1')
    r = prepify._public_get(f'http://careers.invalid:{port}/', timeout=5)
    assert r.status_code == 200 and seen == [f'careers.invalid:{port}']
    assert len(r.content) == prepify.MAX_PAGE_BYTES          # an endless page is cut off


def test_the_check_returns_an_approved_address(monkeypatch):
    import socket
    answers = [(socket.AF_INET6, 1, 6, '', ('2606:4700::1111', 443, 0, 0)), (socket.AF_INET, 1, 6, '', ('1.1.1.1', 443))]
    monkeypatch.setattr(socket, 'getaddrinfo', lambda *a, **k: answers)
    assert prepify._check_public('https://careers.example.com/') == '1.1.1.1'
    answers.append((socket.AF_INET, 1, 6, '', ('10.0.0.5', 443)))
    with pytest.raises(prepify.UnsafeURL):
        prepify._check_public('https://careers.example.com/')
