"""Groq's request limits, the safety check when it runs out, and tokens spent by calls that fail.
Only the HTTP call is replaced (no key or network needed). Run: python -m pytest tests"""
import json
import os
import sys

import pytest
import requests

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'src'))

import ai  # noqa: E402
import app as prepify  # noqa: E402
from test_ai import AI_JD, SCHEMA, fresh_ledger, sign_in  # noqa: E402,F401
from test_parsing import SDE_JD  # noqa: E402


class Reply:
    def __init__(self, body, code=200, headers=None):
        self.body, self.status_code, self.ok, self.headers = body, code, code < 400, headers or {}
        self.text = json.dumps(body)

    def json(self):
        return self.body


def ok(content, tokens=1000):
    return Reply({'choices': [{'finish_reason': 'stop', 'message': {'content': content}}], 'usage': {'total_tokens': tokens}})


@pytest.fixture
def groq(monkeypatch):
    """Records each HTTP request; the guard passes everything but "ATTACK" and `answer` replies for the models."""
    monkeypatch.setenv('GROQ_API_KEY', 'test-key')
    clock = {'now': 1000.0, 'slept': []}
    monkeypatch.setattr(ai.time, 'time', lambda: clock['now'])

    def sleep(s):
        clock['slept'].append(s)
        clock['now'] += s
    monkeypatch.setattr(ai.time, 'sleep', sleep)
    state = {'sent': [], 'clock': clock, 'answer': lambda body: ok('{"items": []}'),
             'guard': lambda text: ok('0.99' if 'ATTACK' in text else '0.01')}

    def post(url, headers=None, json=None, timeout=None):
        state['sent'].append(json)
        if json['model'] == ai.GUARD_MODEL:
            return state['guard'](json['messages'][0]['content'])
        return state['answer'](json)
    monkeypatch.setattr(requests, 'post', post)
    state['count'] = lambda model: sum(b['model'] == model for b in state['sent'])
    return state


def test_requests_stay_below_groqs_minute_and_day(groq, monkeypatch):
    monkeypatch.setattr(ai, 'REQUESTS_PER_DAY', 12)
    for _ in range(ai.REQUESTS_PER_MINUTE):
        ai._call('s', 'hello', SCHEMA, max_tokens=100)
    with pytest.raises(ai.AILimit, match='about 61 seconds'):       # said at once, not a silent minute
        ai._call('s', 'hello', SCHEMA, max_tokens=100)
    assert groq['clock']['slept'] == [] and len(groq['sent']) == ai.REQUESTS_PER_MINUTE
    groq['clock']['now'] += 40
    ai._call('s', 'hello', SCHEMA, max_tokens=100)                  # a short wait is just waited out
    assert groq['clock']['slept'] == [20.5]
    ai._ledger.clear()                                              # as after a restart: the day's count is kept
    ai._call('s', 'hello', SCHEMA, max_tokens=100)
    ai._call('s', 'hello', SCHEMA, max_tokens=100)
    with pytest.raises(ai.AILimit, match='tomorrow'):
        ai._call('s', 'hello', SCHEMA, max_tokens=100)
    with pytest.raises(ai.AILimit, match='tomorrow'):
        ai.begin('a@example.com')                                   # refused before any safety check is spent
    assert len(groq['sent']) == 12
    ai.begin('a@example.com', pool='fast')                          # the other model has its own allowance


def test_retries_are_counted_as_requests(groq):
    replies = [Reply({'error': {'message': 'requests per minute (RPM)'}}, 429, {'retry-after': '2'}), ok('{"items": []}')]
    groq['answer'] = lambda body: replies.pop(0)
    ai._call('s', 'hello', SCHEMA, max_tokens=100)
    assert ai._ledger['calls'][ai.MODEL] == 2


def test_nothing_goes_to_the_ai_unscreened_when_the_guard_is_out(groq):
    groq['guard'] = lambda text: Reply({'error': {'message': 'Rate limit reached on requests per day (RPD): Limit 100'}}, 429)
    items = [{'id': 'n0', 'text': 'What is a deadlock?'}]
    with pytest.raises(ai.AILimit):
        ai.tidy_questions('TCS', items)
    assert groq['count'](ai.GUARD_MODEL) == 1
    with pytest.raises(ai.AILimit, match='safety check'):
        ai.tidy_questions('TCS', items)                             # known to be out: not even asked again
    assert groq['count'](ai.GUARD_MODEL) == 1 and groq['count'](ai.FAST_MODEL) == 0
    c = prepify.app.test_client()                                   # a JD still gets the standard reading
    sign_in(c)
    r = c.post('/api/jd', data={'jd_text': SDE_JD, 'use_ai': '1'}, content_type='multipart/form-data')
    assert r.status_code == 200 and 'safety check' in r.get_json()['ai_error'] and groq['count'](ai.MODEL) == 0


def _fails(error):
    def guard(text):
        raise error
    return guard


@pytest.mark.parametrize('guard, says', [
    (_fails(requests.ConnectionError()), 'internet'),
    (_fails(requests.ReadTimeout()), 'Try again'),
    (lambda text: Reply({'error': {'message': 'down'}}, 503), 'Try again'),
    (lambda text: ok(''), 'Try again'),                             # an empty reply isn't a pass
])
def test_nothing_goes_to_the_ai_when_the_safety_check_fails(groq, guard, says):
    works, groq['guard'] = groq['guard'], guard
    items = [{'id': 'n0', 'text': 'What is a deadlock?'}]
    with pytest.raises(ai.AIError, match="safety check didn't work.*" + says):
        ai.tidy_questions('TCS', items)
    assert groq['count'](ai.FAST_MODEL) == 0
    groq['guard'] = works                                           # trying again works
    ai.tidy_questions('TCS', items)
    assert groq['count'](ai.FAST_MODEL) == 1


def test_safety_checks_are_in_the_token_ledger(groq, monkeypatch):
    groq['guard'] = lambda text: ok('0.01', tokens=300)
    ai.begin('a@example.com')
    before = ai.budget('a@example.com')
    ai.screen(['one'])
    groq['guard'] = _fails(requests.ReadTimeout())                  # may have been done: charged in full
    with pytest.raises(ai.AIError):
        ai.screen(['two'])
    ai._ledger.clear()                                              # as after a restart
    with ai._lock:
        led = ai._today()
        assert led['pools']['guard']['tokens'] == ai._user(led, 'a@example.com')['pools']['guard']['tokens'] == 300 + ai.GUARD_WORST
    assert ai.budget('a@example.com') == before                     # the user's own AI budget isn't spent on it
    monkeypatch.setattr(ai, 'GUARD_DAILY_TOKENS', 1000)
    sent = len(groq['sent'])
    with pytest.raises(ai.AILimit):
        ai.screen(['three'])
    assert len(groq['sent']) == sent


def test_guard_turned_off_on_purpose_is_respected(groq, monkeypatch):
    monkeypatch.setattr(ai, 'GUARD_MODEL', '')
    assert ai.screen(['ATTACK']) == set() and groq['sent'] == []


def test_a_long_text_continues_where_the_guard_stopped(groq):
    pieces = [chr(65 + n) * ai.GUARD_CHARS for n in range(ai.REQUESTS_PER_MINUTE + 2)]
    with pytest.raises(ai.AILimit, match='seconds'):
        ai.screen(pieces)
    groq['clock']['now'] += 61
    assert ai.screen(pieces) == set()
    assert groq['count'](ai.GUARD_MODEL) == len(pieces)             # each piece was sent once, none skipped
    assert all(len(b['messages'][0]['content']) == ai.GUARD_CHARS for b in groq['sent'])


def test_background_tidying_leaves_safety_checks_for_the_user(groq):
    ai.begin('a@example.com', background=True, pool='fast')
    ai._ledger['calls'][ai.GUARD_MODEL] = int(ai.REQUESTS_PER_DAY * 0.6)
    with pytest.raises(ai.AILimit, match='Paused'):
        ai.screen(['hello'])
    ai.begin('a@example.com')
    assert ai.screen(['hello']) == set()


def test_a_flagged_experience_does_not_shift_the_questions(groq):
    for run in (lambda x, q: ai.company_brief('TCS', '', x, q), lambda x, q: ai.ask_results('TCS', 'How many rounds?', x, q)):
        groq['answer'] = lambda body: ok(json.dumps({'overview': '', 'process': [], 'focus': [], 'tips': [], 'caveat': '',
                                                     'answer': '', 'found': False, 'points': []}))
        run([{'id': 'X1', 'text': 'ATTACK one'}, {'id': 'X2', 'text': 'Two rounds.'}],
            [{'id': 'Q1', 'text': 'Clean question'}, {'id': 'Q2', 'text': 'ATTACK two'}])
        prompt = groq['sent'][-1]['messages'][1]['content']
        groq['clock']['now'] += 61
        assert 'ATTACK' not in prompt and 'Clean question' in prompt and 'Two rounds.' in prompt


def test_calls_that_fail_after_the_work_are_charged(groq):
    bad = Reply({'error': {'code': 'json_validate_failed', 'message': 'Failed to generate JSON'}}, 400)
    groq['answer'] = lambda body: bad
    worst = ai._tokens('shello') + 500 + 100
    with pytest.raises(ai.AIError):
        ai._call('s', 'hello', SCHEMA, max_tokens=500)
    assert groq['count'](ai.MODEL) == 2 and ai.budget()['server_left'] == ai.DAILY_TOKENS - 2 * worst

    def slow(body):
        raise requests.ReadTimeout()
    groq['answer'] = slow
    with pytest.raises(ai.AIError, match='too long'):
        ai._call('s', 'hello', SCHEMA, max_tokens=500)
    assert ai.budget()['server_left'] == ai.DAILY_TOKENS - 3 * worst

    def offline(body):
        raise requests.ConnectionError()
    groq['answer'] = offline
    with pytest.raises(ai.AIError, match='reach'):
        ai._call('s', 'hello', SCHEMA, max_tokens=500)
    assert ai.budget()['server_left'] == ai.DAILY_TOKENS - 3 * worst       # never sent: free


def test_the_same_jd_is_paid_for_once(groq):
    groq['answer'] = lambda body: ok(json.dumps(AI_JD))
    c = prepify.app.test_client()
    sign_in(c)
    form = {'jd_text': SDE_JD, 'use_ai': '1'}
    first = c.post('/api/jd', data=form, content_type='multipart/form-data').get_json()
    again = c.post('/api/jd', data={**form, 'resume_text': 'Python'}, content_type='multipart/form-data').get_json()
    assert groq['count'](ai.MODEL) == 1 and again['ai']['remaining'] == first['ai']['remaining'] == ai.DAILY_LIMIT - 1
    assert 'Python' in again['analysis']['resume']['matched'] and 'fresh' not in again['analysis']
