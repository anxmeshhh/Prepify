"""First run: the person's own Groq key (saved in their settings file).
Run: python -m pytest tests"""
import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import app as prepify  # noqa: E402
import setup_local as sl  # noqa: E402


@pytest.fixture
def local(monkeypatch, tmp_path):
    """The app's .env file in a temporary folder, no network."""
    monkeypatch.setattr(prepify, 'ENV_FILE', str(tmp_path / '.env'))
    monkeypatch.setattr(prepify, 'PUBLIC_URL', '')
    monkeypatch.delenv('GROQ_API_KEY', raising=False)
    sent = []

    class R:
        def __init__(self, code):
            self.status_code, self.ok = code, 200 <= code < 300

    state = {'groq': 200}

    def get(url, headers=None, timeout=None):
        sent.append({'url': url, 'headers': headers})
        return R(state['groq'])
    monkeypatch.setattr(sl.requests, 'get', get)
    return {'dir': tmp_path, 'sent': sent, 'state': state, 'client': prepify.app.test_client()}


def test_first_run_asks_only_for_the_groq_key(local):
    assert local['client'].get('/api/setup').get_json() == {'local': True, 'groq_key': False, 'version': sl.APP_VERSION}
    assert local['client'].post('/api/setup/profile', json={'name': 'A', 'email': 'a@gmail.com'}).status_code == 404


def test_own_groq_key_is_checked_then_saved_in_env(local):
    env = local['dir'] / '.env'
    env.write_text('PREPIFY_SECRET=abc\nGROQ_API_KEY=old\n')
    c = local['client']
    key = 'gsk_' + 'A1b2C3' * 8
    r = c.post('/api/setup/groq', json={'key': key})
    assert r.status_code == 200 and r.get_json()['ai']['available'] is True
    assert env.read_text() == f'PREPIFY_SECRET=abc\nGROQ_API_KEY={key}\n'        # other settings kept
    assert local['sent'][-1]['headers']['Authorization'] == 'Bearer ' + key
    local['state']['groq'] = 401
    r = c.post('/api/setup/groq', json={'key': 'gsk_' + 'Z9' * 20})
    assert r.status_code == 400 and 'not valid' in r.get_json()['error']
    assert c.post('/api/setup/groq', json={'key': 'sk-not-groq'}).status_code == 400


def test_setup_is_refused_on_a_hosted_copy(local, monkeypatch):
    monkeypatch.setattr(prepify, 'PUBLIC_URL', 'https://prepify.example.com')
    c = local['client']
    assert c.post('/api/setup/groq', json={'key': 'gsk_' + 'a' * 40}).status_code == 403
    assert c.get('/api/setup').get_json()['local'] is False


def test_shared_settings_files_carry_no_key():
    """The settings file shipped to users must never contain a real key, and git must never pick up a user's own copy."""
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    text = open(os.path.join(root, 'packaging', 'prepify-settings.txt'), encoding='utf-8').read()
    lines = [ln.strip() for ln in text.splitlines() if not ln.lstrip().startswith('#')]
    assert 'GROQ_API_KEY=' in lines, 'the key line must be empty'
    assert not any('gsk_' in ln for ln in lines), 'the shipped file contains a Groq key'
    ignored = open(os.path.join(root, '.gitignore'), encoding='utf-8').read().splitlines()
    assert 'desktop_app/prepify-settings.txt*' in ignored and '.env' in ignored
