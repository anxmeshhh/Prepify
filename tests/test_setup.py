"""First run: the person's own Groq key (saved in their settings file).
Run: python -m pytest tests"""
import os
import sys

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src'))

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


# ---------- the user list ----------
def test_a_sign_in_is_recorded_with_googles_own_token(monkeypatch):
    sent = []
    monkeypatch.setattr(sl, 'SUPABASE_URL', 'https://demo.supabase.co')
    monkeypatch.setattr(sl, 'SUPABASE_KEY', 'sb_publishable_demo')
    monkeypatch.setattr(sl.requests, 'post', lambda url, **kw: sent.append((url, kw)) or type('R', (), {'ok': True})())
    assert sl.record_user('google-token') is True
    url, kw = sent[0]
    assert url == 'https://demo.supabase.co/auth/v1/token' and kw['params'] == {'grant_type': 'id_token'}
    assert kw['headers'] == {'apikey': 'sb_publishable_demo'}
    assert kw['json'] == {'provider': 'google', 'id_token': 'google-token'}


def test_only_an_accepted_sign_in_is_recorded_and_a_failure_does_not_block_it(monkeypatch):
    from google.oauth2 import id_token
    calls = []
    monkeypatch.setattr(sl, 'SUPABASE_URL', 'https://demo.supabase.co')
    monkeypatch.setattr(sl, 'SUPABASE_KEY', 'sb_publishable_demo')

    def offline(url, **kw):
        calls.append(kw['json']['id_token'])
        raise sl.requests.ConnectionError
    monkeypatch.setattr(sl.requests, 'post', offline)
    monkeypatch.setattr(prepify.threading, 'Thread',
                        lambda target, args, daemon: type('T', (), {'start': lambda self: target(*args)})())
    c = prepify.app.test_client()

    def refuse(*a, **k):
        raise ValueError('bad token')
    monkeypatch.setattr(id_token, 'verify_oauth2_token', refuse)
    assert c.post('/api/auth/google', json={'credential': 'fake'}).status_code == 401 and calls == []
    monkeypatch.setattr(id_token, 'verify_oauth2_token', lambda *a, **k: {'email': 'riya@gmail.com', 'email_verified': True})
    assert c.post('/api/auth/google', json={'credential': 'real'}).status_code == 200 and calls == ['real']


def test_no_list_or_a_secret_key_records_nobody(monkeypatch):
    monkeypatch.setattr(sl.requests, 'post', lambda *a, **k: pytest.fail('sent'))
    monkeypatch.setattr(sl, 'SUPABASE_URL', 'https://demo.supabase.co')
    for key in ('', 'sb_secret_abc'):
        monkeypatch.setattr(sl, 'SUPABASE_KEY', key)
        assert sl.record_user('t') is False


def test_the_built_in_key_is_only_ever_the_public_one():
    assert sl.SUPABASE_KEY == '' or sl.SUPABASE_KEY.startswith('sb_publishable_')


# ---------- the setup guide ----------
def test_the_guide_shows_this_computers_extension_folder_and_every_picture(local):
    import re
    page = local['client'].get('/guide').get_data(as_text=True)
    assert os.path.join(prepify.HOME_DIR, 'extension') in page.replace('&#39;', "'").replace('&amp;', '&')
    pictures = re.findall(r'<img src="(/static/[^"]+)"', page)
    assert len(pictures) == 4 and all(local['client'].get(p).status_code == 200 for p in pictures)
    assert 'https://console.groq.com/keys' in page and 'Not added (only the AI features need it)' in page


def test_the_guide_says_the_key_is_added_without_showing_it(local, monkeypatch):
    monkeypatch.setenv('GROQ_API_KEY', 'gsk_' + 'a' * 40)
    page = local['client'].get('/guide').get_data(as_text=True)
    assert 'Change your key' in page and 'gsk_aaa' not in page


def test_a_hosted_copy_does_not_show_its_folders(local, monkeypatch):
    monkeypatch.setattr(prepify, 'PUBLIC_URL', 'https://prepify.example.com')
    assert prepify.HOME_DIR not in local['client'].get('/guide').get_data(as_text=True)
