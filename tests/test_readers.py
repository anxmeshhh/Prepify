"""What the readers take from a page: every made-up page (reader_fixtures.js) is read by the real content.js in node.
The pages are stand-ins, so this can't show that a live site still looks like them. Run: python -m pytest tests"""
import json
import os
import re
import shutil
import subprocess
import sys

import pytest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), 'src'))

import app as prepify  # noqa: E402

PAGES = re.findall(r"^  '?([\w ]+?)'?: \{$", open(os.path.join(HERE, 'reader_fixtures.js'), encoding='utf-8').read(), re.M)


@pytest.mark.skipif(not shutil.which('node'), reason='node is not installed')
@pytest.mark.parametrize('name', PAGES)
def test_reader(name):
    r = subprocess.run(['node', os.path.join(HERE, 'readers.js'), name], capture_output=True, text=True, encoding='utf-8', timeout=60)
    assert r.returncode == 0, r.stderr
    assert json.loads(r.stdout)[name]['wrong'] == []


POST = """Had my interview yesterday. They asked: What is polymorphism? Then they moved on.

1. Write a query to find the second highest salary
2. Explain **joins** in SQL
- 2 hours of waiting
Q3: What is Node.js?

Has anyone got the offer letter? Should I join?"""


def test_reddit_api_posts(monkeypatch):
    import requests

    class R:
        def __init__(self, body):
            self.body = body

        def raise_for_status(self):
            pass

        def json(self):
            return self.body
    post = {'id': 'a', 'title': 'Zoho interview', 'selftext': POST, 'created_utc': 1767225600, 'permalink': '/r/x/comments/a/', 'subreddit': 'x'}
    monkeypatch.setattr(prepify, 'REDDIT_CLIENT_ID', 'id')
    monkeypatch.setattr(prepify, 'reddit_token', lambda: 't')
    monkeypatch.setattr(requests, 'get', lambda url, **k: R({'data': {'children': [{'data': post}]}} if 'search' in url
                                                            else [{}, {'data': {'children': []}}]))
    c = prepify.app.test_client()
    with c.session_transaction() as s:
        s['user'] = {'name': 't', 'email': 't@example.com'}
    qs = c.get('/api/sources/reddit?company=Zoho').get_json()['questions']
    assert [q['text'] for q in qs] == ['What is polymorphism?', 'Write a query to find the second highest salary', 'Explain joins in SQL', 'What is Node.js?']
    assert qs[0]['url'] == 'https://www.reddit.com/r/x/comments/a/' and qs[0]['date'] == '2026-01-01'


def test_official_page_says_each_thing_once(monkeypatch):
    class R:
        url, headers = 'https://careers.example.com/campus', {'content-type': 'text/html'}
        text = ('<title>Campus</title><nav><p>Selection of jobs in the menu here</p></nav><h2>Selection process</h2>'
                '<ul><li><p>Online test with aptitude and coding</p></li><li>Technical interview with a panel'
                '<ul><li>Bring your resume and an ID card</li></ul></li></ul><h2>Our offices</h2><p>We have many offices in India.</p>')

        def raise_for_status(self):
            pass
    monkeypatch.setattr(prepify, '_public_get', lambda *a, **k: R())
    page = prepify._read_official_page(R.url)
    assert [s['heading'] for s in page['sections']] == ['Selection process']
    assert page['sections'][0]['text'] == ('- Online test with aptitude and coding\n'
                                           '- Technical interview with a panel Bring your resume and an ID card')
