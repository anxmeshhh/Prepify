// Prepify Capture — background service worker.
// Nothing is sent to any server of ours: captured experiences, questions, answers and discussions
// are handed straight to the open Prepify tab, which saves them in that browser only.
//
// Research jobs, started from a signed-in Prepify page:
//  * Tab sources (Glassdoor, AmbitionBox, Indeed, GeeksforGeeks): the company's pages open in a
//    background tab of the user's own signed-in browser, content.js reads them, the tab closes.
//    Limits: at most MAX_HOPS navigations plus MAX_ARTICLES article pages per site, no pagination.
//  * Reddit: old.reddit.com search, then up to MAX_ARTICLES threads with their top comments.
// Speed: a search page's articles are read in parallel background tabs (at most MAX_OPEN_ARTICLES at
// once across all sites), and Prepify's own background tabs skip images, video and fonts (text is all
// that's read). Tabs the user sees, such as a sign-in page, load normally.
const MAX_HOPS = 3;
const MAX_ARTICLES = 4;
const MAX_OPEN_ARTICLES = 8;
const JOB_TIMEOUT_MS = 60000;
const ARTICLE_TIMEOUT_MS = 25000;
const APP_URLS = ['http://localhost:5000/*', 'http://127.0.0.1:5000/*'];

const START_URL = {
  Glassdoor: (c) => `https://www.glassdoor.co.in/Search/results.htm?keyword=${encodeURIComponent(c)}`,
  AmbitionBox: (c) => `https://www.ambitionbox.com/search?q=${encodeURIComponent(c)}`,
  Indeed: (c) => `https://in.indeed.com/companies/search?q=${encodeURIComponent(c)}`,
  GeeksforGeeks: (c) => `https://www.geeksforgeeks.org/search/?gq=${encodeURIComponent(c + ' interview experience')}`,
  // old.reddit.com is plain HTML: search, then read the top threads like articles
  Reddit: (c) => `https://old.reddit.com/search?q=${encodeURIComponent(c + ' interview')}&sort=relevance&t=all`,
  LeetCode: (c) => `https://leetcode.com/discuss/interview-experience?currentPage=1&orderBy=most_relevant&query=${encodeURIComponent(c)}`,
  // PrepInsta's search sends you to a 404; its company pages live at /<company>/ (e.g. /goldman-sachs/).
  // When the full name has no page, content.js tries the first word (/hcl/ for HCL Technologies).
  PrepInsta: (c) => `https://prepinsta.com/${c.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}/`,
  Code360: (c) => `https://www.naukri.com/code360/interview-experiences/${c.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
};
const API_SOURCES = {};
// Only the site's own pages are ever opened: links come from pages anyone can post on (a Reddit post can
// link anywhere), so an address on another host is never followed.
const SITE_HOST = {
  Glassdoor: /(^|\.)glassdoor\.(com|co\.in)$/, AmbitionBox: /(^|\.)ambitionbox\.com$/, Indeed: /(^|\.)indeed\.com$/,
  GeeksforGeeks: /(^|\.)geeksforgeeks\.org$/, Reddit: /^old\.reddit\.com$/, LeetCode: /^leetcode\.com$/,
  PrepInsta: /(^|\.)prepinsta\.com$/, Code360: /^www\.naukri\.com$/
};
function onSite(site, url) {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) && SITE_HOST[site].test(u.hostname);
  } catch (e) { return false; }
}

// jobs live in session storage because the worker can be suspended between page loads
async function getJobs() {
  return (await chrome.storage.session.get('jobs')).jobs || {};
}
async function setJobs(jobs) {
  await chrome.storage.session.set({ jobs });
}
// Read-modify-write of the stored state, one at a time: parallel tabs report at the same moment.
let stateLock = Promise.resolve();
function withState(get, set, fn) {
  const run = stateLock.then(async () => {
    const state = await get();
    const out = await fn(state);
    await set(state);
    return out;
  });
  stateLock = run.catch(() => {});
  return run;
}
const withJobs = (fn) => withState(getJobs, setJobs, fn);

// ---------- lighter background tabs: no images, video or fonts in tabs Prepify opened for reading ----------
async function lighten(tabId) {
  try {
    await chrome.declarativeNetRequest.updateSessionRules({
      removeRuleIds: [tabId],
      addRules: [{ id: tabId, priority: 1, action: { type: 'block' },
                   condition: { tabIds: [tabId], resourceTypes: ['image', 'media', 'font'] } }]
    });
  } catch (e) { /* not available: the tab just loads everything */ }
}
function unlighten(tabId) {
  chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [Number(tabId)] }).catch(() => {});
}

// Sends a registered blank tab to its page. The time limit is an alarm, not a timer: Chrome suspends this
// worker after about 30 idle seconds, and a lost timer would leave the tab and its job open for good.
async function loadReadingTab(tabId, url, timeoutMs) {
  await chrome.alarms.create('tab:' + tabId, { when: Date.now() + timeoutMs });
  await lighten(tabId);
  await chrome.tabs.update(tabId, { url });
}

chrome.alarms.onAlarm.addListener(async ({ name }) => {
  if (!name.startsWith('tab:')) return;
  const tabId = Number(name.slice(4));
  const job = (await getJobs())[tabId];
  if (job) await (job.child ? articleDone(tabId, null) : finishJob(tabId, 'timeout'));
});

// A site's background tab: opened blank and registered, then sent to the page, so the page's first
// question ("am I a research tab?") always finds its job.
async function openReadingTab(url, job, timeoutMs) {
  const tab = await chrome.tabs.create({ url: 'about:blank', active: false });
  await withJobs(jobs => { jobs[tab.id] = job; });
  await loadReadingTab(tab.id, url, timeoutMs);
}

// ---------- articles read in parallel: each a child tab of its site's job ----------
// The waiting articles (job.queue) and the open ones (child jobs) both live in the stored jobs, so they
// survive the worker being suspended and a slot can't leak however a tab ends.
async function pumpArticles() {
  for (;;) {
    const next = await withJobs(async jobs => {
      const all = Object.values(jobs);
      if (all.filter(j => j.child).length >= MAX_OPEN_ARTICLES) return null;
      const parentId = Object.keys(jobs).find(id => (jobs[id].queue || []).length);
      if (!parentId) return null;
      const parent = jobs[parentId];
      const url = parent.queue.shift();
      try {
        const tab = await chrome.tabs.create({ url: 'about:blank', active: false });
        jobs[tab.id] = { child: true, parent: Number(parentId), site: parent.site, company: parent.company,
                         uiTabId: parent.uiTabId, run: parent.run, reading: true, located: parent.located, match: parent.match };
        return { tabId: tab.id, url };
      } catch (e) {
        return { failedFor: parentId };
      }
    });
    if (!next) return;
    if (next.failedFor) await articleDone(null, null, next.failedFor);
    else loadReadingTab(next.tabId, next.url, ARTICLE_TIMEOUT_MS).catch(() => articleDone(next.tabId, null));
  }
}

// One article finished (payload), failed or timed out (null). When the site's last one is in, the site is done.
async function articleDone(childId, payload, parentIdIfNoTab = null, wall = null) {
  const r = await withJobs(jobs => {
    let parentId = parentIdIfNoTab;
    if (childId !== null) {
      const c = jobs[childId];
      if (!c) return { gone: true };             // already counted (finished, then timed out)
      delete jobs[childId];
      parentId = c.parent;
    }
    const parent = jobs[parentId];
    if (!parent) return { closed: true };
    parent.acc = parent.acc || emptyPayload(parent);
    if (payload) mergeInto(parent.acc, payload);
    if (wall && !parent.wall) parent.wall = wall;
    parent.read += 1;
    parent.pending -= 1;
    return { parentId, job: JSON.parse(JSON.stringify(parent)) };
  });
  if (r && r.gone) return;
  if (childId !== null) {
    unlighten(childId);
    chrome.tabs.remove(Number(childId)).catch(() => {});
    pumpArticles();
  }
  if (!r || r.closed) return;
  const { parentId, job } = r;
  if (job.pending > 0) {
    notifyUi(job, 'working', { step: `read ${job.read} of ${job.total} ${job.site === 'Reddit' ? 'threads' : 'articles'}` });
  } else if (hasContent(job.acc)) {
    finishJob(parentId, 'done', { payload: job.acc });
  } else {
    finishJob(parentId, job.wall || 'empty');    // nothing read: a sign-in or check stopped the articles
  }
}

function notifyUi(job, status, extra = {}) {
  chrome.tabs.sendMessage(job.uiTabId, {
    type: 'research:update', run: job.run, site: job.site, company: job.company, status, ...extra
  }).catch(() => {});
}

const emptyPayload = (job) => ({ source: job.site, url: '', company_name: job.company, questions: [], reviews: [], experiences: [] });
function mergeInto(acc, p) {
  acc.questions.push(...(p.questions || []));
  acc.reviews.push(...(p.reviews || []));
  acc.experiences.push(...(p.experiences || []));
  if (!acc.url) acc.url = p.url;
}
const hasContent = (p) => p && (p.questions.length || p.reviews.length || p.experiences.length);

async function finishJob(tabId, status, extra = {}) {
  const r = await withJobs(jobs => {
    const job = jobs[tabId];
    if (!job) return null;
    delete jobs[tabId];
    // its article tabs still open (the site timed out): close them
    const children = Object.keys(jobs).filter(id => jobs[id].parent === Number(tabId));
    children.forEach(id => delete jobs[id]);
    return { job, children };
  });
  if (!r) return;
  const { job, children } = r;
  children.forEach(id => { unlighten(id); chrome.tabs.remove(Number(id)).catch(() => {}); });
  if (children.length) pumpArticles();
  unlighten(tabId);
  // articles already read count even if a later one failed
  if (status !== 'done' && hasContent(job.acc)) { status = 'done'; extra = { ...extra, payload: job.acc }; }
  // A sign-in wall or "verify you're human" check needs the user: keep that tab, put it just to the
  // left of the Prepify tab, and watch it so Prepify can retry once the wall is gone.
  if (status === 'login' || status === 'blocked') {
    await placeBesideApp(Number(tabId), job.uiTabId);
    await rememberLoginTab(Number(tabId), job, status);
    notifyUi(job, status, extra);
    return;
  }
  notifyUi(job, status, extra);
  chrome.tabs.remove(Number(tabId)).catch(() => {});
}

// ---------- sign-in tabs: the user signs in there, we notice when they're done ----------
async function getLoginTabs() {
  return (await chrome.storage.session.get('loginTabs')).loginTabs || {};
}
async function setLoginTabs(t) {
  await chrome.storage.session.set({ loginTabs: t });
}
const withLogins = (fn) => withState(getLoginTabs, setLoginTabs, fn);
// Forgets a sign-in tab and returns what it was for (null: it wasn't one).
const forgetLoginTab = (tabId) => withLogins(t => { const info = t[tabId] || null; delete t[tabId]; return info; });
async function rememberLoginTab(tabId, job, reason) {
  await withLogins(t => { t[tabId] = { site: job.site, company: job.company, uiTabId: job.uiTabId, run: job.run, reason }; });
}
async function placeBesideApp(tabId, uiTabId) {
  try {
    const ui = await chrome.tabs.get(uiTabId);
    const tab = await chrome.tabs.get(tabId);
    if (tab.windowId !== ui.windowId) await chrome.tabs.move(tabId, { windowId: ui.windowId, index: ui.index });
    else await chrome.tabs.move(tabId, { index: Math.max(0, tab.index < ui.index ? ui.index - 1 : ui.index) });
  } catch (e) { /* tab or window gone */ }
}
async function focusTab(tabId) {
  const tab = await chrome.tabs.update(tabId, { active: true });
  if (tab && tab.windowId !== undefined) await chrome.windows.update(tab.windowId, { focused: true });
}

// Prepify asked to show the sign-in page for a site: reuse the waiting tab or open a new one.
async function openLogin(site, company, uiTabId, run) {
  const t = await getLoginTabs();
  const found = Object.entries(t).find(([, v]) => v.site === site && v.uiTabId === uiTabId && v.run === run);
  if (found) {
    try { await focusTab(Number(found[0])); return; } catch (e) { await forgetLoginTab(found[0]); }
  }
  if (!START_URL[site]) return;
  const tab = await chrome.tabs.create({ url: START_URL[site](company), active: true });
  await placeBesideApp(tab.id, uiTabId);
  await rememberLoginTab(tab.id, { site, company, uiTabId, run }, 'login');
}

async function loginCleared(tabId) {
  const info = await forgetLoginTab(tabId);
  if (!info) return;
  chrome.tabs.sendMessage(info.uiTabId, { type: 'research:update', run: info.run, site: info.site, company: info.company, status: 'login-cleared' }).catch(() => {});
  try { await focusTab(info.uiTabId); } catch (e) { /* Prepify tab closed */ }
  chrome.tabs.remove(tabId).catch(() => {});
}

// run: the Prepify page's mark for who is signed in there; every update about the job carries it back.
async function startResearch(company, sites, uiTabId, urls = {}, match = {}, run = undefined) {
  // another person signed in on that page since: stop what the last one was still pulling
  for (const [id, j] of Object.entries(await getJobs())) {
    if (!j.child && j.uiTabId === uiTabId && j.run !== run) await finishJob(id, 'cancelled');
  }
  const running = Object.values(await getJobs())
    .filter(j => !j.child && j.uiTabId === uiTabId && (j.company || '').toLowerCase() === (company || '').toLowerCase())
    .map(j => j.site);
  for (const site of sites) {
    if (running.includes(site)) continue;        // already being pulled for this tab: never two jobs for one site
    if (API_SOURCES[site]) { runApiSource(site, company, uiTabId, run); continue; }
    if (!START_URL[site]) continue;
    // Prepify may already know the company's page on this site (from the site's own index)
    const located = urls && onSite(site, urls[site]) ? urls[site] : null;
    const job = { site, company, uiTabId, run, hops: 0, read: 0, pending: 0, total: 0, acc: null, started: Date.now(),
                  located: !!located, match: Array.isArray(match && match[site]) ? match[site].slice(0, 4) : [] };
    notifyUi(job, 'working');
    // all sites start together; none waits for another
    openReadingTab(located || START_URL[site](company), job, JOB_TIMEOUT_MS)
      .catch(e => notifyUi(job, 'error', { detail: String(e.message || e) }));
  }
}

async function runApiSource(site, company, uiTabId, run) {
  const job = { site, company, uiTabId, run };
  notifyUi(job, 'working', { step: 'searching ' + site });
  try {
    const payload = await API_SOURCES[site](company, (step) => notifyUi(job, 'working', { step }));
    notifyUi(job, hasContent(payload) ? 'done' : 'empty', { payload });
  } catch (e) {
    notifyUi(job, 'error', { detail: String(e.message || e) });
  }
}

// Hands a manual capture to every open Prepify tab. Each answers whether it kept it (bridge.js); one yes is enough.
async function sendToApp(payload) {
  const tabs = await chrome.tabs.query({ url: APP_URLS });
  if (!tabs.length) return { ok: false, error: 'Open Prepify (localhost:5000) in a tab first' };
  const answers = await Promise.all(tabs.map(t => chrome.tabs.sendMessage(t.id, { type: 'capture', payload }).catch(() => null)));
  return answers.find(a => a && a.ok) || answers.find(a => a && a.error) || { ok: false, error: 'Reload your Prepify tab, then try again' };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const tabId = sender.tab && sender.tab.id;

  if (msg.type === 'capture') {               // "Save to Prepify" button on a page
    sendToApp(msg.payload).then(sendResponse);
    return true;
  }

  if (msg.type === 'research:start') {
    startResearch(msg.company, msg.sites || [...Object.keys(START_URL), ...Object.keys(API_SOURCES)], tabId, msg.urls, msg.match, msg.run);
    return false;
  }

  if (msg.type === 'login:open') {               // from Prepify: show me the sign-in page
    openLogin(msg.site, msg.company, tabId, msg.run);
    return false;
  }

  if (msg.type === 'login:whoami') {              // from a site tab: am I a sign-in tab?
    getLoginTabs().then(t => sendResponse(t[tabId] || null));
    return true;
  }

  if (msg.type === 'login:cleared') {             // from a sign-in tab: the wall is gone
    loginCleared(tabId);
    return false;
  }

  if (msg.type === 'research:whoami') {
    getJobs().then(jobs => sendResponse(jobs[tabId] || null));
    return true;
  }

  if (msg.type === 'research:navigate') {
    withJobs(jobs => {
      const job = jobs[tabId];
      if (!job || job.child) return null;
      if (job.hops >= MAX_HOPS || !onSite(job.site, msg.url)) return 'limit';
      job.hops += 1;
      return { ...job };
    }).then(async job => {
      if (job === 'limit') { await finishJob(tabId, 'not-found'); return sendResponse(false); }
      if (!job) return sendResponse(false);
      notifyUi(job, 'working', { step: msg.step || 'opening page' });
      chrome.tabs.update(tabId, { url: msg.url });
      sendResponse(true);
    });
    return true;
  }

  // a search page found several articles: read them all at once, each in its own background tab
  if (msg.type === 'research:queue') {
    let urls = [];
    withJobs(jobs => {
      const job = jobs[tabId];
      if (!job || job.child) return null;
      urls = [...new Set(msg.urls || [])].filter(u => onSite(job.site, u)).slice(0, MAX_ARTICLES);
      job.acc = job.acc || emptyPayload(job);
      job.pending = urls.length;
      job.total = urls.length;
      job.read = 0;
      job.queue = urls;
      return { ...job };
    }).then(job => {
      if (!job) return;
      if (!urls.length) return finishJob(tabId, 'not-found');
      notifyUi(job, 'working', { step: `reading ${urls.length} ${job.site === 'Reddit' ? 'threads' : 'articles'}` });
      pumpArticles();
    });
    return false;
  }

  // an article read (in its own tab), or a site's page that is itself the article
  if (msg.type === 'research:partial') {
    getJobs().then(jobs => {
      const job = jobs[tabId];
      if (!job) return;
      if (job.child) return articleDone(tabId, msg.payload || null);
      const payload = { ...emptyPayload(job), ...(msg.payload || {}) };
      finishJob(tabId, hasContent(payload) ? 'done' : 'empty', { payload });
    });
    return false;
  }

  if (msg.type === 'research:result') {       // payload travels to the Prepify tab with the status
    getJobs().then(jobs => {
      const job = jobs[tabId];
      if (job && job.child) {                   // an article hit a wall or had nothing: the others still count
        const wall = msg.status === 'login' || msg.status === 'blocked' ? msg.status : null;
        return articleDone(tabId, msg.status === 'done' ? msg.payload : null, null, wall);
      }
      finishJob(tabId, msg.status, { url: msg.url, payload: msg.payload, detail: msg.detail, outline: msg.outline });
    });
    return false;
  }
});

// a research tab the user closes counts as cancelled; a closed sign-in tab is reported too
chrome.tabs.onRemoved.addListener(async (tabId) => {
  const info = await forgetLoginTab(tabId);
  if (info) {
    chrome.tabs.sendMessage(info.uiTabId, { type: 'research:update', run: info.run, site: info.site, company: info.company, status: 'login-closed' }).catch(() => {});
  }
  const job = (await getJobs())[tabId];
  if (!job) return;
  if (job.child) return articleDone(tabId, null);     // an article tab closed: the rest of the site carries on
  return finishJob(tabId, 'cancelled');
});

// ---------- right-click: save selected text as a question ----------
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'save-selection',
    title: 'Save selection to Prepify as a question',
    contexts: ['selection']
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'save-selection' || !info.selectionText) return;
  const host = new URL(info.pageUrl).hostname;      // tab.url is hidden without the "tabs" permission
  const source = host.includes('ambitionbox') ? 'AmbitionBox' : host.includes('glassdoor') ? 'Glassdoor'
    : host.includes('indeed') ? 'Indeed' : host.includes('geeksforgeeks') ? 'GeeksforGeeks'
    : host.includes('reddit') ? 'Reddit' : host.includes('leetcode') ? 'LeetCode'
    : host.includes('prepinsta') ? 'PrepInsta' : host.includes('naukri') ? 'Code360' : host;
  const r = await sendToApp({ source, url: info.pageUrl, questions: [{ text: info.selectionText.trim() }] });
  const msg = r.ok ? 'Saved to Prepify' : 'Prepify: ' + r.error;
  chrome.tabs.sendMessage(tab.id, { type: 'toast', text: msg }).catch(() => {});
});
