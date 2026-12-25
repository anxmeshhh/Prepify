"""The curated results (src/static/curate.js): one entry per question, honest counts, plain ranking, the reported process.
The real file runs in Node with made-up data. Run: python -m pytest tests"""
import os
import shutil
import subprocess

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

JS = r"""
const vm = require('vm'), fs = require('fs'), assert = require('assert');
const c = vm.createContext({ console });
vm.runInContext(fs.readFileSync('static/curate.js', 'utf8'), c);
const fn = (name) => vm.runInContext(name, c);
const [curate, summary, dupKey, subjectOf, roundsOf, xpTime, own] =
  ['curateQuestions', 'processSummary', 'dupKey', 'subjectOf', 'roundsOf', 'xpTime', 'own'].map(fn);
const same = (a, b) => assert.equal(JSON.stringify(a), JSON.stringify(b));
const q = (text, source, answers = [], more = {}) => ({ text, source, answers, url: `https://${source}/x`, category: 'Other', role_title: 'General', ...more });
const xp = (source, texts, more = {}) => ({ source, url: `https://${source}/xp`, questions: texts.map(text => ({ text, answers: [] })), created_at: '2026-06-01T00:00:00Z', ...more });
const data = (questions, experiences = [], parsed = {}) => ({ questions, experiences, parsed });

// what the extension sends goes through the page's own saving code (src/static/search.js), run here without the page
const page = fs.readFileSync('static/search.js', 'utf8').replace(/\r/g, '');
const part = (from, to) => page.slice(page.indexOf(from), page.indexOf(to));
vm.runInContext('let store = { companies: {} }; const saveStore = () => {};' + part('// Glassdoor glues', '// ---------- presenting messy') +
  part('// ---------- the same thing is stored once', '// ---------- auth'), c);

// every page script with a stand-in for the browser, to read the HTML the page would build
const any = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === Symbol.iterator ? function* () {} : any), set: () => true, apply: () => any, construct: () => any });
let onMessage;
const web = vm.createContext({ console, URL, URLSearchParams, document: any, localStorage: any, sessionStorage: any, indexedDB: any, BroadcastChannel: any, MutationObserver: any,
  location: { origin: 'http://localhost', search: '', pathname: '/', hash: '' }, history: any, navigator: any, addEventListener: (type, fn) => { if (type === 'message') onMessage = fn; }, matchMedia: () => ({ matches: false }), setTimeout() {}, setInterval() {}, clearTimeout() {} });
vm.runInContext('var window = globalThis;', web);
[...fs.readFileSync('templates/search.html', 'utf8').matchAll(/src="\/static\/(\w+\.js)"/g)].forEach(m => vm.runInContext(fs.readFileSync('static/' + m[1], 'utf8'), web));

const tests = {
  'text from sites, AI and job posts never becomes markup or a script link'() {
    const bad = `"'><img src=x onerror=alert(1)>`;
    web.bad = bad;
    const html = (js) => vm.runInContext(js, web);
    const card = "qaCard(curateQuestions({ questions: [{ text: bad + ' what', source: bad, answers: [bad], url: 'javascript:alert(1)', round_type: bad, difficulty: bad }], experiences: [], parsed: {} })[0], 0)";
    const built = [card, "xpCard({ role: bad, date: bad, location: bad, outcome: bad, difficulty: bad, process: bad, tips: bad, url: 'javascript:alert(1)', created_at: bad, source: bad, questions: [], rounds: [{ name: bad, detail: bad }] }, 0, true)",
      "feedbackHtml({ verdict: bad, score: 5, strengths: [bad], improve: [bad], better_answer: bad, follow_up: bad, model_name: bad }, false)", "levelTag(bad)", "emptyHtml('t', esc(bad))"].map(html);
    built.forEach((h, i) => assert.ok(h.length > 20 && !/<img|javascript:/i.test(h), `${i}: ${h}`));
    assert.equal(html("safeUrl(' javascript:alert(1)')"), '#'); assert.equal(html("safeUrl('data:text/html,x')"), '#');
  },
  'a company called Constructor is a company like any other'() {
    fn('addCapture')({ source: 'G', company_name: 'Constructor', url: 'https://g/x', questions: [{ text: 'Reverse a linked list' }] });
    assert.equal(fn('store').companies.constructor.questions.length, 1);
  },
  'a pulled question keeps its own page and date, and only web addresses'() {
    const pull = (questions) => fn('addCapture')({ source: 'G', company_name: 'Acme', url: 'https://g/first', questions });
    pull([{ text: 'From the second article', url: 'https://g/second', date: '2 weeks ago', round_type: 'HR' }, { text: 'No page of its own' },
      { text: 'A bad link here', url: 'javascript:alert(1)' }, { text: 'Date comes later' }]);
    pull([{ text: 'Date comes later', date: '2026-01-02' }]);
    const saved = fn('store').companies.acme.questions;
    same(saved.map(x => x.url), ['https://g/second', 'https://g/first', 'https://g/first', 'https://g/first']);
    same(saved.map(x => x.date), ['2 weeks ago', null, null, '2026-01-02']);
    const top = curate(data(saved))[0];
    assert.equal(top.text, 'From the second article'); assert.equal(top.links.get('G'), 'https://g/second');
  },
  'a date that could be two days counts as unknown'() {
    assert.equal(xpTime({ date: '12/03/2026' }), 0); assert.equal(new Date(xpTime({ date: '25/03/2026' })).getUTCMonth(), 2);
    assert.equal(new Date(xpTime({ date: '03/25/2026' })).getUTCMonth(), 2); assert.ok(xpTime({ date: 'Mar 2026' })); assert.equal(xpTime({ date: '2 weeks ago' }), 0);
  },
  'the same question on two sites is one entry with both sources and all answers'() {
    const [a, ...rest] = curate(data([q('Reverse a linked list', 'A', ['Walk it.']), q('Q3. Reverse a linked list?', 'B', ['Walk it', 'Recursion.'])]));
    assert.equal(rest.length, 0);
    same([...a.sources], ['A', 'B']); same([...a.links.values()], ['https://A/x', 'https://B/x']);
    same(a.answers, ['Walk it.', 'Recursion.']); same(a.answerFrom, ['A', 'B']);
    same(a.why, ['Asked on 2 sites']);
  },
  'nearly identical questions stay apart'() {
    const pairs = [['What is C?', 'What is C++?'], ['What is C++?', 'What is C#?'], ['Difference between == and equals', 'Difference between === and equals'],
      ['Find the second highest salary', 'Find the third highest salary'], ['Reverse a linked list', 'Reverse a linked list in groups of k'],
      ['2.5 litre jug puzzle', '5 litre jug puzzle']];
    pairs.forEach(([a, b]) => assert.equal(curate(data([q(a, 'A'), q(b, 'B')])).length, 2, a + ' | ' + b));
    assert.ok(dupKey('अपने बारे में बताइए'));                      // not only English letters count as text
  },
  'a question inside an experience is the same question, and experiences count separately'() {
    const [a, b] = curate(data([q('Why us?', 'A'), q('What is SQL?', 'B')], [xp('B', ['What is SQL?']), xp('B', ['What is SQL?'])]));
    assert.equal(a.text, 'What is SQL?'); assert.equal(a.reports, 2); assert.equal(a.sources.size, 1);
    same(a.why, ['In 2 experiences']); assert.equal(b.reports, 1); same(b.why, []);
  },
  'order: search fit, then reports, then recency, then having an answer'() {
    const d = data([q('Old one here', 'A', ['x']), q('Plain question', 'A'), q('Answered question', 'A', ['x']), q('Asked twice', 'A'), q('Asked twice', 'B'), q('Explain a SQL join', 'A')],
      [xp('A', ['Recent one here'], { date: '2026-05-01' }), xp('A', ['Old one here'], { date: '2020-05-01' })], { topics: [{ name: 'SQL', pattern: '\\bsql\\b' }] });
    same(curate(d).map(x => x.text), ['Explain a SQL join', 'Asked twice', 'Recent one here', 'Old one here', 'Answered question', 'Plain question']);
    same(curate(d)[0].why, ['Matches your search: SQL']);
  },
  'another role ranks lower but is never hidden'() {
    const d = data([q('A question for all', 'A'), q('A tester question', 'A', [], { role_title: 'Tester' }), q('An SDE question', 'A', [], { role_title: 'SDE 1' })], [],
      { role: 'Software Development Engineer' });
    assert.equal(curate(d).length, 3); assert.equal(curate(d)[0].text, 'An SDE question');
  },
  'a round in the search uses the stated round, otherwise the subject'() {
    const d = data([q('Reverse a string', 'A'), q('Tell me about yourself', 'A'), q('Why SQL?', 'A', [], { round_type: 'Technical' }), q('Puzzle talk', 'A', [], { round_type: 'HR' })], [], { rounds: ['HR'] });
    same(curate(d).filter(x => x.fit.length).map(x => x.text).sort(), ['Puzzle talk', 'Tell me about yourself']);
  },
  'a site\'s own round headings become one name per round'() {
    const list = curate(data([q('A one', 'A', [], { round_type: 'Online Test' }), q('B two', 'A', [], { round_type: 'Technical Interview 2' }), q('C three', 'A', [], { round_type: 'Interview questions' })], [], { rounds: ['Technical'] }));
    same(Object.fromEntries(list.map(x => [x.text, [...x.rounds]])), { 'B two': ['Technical'], 'A one': ['Online assessment'], 'C three': [] });
    same(list[0].fit, ['Technical round']);
  },
  'a question asked in several rounds is found under each of them'() {
    const add = (round_type, more_rounds) => fn('addCapture')({ source: 'G', company_name: 'Rounds', url: 'https://g/1', questions: [{ text: 'Why this job?', round_type, more_rounds }, { text: 'Only HR', round_type: 'HR' }] });
    add('HR'); add('Technical Interview', ['Online Test']); add('HR');
    const d = data([...fn('store').companies.rounds.questions, q('Why this job?', 'B', [], { round_type: 'Managerial round' })], [], { rounds: ['Managerial'] });
    const list = curate(d), why = list.find(x => x.text === 'Why this job?');
    same([...why.rounds], ['HR', 'Technical', 'Online assessment', 'Managerial']); same(why.fit, ['Managerial round']);
    web.list = list;
    const count = (round) => vm.runInContext(`qView = { kind: 'questions', by: 'best', ...NO_FILTER, shown: {}, list, xps: [] }; [matching({ round: '${round}' }).length, +filterChips().rows.match(/data-value="${round}">[^<]*<span>(\\d+)/)[1]]`, web);
    same(count('HR'), [2, 2]); same(count('Technical'), [1, 1]); same(count('Managerial'), [1, 1]);
    // what someone reported counts before what the AI tidying finds typical
    same(curate(data([q('A', 'A', [], { round_type: 'HR', likely_round: 'Coding' }), q('B', 'A', [], { likely_round: 'Coding' })])).map(x => [...x.rounds]), [['HR'], ['Coding']]);
  },
  'pulls: outcomes survive a refresh, and nothing reaches the next person'() {
    const box = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
    web.sessionStorage = box(); web.localStorage = box();
    const js = (s) => vm.runInContext(s, web);
    const kept = (s) => JSON.parse(js(`JSON.stringify(${s})`) ?? 'null');
    js(`store = { companies: {} }; lastData = null;
        const person = (email) => { auth.user = { email }; openPulls(email); adoptAiPref(email); };
        const leave = () => { auth.user = null; dropPulls(); pullTab = null; keepPulls(); };
        const refresh = () => { keepPulls(); Object.keys(pulls).forEach(k => delete pulls[k]); pullTab = null; };`);
    const update = (run, status, site = 'G') => onMessage({ source: js('window'), data: { source: 'prepify-ext', type: 'research:update', run, company: 'Acme', site, status,
      payload: { source: site, company_name: 'Acme', url: 'https://g/1', questions: [{ text: 'What is SQL?' }] } } });
    js("person('a'); setAiPref('on'); pulls['acme|G'] = { status: 'working' }; pulls['acme|H'] = { status: 'timeout' }");
    const run = js('pullTab.run');
    js("refresh(); person('a')");
    same([kept("pulls['acme|G'].status"), kept("pulls['acme|H'].status"), js('pullTab.run')], ['cancelled', 'timeout', run]);
    js("refresh(); person('b')");                                    // the account changed while this tab was reloading
    same(kept('pulls'), {}); assert.equal(js('aiPref()'), null);
    update(run, 'done'); update(run, 'login-cleared'); same(kept('[store.companies, pulls]'), [{}, {}]);
    js('leave()'); assert.equal(js("sessionStorage.getItem(PULLS_KEY)"), null);
    js("person('a')"); assert.equal(js('aiPref()'), 'on'); assert.notEqual(js('pullTab.run'), run);
    update(js('pullTab.run'), 'done'); assert.equal(js('store.companies.acme.questions.length'), 1);
  },
  'missing dates and roles, and nothing pulled'() {
    same(curate(data([])), []); same(curate(data([], [xp('A', [], { date: undefined, role: undefined })])), []);
    assert.equal(xpTime({}), 0); assert.equal(xpTime({ date: 'sometime' }), 0); assert.equal(xpTime({ date: '2999-01-01' }), 0);
    assert.equal(new Date(xpTime({ date: '3 months ago', created_at: '2026-06-01T00:00:00Z' })).getUTCMonth(), 2);
    same(summary(data([])), { rounds: [], based: 0, total: 0, disagree: false });
  },
  'each question is listed under the site where it ranks best, and nothing is lost'() {
    const list = curate(data([q('On both sites', 'A'), q('On both sites', 'B', ['x']), q('Only A one', 'A', ['x']), q('Only A two', 'A'), q('Only B', 'B')], [xp('A', ['Only A one'], { date: '2026-05-01' }), xp('A', ['Only A one'])]));
    same(list.map(x => [x.text, x.home]), [['Only A one', 'A'], ['On both sites', 'B'], ['Only A two', 'A'], ['Only B', 'B']]);
    const groups = fn('byProvider')(list);
    same(groups.map(g => [g.name, g.items.map(x => x.text)]), [['A', ['Only A one', 'Only A two']], ['B', ['On both sites', 'Only B']]]);
    same(curate(data([q('Tie here', 'A'), q('Tie here', 'B', ['x'])]))[0].home, 'B');        // a tie goes to the site with the answer
    same(fn('byProvider')([xp('A', []), xp('B', []), xp('B', [])]).map(g => [g.name, g.items.length]), [['B', 2], ['A', 1]]);
  },
  'original questions = left out + merged + refined, and originals stay as pulled'() {
    const got = JSON.parse(vm.runInContext(`(() => {
      store.companies = { acme: { name: 'Acme', reviews: [], experiences: [{ source: 'A', url: 'https://a/9', questions: [{ text: 'what is sql??', answers: [] }] }],
        questions: ['Reverse a list', 'Turn a list around', 'Like and share', 'What is SQL?'].map((text, i) => ({ text, source: i % 2 ? 'B' : 'A', answers: [], url: 'https://a/' + i })), ai: { tags: {} } } };
      const tag = (t, more) => { store.companies.acme.ai.tags[norm(t)] = { t, k: true, g: norm(t), s: '', r: '', d: '', ...more }; };
      tag('Reverse a list', { t: 'Reverse a linked list' }); tag('Turn a list around', { g: norm('Reverse a list') }); tag('Like and share', { k: false });
      auth.user = {}; aiPref = () => 'on';
      lastParsed = { query: 'acme', parsed: { company: 'Acme' } };
      const d = buildData(), v = companyView(d);
      return JSON.stringify([madeFrom(v.groups.flatMap(g => g.questions), d.tags, v.qs.length), d.original.questions.map(q => q.text), v.qs.map(q => q.text).sort()]);
    })()`, web));
    same(got[0], { given: 5, tidied: 2, left: 1, merged: 2 });
    same(got[1], ['Reverse a list', 'Turn a list around', 'Like and share', 'What is SQL?']);
    same(got[2], ['Reverse a linked list', 'What is SQL?']);
  },
  'the overview lists questions and experiences, each with a way to its refined and original version'() {
    const html = vm.runInContext(`(() => {
      store = { companies: { acme: { name: 'Acme', questions: [{ text: 'What is SQL?', source: 'G' }, { text: 'What is SQL?', source: 'L' }], reviews: [],
        experiences: [{ source: 'G', role: '<img src=x>', location: 'Pune', process: 'Lots of SQL', questions: [], date: '2026-05-01' }, { source: 'R', role: 'x', location: 'r/jobs', questions: [], date: '2026-04-01' }], ai: { tags: {}, answers: {}, asks: [], asked: {} } } } };
      lastParsed = { query: 'acme', parsed: { company: 'Acme' } };
      const d = buildData();
      const v = companyView(d), o = (auth.skills = [{ name: 'SQL', pattern: 'sql' }], overviewOf(d, v));
      return ['overview', 'skills', 'rounds', 'questions', 'experiences'].map(k => overviewTab(k, v, o)).join('');
    })()`, web);
    assert.ok(html.includes('<dt>Questions</dt><dd>1, 0 with an answer</dd>') && /data-show="skill" data-value="SQL"[^>]*>SQL <span>×2</.test(html));
    assert.ok(html.includes('<dt>Location</dt><dd>Pune</dd>'));             // a subreddit is not a place
    const opens = [...html.matchAll(/data-kind="(\w+)" data-n="(\d+)" data-open="(\w+)"/g)].map(m => m.slice(1).join(' '));
    same(opens, ['questions 0 refined', 'questions 0 refined', 'questions 0 G', 'questions 0 L', 'experiences 0 refined', 'experiences 0 refined', 'experiences 0 G', 'experiences 1 refined', 'experiences 1 refined', 'experiences 1 R']);
    assert.ok(!html.includes('<img'));
  },
  'SQL questions match a job that asks for SQL, even when they do not say SQL'() {
    const js = (code) => vm.runInContext(code, web);
    js("store = { companies: {}, jd: { analysis: { skills: [{ name: 'SQL', pattern: '\\\\bsql\\\\b' }, { name: 'Java', pattern: '\\\\bjava\\\\b' }] } } }");
    const hits = (text) => { web.asked = text; return js('jdSkillsIn(asked).join()'); };
    ['Explain INNER JOIN and LEFT JOIN', 'Find the second highest salary', 'Difference between WHERE and HAVING?', 'What is a window function?', 'Write an SQL query'].forEach(t => assert.equal(hits(t), 'SQL', t));
    ['Why do you want to join us?', 'Where do you see yourself, having worked here?', 'What salary do you expect?', 'Explain JavaScript closures'].forEach(t => assert.equal(hits(t), '', t));
    js('store = { companies: {} }');
  },
  'a company page has its own address, and old source links still open'() {
    const js = (s) => vm.runInContext(s, web);
    assert.equal(js("urlFor('acme', 'brief')"), '/?q=acme&page=brief');
    assert.equal(js("urlFor('acme', 'Glassdoor', 'pages')"), '/?q=acme&src=Glassdoor&tab=pages');
    assert.equal(js("urlFor('acme', 'JD', 'skills')"), '/?q=acme&page=JD&tab=skills');
    assert.equal(js("srcIn(new URLSearchParams('q=acme&src=JD'))"), 'JD');      // links from older versions
    same(['src=Glassdoor', 'page=ask', ''].map(s => js(`srcIn(new URLSearchParams('${s}'))`)), ['Glassdoor', 'ask', null]);
  },
  'subjects'() {
    const want = { 'Explain ACID properties': 'SQL & DBMS', 'How do you sort out conflicts in a team?': 'HR & Behavioral', 'What is regression testing?': 'General',
      'Are you ready to relocate?': 'HR & Behavioral', 'What is a stack?': 'Coding & DSA', 'Design a URL shortener': 'System Design',
      'Which tech stack did you use in your project?': 'Projects & Experience', 'What are abstract classes?': 'OOP' };
    Object.entries(want).forEach(([text, s]) => assert.equal(subjectOf({ text }), s, text));
  },
  'the process: rounds in order with how many mention them'() {
    const r = (...names) => ({ rounds: names.map(name => ({ name, detail: '' })) });
    const s = summary({ experiences: [r('Round 1 - Aptitude Test', 'Round 2: Technical', 'Technical round 2', 'HR'), r('Technical interview', 'HR round'), r('Round 1'), {}] });
    same(s, { rounds: [{ name: 'Aptitude', n: 1 }, { name: 'Technical', n: 2 }, { name: 'HR', n: 2 }], based: 2, total: 4, disagree: false });
    assert.equal(summary({ experiences: [r('HR', 'Technical'), r('Technical', 'HR')] }).disagree, true);
  },
  'rounds are only read from a write-up that names them'() {
    same(roundsOf({ process: 'Round 1 was an online test. Round 2 was technical. Then an HR interview.' }), ['Online assessment', 'Technical', 'HR']);
    same(roundsOf({ process: 'There was a technical round but no HR round. I manage people and like coding.' }), ['Technical']);
    same(roundsOf({ rounds: [{ name: 'Interview questions' }, { name: 'Preparation tips for coding' }] }), []);
  },
  'built-in object names are not saved results'() { assert.equal(own({}, 'constructor'), undefined); assert.equal(own({ a: 1 }, 'a'), 1); },
  'fast with 2,000 questions'() {
    const many = Array.from({ length: 2000 }, (_, i) => q(`Question ${i % 1500} about sql and trees`, 'S' + (i % 5), ['An answer']));
    const t = Date.now(); assert.ok(curate(data(many)).length <= 2000); assert.ok(Date.now() - t < 1500);
  }
};
for (const [name, run] of Object.entries(tests)) {
  try { run(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n' + e.stack); process.exitCode = 1; }
}
"""


@pytest.mark.skipif(not shutil.which('node'), reason='needs Node to run the browser code')
def test_curate():
    r = subprocess.run(['node', '-'], input=JS, capture_output=True, text=True, encoding='utf-8', cwd=os.path.join(ROOT, 'src'), timeout=60)
    assert r.returncode == 0 and r.stdout.count('ok   ') == 24, r.stdout + r.stderr
