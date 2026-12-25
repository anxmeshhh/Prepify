"""Finding a company's real page on Code360 and PrepInsta, from a stand-in for each site's sitemap index.
Run: python -m pytest tests"""
import os
import sys
import time

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src'))

import app as prepify  # noqa: E402
import site_index as si  # noqa: E402

CODE360 = {'tata-consultancy-services': 286, 'tcs-ion': 3, 'tata-1mg': 18, 'infosys-technologies-limited': 148,
           'infosys': 6, 'evolution-infosystem': 1, 'jp-morgan-chase-company': 41, 'amazon': 327,
           'amazon-pay': 0, 'metaminds': 2, 'facebook': 8}
PREPINSTA = {'tcs': {'pages': 900, 'interview': ['https://prepinsta.com/tcs/interview-questions/',
                                                 'https://prepinsta.com/tcs/interview-questions/hr-interview-questions/']},
             'top-150-notout-questions': {'pages': 150, 'interview': []},
             'deloitte': {'pages': 40, 'interview': ['https://prepinsta.com/deloitte/recruitment-process/']}}


@pytest.fixture(autouse=True)
def stand_in_indexes():
    si._cache.update({'Code360': (time.time(), CODE360), 'PrepInsta': (time.time(), PREPINSTA)})
    yield
    si._cache.clear()


def test_code360_finds_the_slug_the_site_really_uses():
    r = si.locate('Code360', 'TCS')                     # alias -> tata-consultancy-services, not tcs-ion
    assert r['covered'] and r['url'].endswith('/tata-consultancy-services') and r['count'] == 286
    assert si.locate('Code360', 'Infosys')['url'].endswith('/infosys-technologies-limited')   # most experiences
    assert si.locate('Code360', 'JPMorgan Chase')['url'].endswith('/jp-morgan-chase-company')
    assert si.locate('Code360', 'Meta')['url'].endswith('/facebook')                          # via the alias


def test_a_different_company_with_the_same_start_is_not_a_match():
    assert not si._matches('metaminds', ['meta'])
    assert not si._matches('evolution-infosystem', ['infosys'])
    assert si._matches('infosys-technologies-limited', ['infosys'])
    assert not si._matches('amazon-pay', ['amazon'])     # a product, not a legal suffix


def test_not_covered_is_said_plainly():
    r = si.locate('Code360', 'Target Corporation')
    assert r == {'covered': False, 'message': 'Code360 has no interview experiences for Target Corporation.'}
    assert not si.locate('PrepInsta', 'Target Corporation')['covered']


def test_prepinsta_prefers_the_interview_page():
    assert si.locate('PrepInsta', 'TCS')['url'] == 'https://prepinsta.com/tcs/interview-questions/'
    assert si.locate('PrepInsta', 'Deloitte')['url'] == 'https://prepinsta.com/deloitte/'


def test_locate_endpoint_needs_sign_in():
    c = prepify.app.test_client()
    assert c.get('/api/sources/locate?site=Code360&company=TCS').status_code == 401
    with c.session_transaction() as s:
        s['user'] = {'name': 't', 'email': 't@example.com'}
    body = c.get('/api/sources/locate?site=Code360&company=TCS').get_json()
    assert body['covered'] and body['match'] == ['tata-consultancy-services']
    assert c.get('/api/sources/locate?site=Glassdoor&company=TCS').status_code == 400


# ---------- public deployment: the server never fetches private or internal addresses ----------
@pytest.mark.parametrize('url', ['http://127.0.0.1:5000/', 'http://localhost/', 'http://169.254.169.254/latest/meta-data/',
                                 'http://10.0.0.5/', 'http://192.168.1.1/', 'http://[::1]/', 'file:///etc/passwd',
                                 'http://example.com:8080/', 'http://user:pw@example.com/'])
def test_official_links_must_be_public(url):
    with pytest.raises(prepify.UnsafeURL):
        prepify._check_public(url)


def test_a_redirect_into_the_private_network_is_refused(monkeypatch):
    import requests

    class R:
        is_redirect = True
        headers = {'location': 'http://169.254.169.254/latest/meta-data/'}
    monkeypatch.setattr(prepify, '_check_public', lambda u: (_ for _ in ()).throw(prepify.UnsafeURL('private')) if '169.254' in u else '192.0.2.1')
    monkeypatch.setattr(requests.Session, 'get', lambda *a, **k: R())
    with pytest.raises(prepify.UnsafeURL):
        prepify._public_get('https://careers.example.com/', timeout=5)


def test_pasted_private_link_is_refused_with_a_reason():
    c = prepify.app.test_client()
    with c.session_transaction() as s:
        s['user'] = {'name': 't', 'email': 't@example.com'}
    r = c.get('/api/sources/official', query_string={'company': 'X', 'url': 'http://127.0.0.1:5000/api/auth/config'})
    assert r.status_code == 400 and r.get_json()['reason'] == 'unsafe'


def test_free_endpoints_are_rate_limited():
    prepify._hits.clear()
    c = prepify.app.test_client()
    codes = [c.get('/api/parse?q=TCS').status_code for _ in range(125)]
    assert codes[0] == 200 and codes[-1] == 429
    prepify._hits.clear()


# ---------- errors a student can read ----------
@pytest.mark.parametrize('url', ['http://careers.example.com:99999/', 'http://[', 'https://a..b/', 'http://' + 'a' * 70 + '.com/', 'careers'])
def test_a_mistyped_careers_link_is_explained(url):
    c = prepify.app.test_client()
    with c.session_transaction() as s:
        s['user'] = {'name': 't', 'email': 't@example.com'}
    r = c.get('/api/sources/official', query_string={'company': 'X', 'url': url})
    assert r.status_code == 400 and 'web address' in r.get_json()['error']


def test_api_errors_are_json_the_page_can_show():
    c = prepify.app.test_client()
    r = c.post('/api/jd', data={'jd_text': 'x' * (13 * 1024 * 1024)}, content_type='multipart/form-data')
    assert r.status_code == 413 and '12 MB' in r.get_json()['error']
    assert c.get('/api/nothing-here').get_json()['error']


def test_an_empty_index_is_not_taken_as_no_companies(monkeypatch):
    si._cache.clear()
    monkeypatch.setattr(si, '_get', lambda *a, **k: '<html>Checking your browser</html>')
    for site in si.SITES:
        with pytest.raises(si.IndexError_):
            si.locate(site, 'TCS')
        assert site not in si._cache
