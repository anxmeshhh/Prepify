"""Saved prep (src/static/store.js): kept after a reload, separate per account, erased on sign-out, two tabs, storage full.
The real file runs in Node, one context per "tab", over a small stand-in for IndexedDB.
Run: python -m pytest tests"""
import os
import shutil
import subprocess

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

JS = r"""
const vm = require('vm'), fs = require('fs'), assert = require('assert');
const code = fs.readFileSync('static/store.js', 'utf8');

// ----- the parts of IndexedDB that store.js uses: one transaction at a time, undone if it fails -----
const rows = new Map();
let full = false, lock = Promise.resolve();
const id = (k) => JSON.stringify(k);
const inRange = (k, r) => Array.isArray(JSON.parse(k)) && JSON.parse(k)[0] === r.owner;
const IDBKeyRange = { bound: (lo) => ({ owner: lo[0] }) };
function transaction() {
  const t = {}, calls = [], undo = new Map(rows);
  let bad = null;
  const ask = (fn) => { const r = {}; calls.push(() => { r.result = fn(); r.onsuccess && r.onsuccess({ target: r }); }); return r; };
  t.objectStore = () => ({
    get: (k) => ask(() => structuredClone(rows.get(id(k)))),
    getAll: (r) => ask(() => [...rows].filter(([k]) => inRange(k, r)).map(([, v]) => structuredClone(v))),
    put: (v, k) => ask(() => { if (full) bad = Object.assign(new Error('full'), { name: 'QuotaExceededError' }); rows.set(id(k), structuredClone(v)); }),
    delete: (k) => ask(() => { if (k.owner) [...rows.keys()].filter(x => inRange(x, k)).forEach(x => rows.delete(x)); else rows.delete(id(k)); })
  });
  lock = lock.then(async () => {
    while (calls.length && !bad) { await null; calls.shift()(); }
    if (bad) { rows.clear(); undo.forEach((v, k) => rows.set(k, v)); t.error = bad; t.onabort(); } else t.oncomplete();
  });
  return t;
}
const indexedDB = { open: () => { const r = { result: { transaction } }; setTimeout(() => r.onsuccess()); return r; } };

const channels = [];
let disk = {};                // localStorage: enumerable keys plus the methods
const localStorage = new Proxy({}, {
  ownKeys: () => Object.keys(disk), getOwnPropertyDescriptor: (_, k) => k in disk ? { enumerable: true, configurable: true, value: disk[k] } : undefined,
  get: (_, m) => ({ getItem: (k) => disk[k] ?? null, setItem: (k, v) => { disk[k] = v; }, removeItem: (k) => { delete disk[k]; } })[m] });
function openTab(tabStorage = {}) {
  const log = { problems: 0, rechecks: 0, changed: [] };
  class BroadcastChannel {
    constructor() { this.deaf = false; channels.push(this); }
    postMessage(data) { channels.filter(c => c !== this && !c.deaf).forEach(c => setTimeout(() => c.onmessage({ data }))); }
  }
  const sessionStorage = { getItem: (k) => tabStorage[k] ?? null, setItem: (k, v) => { tabStorage[k] = v; }, removeItem: (k) => { delete tabStorage[k]; } };
  const c = vm.createContext({ indexedDB, IDBKeyRange, BroadcastChannel, sessionStorage, localStorage, setTimeout, clearTimeout, console, navigator: {},
    normalizeStore() {}, onStoreChanged: (ids) => log.changed.push(...ids), onSaveProblem: () => { log.problems += 1; }, recheckAccount: () => { log.rechecks += 1; } });
  vm.runInContext(code, c);
  const run = (js) => vm.runInContext(js, c);
  return { run, log, tabStorage, json: (js) => JSON.parse(run(`JSON.stringify(${js}) || 'null'`)), open: (who) => run(`openStore('${who}')`),
           save: () => run('saveStore(); flushStore()'), channel: channels.at(-1) };
}
const settle = () => new Promise(r => setTimeout(r, 40));
const company = (name, ...qs) => JSON.stringify({ name, questions: qs.map(text => ({ text, source: 'S', answers: [] })), ai: { tags: {} } });
const texts = (t, key) => t.json(`store.companies['${key}']?.questions.map(q => q.text)`);
const reset = () => { rows.clear(); disk = {}; channels.length = 0; full = false; };

const tests = {
  async 'kept after the tab closes, and only for that account'() {
    const a = openTab(); await a.open('a@x');
    a.run(`store.companies.zeta = ${company('Zeta', 'Q1')}; store.jd = { created_at: '1', analysis: {}, done: { t: true }, resumeText: 'mine' }`);
    await a.save();
    const guest = openTab(); assert.deepEqual(guest.json('store'), { companies: {} });
    const b = openTab(); await b.open('b@x'); assert.deepEqual(b.json('store'), { companies: {} });
    const again = openTab(); await again.open('a@x');
    assert.deepEqual(texts(again, 'zeta'), ['Q1']);
    assert.equal(again.run('store.jd.resumeText'), 'mine'); assert.equal(again.run('store.jd.done.t'), true);
  },
  async 'sign-in ran out: hidden, not erased'() {
    const a = openTab(); await a.open('a@x'); a.run(`store.companies.zeta = ${company('Zeta', 'Q1')}`); await a.save();
    a.run('closeStore()'); assert.deepEqual(a.json('store'), { companies: {} });
    await a.open('a@x'); assert.deepEqual(texts(a, 'zeta'), ['Q1']);
  },
  async 'signing out erases it, and a tab that never heard cannot write it back'() {
    const a = openTab(), b = openTab(), other = openTab();
    await a.open('a@x'); a.run(`store.companies.zeta = ${company('Zeta', 'Q1')}`); await a.save();
    await other.open('b@x'); other.run(`store.companies.kept = ${company('Kept', 'K')}`); await other.save();
    await b.open('a@x'); b.channel.deaf = true;
    await a.run("wipeStore('a@x')");
    b.run(`store.companies.zeta.questions.push({ text: 'late' }); store.companies.fresh = ${company('Fresh', 'F')}`);
    await b.save();
    assert.equal([...rows.keys()].filter(k => k.includes('a@x')).length, 0);
    assert.equal(b.log.rechecks, 1);
    const c = openTab(); await c.open('b@x'); assert.deepEqual(texts(c, 'kept'), ['K']);
  },
  async 'two tabs: both keep their work, even when neither heard the other'() {
    const a = openTab(); await a.open('a@x'); a.run(`store.companies.zeta = ${company('Zeta', 'Q1')}`); await a.save();
    const b = openTab(); await b.open('a@x'); a.channel.deaf = b.channel.deaf = true;
    a.run(`store.companies.zeta.questions.push({ text: 'from a', source: 'S', answers: [] }); store.companies.zeta.ai.tags.x = 1; store.companies.only_a = ${company('A', 'A1')}`);
    b.run(`store.companies.zeta.questions.push({ text: 'from b', source: 'S', answers: [] }); store.companies.zeta.questions[0].answers.push('ans'); store.companies.zeta.ai.tags.y = 2`);
    await a.save(); await b.save();
    const c = openTab(); await c.open('a@x');
    assert.deepEqual(texts(c, 'zeta').sort(), ['Q1', 'from a', 'from b']);
    assert.deepEqual(c.json('store.companies.zeta.ai.tags'), { x: 1, y: 2 });
    assert.deepEqual(c.json("store.companies.zeta.questions.find(q => q.text === 'Q1').answers"), ['ans']);
    assert.deepEqual(texts(c, 'only_a'), ['A1']);
  },
  async 'two tabs: a change shows up in the other tab, in the same object'() {
    const a = openTab(), b = openTab(); await a.open('a@x'); await b.open('a@x');
    a.run(`store.companies.zeta = ${company('Zeta', 'Q1')}`); await a.save(); await settle();
    assert.deepEqual(texts(b, 'zeta'), ['Q1']); assert.deepEqual(b.log.changed, ['c:zeta']);
    b.run('held = store.companies.zeta');
    a.run("store.companies.zeta.questions.push({ text: 'Q2', source: 'S' })"); await a.save(); await settle();
    assert.equal(b.run('held.questions.length'), 2);
  },
  async 'deleted in one tab: a stale tab with new edits does not bring it back'() {
    const a = openTab(); await a.open('a@x'); a.run(`store.companies.zeta = ${company('Zeta', 'Q1')}`); await a.save();
    const b = openTab(); await b.open('a@x'); b.channel.deaf = true;
    a.run('delete store.companies.zeta'); await a.save();
    b.run("store.companies.zeta.questions.push({ text: 'stale' })"); await b.save();
    assert.equal(b.json('store.companies.zeta'), null);
    const c = openTab(); await c.open('a@x'); assert.deepEqual(c.json('store'), { companies: {} });
  },
  async 'unticking and removing survive a merge; two different JDs are never mixed'() {
    const a = openTab(); await a.open('a@x'); a.run("store.jd = { created_at: '1', analysis: { t: 'old' }, done: { x: true, y: true } }"); await a.save();
    const b = openTab(); await b.open('a@x'); a.channel.deaf = b.channel.deaf = true;
    a.run('delete store.jd.done.x'); b.run('store.jd.done.z = true'); await a.save(); await b.save();
    assert.deepEqual(b.json('store.jd.done'), { y: true, z: true });
    a.run("store.jd = { created_at: '2', analysis: { t: 'new' }, done: {} }"); await a.save();
    b.run('store.jd.done.w = true'); await b.save();
    assert.deepEqual(b.json('store.jd'), { created_at: '2', analysis: { t: 'new' }, done: {} });
  },
  async 'storage full: said once, screen data stays, saved again once there is room'() {
    const a = openTab(); await a.open('a@x'); full = true;
    a.run(`store.companies.zeta = ${company('Zeta', 'Q1')}`); await a.save(); await a.save();
    assert.equal(a.log.problems, 1); assert.deepEqual(texts(a, 'zeta'), ['Q1']);
    full = false; await a.save();
    const b = openTab(); await b.open('a@x'); assert.deepEqual(texts(b, 'zeta'), ['Q1']);
    full = true; a.run("store.companies.zeta.name = 'Z'"); await a.save(); assert.equal(a.log.problems, 2);
  },
  async 'data from an older version, or a guest JD, moves to the account'() {
    const old = { 'prepify.session.v1': `{"companies":{"zeta":${company('Zeta', 'old')}},"jd":{"created_at":"1","analysis":{}}}` };
    const first = openTab(); await first.open('a@x'); first.run(`store.companies.zeta = ${company('Zeta', 'new')}`); await first.save();
    full = true;
    const t = openTab(old); await t.open('a@x'); assert.ok(old['prepify.session.v1'], 'kept in the tab until it is saved');
    full = false;
    const u = openTab(old); await u.open('a@x');
    assert.deepEqual(texts(u, 'zeta').sort(), ['new', 'old']); assert.equal(old['prepify.session.v1'], undefined);
    const again = openTab(); await again.open('a@x'); assert.equal(again.json('store.jd.created_at'), '1');
  },
  async 'closed before the save finished: kept, once, unless signed out or deleted elsewhere'() {
    const a = openTab(); await a.open('a@x'); a.run(`store.companies.zeta = ${company('Zeta', 'Q1')}`); await a.save();
    a.channel.deaf = true; a.run("store.companies.zeta.questions.push({ text: 'last word' }); keepUnsaved()");
    const other = openTab(); await other.open('b@x'); assert.deepEqual(other.json('store'), { companies: {} });
    const b = openTab(); await b.open('a@x'); assert.deepEqual(texts(b, 'zeta'), ['Q1', 'last word']); assert.deepEqual(disk, {});
    const c = openTab(); await c.open('a@x'); assert.deepEqual(texts(c, 'zeta'), ['Q1', 'last word']);
    c.channel.deaf = true; c.run("store.companies.zeta.name = 'late'; keepUnsaved()");
    b.run('delete store.companies.zeta'); await b.save();
    const d = openTab(); await d.open('a@x'); assert.equal(d.json('store.companies.zeta'), null);
    d.run(`store.companies.x = ${company('X', 'X')}; keepUnsaved()`); await d.run("wipeStore('a@x')"); assert.deepEqual(disk, {});
  },
  async 'a guest stays in the tab'() {
    const g = openTab(); g.run("store.jd = { created_at: '1', analysis: {} }; saveStore()");
    assert.equal(rows.size, 0); assert.ok(g.tabStorage['prepify.session.v1']);
  }
};
(async () => {
  for (const [name, fn] of Object.entries(tests)) {
    reset();
    try { await fn(); console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n' + e.stack); process.exitCode = 1; }
  }
  process.exit();
})();
"""


@pytest.mark.skipif(not shutil.which('node'), reason='needs Node to run the browser code')
def test_saved_prep():
    r = subprocess.run(['node', '-'], input=JS, capture_output=True, text=True, encoding='utf-8', cwd=os.path.join(ROOT, 'src'), timeout=60)
    assert r.returncode == 0 and r.stdout.count('ok   ') == 11, r.stdout + r.stderr
