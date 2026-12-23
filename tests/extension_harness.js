// Runs the real extension scripts in node against small stand-ins for chrome and the page (no browser, no sites).
// Usage: node tests/extension_harness.js <case>. Exits non-zero when a check fails. Run by test_extension.py.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const read = (f) => fs.readFileSync(path.join(process.env.EXTENSION_DIR || path.join(__dirname, '..', 'extension'), f), 'utf8');
const copy = (v) => v === undefined ? v : JSON.parse(JSON.stringify(v));
const idle = async () => { for (let i = 0; i < 50; i++) await new Promise(r => setImmediate(r)); };

// Chrome as the service worker sees it. startWorker() again = Chrome suspended the worker and woke it: its
// memory and timers are gone; tabs, session storage and alarms stay.
function browser() {
  const b = { store: {}, tabs: new Map(), alarms: new Map(), updates: [], captures: [], nextTab: 100, on: {} };
  const listener = (name) => ({ addListener: (fn) => { b.on[name] = fn; } });
  const chrome = {
    storage: { session: { get: async (k) => copy({ [k]: b.store[k] }), set: async (o) => { Object.assign(b.store, copy(o)); } } },
    alarms: { create: async (name, o) => { b.alarms.set(name, o.when); }, onAlarm: listener('alarm') },
    declarativeNetRequest: { updateSessionRules: async () => {} },
    tabs: {
      create: async ({ url }) => { const t = { id: b.nextTab++, url, index: 1, windowId: 1 }; b.tabs.set(t.id, t); return t; },
      update: async (id, o) => { if (!b.tabs.has(id)) throw new Error('no tab'); return Object.assign(b.tabs.get(id), o); },
      remove: async (id) => { if (!b.tabs.delete(id)) throw new Error('no tab'); setImmediate(() => b.on.removed(id)); },
      get: async (id) => { if (!b.tabs.has(id)) throw new Error('no tab'); return b.tabs.get(id); },
      move: async () => {}, query: async () => [{ id: 1 }],
      sendMessage: async (id, m) => { (m.type === 'capture' ? b.captures : b.updates).push(copy(m)); return m.type === 'capture' ? b.answer : undefined; },
      onRemoved: listener('removed')
    },
    windows: { update: async () => {} },
    runtime: { onMessage: listener('message'), onInstalled: listener('installed') },
    contextMenus: { create() {}, onClicked: listener('menu') }
  };
  b.chrome = chrome;
  b.tabs.set(1, { id: 1, index: 0, windowId: 1 });
  b.startWorker = () => vm.runInNewContext(read('background.js'), { chrome, URL, console, setTimeout: () => 0 });
  b.send = async (tab, msg) => { b.on.message(msg, { tab: { id: tab } }, () => {}); await idle(); };
  b.fireAlarms = async () => { for (const name of [...b.alarms.keys()]) { b.alarms.delete(name); await b.on.alarm({ name }); await idle(); } };
  b.reading = () => [...b.tabs.values()].filter(t => t.id !== 1);
  b.start = async (site, company = 'TCS') => { await b.send(1, { type: 'research:start', company, sites: [site] }); return b.nextTab - 1; };
  b.last = () => b.updates[b.updates.length - 1];
  b.startWorker();
  return b;
}
const urls = (n) => Array.from({ length: n }, (_, i) => `https://www.geeksforgeeks.org/tcs-interview-${i}/`);
const payload = { questions: [{ text: 'What is a deadlock?', answers: [] }], reviews: [], experiences: [], url: 'u' };

// A site page as content.js sees it: `links` are [address, text]. Returns what it tells the extension to do.
async function page(address, links, company, job = {}) {
  const sent = [];
  const el = () => ({ style: {}, addEventListener() {}, appendChild() {} });
  const u = new URL(address);
  const anchors = links.map(([href, textContent = '']) => ({ href, textContent }));
  const document = {
    title: 'Results', documentElement: el(), createElement: el, querySelector: () => null,
    querySelectorAll: (q) => (q.startsWith('a') ? anchors : []),
    body: { innerText: 'x'.repeat(600), childNodes: [], children: [], tagName: 'BODY', className: '', getAttribute: () => null }
  };
  const chrome = { runtime: { onMessage: { addListener() {} }, sendMessage: (m, cb) => {
    if (m.type === 'research:whoami') return cb({ company, ...job });
    if (m.type === 'login:whoami') return cb(null);
    sent.push(m); cb(true);
  } } };
  vm.runInNewContext(read('content.js'), { window: {}, document, chrome, location: { href: address, hostname: u.hostname,
    pathname: u.pathname, origin: u.origin, search: u.search }, setTimeout: (fn) => setImmediate(fn), clearTimeout() {} });
  for (let i = 0; i < 10 && !sent.length; i++) await idle();
  return sent[0];
}
const GD = 'https://www.glassdoor.co.in';

const cases = {
  async 'the save button is told what Prepify did with the page'() {
    const b = browser();
    const save = async () => { let r; b.on.message({ type: 'capture', payload }, { tab: { id: 9 } }, (x) => { r = x; }); await idle(); return r; };
    b.answer = { ok: false, error: 'Sign in to Prepify first' };
    assert.deepStrictEqual(copy(await save()), b.answer);
    b.answer = { ok: true };
    assert.strictEqual((await save()).ok, true);
    b.answer = undefined;                      // an old Prepify tab that never answers
    assert.strictEqual((await save()).ok, false);
  },
  async 'every update says whose pull it is, and a new person stops the last one'() {
    const b = browser();
    const pull = async (run, sites = ['Glassdoor']) => { await b.send(1, { type: 'research:start', run, company: 'TCS', sites }); return b.nextTab - 1; };
    const first = await pull('A');
    await pull('A');
    assert.strictEqual(b.reading().length, 1, 'the same person asking twice is one job');
    const g = await pull('A', ['GeeksforGeeks']);
    await b.send(g, { type: 'research:queue', urls: urls(1) });
    await b.send(b.nextTab - 1, { type: 'research:partial', payload });
    assert.deepStrictEqual([b.last().status, b.last().run], ['done', 'A']);
    const second = await pull('B');
    assert.ok(!b.tabs.has(first) && b.tabs.has(second), 'the old tab is closed, a new one reads');
    await b.send(second, { type: 'research:result', status: 'login' });
    assert.deepStrictEqual([b.last().status, b.last().run], ['login', 'B']);
    await b.send(1, { type: 'login:open', run: 'C', site: 'Glassdoor', company: 'TCS' });
    const third = b.nextTab - 1;
    assert.notStrictEqual(third, second, 'someone else gets their own sign-in tab');
    await b.send(second, { type: 'login:cleared' });
    assert.deepStrictEqual([b.last().status, b.last().run], ['login-cleared', 'B']);
    await b.send(third, { type: 'login:cleared' });
    assert.strictEqual(b.last().run, 'C');
  },
  async 'timeout after the worker was suspended'() {
    const b = browser();
    const tab = await b.start('GeeksforGeeks');
    b.startWorker();
    await b.fireAlarms();
    assert.strictEqual(b.last().status, 'timeout');
    assert.ok(!b.tabs.has(tab), 'the background tab is closed');
    await b.start('GeeksforGeeks');
    assert.strictEqual(b.reading().length, 1, 'the site can be pulled again');
  },
  async 'waiting articles survive a suspended worker'() {
    const b = browser();
    const parents = [];
    for (const company of ['TCS', 'Zoho', 'Wipro']) {
      const t = await b.start('GeeksforGeeks', company);
      parents.push(t);
      await b.send(t, { type: 'research:queue', urls: urls(4) });
    }
    const articles = () => b.reading().filter(t => !parents.includes(t.id));
    assert.strictEqual(articles().length, 8, 'eight at once, four waiting');
    b.startWorker();
    for (let i = 0; i < 12 && articles().length; i++) await b.send(articles()[0].id, { type: 'research:partial', payload });
    const done = b.updates.filter(u => u.status === 'done');
    assert.deepStrictEqual(done.map(u => u.payload.questions.length), [4, 4, 4]);
    assert.strictEqual(b.reading().length, 0);
  },
  async 'closing a site tab frees its article slots'() {
    const b = browser();
    for (let i = 0; i < 3; i++) {
      const t = await b.start('GeeksforGeeks');
      await b.send(t, { type: 'research:queue', urls: urls(4) });
      assert.strictEqual(b.reading().length, 5, 'round ' + i);
      b.tabs.delete(t); b.on.removed(t); await idle();
      assert.strictEqual(b.last().status, 'cancelled');
      assert.strictEqual(b.reading().length, 0);
    }
  },
  async 'two sites asking for a sign-in at once are both remembered'() {
    const b = browser();
    const [x, y] = [await b.start('Glassdoor'), await b.start('Indeed')];
    let release;                                  // both tabs are placed at the same moment, then both are noted
    const together = new Promise(r => { release = r; });
    let moved = 0;
    b.chrome.tabs.move = () => { moved += 1; if (moved === 2) release(); return together; };
    b.on.message({ type: 'research:result', status: 'blocked' }, { tab: { id: x } }, () => {});
    b.on.message({ type: 'research:result', status: 'blocked' }, { tab: { id: y } }, () => {});
    await idle();
    assert.deepStrictEqual(Object.keys(b.store.loginTabs), [String(x), String(y)]);
  },
  async 'save selection works without seeing the tab address'() {
    const b = browser();
    await b.on.menu({ menuItemId: 'save-selection', selectionText: ' What is OOP? ', pageUrl: 'https://www.ambitionbox.com/x' }, { id: 5 });
    assert.strictEqual(b.captures[0].payload.source, 'AmbitionBox');
    assert.strictEqual(b.captures[0].payload.questions[0].text, 'What is OOP?');
  },
  async 'glassdoor opens only the company asked for'() {
    const other = [`${GD}/Interview/Amazon-Interview-Questions-E6036.htm`];
    const search = `${GD}/Search/results.htm?keyword=x`;
    assert.strictEqual((await page(search, [other, [`${GD}/Interview/Target-Interview-Questions-E194.htm`]], 'Target Corporation')).url,
      `${GD}/Interview/Target-Interview-Questions-E194.htm`);
    assert.strictEqual((await page(search, [other, [`${GD}/Interview/Tata-Consultancy-Services-Interview-Questions-E13461.htm`]], 'TCS')).url,
      `${GD}/Interview/Tata-Consultancy-Services-Interview-Questions-E13461.htm`);
    assert.match((await page(search, [other, [`${GD}/Overview/Working-at-J-P-Morgan-EI_IE145.11,21.htm`]], 'JPMorgan Chase')).url, /-E145\.htm$/);
    assert.match((await page(search, [other, [`${GD}/Overview/Working-at-HCLTech-EI_IE7171.htm`]], 'HCL Technologies')).url, /-E7171\.htm$/);
    assert.strictEqual((await page(search, [other, [`${GD}/Reviews/x-E6036.htm?keyword=Zeta Suite`]], 'Zeta Suite')).status, 'not-found');
  },
  async 'a shared first word is not the company'() {
    const ab = 'https://www.ambitionbox.com';
    assert.strictEqual((await page(`${ab}/search?q=x`, [[`${ab}/overview/hcltech-overview`], [`${ab}/overview/tech-mahindra-overview`]], 'Tech Mahindra')).url,
      `${ab}/interviews/tech-mahindra-interview-questions`);
    const red = 'https://old.reddit.com';
    const r = await page(`${red}/search?q=x`, [[`${red}/r/a/comments/1/`, 'JP Morgan interview'], [`${red}/r/a/comments/2/`, 'Morgan Stanley interview']], 'Morgan Stanley');
    assert.deepStrictEqual(copy(r.urls), [`${red}/r/a/comments/2/`]);
    const c = 'https://www.naukri.com/code360/interview-experiences';
    const q = await page(`${c}/tech-mahindra`, [[`${c}/infosys-technologies-limited/a`], [`${c}/tech-mahindra/b`]], 'Tech Mahindra', { match: ['tech-mahindra'], located: true });
    assert.deepStrictEqual(copy(q.urls), [`${c}/tech-mahindra/b`]);
  },
  async 'company names match whole words, best match first'() {
    const g = 'https://www.geeksforgeeks.org';
    const r = await page(`${g}/search/?gq=x`, [[`${g}/metaminds-interview-experience`], [`${g}/meta-interview-experience`]], 'Meta');
    assert.deepStrictEqual(copy(r.urls), [`${g}/meta-interview-experience`]);
    const h = await page(`${g}/search/?gq=x`, [[`${g}/persistent-interview-experience`], [`${g}/persistent-systems-interview-experience`]], 'Persistent Systems');
    assert.deepStrictEqual(copy(h.urls), [`${g}/persistent-systems-interview-experience`, `${g}/persistent-interview-experience`]);
  },
  async 'links to other hosts are never opened'() {
    const b = browser();
    const t = await b.start('Reddit');
    await b.send(t, { type: 'research:queue', urls: ['https://evil.example/r/x/comments/1/', 'javascript:alert(1)', 'https://old.reddit.com.evil.example/comments/',
      'https://old.reddit.com/r/x/comments/2/'] });
    assert.deepStrictEqual(b.reading().filter(x => x.id !== t).map(x => x.url), ['https://old.reddit.com/r/x/comments/2/']);
    const g = await b.start('Glassdoor');
    await b.send(g, { type: 'research:navigate', url: 'https://evil.example/Interview/TCS-Interview-Questions-E1.htm' });
    assert.strictEqual(b.last().status, 'not-found');
    await b.send(1, { type: 'research:start', company: 'Zoho', sites: ['Code360'], urls: { Code360: 'https://evil.example/' } });
    assert.ok(b.reading().every(x => !x.url.includes('evil')));
  },
  async 'prepinsta guess uses the whole name'() {
    const b = browser();
    await b.send(1, { type: 'research:start', company: 'Goldman Sachs', sites: ['PrepInsta'] });
    assert.strictEqual(b.reading()[0].url, 'https://prepinsta.com/goldman-sachs/');
  }
};

cases[process.argv[2]]().catch(e => { console.error(e); process.exit(1); });
