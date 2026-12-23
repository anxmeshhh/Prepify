// Runs content.js on every made-up page (reader_fixtures.js) and counts the expected values it got right.
// node tests/readers.js [reader] prints JSON: {reader: {right, total, wrong: [...]}}
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { parse } = require('./mini_dom.js');
const fixtures = require('./reader_fixtures.js');
const src = fs.readFileSync(path.join(process.env.EXTENSION_DIR || path.join(__dirname, '..', 'extension'), 'content.js'), 'utf8');
const same = (t) => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();

async function read(f) {
  const root = parse(f.html, f.url), u = new URL(f.url), sent = [];
  const find = (s) => root.querySelector(s);
  const document = {
    title: find('title').textContent, body: find('body'), documentElement: find('html'),
    createElement: () => ({ style: {}, addEventListener() {} }), querySelector: find, querySelectorAll: (s) => root.querySelectorAll(s)
  };
  const chrome = { runtime: { onMessage: { addListener() {} }, sendMessage: (m, cb) => {
    if (m.type === 'research:whoami') return cb({ company: 'X', ...f.job });
    if (m.type === 'login:whoami') return cb(null);
    sent.push(m); cb(true);
  } } };
  vm.runInNewContext(src, { window: {}, document, chrome, getComputedStyle: () => ({ position: 'static' }), setTimeout: (fn) => setImmediate(fn), clearTimeout() {}, console,
    location: { href: f.url, hostname: u.hostname, pathname: u.pathname, origin: u.origin, search: u.search } });
  for (let i = 0; i < 500 && !sent.length; i++) await new Promise(r => setImmediate(r));
  return JSON.parse(JSON.stringify((sent[0] && sent[0].payload) || { questions: [], experiences: [], url: '' }));
}

function score(f, got) {
  const wrong = [];
  let total = 0;
  const check = (what, ok, have) => { total += 1; if (!ok) wrong.push(`${what}: got ${JSON.stringify(have)}`); };
  check('payload url', got.url === f.url, got.url);
  check('number of experiences', got.experiences.length === f.experiences.length, got.experiences.length);
  f.experiences.forEach((want, i) => {
    const x = got.experiences[i] || {};
    ['role', 'date', 'outcome', 'difficulty', 'location', ...(want.tips ? ['tips'] : [])].forEach(k => check(`experience ${i + 1} ${k}`, same(x[k]) === same(want[k]), x[k]));
    const names = (x.rounds || []).map(r => same(r.name));
    check(`experience ${i + 1} rounds`, JSON.stringify(names) === JSON.stringify(want.rounds.map(same)), names);
    const qs = (x.questions || []).map(q => same(q.text));
    check(`experience ${i + 1} questions`, JSON.stringify(qs) === JSON.stringify(want.questions.map(same)), qs);
    check(`experience ${i + 1} url`, x.url === (want.url || f.url), x.url);
  });
  f.questions.forEach(([text, answers, round, others = []]) => {
    const q = got.questions.find(g => same(g.text) === same(text));
    check(`question "${text.slice(0, 40)}"`, !!q, null);
    const have = q ? q.answers : ['(no question)'];
    check(`  its answers`, have.length === answers.length && answers.every((a, i) => same(have[i]).includes(same(a))), have);
    check(`  its round`, q && (round ? same(q.round_type).includes(same(round)) : !q.round_type), q && q.round_type);
    check(`  its other rounds`, q && same((q.more_rounds || []).join()) === same(others.join()), q && q.more_rounds);
  });
  const extra = got.questions.filter(g => !f.questions.some(([t]) => same(t) === same(g.text))).map(g => g.text);
  check('nothing else taken as a question', !extra.length, extra);
  check('no page clutter', !got.questions.some(g => f.none.some(r => r.test(g.text))), got.questions.filter(g => f.none.some(r => r.test(g.text))).map(g => g.text));
  return { right: total - wrong.length, total, wrong };
}

(async () => {
  const out = {};
  for (const name of process.argv[2] ? [process.argv[2]] : Object.keys(fixtures)) out[name] = score(fixtures[name], await read(fixtures[name]));
  console.log(JSON.stringify(out));
})().catch(e => { console.error(e); process.exit(1); });
