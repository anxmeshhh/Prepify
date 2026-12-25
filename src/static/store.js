/* Prepify: saved prep.
   Everything a signed-in person pulls, writes or ticks is kept in this browser, on their own PC, until they
   delete it or sign out. Nothing here goes to a server.
     - Kept in IndexedDB, one record per company plus one for the job description, under the account's email:
       localStorage holds about 5 MB for everything, and a few well-covered companies can pass that.
     - The page reads `store` in memory; saveStore() writes what changed shortly afterwards.
     - Two tabs: each save reads the saved record first and merges (merge3), then tells the other tabs. A record
       deleted elsewhere stays deleted.
     - Signing out erases the account's records and changes the "wiped" mark, so a tab that missed the news
       can't write its old copy back.
   Guests (and data from older versions) use this tab's sessionStorage; signing in moves it to the account.
   search.js supplies normalizeStore, onStoreChanged, onSaveProblem and recheckAccount. */

const STORE_KEY = 'prepify.session.v1';
const WIPED = 'wiped';
const SAVE_DELAY_MS = 300;

let store = loadTabStore();
const saved = {
  owner: null,              // whose saved prep is open; null for a guest
  last: null,               // whose was open before the sign-in ran out
  db: null, mark: 0,
  base: new Map(),          // record id -> its JSON when this tab and the saved copy last agreed
  at: new Map(),            // record id -> when it was last changed
  keptKey: '', timer: null, queue: Promise.resolve(), problem: false,
  channel: new BroadcastChannel('prepify')
};

function loadTabStore() {
  try {
    const s = JSON.parse(sessionStorage.getItem(STORE_KEY));
    return s && s.companies ? s : { companies: {} };
  } catch (e) { return { companies: {} }; }
}
const clearTabStore = () => { try { sessionStorage.removeItem(STORE_KEY); } catch (e) { /* storage blocked */ } };

// ---------- records: 'jd', or 'c:' + the company's key ----------
const recordIds = (s) => [...Object.keys(s.companies).map(k => 'c:' + k), ...(s.jd ? ['jd'] : [])];
const getRecord = (s, id) => id === 'jd' ? s.jd : Object.hasOwn(s.companies, id.slice(2)) ? s.companies[id.slice(2)] : undefined;
const recordJson = (id) => { const x = getRecord(store, id); return x ? JSON.stringify(x) : null; };
function setRecord(id, text) {
  const next = text && JSON.parse(text);
  const now = getRecord(store, id);
  // Same object, new contents: code waiting for an AI reply still holds it. A replaced JD is a new object.
  if (next && now && (id !== 'jd' || now.created_at === next.created_at)) {
    Object.keys(now).forEach(k => delete now[k]);
    Object.assign(now, next);
  } else if (id === 'jd') {
    if (next) store.jd = next; else delete store.jd;
  } else if (next) store.companies[id.slice(2)] = next;
  else delete store.companies[id.slice(2)];
}

// ---------- merging two tabs' changes ----------
const itemId = (x) => !x || typeof x !== 'object' ? String(x)
  : x._k ? `${x.source}|${x._k}` : x.text ? `${x.source || ''}|${x.text}` : x.q || x.url || JSON.stringify(x);
// when a whole piece was made (a brief, feedback, a JD): two different ones are never mixed, the newer wins
const madeAt = (x) => x.at || (x.analysis && x.created_at);

// base: what both tabs started from. A change or removal made on one side only is kept.
function merge3(base, mine, theirs) {
  const [b, m, t] = [base, mine, theirs].map(x => JSON.stringify(x));
  if (m === t || t === b) return mine;
  if (m === b) return theirs;
  if (Array.isArray(mine) && Array.isArray(theirs)) {
    const [was, here, there] = [base || [], mine, theirs].map(list => new Map(list.map(x => [itemId(x), x])));
    return [...new Set([...here.keys(), ...there.keys()])]
      .map(k => merge3(was.get(k), here.get(k), there.get(k))).filter(x => x !== undefined);
  }
  if (mine && theirs && typeof mine === 'object' && typeof theirs === 'object') {
    if (madeAt(mine) && madeAt(theirs) && madeAt(mine) !== madeAt(theirs)) return madeAt(mine) > madeAt(theirs) ? mine : theirs;
    const out = {};
    new Set([...Object.keys(mine), ...Object.keys(theirs)]).forEach(k => {
      const v = merge3((base || {})[k], mine[k], theirs[k]);
      if (v !== undefined) out[k] = v;
    });
    return out;
  }
  return mine === undefined ? theirs : mine;
}

// The same for whole records (JSON text, null = not there).
function mergeRecord(base, mine, theirs) {
  if (mine === base) return theirs;
  if (theirs === base) return mine;
  if (base !== null && (mine === null || theirs === null)) return null;      // deleted in either tab: stays deleted
  if (mine === null || theirs === null) return mine ?? theirs;
  return JSON.stringify(merge3(base === null ? undefined : JSON.parse(base), JSON.parse(mine), JSON.parse(theirs)));
}

// ---------- the database ----------
function openDb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('prepify', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('records');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function inDb(mode, work) {
  try {
    saved.db = saved.db || await openDb();
    return await new Promise((resolve, reject) => {
      const t = saved.db.transaction('records', mode);
      const out = {};
      t.oncomplete = () => resolve(out);
      t.onabort = () => reject(t.error || new Error('The browser refused to save.'));
      work(t.objectStore('records'), out);
    });
  } catch (e) {
    if (e && e.name === 'InvalidStateError') saved.db = null;                // connection closed: open it again next time
    throw e;
  }
}
const ownRecords = (owner) => IDBKeyRange.bound([owner], [owner, []]);

// ---------- saving ----------
function saveStore() {
  if (!saved.owner) {
    try { sessionStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { onSaveProblem(); }
    return;
  }
  saved.timer = saved.timer || setTimeout(flushStore, SAVE_DELAY_MS);
}

// Writes now whatever changed, and re-reads `ids` (records another tab says it changed).
function flushStore(ids = []) {
  clearTimeout(saved.timer);
  saved.timer = null;
  saved.queue = saved.queue.then(() => syncRecords(ids)).catch(e => console.error('Prepify: saving failed', e));
  return saved.queue;
}

const unsavedIds = () => [...new Set([...recordIds(store), ...saved.base.keys()])]
  .filter(id => recordJson(id) !== (saved.base.get(id) ?? null));

async function syncRecords(ids) {
  const owner = saved.owner;
  if (!owner) return;
  const todo = new Set([...ids, ...unsavedIds()]);
  const wrote = [];
  const changed = [];
  let problem = null;
  for (const id of todo) {
    try {
      const r = await syncRecord(owner, id);
      if (saved.owner !== owner) return;                    // signed out meanwhile
      if (r.wiped) { recheckAccount(); return; }
      if (r.text === null) { saved.base.delete(id); saved.at.delete(id); }
      else { saved.base.set(id, r.text); saved.at.set(id, r.at); }
      if (r.wrote) wrote.push(id);
      if (r.changed) changed.push(id);
    } catch (e) { problem = e; }
  }
  if (saved.owner !== owner) return;
  if (wrote.length) saved.channel.postMessage({ type: 'records', owner, ids: wrote });
  if (problem && !saved.problem) onSaveProblem(problem);     // said once, until saving works again
  if (todo.size) saved.problem = !!problem;
  if (!problem) dropKept([saved.keptKey]);
  if (changed.length) onStoreChanged(changed);
}

// One record, read, merged and written in one transaction, so no other tab can write in between.
function syncRecord(owner, id) {
  return inDb('readwrite', (s, out) => {
    s.get(WIPED).onsuccess = (e) => {
      if (saved.owner !== owner) return;
      if ((e.target.result || 0) !== saved.mark) { out.wiped = true; return; }
      s.get([owner, id]).onsuccess = (e2) => {
        if (saved.owner !== owner) return;
        const row = e2.target.result;
        const theirs = row ? row.json : null;
        const mine = recordJson(id);
        out.text = mergeRecord(saved.base.get(id) ?? null, mine, theirs);
        out.wrote = out.text !== theirs;
        out.changed = out.text !== mine;
        out.at = out.wrote ? Date.now() : row && row.at;
        if (out.changed) setRecord(id, out.text);
        if (!out.wrote) return;
        if (out.text === null) s.delete([owner, id]);
        else s.put({ id, json: out.text, at: out.at }, [owner, id]);
      };
    };
  });
}

// ---------- the last moment before a reload or close ----------
// The database can't finish a save while the page is going away, so changes not saved yet are put in
// localStorage, which writes at once. openStore merges them in, saves them and removes them.
const KEPT = 'prepify.unsaved.';
const keptKeys = (owner) => { try { return Object.keys(localStorage).filter(k => k.startsWith(KEPT + owner + '.')); } catch (e) { return []; } };
const dropKept = (keys) => { try { keys.forEach(k => localStorage.removeItem(k)); } catch (e) { /* storage blocked */ } };
function keepUnsaved() {
  const records = saved.owner ? unsavedIds().map(id => [id, saved.base.get(id) ?? null, recordJson(id)]) : [];
  if (!records.length) return;
  try { localStorage.setItem(saved.keptKey, JSON.stringify({ mark: saved.mark, records })); } catch (e) { /* too big or blocked */ }
}
function takeKept(owner) {
  const keys = keptKeys(owner);
  keys.forEach(k => {
    let kept;
    try { kept = JSON.parse(localStorage.getItem(k)); } catch (e) { return; }
    if (kept.mark !== saved.mark) return;                    // from before a sign-out: only remove it
    kept.records.forEach(([id, base, mine]) => setRecord(id, mergeRecord(base, mine, recordJson(id))));
  });
  return keys;
}

// ---------- opening and closing an account's saved prep ----------
async function openStore(owner) {
  let rows = [];
  let problem = null;
  try {
    const r = await inDb('readonly', (s, out) => {
      s.get(WIPED).onsuccess = (e) => { out.mark = e.target.result || 0; };
      s.getAll(ownRecords(owner)).onsuccess = (e) => { out.rows = e.target.result; };
    });
    rows = r.rows;
    saved.mark = r.mark;
  } catch (e) { problem = e; }
  const tab = store;                                         // a guest's JD, or data from an older version
  closeStore();
  store = { companies: {} };
  saved.owner = saved.last = owner;
  saved.keptKey = KEPT + owner + '.' + Math.random().toString(36).slice(2);          // this tab's own
  rows.forEach(r => { saved.base.set(r.id, r.json); saved.at.set(r.id, r.at); setRecord(r.id, r.json); });
  const kept = problem ? [] : takeKept(owner);
  recordIds(tab).forEach(id => setRecord(id, mergeRecord(null, JSON.stringify(getRecord(tab, id)), saved.base.get(id) ?? null)));
  try { normalizeStore(); } catch (e) { console.error('Prepify: tidying saved prep failed', e); }      // never blocks opening it
  if (problem) { saved.problem = true; onSaveProblem(problem); return; }
  await flushStore();
  if (saved.owner !== owner || saved.problem) return;        // not saved: this tab's own copy stays where it was
  clearTabStore();
  dropKept(kept);
  // ask the browser not to clear this by itself when the disk gets full
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}

// Forget the open account in this tab; what's saved stays saved.
function closeStore() {
  clearTimeout(saved.timer);
  Object.assign(saved, { owner: null, timer: null, problem: false });
  saved.base.clear();
  saved.at.clear();
  store = loadTabStore();                                    // a guest's own, usually empty
}

// Signing out: erase the account's saved prep from this browser.
async function wipeStore(owner) {
  clearTabStore();
  closeStore();
  if (!owner) return;
  dropKept(keptKeys(owner));
  await saved.queue;
  await inDb('readwrite', (s) => {
    s.delete(ownRecords(owner));
    s.put(Date.now() + Math.random(), WIPED);
  });
}

saved.channel.onmessage = async (e) => {
  const m = e.data || {};
  if (m.type === 'records' && m.owner === saved.owner) flushStore(m.ids);
  if (m.type === 'account' && m.owner !== saved.owner) {     // someone signed in or out in another tab
    if (m.owner) await flushStore();
    recheckAccount();
  }
};
