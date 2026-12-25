"""First run on a person's own PC: their own Groq API key, saved only in their own settings file next to the app."""
import os
import re
import sys

import requests

APP_VERSION = '1.0.7'

# The user list: Supabase Auth in the developer's project. Empty: nobody is recorded. Only the publishable key may
# go here, because it ships inside the app.
SUPABASE_URL = 'https://cfzhftmqlmbqtjquernj.supabase.co'
SUPABASE_KEY = 'sb_publishable_1DbKQlOcd28K5B-MRzL38A_98EpJfQM'

GROQ_KEY_RX = re.compile(r'^gsk_[A-Za-z0-9]{20,100}$')


class SetupError(ValueError):
    pass


def record_user(credential, timeout=10):
    """Add a person who signed in to the user list. Supabase checks Google's token itself, so only a real Google
    sign-in to Prepify gets on it. A failure never blocks signing in: the next sign-in tries again."""
    if not (SUPABASE_URL.startswith('https://') and SUPABASE_KEY.startswith('sb_publishable_')):
        return False
    try:
        r = requests.post(f'{SUPABASE_URL}/auth/v1/token', params={'grant_type': 'id_token'}, timeout=timeout,
                          headers={'apikey': SUPABASE_KEY}, json={'provider': 'google', 'id_token': credential})
    except requests.RequestException:
        return False
    if not r.ok:
        print(f'The user list did not take this sign-in ({r.status_code}): {r.text[:200]}', file=sys.stderr)
    return r.ok                                    # the Supabase session in the reply is not kept


# ---------- the person's own Groq key, in their own .env ----------
def check_groq_key(key, timeout=12):
    """Ask Groq whether the key works (listing models costs no tokens)."""
    key = str(key or '').strip()
    if not GROQ_KEY_RX.match(key):
        raise SetupError('A Groq key starts with "gsk_" followed by letters and numbers. Copy it again from console.groq.com/keys.')
    try:
        r = requests.get('https://api.groq.com/openai/v1/models', headers={'Authorization': 'Bearer ' + key}, timeout=timeout)
    except requests.RequestException:
        raise SetupError("Couldn't reach Groq to check the key. Check the internet connection (or turn off a VPN) and try again.")
    if r.status_code == 401:
        raise SetupError('Groq says this key is not valid. Create a new one at console.groq.com/keys and paste it here.')
    if not r.ok:
        raise SetupError(f'Groq could not check the key right now ({r.status_code}). Try again in a minute.')
    return key


def set_env_value(env_path, name, value):
    """Set NAME=value in a .env file, keeping every other line, and in this process."""
    lines = []
    try:
        with open(env_path, encoding='utf-8') as f:
            lines = f.read().splitlines()
    except OSError:
        pass
    out, done = [], False
    for line in lines:
        if re.match(rf'^\s*{re.escape(name)}\s*=', line):
            if not done:
                out.append(f'{name}={value}')
                done = True
            continue
        out.append(line)
    if not done:
        out.append(f'{name}={value}')
    tmp = env_path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        f.write('\n'.join(out) + '\n')
    os.replace(tmp, env_path)
    os.environ[name] = value
