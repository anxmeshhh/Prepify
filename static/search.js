// Prepify search page.
// Everything pulled is kept in this browser, on the person's own PC, until they delete it or sign out (store.js).
// Guests get links only; signing in (Google) unlocks pulling sources into Prepify.
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

function esc(t) {
  // quotes too: scraped text also goes into attributes (title, data-q...), where a bare " would end the value
  return String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
// A link from a scraped page or typed in: only web addresses, never javascript: and the like.
const safeUrl = (u) => /^https?:\/\//i.test(u || '') ? esc(u) : '#';

function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
async function getJson(url, opts = {}) {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', ...opts });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.body = body;
    if (res.status === 401 && !url.startsWith('/api/auth/')) signInEnded();
    throw err;
  }
  return body;
}

// ---------- sources ----------
// linkOnly: Prepify never reads that site automatically (LinkedIn bans automated access); it only links.
const SITES = {
  Official: {
    mark: 'Of', color: 'var(--accent)', host: 'Careers page', server: true,
    url: (n) => OFFICIAL_LINKS[n.toLowerCase()] || null
  },
  Glassdoor: {
    mark: 'G', color: 'var(--good)', host: 'glassdoor.co.in',
    url: (n) => `https://www.glassdoor.co.in/Search/results.htm?keyword=${encodeURIComponent(n)}`
  },
  AmbitionBox: {
    mark: 'A', color: 'var(--link)', host: 'ambitionbox.com',
    url: (n) => `https://www.ambitionbox.com/search?q=${encodeURIComponent(n)}`
  },
  Indeed: {
    mark: 'I', color: 'var(--purple)', host: 'in.indeed.com',
    url: (n) => `https://in.indeed.com/companies/search?q=${encodeURIComponent(n)}`
  },
  GeeksforGeeks: {
    mark: 'Gf', color: '#2f8d46', host: 'geeksforgeeks.org',
    url: (n) => `https://www.geeksforgeeks.org/search/?gq=${encodeURIComponent(n + ' interview experience')}`
  },
  Reddit: {
    mark: 'R', color: 'var(--error)', host: 'reddit.com',
    url: (n) => `https://www.reddit.com/search/?q=${encodeURIComponent(n + ' interview')}`
  },
  Code360: {
    mark: 'C3', color: '#f0883e', host: 'naukri.com/code360',
    url: (n) => `https://www.naukri.com/code360/interview-experiences/${n.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
  },
  PrepInsta: {
    mark: 'P', color: '#6c8cff', host: 'prepinsta.com',
    url: (n) => `https://prepinsta.com/${n.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ')[0]}/`
  },
  LeetCode: {
    mark: 'LC', color: '#ffa116', host: 'leetcode.com/discuss',
    url: (n) => `https://leetcode.com/discuss/interview-experience?currentPage=1&orderBy=most_relevant&query=${encodeURIComponent(n)}`
  },
  LinkedIn: {
    mark: 'in', color: '#4a90d9', host: 'linkedin.com', linkOnly: true,
    url: (n) => `https://www.linkedin.com/search/results/content/?keywords=${encodeURIComponent(n + ' interview experience')}`
  }
};
const PULLABLE = Object.keys(SITES).filter(k => !SITES[k].linkOnly);
const OFFICIAL_LINKS = {};          // company (lower case) -> careers link the user added (until reload)
const GOOGLE = {
  mark: 'g', color: 'var(--purple)', host: 'google.com',
  url: (n) => `https://www.google.com/search?q=${encodeURIComponent(n + ' interview questions experience')}`
};
const siteInfo = (name) => SITES[name] || { mark: (name || '?')[0].toUpperCase(), color: 'var(--purple)', host: '', url: null };

// ---------- cleaning what the sites give us ----------
// Glassdoor glues its button text and labels onto questions:
// "Why join us?Answer questionQuestion 2Tell me about..." -> ["Why join us?", "Tell me about..."]
function splitGlued(text) {
  return String(text || '')
    .split(/\s*answer question\s*|(?=\bquestion\s*\d+)/i)
    .map(t => t
      .replace(/^\s*(question|q)\s*\d+\s*[:.)\-]?\s*/i, '')
      .replace(/\s*(answer question|\d+\s+answers?|answer)\s*$/i, '')
      .trim())
    .filter(t => t.length > 3);
}

// "Interview" or "Question 1" picked up as a title means the real role wasn't found.
const cleanRole = (r) => (/^(interview|question\s*\d+|q\s*\d+)$/i.test((r || '').trim()) ? '' : (r || '').trim());

function cleanQuestions(list) {
  const out = [];
  (list || []).forEach(q => {
    const parts = splitGlued(q.text);
    parts.forEach((text, i) => out.push({ ...q, text, answers: i === 0 ? [...(q.answers || [])] : [] }));
  });
  return out;
}

// ---------- presenting messy site text cleanly ----------
// Lines that are only site chrome, never content.
const CHROME_LINE = /^(read more|show more|see more|show less|view more|helpful|not helpful|report|share|reply|upvote|downvote|answer question|add an answer|write an answer|view all answers?|\d+\s+answers?|helpful\s*\(\d+\)|\d+\s+(people\s+)?found (this|it) helpful|was this helpful\??|\.\.\.)$/i;

function tidyText(t) {
  return String(t || '')
    .replace(/\r/g, '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[ \t\u00A0]+/g, ' ')
    .split('\n').map(l => l.trim()).filter(l => l && !CHROME_LINE.test(l)).join('\n')
    .replace(/(\s*(answer question|read more|show more|helpful|report))+\s*$/i, '')
    .trim();
}

// Turns raw text into paragraphs and lists: real line breaks, "1. a 2. b" runs, "- a - b" bullets,
// "Round 1: ... Round 2: ..." steps, and over-long paragraphs split by sentence.
function textBlocks(raw) {
  const text = tidyText(raw);
  if (!text) return [];
  const blocks = [];
  const pushPara = (p) => {
    p = p.trim();
    if (!p) return;
    if (p.length > 600) {
      const sentences = p.match(/[^.!?]+[.!?]+(\s|$)|[^.!?]+$/g) || [p];
      let chunk = '';
      sentences.forEach(x => { if ((chunk + x).length > 380 && chunk) { blocks.push({ type: 'p', text: chunk.trim() }); chunk = ''; } chunk += x; });
      if (chunk.trim()) blocks.push({ type: 'p', text: chunk.trim() });
    } else blocks.push({ type: 'p', text: p });
  };
  const inlineList = (line) => {
    // "intro 1. a 2. b 3. c"  or  "Round 1: a Round 2: b"
    const num = line.split(/\s(?=(?:\d{1,2}[.)]|Round\s*\d+\s*[:.\-])\s)/i);
    if (num.length >= 3) {
      const first = /^(\d{1,2}[.)]|Round\s*\d+)/i.test(num[0]) ? null : num.shift();
      if (first) pushPara(first);
      blocks.push({ type: 'ol', items: num.map(x => x.replace(/^\d{1,2}[.)]\s*/, '').trim()).filter(Boolean) });
      return true;
    }
    const bul = line.split(/\s[•▪●]\s|\s-\s(?=[A-Z])/);
    if (bul.length >= 3) {
      pushPara(bul.shift());
      blocks.push({ type: 'ul', items: bul.map(x => x.trim()).filter(Boolean) });
      return true;
    }
    return false;
  };
  let list = null;
  text.split('\n').forEach(line => {
    const m = line.match(/^(?:[-*•▪●]|\d{1,2}[.)])\s+(.*)$/);
    if (m) {
      const type = /^\d/.test(line) ? 'ol' : 'ul';
      if (!list || list.type !== type) { list = { type, items: [] }; blocks.push(list); }
      list.items.push(m[1]);
      return;
    }
    list = null;
    if (!inlineList(line)) pushPara(line);
  });
  const seen = new Set();             // the same paragraph repeated by the site
  return blocks.filter(b => { const k = b.type + (b.text || b.items.join('|')); if (seen.has(k)) return false; seen.add(k); return true; });
}

function richText(raw) {
  return `<div class="rich">${textBlocks(raw).map(b => b.type === 'p'
    ? `<p>${esc(b.text)}</p>`
    : `<${b.type}>${b.items.map(i => `<li>${esc(i)}</li>`).join('')}</${b.type}>`).join('')}</div>`;
}

// Practice links for coding questions: a direct LeetCode problem for classics, otherwise searches.
const CLASSICS = [
  [/reverse (a |the )?linked list/i, 'reverse-linked-list'], [/two sum/i, 'two-sum'],
  [/valid parenthes|balanced (brackets|parenthes)/i, 'valid-parentheses'], [/merge two sorted (lists|linked)/i, 'merge-two-sorted-lists'],
  [/longest substring without repeat/i, 'longest-substring-without-repeating-characters'], [/maximum subarray|kadane/i, 'maximum-subarray'],
  [/detect (a )?cycle in (a )?linked list|linked list cycle/i, 'linked-list-cycle'], [/climbing stairs/i, 'climbing-stairs'],
  [/lowest common ancestor/i, 'lowest-common-ancestor-of-a-binary-tree'], [/level order traversal/i, 'binary-tree-level-order-traversal'],
  [/palindrom(e|ic) (string|number)|check (if|whether) .* palindrome/i, 'valid-palindrome'], [/anagram/i, 'valid-anagram'],
  [/second (highest|largest) salary/i, 'second-highest-salary'], [/nth highest salary/i, 'nth-highest-salary'],
  [/binary search\b/i, 'binary-search'], [/rotate (an )?array/i, 'rotate-array'], [/missing number/i, 'missing-number'],
  [/fibonacci/i, 'fibonacci-number'], [/lru cache/i, 'lru-cache'], [/merge intervals/i, 'merge-intervals'],
  [/number of islands/i, 'number-of-islands'], [/trapping rain ?water/i, 'trapping-rain-water'], [/best time to buy and sell/i, 'best-time-to-buy-and-sell-stock']
];
function practiceLinks(q) {
  if (subjectOf(q) !== 'Coding & DSA' && subjectOf(q) !== 'SQL & DBMS') return '';
  const hit = CLASSICS.find(([re]) => re.test(q.text));
  const terms = q.text.replace(/^(write (a|an) (program|function|code) (to|that|for)|how (would|do) you|explain|implement|given)\s+/i, '')
    .replace(/[?.]$/, '').split(/\s+/).slice(0, 8).join(' ');
  const lc = hit ? `https://leetcode.com/problems/${hit[1]}/` : `https://leetcode.com/problemset/?search=${encodeURIComponent(terms)}`;
  const gfg = `https://www.geeksforgeeks.org/search/?gq=${encodeURIComponent(terms)}`;
  // LeetCode has problems, not theory: "Explain ACID properties" only gets the GeeksforGeeks search
  const theory = !hit && subjectOf(q) === 'SQL & DBMS' && !/\b(write|query|find|fetch|select|print)\b/i.test(q.text);
  return `<div class="practice">Practice: ${theory ? '' : `<a href="${lc}" target="_blank" rel="noopener noreferrer">${hit ? 'LeetCode problem' : 'Search LeetCode'} ↗</a>`}
    <a href="${gfg}" target="_blank" rel="noopener noreferrer">Search GeeksforGeeks ↗</a></div>`;
}

// ---------- the same thing is stored once ----------
// Pulling again, retrying, parallel article tabs and the same page reached by two links all deliver items
// that are already here, often with small differences: "Q1." numbering, case, spacing, punctuation, a
// trailing "Read more". These keys ignore all of that, so each question, answer, review and experience is
// kept once per site (questions are merged across sites later, when shown).
const reviewKey = (r) => [r.title, r.pros, r.cons, r.body].map(dupKey).join('|');
function experienceKey(x) {
  const qs = (x.questions || []).map(q => dupKey(q.text)).join('|');
  const body = dupKey([x.process, x.application, ...(x.rounds || []).map(r => `${r.name} ${r.detail || ''}`)].filter(Boolean).join(' '));
  // an article page is one experience: its address identifies it; list pages hold many, so use the content
  return [dupKey(cleanRole(x.role)), dupKey(x.date), body.slice(0, 160) || qs.slice(0, 160)].join('#');
}
function addAnswers(target, answers) {
  const have = new Set((target.answers || []).map(dupKey));
  target.answers = target.answers || [];
  answers.forEach(a => { const k = dupKey(a); if (k && !have.has(k)) { have.add(k); target.answers.push(a); } });
}
function mergeExperience(into, x) {
  // the second copy may have read more of the page: keep the longer text and every question once
  ['process', 'application', 'tips'].forEach(f => { if ((x[f] || '').length > (into[f] || '').length) into[f] = x[f]; });
  if ((x.rounds || []).length > (into.rounds || []).length) into.rounds = x.rounds;
  const have = new Map((into.questions || []).map(q => [dupKey(q.text), q]));
  (x.questions || []).forEach(q => {
    const k = dupKey(q.text);
    if (!k) return;
    if (have.has(k)) addAnswers(have.get(k), q.answers || []);
    else { into.questions = into.questions || []; into.questions.push(q); have.set(k, q); }
  });
}

// Tidy data saved by older versions (glued questions, "Interview" titles, near-duplicates) so nothing
// needs re-pulling.
function normalizeStore() {
  Object.values(store.companies).forEach(c => {
    c.ai = c.ai || { tags: {} };            // here, so that only opening a company never counts as a change
    const qs = new Map();
    cleanQuestions(c.questions).forEach(q => {
      const k = q.source + '|' + dupKey(q.text);
      if (qs.has(k)) addAnswers(qs.get(k), q.answers || []);
      else qs.set(k, q);
    });
    c.questions = [...qs.values()];
    const xs = new Map();
    (c.experiences || []).forEach(x => {
      x.role = cleanRole(x.role);
      x.questions = cleanQuestions(x.questions);
      const k = x.source + '|' + experienceKey(x);
      if (xs.has(k)) mergeExperience(xs.get(k), x);
      else xs.set(k, { ...x, _k: experienceKey(x) });
    });
    c.experiences = [...xs.values()];
    const rs = new Map();
    (c.reviews || []).forEach(r => { const k = r.source + '|' + reviewKey(r); if (!rs.has(k)) rs.set(k, { ...r, _k: reviewKey(r) }); });
    c.reviews = [...rs.values()];
  });
  saveStore();
}

// Adds what the extension captured. Each question, review and experience is kept once per site (see dupKey);
// a repeat adds only what is new (an answer, a longer text). Returns how many new items were added.
function addCapture(payload, fallbackCompany) {
  const name = (payload.company_name || fallbackCompany || '').trim();
  if (!name) return 0;
  const key = name.toLowerCase();
  const c = own(store.companies, key) || (store.companies[key] = { name, questions: [], reviews: [], ai: { tags: {} } });
  c.experiences = c.experiences || [];
  c.official = c.official || [];
  const src = payload.source || 'Unknown';
  const now = new Date().toISOString();
  let added = 0;

  cleanQuestions(payload.questions).forEach(it => {
    const text = it.text;
    const answers = [].concat(it.answers || []).filter(a => typeof a === 'string' && a.trim()).map(a => a.trim());
    const k = dupKey(text);
    if (!k) return;
    const url = [it.url, payload.url].find(u => /^https?:\/\//i.test(u || '')) || null;     // its own page, when the reader says which
    const existing = c.questions.find(q => q.source === src && dupKey(q.text) === k);
    if (existing) {
      addAnswers(existing, answers);
      existing.date = existing.date || it.date || null;
      existing.round_type = existing.round_type || it.round_type || null;
      return;
    }
    c.questions.push({
      text, answers, source: src, url, date: it.date || null,
      round_type: it.round_type || null, category: it.category || 'Other',
      difficulty: it.difficulty || null, role_title: it.role || 'General', created_at: now
    });
    added += 1;
  });

  (payload.reviews || []).forEach(r => {
    const k = reviewKey(r);
    if (k === '|||' || c.reviews.some(x => x.source === src && x._k === k)) return;
    c.reviews.push({ ...r, review_date: r.date || null, source: src, url: payload.url, created_at: now, _k: k });
    added += 1;
  });

  (payload.official || []).forEach(pg => {
    const i = c.official.findIndex(x => x.url === pg.url);
    const item = { ...pg, source: 'Official', created_at: now };
    if (i >= 0) c.official[i] = item; else { c.official.push(item); added += 1; }
  });

  (payload.experiences || []).forEach(raw => {
    const xp = { ...raw, role: cleanRole(raw.role), questions: cleanQuestions(raw.questions) };
    const k = experienceKey(xp);
    const same = c.experiences.find(x => x.source === src && x._k === k);
    if (same) { mergeExperience(same, xp); return; }
    c.experiences.push({ ...xp, source: src, url: xp.url || payload.url, created_at: now, _k: k });
    added += 1;
  });

  saveStore();
  return added;
}

// ---------- auth (optional Google sign-in) ----------
const auth = { clientId: null, user: null, ready: false, sources: {}, ai: null };
const signedIn = () => !!auth.user;

async function loadAuth() {
  try {
    const r = await getJson('/api/auth/config');
    auth.clientId = r.google_client_id;
    auth.user = r.user;
    auth.sources = r.sources || {};
    auth.ai = r.ai || null;
  } catch (e) { /* server offline: stay guest */ }
  if (auth.user) await openStore(auth.user.email);      // saved prep is read only once we know whose it is
  auth.ready = true;
  renderAuth();
}

function renderAuth() {
  $$('[data-auth]').forEach(el => {
    el.innerHTML = auth.user
      ? `<span class="user" title="${esc(auth.user.email)}">${esc(auth.user.name)}</span><button class="btn small danger" data-signout title="Signing out erases your saved prep from this browser">Sign out</button>`
      : `<span class="guest-tag">Guest</span><button class="btn small" data-signin>Sign in</button>`;
  });
  $$('[data-signin]').forEach(b => b.onclick = openSignin);
  $$('[data-signout]').forEach(b => confirmClick(b, signOut, 'Erase and sign out'));
  $('#mode-line').innerHTML = auth.user
    ? `<span>Signed in as <b>${esc(auth.user.name)}</b>. Your prep is saved in this browser, on this computer, until you delete it or sign out.</span>`
    : `<span>Guest mode shows links only. Sign in with Google to pull questions, answers and experiences into Prepify, or to get back to prep you saved here.</span>
       <button class="btn small" data-signin>Sign in with Google</button>`;
  $$('#mode-line [data-signin]').forEach(b => b.onclick = openSignin);
}

function openSignin() {
  document.body.appendChild($('#signin-modal'));      // above any dialog already open
  $('#signin-modal').classList.remove('hidden');
  const setup = !auth.clientId;
  $('#signin-setup').classList.toggle('hidden', !setup);
  $('#gsi-button').classList.toggle('hidden', setup);
  if (setup) return;
  let tries = 0;
  const draw = () => {
    if ($('#signin-modal').classList.contains('hidden')) return;
    if (!(window.google && google.accounts && google.accounts.id)) {
      if (++tries === 25) {
        $('#gsi-button').innerHTML = `<p class="form-error" role="alert">Google's sign-in button didn't load. Check the internet connection, turn off any VPN or ad blocker for this page, then reload it.</p>`;
      }
      return setTimeout(draw, 300);
    }
    if (tries >= 25) $('#gsi-button').innerHTML = '';
    google.accounts.id.initialize({ client_id: auth.clientId, callback: onCredential });
    google.accounts.id.renderButton($('#gsi-button'), { theme: 'filled_black', size: 'large', text: 'signin_with', shape: 'rectangular' });
  };
  draw();
}

async function onCredential(resp) {
  try {
    const r = await getJson('/api/auth/google', { method: 'POST', body: JSON.stringify({ credential: resp.credential }) });
    if (saved.last && saved.last !== r.user.email) leaveAccount();     // someone else: nothing of the last person stays
    auth.user = r.user;
    try { auth.ai = (await getJson('/api/auth/config')).ai || auth.ai; } catch (e) { /* keep what we had */ }
    await openStore(auth.user.email);
    saved.channel.postMessage({ type: 'account', owner: auth.user.email });
    $('#signin-modal').classList.add('hidden');
    renderAuth();
    rerender();
  } catch (e) {
    $('#signin-setup').classList.remove('hidden');
    $('#signin-setup').innerHTML = `<p class="modal-sub"><b>Sign-in failed:</b> ${esc(e.message)}</p>`;
  }
}

// Signing out erases the saved prep first (shared PCs), then tells the other Prepify tabs.
async function signOut() {
  const owner = saved.owner;
  let erased = true;
  leaveAccount();                                  // off the screen at once
  try { await wipeStore(owner); } catch (e) { erased = false; }
  try { await getJson('/api/auth/logout', { method: 'POST' }); } catch (e) { /* server stopped: nothing left to sign out of */ }
  saved.channel.postMessage({ type: 'account', owner: null });
  toast(erased ? 'Signed out. Your saved prep was erased from this browser.'
    : "Signed out, but the browser didn't let Prepify erase your saved prep. Sign in and out again, or clear this site's data in the browser settings.");
}

// Takes everything of the account off this tab's screen; what is saved is not touched.
function leaveAccount() {
  auth.user = null;
  ai.state = {};
  dropPulls();
  loginQueue.length = 0;
  practice.mock = null;
  diag.active = false;
  $$('.modal').forEach(m => m.id === 'signin-modal' ? m.classList.add('hidden')
    : ['welcome-modal', 'groq-modal'].includes(m.id) || m.remove());
  closeStore();
  renderAuth();
  rerender();
}

// Someone signed in or out in another tab: ask the server who is signed in now and show only their prep.
async function recheckAccount() {
  leaveAccount();
  await loadAuth();
  rerender();
}

// The server no longer knows us (Prepify was restarted, or the sign-in ran out) although nobody signed out.
// Show the sign-in button instead of leaving "Sign out", which would erase everything, as the only way on.
async function signInEnded() {
  if (!signedIn()) return;
  await flushStore();
  if (!signedIn() || saved.problem) return;        // unsaved work exists only on this screen: leave it there
  auth.user = null;
  closeStore();
  renderAuth();
  rerender();
  toast('Your sign-in ran out. Your prep is still saved: sign in again to see it.');
}

// The browser going back to a page it kept in memory: the account may have changed meanwhile.
window.addEventListener('pageshow', (e) => { if (e.persisted) recheckAccount(); });
window.addEventListener('pagehide', keepUnsaved);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (saved.timer) flushStore(); }
  else if (saved.stale) { saved.stale = false; rerender(); }
});

// Records another tab changed or deleted (called by store.js).
function onStoreChanged(ids) {
  ids.forEach(id => { if (id !== 'jd' && !getRecord(store, id)) dropPulls(id.slice(2)); });
  if (document.hidden) saved.stale = true; else rerender();
}

// Saving failed (called by store.js, once until saving works again).
function onSaveProblem(e) {
  const full = !e || e.name === 'QuotaExceededError';
  const el = setupModal('save-modal', `
    <div class="modal-box">
      <h2 id="save-title">${full ? 'No space left to save your prep' : "Prepify couldn't save your prep"}</h2>
      <p class="modal-sub">Everything on screen still works, but <b>anything new will be lost when you close this tab</b>.</p>
      <ol class="login-steps">
        ${full ? '<li>Free some space on this computer, or delete companies you no longer need on the Prepify home page.</li>'
          : '<li>Check that the browser allows this site to store data, and that this is not a private window.</li>'}
        <li>Keep this tab open. Prepify tries again each time something changes.</li>
        <li>To keep a copy now, open the company and click <b>Download PDF</b>.</li>
      </ol>
      <div class="actions"><button class="btn primary" type="button" data-close>OK</button></div>
    </div>`, { closable: true });
  el.setAttribute('aria-labelledby', 'save-title');
  el.querySelector('[data-close]').onclick = () => el.remove();
}

$('#signin-close').onclick = () => $('#signin-modal').classList.add('hidden');
$('#signin-modal').onclick = (e) => { if (e.target.id === 'signin-modal') $('#signin-modal').classList.add('hidden'); };

// ---------- pulling sources into Prepify (signed-in only, via the Prepify Capture extension) ----------
const pulls = {};                       // `${company}|${site}` -> { status, step, added }
const pullKey = (company, site) => `${company.toLowerCase()}|${site}`;
// Pulls still running when their company was deleted or the person signed out: their results are thrown away.
const droppedPulls = new Set();
function dropPulls(companyKey = null) {
  Object.keys(pulls).forEach(k => {
    if (companyKey !== null && !k.startsWith(companyKey + '|')) return;
    if (pulls[k].status === 'working') droppedPulls.add(k);
    delete pulls[k];
  });
}
const hasExtension = () => !!document.documentElement.dataset.prepifyExt;

// A pull still running for a site is not started again (double clicks, "Pull all" while one runs);
// one that has been silent for longer than the extension's own time limit counts as finished.
const PULL_STALE_MS = 75000;
const pullRunning = (company, site) => {
  const p = pulls[pullKey(company, site)];
  return !!(p && p.status === 'working' && Date.now() - (p.at || 0) < PULL_STALE_MS);
};

function pullSources(company, sites = PULLABLE) {
  if (!signedIn()) { openSignin(); return; }
  sites = sites.filter(s => SITES[s] && !SITES[s].linkOnly && !pullRunning(company, s));
  if (!sites.length) { toast('Those sources are already being pulled.'); return; }
  sites.forEach(s => droppedPulls.delete(pullKey(company, s)));
  const viaServer = sites.filter(s => s === 'Official' || (s === 'Reddit' && auth.sources.reddit_api));
  const viaExtension = sites.filter(s => !viaServer.includes(s));
  viaServer.forEach(s => pullFromServer(company, s));
  if (!viaExtension.length) return;
  if (!hasExtension()) { showExtensionNotice(); return; }
  viaExtension.forEach(site => { pulls[pullKey(company, site)] = { status: 'working', at: Date.now(), step: LOCATED_SITES.includes(site) ? 'finding the company page' : 'starting' }; });
  refreshBoxes();
  setTimeout(expirePulls, PULL_STALE_MS + 1000);
  startExtensionPull(company, viaExtension);
}

// A pull that went silent (the extension was stopped) counts as timed out, so its tile can be clicked again.
function expirePulls() {
  const working = Object.values(pulls).filter(p => p.status === 'working');
  const silent = working.filter(p => Date.now() - (p.at || 0) >= PULL_STALE_MS);
  silent.forEach(p => { p.status = 'timeout'; });
  if (silent.length) refreshBoxes();
  if (working.length > silent.length) setTimeout(expirePulls, 10000);
}

// On a source's own page there is no tile to show how "Pull again" went.
function syncPullAgain(site = null, status = null) {
  const b = $('#refresh-src');
  if (!b || !lastData) return;
  const busy = pullRunning(companyName(lastData), b.dataset.src);
  b.disabled = busy;
  b.textContent = busy ? 'Pulling…' : 'Pull again';
  if (site === b.dataset.src && RETRYABLE.includes(status)) toast(`${site}: ${STATUS_INFO[status].text.toLowerCase()}. What you already have is kept.`);
}

// Code360 and PrepInsta file companies under names that can't be guessed (TCS is tata-consultancy-services),
// so the server finds the right page from each site's own index first, or says the site has nothing.
const LOCATED_SITES = ['Code360', 'PrepInsta'];

async function startExtensionPull(company, sites) {
  const start = (list, urls = {}, match = {}) => {
    if (list.length) window.postMessage({ source: 'prepify-page', type: 'research:start', company, sites: list, urls, match }, location.origin);
  };
  // sites that need no lookup start right away; each looked-up site starts as soon as its own page is found
  start(sites.filter(s => !LOCATED_SITES.includes(s)));
  await Promise.all(sites.filter(s => LOCATED_SITES.includes(s)).map(async (site) => {
    try {
      const r = await getJson(`/api/sources/locate?site=${encodeURIComponent(site)}&company=${encodeURIComponent(company)}`);
      if (droppedPulls.has(pullKey(company, site))) return;
      if (!r.covered) {
        pulls[pullKey(company, site)] = { status: 'not-covered', detail: r.message };
        noteDiag(site, 'not-found', { detail: r.message });
        refreshBoxes();
        return;
      }
      start([site], { [site]: r.url }, { [site]: r.match || [] });
    } catch (e) {
      start([site]);                   // the index couldn't be read: fall back to the extension's own guess
    }
  }));
}

// Sources the Prepify server reads through an official API (nothing is stored there).
async function pullFromServer(company, site) {
  const key = pullKey(company, site);
  const run = pulls[key] = { status: 'working', at: Date.now(), step: 'searching ' + site };
  refreshBoxes();
  try {
    const link = site === 'Official' ? OFFICIAL_LINKS[company.toLowerCase()] : null;
    const payload = await getJson(`/api/sources/${site.toLowerCase()}?company=${encodeURIComponent(company)}` +
                                  (link ? `&url=${encodeURIComponent(link)}` : ''));
    if (pulls[key] !== run) return;                // deleted or signed out meanwhile
    const added = addCapture(payload, company);
    const any = (payload.experiences || []).length || (payload.questions || []).length || (payload.official || []).length;
    pulls[key] = { status: any ? 'done' : 'empty', added };
    noteDiag(site, any ? 'done' : 'empty', { added });
    rerender();
    syncPullAgain(site, pulls[key].status);
  } catch (e) {
    if (pulls[key] !== run) return;
    const needsUrl = site === 'Official' && !!(e.body && e.body.needs_url);
    const why = needsUrl && e.body.reason !== 'unknown' ? e.message : null;
    pulls[key] = { status: needsUrl ? 'needs-url' : 'error', detail: why || (needsUrl ? null : e.message), tried: e.body && e.body.tried };
    noteDiag(site, needsUrl ? 'needs-url' : 'error', { detail: e.message });
    refreshBoxes();
    syncPullAgain(site, pulls[key].status);
    if (needsUrl) askOfficialLink(company, why, e.body && e.body.tried);
  }
}

// No careers page known for this company: ask the user for the link once.
function askOfficialLink(company, why = null, tried = null) {
  let el = $('#official-modal');
  if (!el) {
    el = document.createElement('div');
    el.id = 'official-modal';
    el.className = 'modal';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    document.body.appendChild(el);
  }
  el.innerHTML = `
    <form class="modal-box">
      <h2>Add ${esc(company)}'s careers page</h2>
      <p class="modal-sub">${why ? `${esc(why)} Paste a different official page, such as its campus hiring or selection process page,`
        : `Prepify doesn't know ${esc(company)}'s official careers or campus-hiring page yet. Paste its link`}
        and Prepify reads the eligibility, selection process and test pattern from it.</p>
      ${tried ? `<p class="modal-note">Tried: <a href="${safeUrl(tried)}" target="_blank" rel="noopener noreferrer">${esc(tried)} ↗</a></p>` : ''}
      <input class="qa-filter" id="official-url" type="url" required placeholder="https://www.company.com/careers" aria-label="Careers page link" />
      <div class="actions">
        <button class="btn primary" type="submit">Read official page</button>
        <button class="btn small" type="button" data-close>Not now</button>
      </div>
    </form>`;
  const close = () => el.remove();
  el.querySelector('[data-close]').onclick = close;
  el.querySelector('form').onsubmit = (e) => {
    e.preventDefault();
    OFFICIAL_LINKS[company.toLowerCase()] = $('#official-url').value.trim();
    close();
    pullFromServer(company, 'Official');
  };
  setTimeout(() => $('#official-url').focus(), 0);
}

function showExtensionNotice() {
  if ($('#ext-notice')) return;
  $('#report').insertAdjacentHTML('afterbegin', `
    <div class="notice" id="ext-notice">
      <b>Prepify Capture extension not detected.</b> It reads the sites with your own signed-in Chrome.
      Load it from <code>chrome://extensions</code> → Developer mode → Load unpacked → the <code>extension</code> folder,
      then reload this page.
    </div>`);
}

window.addEventListener('message', (e) => {
  if (e.source !== window || !e.data || e.data.source !== 'prepify-ext') return;
  const m = e.data;
  if (m.type === 'ext:stale') {                     // the extension was reloaded after this page opened
    if (!$('#stale-notice')) {
      $('#report').insertAdjacentHTML('afterbegin', `
        <div class="notice" id="stale-notice">
          <b>Prepify Capture was updated.</b> Reload this page to reconnect. Your saved prep is kept.
          <div><button class="btn primary" onclick="location.reload()">Reload page</button></div>
        </div>`);
    }
    Object.keys(pulls).forEach(k => { if (pulls[k].status === 'working') delete pulls[k]; });
    refreshBoxes();
    return;
  }
  if (m.type === 'capture') {                       // "Save to Prepify" pressed on a site page
    if (!signedIn()) return;
    addCapture(m.payload, lastData && companyName(lastData));
    rerender();
    return;
  }
  if (m.type !== 'research:update' || !signedIn()) return;
  const dropped = pullKey(m.company, m.site);
  if (droppedPulls.has(dropped)) { if (m.status !== 'working') droppedPulls.delete(dropped); return; }
  if (m.status === 'login' || m.status === 'blocked') {
    noteDiag(m.site, m.status, { detail: m.detail, outline: m.outline });
    pulls[pullKey(m.company, m.site)] = { status: m.status, detail: m.detail };
    refreshBoxes();
    if (!diag.active) showLoginPrompt(m.site, m.company, m.status);   // during a source check, just record it
    return;
  }
  if (m.status === 'login-cleared') {
    hideLoginPrompt(m.site);
    toast(`Signed in to ${m.site}. Retrying ${m.site}…`);
    pullSources(m.company, [m.site]);
    return;
  }
  if (m.status === 'login-closed') {
    updateLoginPrompt(m.site, 'The sign-in tab was closed. Open it again, or retry if you already signed in.');
    return;
  }
  let added = 0;
  if (m.status === 'done' && m.payload) added = addCapture(m.payload, m.company);
  pulls[pullKey(m.company, m.site)] = { status: m.status, step: m.step, added, detail: m.detail, at: Date.now() };
  if (m.status !== 'working') noteDiag(m.site, m.status, { added, detail: m.detail, outline: m.outline });
  m.status === 'done' ? rerender() : refreshBoxes();
  syncPullAgain(m.site, m.status);
});

// ---------- sign-in prompt: a source needs the user to sign in (or pass a check) first ----------
const loginQueue = [];          // sites waiting for the user, shown one at a time

function showLoginPrompt(site, company, reason) {
  if (!loginQueue.some(x => x.site === site)) loginQueue.push({ site, company, reason });
  renderLoginPrompt();
}
function hideLoginPrompt(site) {
  const i = loginQueue.findIndex(x => x.site === site);
  if (i >= 0) loginQueue.splice(i, 1);
  renderLoginPrompt();
}
function updateLoginPrompt(site, note) {
  const item = loginQueue.find(x => x.site === site);
  if (item) { item.note = note; renderLoginPrompt(); }
}

function renderLoginPrompt() {
  let el = $('#login-modal');
  const item = loginQueue[0];
  if (!item) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'login-modal';
    el.className = 'modal';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    document.body.appendChild(el);
  }
  const s = siteInfo(item.site);
  const blocked = item.reason === 'blocked';
  el.innerHTML = `
    <div class="modal-box login-box">
      <h2>${blocked ? `${esc(item.site)} wants to check you're human` : `Sign in to ${esc(item.site)}`}</h2>
      <p class="modal-sub">Needed to pull ${esc(item.site)} results for ${esc(item.company)}.</p>
      <ol class="login-steps">
        <li>Click <b>${blocked ? 'Open verification' : `Open ${esc(item.site)} sign-in`}</b>. It opens in the tab just to the left of Prepify.</li>
        <li>${blocked ? 'Complete the check there.' : `Sign in there. Your password goes only to ${esc(item.site)}, never to Prepify.`}</li>
        <li>Prepify notices when you're done, brings you back and retries ${esc(item.site)} automatically.</li>
      </ol>
      ${item.note ? `<p class="notice">${esc(item.note)}</p>` : ''}
      <div class="actions">
        <button class="btn primary" data-login-open>${blocked ? 'Open verification' : `Open ${esc(item.site)} sign-in`}</button>
        <button class="btn" data-login-retry>I'm signed in, retry</button>
        <button class="btn small" data-login-skip>Skip ${esc(item.site)} for now</button>
      </div>
      ${loginQueue.length > 1 ? `<p class="modal-note">Also waiting: ${loginQueue.slice(1).map(x => esc(x.site)).join(', ')}</p>` : ''}
    </div>`;
  el.querySelector('[data-login-open]').onclick = () =>
    window.postMessage({ source: 'prepify-page', type: 'login:open', site: item.site, company: item.company }, location.origin);
  el.querySelector('[data-login-retry]').onclick = () => { hideLoginPrompt(item.site); pullSources(item.company, [item.site]); };
  el.querySelector('[data-login-skip]').onclick = () => hideLoginPrompt(item.site);
}

// Destructive buttons ask once more: the first click arms them for a few seconds, the second acts.
function confirmClick(btn, act, label = 'Click again to confirm') {
  if (!btn) return;
  btn.onclick = () => {
    if (btn.dataset.armed) { clearTimeout(btn._disarm); act(); return; }
    const before = btn.innerHTML;
    btn.dataset.armed = '1';
    btn.textContent = label;
    btn.classList.add('armed');
    btn._disarm = setTimeout(() => { delete btn.dataset.armed; btn.innerHTML = before; btn.classList.remove('armed'); }, 4000);
  };
}

function toast(text) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), Math.max(4000, text.length * 80));    // long enough to read
}

// ---------- source check: pull every source, time it, report exactly what happened ----------
const diag = { active: false, company: null, started: 0, results: {} };

function runSourceCheck(company) {
  diag.active = true;
  diag.company = company;
  diag.started = Date.now();
  diag.results = {};
  PULLABLE.forEach(site => { diag.results[site] = { status: 'working', t0: Date.now() }; });
  renderDiag();
  if (!signedIn()) { diag.active = false; renderDiag(); openSignin(); return; }
  pullSources(company);
  if (!hasExtension()) {
    PULLABLE.filter(site => !(site === 'Official' || (site === 'Reddit' && auth.sources.reddit_api)))
      .forEach(site => noteDiag(site, 'error', { detail: 'Prepify Capture extension not detected' }));
  }
  const started = diag.started;
  setTimeout(() => {               // nothing should run longer than this
    if (diag.started !== started) return;
    Object.entries(diag.results).forEach(([site, r]) => { if (r.status === 'working') noteDiag(site, 'timeout', { detail: 'No answer from the source within 90 s' }); });
  }, 90000);
}

function noteDiag(site, status, info = {}) {
  if (!diag.active || !diag.results[site]) return;
  const r = diag.results[site];
  Object.assign(r, info, { status, ms: Date.now() - r.t0 });
  renderDiag();
}

const DIAG_LABEL = {
  working: 'Running…', done: 'Passed', empty: 'No results', 'not-found': 'No results', login: 'Needs sign-in',
  blocked: 'Needs verification', 'needs-url': 'Needs careers link', timeout: 'Timed out', error: 'Error', cancelled: 'Cancelled'
};
const diagKind = (st) => st === 'done' ? 'good' : st === 'working' ? '' : (st === 'empty' || st === 'not-found') ? 'muted' : 'bad';

function diagCounts(site) {
  if (!lastData) return { x: 0, q: 0, a: 0 };
  const g = groupBySource(lastData).find(x => x.name === site);
  return g ? { x: g.experiences.length + g.official.length, q: g.questions.length, a: g.answers } : { x: 0, q: 0, a: 0 };
}

function renderDiag() {
  let el = $('#diag-modal');
  if (!diag.active) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'diag-modal';
    el.className = 'modal';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    document.body.appendChild(el);
  }
  const rows = Object.entries(diag.results);
  const finished = rows.filter(([, r]) => r.status !== 'working').length;
  el.innerHTML = `
    <div class="modal-box diag-box">
      <h2>Source check · ${esc(diag.company)}</h2>
      <p class="modal-sub">${finished} of ${rows.length} sources finished. Failures include an outline of the page so they can be fixed.</p>
      <div class="diag-table" role="table">
        <div class="diag-row head" role="row"><span>Source</span><span>Result</span><span>Items</span><span>Questions</span><span>Answers</span><span>Time</span></div>
        ${rows.map(([site, r]) => {
          const c = diagCounts(site);
          return `<div class="diag-row" role="row">
            <span><span class="mark tiny" style="--c:${siteInfo(site).color}">${esc(siteInfo(site).mark)}</span>${esc(site)}</span>
            <span class="diag-st ${diagKind(r.status)}">${r.status === 'working' ? '<span class="spinner"></span>' : ''}${esc(DIAG_LABEL[r.status] || r.status)}</span>
            <span>${c.x}</span><span>${c.q}</span><span>${c.a}</span>
            <span>${r.ms ? (r.ms / 1000).toFixed(1) + ' s' : '–'}</span>
            ${r.detail && r.status !== 'done' ? `<span class="diag-detail" title="${esc(r.detail)}">Stopped at: ${esc(r.detail)}</span>` : ''}
          </div>`;
        }).join('')}
      </div>
      <div class="actions">
        <button class="btn primary" data-diag-copy>Copy report</button>
        <button class="btn" data-diag-rerun>Run again</button>
        <button class="btn small" data-diag-close>Close</button>
      </div>
    </div>`;
  el.querySelector('[data-diag-copy]').onclick = async (e) => {
    try { await navigator.clipboard.writeText(diagReport()); e.target.textContent = 'Copied'; }
    catch (err) { e.target.textContent = 'Copy blocked by the browser'; }
  };
  el.querySelector('[data-diag-rerun]').onclick = () => runSourceCheck(diag.company);
  el.querySelector('[data-diag-close]').onclick = () => { diag.active = false; renderDiag(); };
}

function diagReport() {
  const lines = [
    `Prepify source check · ${diag.company} · ${new Date().toISOString()} · extension ${document.documentElement.dataset.prepifyExt || 'not detected'}`,
    '',
    '| Source | Result | Items | Questions | Answers | Time | Stopped at |',
    '| --- | --- | --- | --- | --- | --- | --- |'
  ];
  const fails = [];
  Object.entries(diag.results).forEach(([site, r]) => {
    const c = diagCounts(site);
    lines.push(`| ${site} | ${DIAG_LABEL[r.status] || r.status} | ${c.x} | ${c.q} | ${c.a} | ${r.ms ? (r.ms / 1000).toFixed(1) + ' s' : '-'} | ${(r.status !== 'done' && r.detail) || ''} |`);
    if (r.status !== 'done' && r.status !== 'working' && r.outline) fails.push(`### ${site}: ${r.status}` + '\n```\n' + r.outline + '\n```');
  });
  if (fails.length) lines.push('', '## Page outlines for failures', '', ...fails);
  return lines.join('\n');
}

// ---------- routing ----------
function showHome() {
  $('#home').classList.remove('hidden');
  $('#results').classList.add('hidden');
  document.title = 'Prepify';
  $('#home-q').focus();
  renderSaved();
  typeExamples();
}

// ---------- home: the companies saved in this browser ----------
const SAVED_SHOWN = 5;
let savedAll = false;                              // "Show all" was clicked

function savedAmount(c) {
  const n = (list, word) => list && list.length ? plural(list.length, word) : '';
  return [n(pulledQuestions({ questions: aiApply(c, c.questions),
                              experiences: (c.experiences || []).map(x => ({ ...x, questions: aiApply(c, x.questions, false) })) }), 'question'),
          n(c.experiences, 'experience'), n(c.official, 'official page'), n(c.reviews, 'review')].filter(Boolean).join(' · ') || 'Nothing pulled yet';
}

function renderSaved() {
  const el = $('#saved');
  if ($('#home').classList.contains('hidden')) return;
  const when = (id) => saved.at.get(id) || Date.now();
  const rows = saved.owner ? Object.entries(store.companies).map(([key, c]) => ({ key, c, at: when('c:' + key) })).sort((a, b) => b.at - a.at) : [];
  const jd = saved.owner && jdNow();
  el.classList.toggle('hidden', !rows.length && !jd);
  const row = (tag, attrs, mark, color, title, sub, del, what) => `<li class="saved-row">
      <${tag} class="src-tile" ${attrs}>
        <span class="mark" style="--c:${color}">${esc(mark)}</span>
        <span class="st-text"><b>${esc(title)}</b><span class="st-sub">${esc(sub)}</span></span>
        <span class="st-action">Continue</span>
      </${tag}>
      <button class="btn small danger" type="button" ${del}>Delete<span class="visually-hidden"> ${esc(what)}</span></button>
    </li>`;
  const shown = savedAll ? rows : rows.slice(0, SAVED_SHOWN);
  el.innerHTML = `<h2>Your companies</h2>
    <ul class="saved-list">
      ${shown.map(({ key, c, at }) => row('a', `href="${urlFor(c.name + ' interview questions')}" data-nav`, c.name[0].toUpperCase(), 'var(--accent)',
        c.name, `${savedAmount(c)} · updated ${fmtDate(at)}`, `data-saved-del="${esc(key)}"`, c.name)).join('')}
      ${jd ? row('button', 'type="button" data-saved-jd', 'JD', 'var(--purple)', 'Job description',
        [jd.role || jd.analysis.title, jd.company || jd.analysis.company, jd.resumeText || jd.analysis.resume ? 'includes your resume' : '',
          'updated ' + fmtDate(when('jd'))].filter(Boolean).join(' · '), 'data-saved-jd-del', 'the job description') : ''}
    </ul>
    ${rows.length > shown.length ? `<button class="btn small" type="button" data-saved-all>Show all ${rows.length} companies</button>` : ''}`;
  $$('[data-saved-del]').forEach(b => confirmClick(b, () => {
    dropPulls(b.dataset.savedDel);
    delete store.companies[b.dataset.savedDel];
    flushStore();
    renderSaved();
  }, 'Click again'));
  const openJd = $('[data-saved-jd]');
  if (openJd) openJd.onclick = async () => {
    if (!jd.company) { openJdModal('confirm'); return; }          // closed before the company was checked
    go(await queryFor(jd.company, jd.role), true, 'JD');
  };
  confirmClick($('[data-saved-jd-del]'), () => { delete store.jd; flushStore(); renderSaved(); }, 'Click again');
  const all = $('[data-saved-all]');
  if (all) all.onclick = () => { savedAll = true; renderSaved(); };
}

// The empty home search box types example searches into its placeholder, slowly, to show what works.
// It stops for good once the person types, and never runs for people who ask for less motion.
const HOME_HINT = 'Search a company, role or round…';
const HOME_EXAMPLES = ['TCS Ninja HR questions', 'Amazon SDE 2 system design round', 'Accenture ASE interview process',
                       'Infosys SP coding questions', 'Target data analyst interview'];
let typing = null;
function typeExamples() {
  const box = $('#home-q');
  if (!box || typing || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const stop = () => { clearTimeout(typing && typing.t); typing = { stopped: true }; box.placeholder = HOME_HINT; };
  box.addEventListener('input', stop, { once: true });
  let n = 0;
  const wait = (ms, fn) => { if (!typing.stopped) typing.t = setTimeout(fn, ms); };
  const type = (text, i, then) => {
    if (typing.stopped || box.value) return;
    box.placeholder = text.slice(0, i);
    if (i < text.length) wait(55 + Math.random() * 45, () => type(text, i + 1, then));
    else wait(2200, then);
  };
  const erase = (text, i, then) => {
    if (typing.stopped || box.value) return;
    box.placeholder = text.slice(0, i);
    if (i > 0) wait(22, () => erase(text, i - 1, then));
    else wait(350, then);
  };
  const next = () => {
    if ($('#home').classList.contains('hidden')) { typing = null; box.placeholder = HOME_HINT; return; }
    const text = HOME_EXAMPLES[n++ % HOME_EXAMPLES.length];
    type(text, 0, () => erase(text, text.length, () => {
      if (n % HOME_EXAMPLES.length === 0) { box.placeholder = HOME_HINT; wait(4000, next); } else next();
    }));
  };
  typing = { stopped: false };
  wait(3000, next);                       // first the plain hint, then the examples
}

const urlFor = (q, src, tab) => '/?q=' + encodeURIComponent(q) + (src ? '&src=' + encodeURIComponent(src) : '') + (src && tab ? '&tab=' + encodeURIComponent(tab) : '');
const currentSrc = () => new URLSearchParams(location.search).get('src');

function go(q, push = true, src = null, tab = null) {
  q = q.trim();
  if (!q) return;
  if (push) history.pushState({ q, src, tab }, '', urlFor(q, src, tab));
  const run = runSearch(q, src);
  Promise.resolve(run).finally(playEnter);       // the new page rises into place, once
  return run;
}

// ---------- motion: the wordmark and page arrivals (see the end of search.css) ----------
const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Results rise into place when you search or open a source; later updates (pulls arriving) don't move.
let enterTimer = null;
function playEnter() {
  const r = $('#results');
  if (!r || r.classList.contains('hidden') || lessMotion()) return;
  r.classList.remove('entering');
  void r.offsetWidth;                            // restart the animation
  r.classList.add('entering');
  clearTimeout(enterTimer);
  enterTimer = setTimeout(() => r.classList.remove('entering'), 900);
}

// The wordmark as separate letters: they rise around the pointer (CSS), and the word "decodes" from
// random characters, like a terminal, when it first appears and when pointed at or clicked.
const SCRAMBLE = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz0123456789#%&*+=<>/';
function setupWordmark(el, { clickToPlay = false } = {}) {
  if (!el || el.dataset.fx) return null;
  el.dataset.fx = '1';
  const text = el.textContent.trim();
  const dim = ((el.querySelector('.dim') || {}).textContent || '').length;
  el.setAttribute('aria-label', text);
  el.innerHTML = [...text].map((c, i) => `<span class="ch${i < dim ? ' dim' : ''}" aria-hidden="true">${esc(c)}</span>`).join('');
  const chars = [...el.querySelectorAll('.ch')];
  let busy = false;
  let last = 0;
  const play = () => {
    if (busy || lessMotion()) return;
    busy = true;
    last = Date.now();
    const start = performance.now();
    const per = 620 / chars.length;
    const tick = (now) => {
      const t = now - start;
      let done = true;
      chars.forEach((ch, i) => {
        if (t >= (i + 1) * per) ch.textContent = text[i];
        else { done = false; ch.textContent = SCRAMBLE[Math.floor(Math.random() * SCRAMBLE.length)]; }
      });
      if (done) busy = false; else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  el.addEventListener('mouseenter', () => { if (Date.now() - last > 2500) play(); });
  if (clickToPlay) el.addEventListener('click', play);
  return play;
}

// The big text-art wordmark: the same decoding, column by column, when it appears, is pointed at or clicked.
function setupAsciiMark(el) {
  const rows = el.textContent.split('\n');
  const wide = Math.max(...rows.map(r => r.length));
  let start = 0;
  const tick = (now) => {
    const col = (now - start) / 620 * wide;
    el.textContent = rows.map(r => [...r].map((c, i) => (i < col || c === ' ' ? c : '█▓▒░'[Math.floor(Math.random() * 4)])).join('')).join('\n');
    if (col < wide) requestAnimationFrame(tick); else start = 0;
  };
  const play = () => { if (!start && !lessMotion()) { start = performance.now(); requestAnimationFrame(tick); } };
  el.addEventListener('mouseenter', play);
  el.addEventListener('click', play);
  if (!$('#home').classList.contains('hidden')) setTimeout(play, 380);
}

(function setupMotion() {
  const playHome = setupWordmark($('.home .wordmark'), { clickToPlay: true });
  setupWordmark($('#logo-home'));
  setupAsciiMark($('.ascii-mark'));
  if (playHome && !$('#home').classList.contains('hidden')) setTimeout(playHome, 380);
  // the glow behind the home wordmark leans a little towards the pointer
  const home = $('#home');
  let frame = 0;
  home.addEventListener('pointermove', (e) => {
    if (frame || lessMotion()) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      home.style.setProperty('--gx', ((e.clientX / innerWidth) - 0.5) * 60 + 'px');
      home.style.setProperty('--gy', ((e.clientY / innerHeight) - 0.5) * 40 + 'px');
    });
  });
})();

// Links inside Prepify are real links (Ctrl/middle-click opens a new tab); a plain click stays in the page.
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-nav]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const u = new URL(a.href, location.origin);
  go(u.searchParams.get('q') || '', true, u.searchParams.get('src'), u.searchParams.get('tab'));
  window.scrollTo(0, 0);
});

window.addEventListener('popstate', () => {
  const params = new URLSearchParams(location.search);
  const q = params.get('q');
  practice.mock = null;                    // its questions belong to the page being left
  closePractice();
  q ? go(q, false, params.get('src')) : showHome();
});

// ---------- search ----------
let lastParsed = null;   // { query, parsed } from the server
let lastData = null;     // parsed + the saved data for the company

function buildData() {
  const p = lastParsed.parsed;
  const entry = p.company ? own(store.companies, p.company.toLowerCase()) : null;
  return { query: lastParsed.query, parsed: p, company: entry ? { name: entry.name } : null,
           questions: entry ? aiApply(entry, entry.questions) : [], reviews: entry ? entry.reviews : [],
           experiences: entry ? (entry.experiences || []).map(x => ({ ...x, questions: aiApply(entry, x.questions, false) })) : [],
           official: entry ? (entry.official || []) : [] };
}

let searchRun = 0;
async function runSearch(q, src) {
  const run = ++searchRun;                 // a newer search takes over: an older reply must not replace it
  $('#home').classList.add('hidden');
  $('#results').classList.remove('hidden');
  $('#top-q').value = q;
  if ($('#results-title')) $('#results-title').textContent = 'Results for ' + q;
  document.title = q + ' - Prepify';
  try {
    if (!lastParsed || lastParsed.query !== q) {
      lastParsed = null;
      $('#understood').textContent = 'Searching…';
      $('#report').innerHTML = '';
      $('#panel').innerHTML = '';
      const known = Object.values(store.companies).map(c => c.name);
      const qs = 'q=' + encodeURIComponent(q) + known.map(k => '&known=' + encodeURIComponent(k)).join('');
      let read = await getJson('/api/parse?' + qs);
      if (run !== searchRun) return;
      if (aiReady() && aiWantsParse(read.parsed)) {
        $('#understood').textContent = 'Reading your search with AI…';
        read = await aiParse(read);
        if (run !== searchRun) return;
      }
      lastParsed = read;
    }
    rerender(src);
    window.scrollTo(0, 0);
  } catch (e) {
    if (run !== searchRun) return;
    $('#understood').textContent = '';
    $('#report').innerHTML = emptyHtml('Search failed', esc(e.message), '<button class="btn primary" type="button" data-search-again>Try again</button>');
    $('[data-search-again]').onclick = () => runSearch(q, src);
  }
}

// A re-render because data arrived must not take what the person is typing, filtering or reading.
function keepScreen() {
  const active = document.activeElement;
  const caret = active && active.selectionStart;
  const typed = [...$$('#results input[id]')].filter(i => i.id !== 'top-q' && i.type !== 'checkbox' && i.value !== i.defaultValue).map(i => [i.id, i.value]);
  const editing = $('#u-form') && !$('#u-form').classList.contains('hidden');
  const notices = [...$$('#report > .notice[id]')];
  const open = [...$$('#report details')].map(x => x.open);
  const chip = $('#tab-body button.chip-btn.active');
  const by = chip && ['outcome', 'level'].find(k => chip.dataset[k]);
  return () => {
    $('#report').prepend(...notices);
    const details = [...$$('#report details')];
    if (details.length === open.length) details.forEach((x, i) => { x.open = open[i]; });
    const same = by && [...$$('#tab-body button.chip-btn')].find(b => b.dataset[by] === chip.dataset[by]);
    if (same) same.click();
    if (editing && $('#u-form')) $('#u-form').classList.remove('hidden');
    typed.forEach(([id, value]) => {
      const box = document.getElementById(id);
      if (box) { box.value = value; box.dispatchEvent(new Event('input')); }
    });
    const again = active && active.id && !active.isConnected && document.getElementById(active.id);
    if (again) { again.focus({ preventScroll: true }); if (typeof caret === 'number' && again.setSelectionRange) again.setSelectionRange(caret, caret); }
  };
}

// src is given only when moving to another page; without it the current page is redrawn in place.
function rerender(src) {
  renderSaved();
  if (!lastParsed || $('#results').classList.contains('hidden')) return;
  const restore = src === undefined ? keepScreen() : null;
  if (src === undefined) src = currentSrc();
  lastData = buildData();
  if (src === 'JD' && jdNow()) renderJdPage(lastData);
  else if (!signedIn()) renderGuest(lastData);
  else render(lastData, src);
  if (restore) restore();
  aiSchedule();
}

const companyName = (d) => d.company ? d.company.name : d.parsed.company;
const INTENT_LABEL = { questions: 'Questions', experiences: 'Experiences', process: 'Process', tips: 'Tips',
                       salary: 'Salary', reviews: 'Reviews', technical: 'Technical', hr: 'HR' };

// What Prepify understood from the search, as chips the user can correct.
function understoodLine(p) {
  const el = $('#understood');
  if (!p.company && !p.role) { el.innerHTML = ''; return; }
  const chip = (k, v) => v ? `<span class="u-chip"><span class="k">${k}</span>${esc(v)}</span>` : '';
  el.innerHTML = `
    <span class="u-chips">
      ${chip('Company', p.company || 'Not found')}
      ${chip('Role', p.role || 'Any')}
      ${chip('Level', p.level)}
      ${chip('Experience', p.experience)}
      ${chip('Location', p.location)}
      ${chip('Year', p.year)}
      ${chip('Rounds', (p.rounds || []).join(', '))}
      ${chip('Topics', (p.topics || []).map(t => t.name).join(', '))}
      ${chip('Looking for', (p.intents || []).map(i => INTENT_LABEL[i] || i).join(', '))}
      <button class="btn small" id="u-edit" type="button">Edit</button>
    </span>
    ${p.corrected_from ? `<span class="u-note">Showing results for <b>${esc(p.company)}</b>. You typed “${esc(p.corrected_from)}”.</span>` : ''}
    ${p.company_source === 'guess' ? `<span class="u-note">Prepify took “${esc(p.company)}” to be the company. If that's wrong, click Edit.</span>` : ''}
    ${p.company_source === 'ai' ? `<span class="u-note">Read with AI assist. If anything's wrong, click Edit.</span>` : ''}
    <form class="u-edit hidden" id="u-form">
      <label>Company<input id="u-company" name="company" autocomplete="organization" spellcheck="false" value="${esc(p.company || '')}" /></label>
      <label>Role<input id="u-role" name="role" autocomplete="organization-title" value="${esc(p.role || '')}" placeholder="Any role…" /></label>
      <button class="btn small primary" type="submit">Apply</button>
      <button class="btn small" type="button" id="u-cancel">Cancel</button>
    </form>`;
  $('#u-edit').onclick = () => { $('#u-form').classList.remove('hidden'); $('#u-company').focus(); };
  $('#u-cancel').onclick = () => $('#u-form').classList.add('hidden');
  $('#u-form').onsubmit = (e) => {
    e.preventDefault();
    const c = $('#u-company').value.trim().replace(/"/g, '');
    const r = $('#u-role').value.trim().replace(/"/g, '');
    const rest = (lastParsed ? lastParsed.query : '').replace(/\b(company|role):\s*("[^"]*"|\S+)\s*/gi, '').trim();
    go([c && `company:"${c}"`, r && `role:"${r}"`, rest].filter(Boolean).join(' '), true, currentSrc());
  };
}

function noCompany() {
  $('#panel').innerHTML = '';
  $('#report').innerHTML = emptyHtml('Which company do you mean?', 'Try naming it, for example <i>Infosys interview questions</i> or <i>Accenture ASE interview process</i>.');
}

// ---------- guest view: links only ----------
function renderGuest(d) {
  understoodLine(d.parsed);
  if (!d.parsed.company) return noCompany();
  const name = companyName(d);
  const links = [...Object.entries(SITES).filter(([, x]) => x.url(name)), ['Google', GOOGLE]];
  $('#report').innerHTML = `
    <header class="section dash-head">
      <h2>${esc(name)}</h2>
      <p class="sub">Guest mode shows a link to each source. Sign in to pull the questions and experiences into Prepify.</p>
      <div class="actions"><button class="btn primary" data-signin>Sign in with Google</button></div>
    </header>
    <section class="section"><h2>Sources</h2><div class="src-grid">${links.map(([label, s]) => `
      <a class="src-tile" href="${safeUrl(s.url(name))}" target="_blank" rel="noopener noreferrer" aria-label="${esc(label)}: ${esc(name)} (opens in a new tab)">
        <span class="mark" style="--c:${s.color}">${esc(s.mark)}</span>
        <span class="st-text"><b>${esc(label)}</b><span class="st-sub">${esc(label === 'Google' ? 'Web results' : s.host)}</span></span>
        <span class="st-arrow" aria-hidden="true">↗</span>
      </a>`).join('')}
    </div></section>`;
  $$('#report [data-signin]').forEach(b => b.onclick = openSignin);
  $('#panel').innerHTML = jdPanelHtml(d) + aiPanelHtml();
  wireAiPanel();
  wireJdPanel(d);
}

// ---------- signed-in results: source boxes + a dedicated area per site ----------
function groupBySource(d) {
  const groups = new Map();
  const blank = (s) => ({ name: s, questions: [], reviews: [], experiences: [], official: [], pages: new Map() });
  PULLABLE.forEach(s => groups.set(s, blank(s)));
  const add = (x, kind) => {
    const s = x.source || 'Unknown';
    if (!groups.has(s)) groups.set(s, blank(s));
    const g = groups.get(s);
    g[kind].push(x);
    if (x.url) {
      const p = g.pages.get(x.url) || { url: x.url, items: 0, saved: '' };
      p.items += 1;
      if ((x.created_at || '') > p.saved) p.saved = x.created_at;
      g.pages.set(x.url, p);
    }
  };
  d.questions.forEach(q => add(q, 'questions'));
  d.reviews.forEach(r => add(r, 'reviews'));
  (d.experiences || []).forEach(x => add(x, 'experiences'));
  (d.official || []).forEach(x => add(x, 'official'));
  groups.forEach(g => {
    // a question told only inside an experience counts for the site too, so tiles, pages and totals agree
    const have = new Set(g.questions.map(q => dupKey(q.group || q.text)));
    g.experiences.forEach(x => (x.questions || []).forEach(q => {
      const k = dupKey(q.group || q.text);
      if (!have.has(k)) { have.add(k); g.questions.push({ ...q, source: g.name, url: x.url, role_title: x.role, created_at: x.created_at }); }
    }));
    g.answers = g.questions.reduce((n, q) => n + (q.answers || []).length, 0);
    g.newest = [...g.questions, ...g.reviews, ...g.experiences, ...g.official].map(x => x.created_at).sort().at(-1);
  });
  return [...groups.values()];
}
const hasData = (g) => g.questions.length || g.reviews.length || g.experiences.length || g.official.length;

const STATUS_TEXT = {
  working: 'Reading in the background…',
  login: 'Sign-in needed. Click to sign in.',
  'needs-url': 'Add the official careers page link. Click to add.',
  blocked: 'Verification needed. Click to continue.',
  'not-found': 'Couldn\'t find an interview page. Click to retry.',
  empty: 'The page had no questions. Click to retry.',
  timeout: 'Took too long. Click to retry.',
  error: 'Couldn\'t read the page. Click to retry.',
  cancelled: 'Cancelled. Click to retry.'
};

// What each outcome means, and the one thing to do about it. "act" needs the user on the site first;
// "fail" and "none" can simply run again. Every action re-runs only that source.
const STATUS_INFO = {
  working: { text: 'Reading…' },
  login: { text: 'Sign-in needed', action: 'Sign in', kind: 'act' },
  blocked: { text: 'Human check', action: 'Verify', kind: 'act' },
  'needs-url': { text: 'Link needed', action: 'Add link', kind: 'act' },
  timeout: { text: 'Too slow to load', action: 'Retry', kind: 'fail' },
  error: { text: "Couldn't read page", action: 'Retry', kind: 'fail' },
  cancelled: { text: 'Stopped early', action: 'Retry', kind: 'fail' },
  'not-found': { text: 'Nothing found', action: 'Retry', kind: 'none' },
  'not-covered': { text: 'Not covered', kind: 'none' },
  empty: { text: 'No questions found', action: 'Retry', kind: 'none' }
};
const RETRYABLE = ['timeout', 'error', 'cancelled', 'not-found', 'empty'];

// A source as one tile: the name and one line (counts, or what's happening). Pulled ones link to their page.
function sourceCard(g, company) {
  const s = siteInfo(g.name);
  const has = hasData(g);
  const pull = pulls[pullKey(company, g.name)];
  const busy = pull && pull.status === 'working';
  const step = busy && pull.step && pull.step !== 'starting' ? sentence(pull.step) + '…' : null;
  const counts = g.official.length ? plural(g.official.length, 'official page')
    : [g.questions.length && plural(g.questions.length, 'question'), g.experiences.length && plural(g.experiences.length, 'experience')]
      .filter(Boolean).join(' · ') || (g.reviews.length ? plural(g.reviews.length, 'review') : '');
  const info = !busy && pull && !has ? STATUS_INFO[pull.status] : null;
  const status = busy ? (step || STATUS_INFO.working.text) : (info ? info.text : null);
  const kind = busy ? 'busy' : info ? info.kind : '';
  const open = has && !busy;
  const tag = open ? 'a' : 'button';
  const attrs = open ? `href="${urlFor(lastData.query, g.name)}" data-nav` : `type="button" data-src="${esc(g.name)}"`;
  const tip = pull && !busy && pull.status !== 'done' ? ` title="${esc([STATUS_TEXT[pull.status], pull.detail].filter(Boolean).join(' '))}"` : '';
  const label = info ? `${g.name}: ${info.text}.${info.action ? ` ${info.action} runs ${g.name} again.` : ''}` : null;
  return `<${tag} class="src-tile ${kind}" ${attrs}${tip}${label ? ` aria-label="${esc(label)}"` : ''}>
      <span class="mark" style="--c:${s.color}">${esc(s.mark)}</span>
      <span class="st-text"><b>${esc(g.name)}</b>
        <span class="st-sub">${busy ? '<span class="spinner"></span>' : ''}${esc(status || counts || 'Nothing found')}</span></span>
      ${info && info.action ? `<span class="st-action">${esc(info.action)}</span>`
             : `<span class="st-arrow" aria-hidden="true">${busy || info ? '' : has ? '→' : '↻'}</span>`}
    </${tag}>`;
}

// Pulled sources as tiles; the rest as one row of chips to pull from.
function sourcesHtml(groups, name) {
  const tiled = (g) => hasData(g) || pulls[pullKey(name, g.name)];
  const tiles = groups.filter(tiled);
  const rest = groups.filter(g => !tiled(g));
  const linkOnly = Object.entries(SITES).filter(([, s]) => s.linkOnly);
  const chip = (g) => { const s = siteInfo(g.name); return `
    <button class="src-chip" type="button" data-src="${esc(g.name)}" title="Pull ${esc(g.name)} into Prepify">
      <span class="mark tiny" style="--c:${s.color}">${esc(s.mark)}</span>${esc(g.name)}<span class="plus" aria-hidden="true">+</span>
    </button>`; };
  return `<div class="src-grid">${tiles.map(g => sourceCard(g, name)).join('')}</div>
    <div class="source-more">
      ${tiles.length && rest.length ? '<span class="source-more-label">More sources</span>' : ''}${rest.map(chip).join('')}
      ${linkOnly.map(([label, s]) => `
        <a class="src-chip link" href="${safeUrl(s.url(name))}" target="_blank" rel="noopener noreferrer" title="${esc(label)} allows links only; opens in a new tab">
          <span class="mark tiny" style="--c:${s.color}">${esc(s.mark)}</span>${esc(label)}<span class="plus" aria-hidden="true">↗</span>
        </a>`).join('')}
    </div>`;
}

// ---------- results dashboard + one full page per source ----------
const TABS = [
  ['official', 'Official info'],
  ['experiences', 'Experiences'],
  ['questions', 'Questions & answers'],
  ['discussions', 'Discussions'],
  ['reviews', 'Reviews'],
  ['pages', 'Source pages']
];
const layoutEl = () => document.querySelector('.layout');

function render(d, src = null) {
  const p = d.parsed;
  understoodLine(p);
  if (!p.company) return noCompany();
  const groups = groupBySource(d);
  const g = src && groups.find(x => x.name === src);
  if (g && hasData(g)) return renderSourcePage(d, g, groups);
  layoutEl().classList.remove('wide');
  renderPanel(companyName(d), d);
  renderDashboard(d, groups);
}

// kept for old links
function renderSource(d, src) { render(d, src); }

// ----- the company page: header, process, questions, experiences, then the sources -----
function renderDashboard(d, groups) {
  const name = companyName(d);
  const anything = groups.some(hasData);
  const sources = `<section class="section" id="sources-box" tabindex="-1"><h2>Sources</h2><div id="sources">${sourcesHtml(groups, name)}</div></section>`;
  const qs = curateQuestions(d);
  const xs = curateExperiences(d);
  const process = processSummary(d);
  $('#report').innerHTML = dashHeadHtml(d, groups, name) + (!anything ? sources :
    jumpHtml(d, groups, qs, xs, process) + processHtml(process) + briefHtml(d) + questionsHtml(d, qs) + experiencesHtml(xs) +
    sources + practiceHtml(d) + askHtml(d));
  wireDashHead(name);
  wireJump();
  wireQuestions();
  wireExperiences(xs);
  wireBrief(d);
  wireAsk();
  wireCards(name);
  wireAiStrip();
}

// The row that stays under the search bar and jumps to each part of the page.
function jumpHtml(d, groups, qs, xs, process) {
  const parts = [['process', 'Rounds', process.rounds.length], ['questions', 'Questions', qs.length], ['experiences', 'Experiences', xs.length],
    ['sources-box', 'Sources', groups.filter(hasData).length], ['practice', 'Practise', practiceHtml(d) ? '' : 0], ['ask', 'Ask', askHtml(d) ? '' : 0]];
  return `<nav class="tabs" aria-label="On this page">${parts.filter(([, , n]) => n !== 0)
    .map(([id, label, n]) => `<button class="tab" type="button" data-jump="${id}">${label}${n ? `<span>${n}</span>` : ''}</button>`).join('')}</nav>`;
}
// Shows which tab is open, and keeps it in view when the row is wider than a phone.
function markTab(k) {
  $$('.tabs .tab').forEach(t => { t.classList.toggle('active', t.dataset.tab === k); t.setAttribute('aria-selected', t.dataset.tab === k); });
  const t = $('.tabs .tab.active');
  if (t) t.parentElement.scrollLeft = t.offsetLeft - (t.parentElement.clientWidth - t.offsetWidth) / 2;
}
function wireJump() {
  $$('[data-jump]').forEach(b => b.onclick = () => {
    const el = document.getElementById(b.dataset.jump);
    if (!el) return;
    el.scrollIntoView({ behavior: lessMotion() ? 'auto' : 'smooth', block: 'start' });
    el.focus({ preventScroll: true });
  });
}

// A count as ten blocks. Only ever next to the real number, which is what gets read out.
function textBar(n, max) {
  const full = max ? Math.min(10, Math.max(n ? 1 : 0, Math.round(10 * n / max))) : 0;
  return `<span class="bar tbar" aria-hidden="true"><span style="width:${full * 10}%"></span></span>`;
}

function processHtml(p, title = 'Interview process') {
  if (!p.total) return '';
  const notes = [
    p.based && p.based < p.total && `The other ${p.total - p.based} ${p.total - p.based === 1 ? "doesn't" : "don't"} say.`,
    p.disagree && 'Candidates disagree on the order, so this is the usual one.',
    p.based && p.based < 3 && 'That is few reports: take it as a rough guide.'
  ].filter(Boolean).join(' ');
  return `<section class="section" id="process" tabindex="-1">
    <h2>${title}</h2>
    ${p.based ? `<p class="sub">Rounds named in ${p.based === p.total ? 'all of' : `${p.based} of`} the ${plural(p.total, 'experience')} pulled, in the order candidates met them. ${notes}</p>
      <ol class="rounds">${p.rounds.map(r => `<li><b>${esc(r.name)}</b>${textBar(r.n, p.based)}<span>${r.n} of ${plural(p.based, 'experience')}</span></li>`).join('')}</ol>`
      : `<p class="sub">None of the ${plural(p.total, 'experience')} pulled ${p.total === 1 ? 'names' : 'name'} the interview rounds.</p>`}
  </section>`;
}

// ----- the questions: one list, filtered and ranked the same way on the company page and on each source's page -----
const Q_PAGE = 10;
const qView = { of: '', pick: '', round: '', text: '', shown: Q_PAGE, list: [], site: null };

function questionsHtml(d, list, site = null) {
  const of = [d.query, site].join('|');                  // the filters stay while the same page is redrawn
  if (qView.of !== of) Object.assign(qView, { of, pick: '', round: '', text: '', shown: Q_PAGE });
  Object.assign(qView, { list, site });
  if (!list.length) return '';
  return `<section class="section" id="questions" tabindex="-1">
    <h2>Questions <span class="n">${list.length}</span></h2>
    <p class="sub">${site ? `Everything asked on ${esc(site)}.` : 'Every question once, with all its sources and answers.'} First what fits your search, then what was reported most often and most recently.</p>
    ${site ? '' : aiStripHtml(d)}
    <div class="qa-tools">
      <input class="qa-filter" id="qa-filter" type="search" placeholder="Find in these questions…" aria-label="Find in these questions" value="${esc(qView.text)}" />
      <div id="q-chips"></div>
    </div>
    <p class="count" id="q-count" role="status"></p>
    <div class="qa-list" id="q-list"></div>
    <div class="actions" id="q-more"></div>
  </section>`;
}

const Q_PICKS = {
  '': () => true,
  __fit: (q) => q.fit.length > 0,
  __jd: (q) => jdSkillsIn(q.text).length > 0
};
function questionsMatching({ pick = qView.pick, round = qView.round } = {}) {
  const text = qView.text.trim().toLowerCase();
  return qView.list.filter(q => (Q_PICKS[pick] ? Q_PICKS[pick](q) : q.subject === pick) && (!round || q.round_type === round) &&
    (!text || [q.text, q.subject, q.round_type, ...q.sources].join(' ').toLowerCase().includes(text)));
}

function drawQuestions() {
  if (!$('#q-list')) return;
  // every chip counts what a click on it would list, with the other filters still on
  const tally = (items, key) => items.reduce((m, q) => (key(q) ? m.set(key(q), (m.get(key(q)) || 0) + 1) : m), new Map());
  const bySize = (m, picked) => [...(picked && !m.has(picked) ? m.set(picked, 0) : m)].sort((a, b) => b[1] - a[1]);
  const chip = (kind, value, label, n) => `<button class="chip-btn ${qView[kind] === value ? 'active' : ''}" type="button" aria-pressed="${qView[kind] === value}" data-q-${kind}="${esc(value)}">${esc(label)} <span>${n}</span></button>`;
  const inRound = questionsMatching({ pick: '' });
  const inPick = questionsMatching({ round: '' });
  const subjects = bySize(tally(inRound, q => q.subject), Q_PICKS[qView.pick] ? '' : qView.pick);
  const rounds = bySize(tally(inPick, q => q.round_type), qView.round);
  const special = [['__fit', 'Matches your search'], ['__jd', 'Matches your JD']]
    .map(([k, label]) => [k, label, inRound.filter(Q_PICKS[k]).length]).filter(([k, , n]) => n || qView.pick === k);
  $('#q-chips').innerHTML = `<div class="chips" role="group" aria-label="Filter by subject">${chip('pick', '', 'All', inRound.length)}
      ${special.map(([k, label, n]) => chip('pick', k, label, n)).join('')}${subjects.map(([s, n]) => chip('pick', s, s, n)).join('')}</div>
    ${rounds.length ? `<div class="chips" role="group" aria-label="Filter by round">${chip('round', '', 'Any round', inPick.length)}${rounds.map(([r, n]) => chip('round', r, r, n)).join('')}</div>` : ''}`;
  const found = questionsMatching();
  const shown = found.slice(0, qView.shown);
  $('#q-count').textContent = found.length ? `Showing ${shown.length} of ${plural(found.length, 'question')}${found.length < qView.list.length ? ` (${qView.list.length} in all)` : ''}` : '';
  $('#q-list').innerHTML = shown.map((q, i) => qaCard(q, i, qView.site)).join('') ||
    emptyHtml('No question matches', 'Try another word, or clear the filters.', '<button class="btn small" type="button" data-q-clear>Clear the filters</button>');
  const left = found.length - shown.length;
  $('#q-more').innerHTML = (left ? `<button class="btn" type="button" data-q-more>Show ${Math.min(left, Q_PAGE * 2)} more</button>` : '') + aiAnswerBatchButton(shown);
  $$('#questions [data-q-pick], #questions [data-q-round]').forEach(b => b.onclick = () => {
    const kind = b.dataset.qPick !== undefined ? 'pick' : 'round';
    const value = kind === 'pick' ? b.dataset.qPick : b.dataset.qRound;
    Object.assign(qView, { [kind]: value, shown: Q_PAGE });
    drawQuestions();
    const again = [...$$(`#questions [data-q-${kind}]`)].find(x => x.getAttribute(`data-q-${kind}`) === value);
    if (again) again.focus({ preventScroll: true });
  });
  const more = $('[data-q-more]');
  if (more) more.onclick = () => {
    const from = shown.length;
    qView.shown += Q_PAGE * 2;
    drawQuestions();
    const next = $$('#q-list .qa-card')[from];
    if (next) next.focus({ preventScroll: true });
  };
  const clear = $('[data-q-clear]');
  if (clear) clear.onclick = () => { Object.assign(qView, { pick: '', round: '', text: '', shown: Q_PAGE }); $('#qa-filter').value = ''; drawQuestions(); $('#qa-filter').focus(); };
  $$('#q-list .more-btn').forEach(b => {
    b.dataset.label = b.textContent;
    b.onclick = () => {
      const open = b.previousElementSibling.classList.toggle('hidden') === false;
      b.textContent = open ? 'Hide answers' : b.dataset.label;
      b.setAttribute('aria-expanded', open);
    };
  });
  wireAiAnswers();
}
function wireQuestions() {
  const box = $('#qa-filter');
  if (!box) return;
  box.oninput = () => { if (box.value === qView.text) return; Object.assign(qView, { text: box.value, shown: Q_PAGE }); drawQuestions(); };
  drawQuestions();
}

// ----- the experiences, from every source -----
const xpView = { of: '', shown: 3 };
function experiencesHtml(xs) {
  if (xpView.of !== lastData.query) Object.assign(xpView, { of: lastData.query, shown: 3 });
  if (!xs.length) return '';
  const left = xs.length - xpView.shown;
  return `<section class="section" id="experiences" tabindex="-1">
    <h2>Experiences <span class="n">${xs.length}</span></h2>
    <p class="sub">${lastData.parsed.role ? `Those for ${esc(lastData.parsed.role)} first, then the newest.` : 'Newest first.'} Open one to read it all.</p>
    <div class="xp-list">${xs.slice(0, xpView.shown).map((x, i) => xpCard(x, i, true)).join('')}</div>
    ${left > 0 ? `<div class="actions"><button class="btn" type="button" data-xp-more>Show ${Math.min(left, 10)} more</button></div>` : ''}
  </section>`;
}
function wireExperiences(xs) {
  const more = $('[data-xp-more]');
  if (!more) return;
  more.onclick = () => {
    const from = xpView.shown;
    xpView.shown += 10;
    $('#experiences').outerHTML = experiencesHtml(xs);
    wireExperiences(xs);
    const next = $$('#experiences summary')[from];
    if (next) next.focus({ preventScroll: true });
  };
}

// An empty state: a small drawing, what's missing, and what to do about it.
const ART = ` .------------.
 | >_         |
 |            |
 '------------'`;
const emptyHtml = (title, text, action = '') => `<div class="empty"><pre class="art" aria-hidden="true">${ART}</pre>
  <div><h3>${title}</h3><p>${text}</p>${action ? `<div class="actions">${action}</div>` : ''}</div></div>`;

// Sources whose last pull didn't work, by what they need.
function sourceProblems(groups, name) {
  const out = { act: [], retry: [], missing: [] };
  groups.forEach(g => {
    const pull = pulls[pullKey(name, g.name)];
    if (!pull || hasData(g) || !STATUS_INFO[pull.status]) return;
    if (STATUS_INFO[pull.status].kind === 'act') out.act.push({ name: g.name, action: STATUS_INFO[pull.status].action });
    else if (RETRYABLE.includes(pull.status)) out.retry.push(g.name);
    else if (pull.status === 'not-covered') out.missing.push(g.name);
  });
  return out;
}

const listNames = (xs) => xs.length < 3 ? xs.join(' and ') : xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1);

function dashHeadHtml(d, groups, name) {
  const withData = groups.filter(hasData);
  const anything = withData.length > 0;
  const nq = pulledQuestions(d).length;
  const nx = (d.experiences || []).length;
  const prob = sourceProblems(groups, name);
  const notes = [];
  if (prob.act.length) notes.push(`<span class="dash-note act">Needs you: ${prob.act.map(x => `${esc(x.name)} (${esc(x.action.toLowerCase())})`).join(', ')}. Click the tile; Prepify then runs only that source again.</span>`);
  if (prob.missing.length) notes.push(`<span class="dash-note">${esc(listNames(prob.missing))} ${prob.missing.length === 1 ? 'has' : 'have'} nothing for ${esc(name)}.</span>`);
  if (prob.retry.length) notes.push(`<span class="dash-note">${esc(listNames(prob.retry))} didn't finish or found nothing. Retry runs only ${prob.retry.length === 1 ? 'that one' : 'those'}.</span>`);
  // while pulling: how far it is, in words and as a bar
  const asked = groups.map(g => pulls[pullKey(name, g.name)] && { name: g.name, ...pulls[pullKey(name, g.name)] }).filter(Boolean);
  const reading = asked.filter(p => p.status === 'working');
  if (reading.length) notes.unshift(`<span class="dash-note busy"><span class="spinner"></span>Reading ${esc(listNames(reading.map(p => p.name)))} ${textBar(asked.length - reading.length, asked.length)} ${asked.length - reading.length} of ${asked.length} done</span>`);
  return `<header class="section dash-head" id="dash-head">
      <h2>${esc(name)}</h2>
      ${anything ? '' : `<pre class="art" aria-hidden="true">${ART}</pre>`}
      <p class="sub">${anything ? `${plural(nq, 'different question')} and ${plural(nx, 'experience')} from ${plural(withData.length, 'source')}.`
        : 'Nothing pulled yet. Pull the sources, and their questions and experiences appear here as one list.'}</p>
      ${notes.join('')}
      <div class="actions">
        ${anything ? '<button class="btn primary" data-pdf="">Download PDF</button>' : ''}
        <button class="btn ${anything ? '' : 'primary'}" data-pull-all>Pull all sources</button>
        ${prob.retry.length ? `<button class="btn" data-retry-failed>Retry ${prob.retry.length === 1 ? esc(prob.retry[0]) : `${prob.retry.length} failed`}</button>` : ''}
      </div>
    </header>`;
}

function wireDashHead(name) {
  $$('[data-pull-all]').forEach(b => b.onclick = () => pullSources(name));
  $$('[data-retry-failed]').forEach(b => b.onclick = () => {
    const retry = sourceProblems(groupBySource(lastData), name).retry;
    if (retry.length) pullSources(name, retry);           // only the ones that failed
  });
  wirePdf();
}

function openSource(src, tab = null) {
  go(lastData.query, true, src, tab);
  window.scrollTo(0, 0);
}

function wireCards(name) {
  $$('#sources button[data-src]').forEach(card => card.onclick = () => {
    const src = card.dataset.src;
    if (card.classList.contains('busy')) return;
    const pull = pulls[pullKey(name, src)];
    if (pull && (pull.status === 'login' || pull.status === 'blocked')) {
      showLoginPrompt(src, name, pull.status);
      return;
    }
    if (pull && pull.status === 'needs-url') { askOfficialLink(name, pull.detail, pull.tried); return; }
    if (pull && pull.status === 'not-covered') { toast(pull.detail || `${src} has nothing for ${name}.`); return; }
    if (SITES[src]) pullSources(name, [src]);
  });
}

// re-render just the boxes (keeps scroll position)
function refreshBoxes() {
  if (!lastData || !signedIn()) return;
  syncPullAgain();
  const box = $('#sources');
  if (!box) return;
  const name = companyName(lastData);
  const groups = groupBySource(lastData);
  box.innerHTML = sourcesHtml(groups, name);
  const head = $('#dash-head');
  if (head) { head.outerHTML = dashHeadHtml(lastData, groups, name); wireDashHead(name); }
  wireCards(name);
}

// ----- one source's own page: breadcrumb, source switcher, header, tabs -----
function renderSourcePage(d, g, groups) {
  layoutEl().classList.add('wide');
  $('#panel').innerHTML = '';
  const name = companyName(d);
  const s = siteInfo(g.name);
  const counts = {
    official: g.official.length,
    experiences: g.experiences.length,
    questions: g.questions.length,
    discussions: g.experiences.filter(x => (x.discussion || []).length).length,
    reviews: g.reviews.length,
    pages: g.pages.size
  };
  const tabs = TABS.filter(([k]) => counts[k] > 0);
  const wanted = new URLSearchParams(location.search).get('tab');
  const tab = tabs.some(([k]) => k === wanted) ? wanted : tabs[0][0];

  $('#report').innerHTML = `
    <nav class="crumbs" aria-label="Breadcrumb">
      <a class="btn small" href="${urlFor(d.query)}" data-nav>← Back to results</a>
      <span class="crumb-path"><a href="${urlFor(d.query)}" data-nav>${esc(name)}</a><span aria-hidden="true">›</span><b aria-current="page">${esc(g.name)}</b></span>
      <nav class="switcher" aria-label="Sources">
        ${groups.filter(hasData).map(o => `
          <a class="switch ${o.name === g.name ? 'active' : ''}" href="${urlFor(d.query, o.name)}" data-nav ${o.name === g.name ? 'aria-current="page"' : ''}>
            <span class="mark tiny" style="--c:${siteInfo(o.name).color}">${esc(siteInfo(o.name).mark)}</span>${esc(o.name)}
          </a>`).join('')}
      </nav>
    </nav>

    <header class="section dash-head">
      <h1>${esc(g.name)} <span class="dim">· ${esc(name)}</span></h1>
        <p class="sub">${g.official.length
          ? `${plural(g.official.length, 'official page')} · ${plural(g.official.reduce((n, pg) => n + (pg.sections || []).length, 0), 'section')}`
          : `${plural(counts.experiences, 'experience')} · ${plural(counts.questions, 'question')} · ${plural(g.answers, 'answer')}${counts.reviews ? ' · ' + plural(counts.reviews, 'review') : ''}`} · pulled ${fmtDate(g.newest)}</p>
      <div class="actions">
        <button class="btn primary" data-pdf="${esc(g.name)}">Download PDF</button>
        ${SITES[g.name] && !SITES[g.name].linkOnly ? `<button class="btn" id="refresh-src" data-src="${esc(g.name)}">Pull again</button>` : ''}
        ${s.url && s.url(name) ? `<a class="btn" href="${safeUrl(s.url(name))}" target="_blank" rel="noopener noreferrer">Open ${esc(g.name)} ↗</a>` : ''}
      </div>
    </header>

    <nav class="tabs" role="tablist">
      ${tabs.map(([k, label]) => `<button class="tab ${k === tab ? 'active' : ''}" role="tab" aria-selected="${k === tab}" data-tab="${k}">${label}<span>${counts[k]}</span></button>`).join('')}
    </nav>
    <div id="tab-body" role="tabpanel"></div>

    <div class="page-foot">
      <a class="btn" href="${urlFor(d.query)}" data-nav>← Back to results</a>
      <button class="btn" id="to-top">Back to top ↑</button>
    </div>`;

  const showTab = (k) => {
    markTab(k);
    history.replaceState({ q: d.query, src: g.name, tab: k }, '', urlFor(d.query, g.name, k));
    const body = $('#tab-body');
    body.innerHTML = tabBody(k, g, d);
    body.classList.remove('tab-enter');
    void body.offsetWidth;                         // fade the new tab's content in
    body.classList.add('tab-enter');
    wireTab(k, name);
  };
  $$('.tabs .tab').forEach(t => t.onclick = () => showTab(t.dataset.tab));

  $('#to-top').onclick = () => window.scrollTo({ top: 0, behavior: lessMotion() ? 'auto' : 'smooth' });
  const rb = $('#refresh-src');
  if (rb) rb.onclick = () => pullSources(name, [rb.dataset.src]);
  syncPullAgain();
  showTab(tab);
  wirePdf();
}

// The heading every tab's box starts with.
const boxHead = (title, n, sub = '') => `<h2>${title} <span class="n">${n}</span></h2>${sub ? `<p class="sub">${sub}</p>` : ''}`;

function tabBody(k, g, d) {
  if (k === 'official') {
    return g.official.map(pg => `
      <article class="section">
        <h2>${esc(pg.title || 'Official page')}</h2>
        <p class="sub"><a href="${safeUrl(pg.url)}" target="_blank" rel="noopener noreferrer">Open the official page ↗</a> · read ${fmtDate(pg.created_at)}</p>
        ${(pg.sections || []).map(sec => `
          <section class="official-section">
            <h3>${esc(sec.heading)}</h3>
            ${richText(sec.text)}
          </section>`).join('')}
      </article>`).join('');
  }

  if (k === 'experiences') {
    const list = [...g.experiences].sort(byDateDesc);
    const counts = { good: 0, bad: 0, none: 0 };
    list.forEach(x => { counts[outcomeKind(x.outcome) || 'none'] += 1; });
    return `<section class="section">${boxHead('Experiences', list.length, 'Newest first. Open one to read it all.')}
      <div class="qa-tools">
        <input class="qa-filter" id="xp-filter" type="search" placeholder="Find in these experiences…" aria-label="Find in these experiences" />
        <div class="chips">
          <button class="chip-btn active" data-outcome="">All <span>${list.length}</span></button>
          ${counts.good ? `<button class="chip-btn" data-outcome="good">Offer or selected <span>${counts.good}</span></button>` : ''}
          ${counts.bad ? `<button class="chip-btn" data-outcome="bad">No offer or rejected <span>${counts.bad}</span></button>` : ''}
          ${counts.none && counts.none !== list.length ? `<button class="chip-btn" data-outcome="none">Outcome not stated <span>${counts.none}</span></button>` : ''}
        </div>
      </div>
      <div class="xp-list">${list.map((x, i) => xpCard(x, i)).join('')}</div>
      <div class="hidden" id="xp-none">${emptyHtml('No experience matches', 'Try another word, or choose All.')}</div></section>`;
  }

  if (k === 'questions') {
    // this site's own questions and answers; the other sites that have the same question are named on the card
    const all = new Map(pulledQuestions(d).map(q => [dupKey(q.group), q.sources]));
    const list = curateQuestions({ ...d, questions: g.questions, experiences: g.experiences });
    list.forEach(q => { q.also = [...(all.get(dupKey(q.group)) || [])].filter(s => s !== g.name); });
    return questionsHtml(d, list, g.name);
  }

  if (k === 'discussions') {
    const threads = g.experiences.filter(x => (x.discussion || []).length).sort((a, b) => (b.score || 0) - (a.score || 0));
    return `<section class="section">${boxHead('Discussions', threads.length, 'Most upvoted first.')}<div class="thread-list">${threads.map(x => `
      <article class="thread">
        <header>
          <a class="thread-title" href="${safeUrl(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.role || 'Discussion')}</a>
          <div class="thread-meta">${esc([x.location, x.date].filter(Boolean).join(' · '))}${x.score ? ` · ▲ ${esc(x.score)}` : ''}${x.comments ? ` · ${esc(plural(x.comments, 'comment'))}` : ''}</div>
        </header>
        ${x.process ? `<details class="thread-post"><summary>Original post</summary>${richText(x.process)}</details>` : ''}
        <ul class="xp-discussion">${x.discussion.map(c => `<li><span class="score">▲ ${esc(c.score)}</span>${richText(c.text)}</li>`).join('')}</ul>
      </article>`).join('')}</div></section>`;
  }

  if (k === 'reviews') return `<section class="section">${boxHead('Reviews', g.reviews.length)}<div class="review-list">${g.reviews.map(r => reviewHtml(r)).join('')}</div></section>`;

  return `<section class="section">${boxHead('Source pages', g.pages.size, 'Everything on this page came from one of these.')}
    ${[...g.pages.values()].map(pg => `
      <div class="result">
        <div class="title"><a href="${safeUrl(pg.url)}" target="_blank" rel="noopener noreferrer">${esc(pg.url)}</a></div>
        <div class="meta">${plural(pg.items, 'item')} · pulled ${fmtDate(pg.saved)}</div>
      </div>`).join('')}</section>`;
}

function wireTab(k, company) {
  if (k === 'questions') wireQuestions();

  if (k === 'experiences') {
    let outcome = '';
    const apply = () => {
      const f = $('#xp-filter').value.trim().toLowerCase();
      let shown = 0;
      $$('.xp-card').forEach(c => {
        const ok = (!outcome || c.dataset.outcome === outcome) && (!f || c.textContent.toLowerCase().includes(f));
        c.classList.toggle('hidden', !ok);
        if (ok) shown += 1;
      });
      $('#xp-none').classList.toggle('hidden', shown > 0);
    };
    $$('#tab-body [data-outcome]').forEach(b => b.onclick = () => {
      outcome = b.dataset.outcome;
      $$('#tab-body [data-outcome]').forEach(x => x.classList.toggle('active', x === b));
      apply();
    });
    $('#xp-filter').oninput = apply;
  }
}

const sentence = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);

function badge(text, kind) {
  return text ? `<span class="tag ${kind || ''}">${esc(sentence(text))}</span>` : '';
}
function outcomeKind(t) {
  return /accepted|selected|got offer|^offer/i.test(t || '') ? 'good' : /no offer|rejected|declined/i.test(t || '') ? 'bad' : '';
}
function experienceKind(t) {
  return /positive/i.test(t || '') ? 'good' : /negative/i.test(t || '') ? 'bad' : '';
}

function xpCard(x, i, showSource = false) {
  const block = (label, body) => body ? `<div class="xp-block"><div class="xp-label">${label}</div>${body}</div>` : '';
  const para = (t) => t ? richText(t) : '';
  const rounds = (x.rounds || []).length
    ? `<ol class="xp-rounds">${x.rounds.map(r => `<li><b>${esc(r.name)}</b>${r.detail ? richText(r.detail) : ''}</li>`).join('')}</ol>` : '';
  const qs = (x.questions || []).length
    ? `<ol class="xp-questions">${x.questions.map(q => `<li><span>${esc(q.text)}</span>${(q.answers || []).map((a, j) =>
        `<div class="answer"><div class="a-label">Answer${q.answers.length > 1 ? ' ' + (j + 1) : ''}</div>${richText(a)}</div>`).join('')}${practiceLinks(q)}</li>`).join('')}</ol>` : '';
  const preview = tidyText(x.process || x.application || (x.rounds && x.rounds[0] && `${x.rounds[0].name}: ${x.rounds[0].detail}`) || '').replace(/\n/g, ' ');
  const title = cleanRole(x.role) || `Interview experience ${i + 1}`;
  return `
    <details class="xp-card" data-outcome="${outcomeKind(x.outcome) || 'none'}" ${i === 0 && !showSource ? 'open' : ''}>
      <summary>
        <div class="xp-head">
          <span class="xp-role">${esc(title)}</span>
          <span class="xp-when">${esc([x.date, x.location].filter(Boolean).join(' · '))}</span>
        </div>
        <div class="xp-badges">
          ${showSource ? badge(x.source, 'src') : ''}${badge(x.outcome, outcomeKind(x.outcome))}${badge(x.experience, experienceKind(x.experience))}${badge(x.difficulty)}
          ${(x.rounds || []).length ? badge(plural(x.rounds.length, 'round')) : ''}${(x.questions || []).length ? badge(plural(x.questions.length, 'question')) : ''}
          ${x.comments ? badge(plural(x.comments, 'comment')) : ''}${x.score ? badge('▲ ' + x.score) : ''}
        </div>
        ${preview ? `<div class="xp-preview">${esc(preview)}</div>` : ''}
      </summary>
      <div class="xp-body">
        ${block('How they applied', para(x.application))}
        ${block('Interview process', para(x.process))}
        ${block('Rounds', rounds)}
        ${block('Questions asked', qs)}
        ${block('Tips', para(x.tips))}
        ${(x.discussion || []).length ? block(`Discussion · top ${plural(x.discussion.length, 'comment')}`,
          `<ul class="xp-discussion">${x.discussion.map(c => `<li><span class="score">▲ ${esc(c.score)}</span>${richText(c.text)}</li>`).join('')}</ul>`) : ''}
        ${x.url ? `<div class="meta">Pulled ${fmtDate(x.created_at)} · <a href="${safeUrl(x.url)}" target="_blank" rel="noopener noreferrer">Source page</a></div>` : ''}
      </div>
    </details>`;
}

// "Technical round", unless the subject already says it ("Coding & DSA" + "Coding")
function roundTag(q) {
  const r = (q.round_type || '').trim();
  if (!r || (q.subject || '').toLowerCase().startsWith(r.toLowerCase())) return '';
  return `<span class="tag">${esc(/round$/i.test(r) ? r : r + ' round')}</span>`;
}

// The actions under a question, in one row: write a model answer (when the site had none) and practise it.
function qaActions(q, site, unanswered) {
  const write = unanswered && !aiAnswerFor(q) ? aiAnswerBlock(q, site) : '';
  const practise = practiseButton(q);
  return write || practise ? `<div class="actions">${write}${practise}</div>` : '';
}

// One question: why it is listed here, its sources (each opens the original page), every answer, and what to do with it.
function qaCard(q, i, site = null) {
  const answer = (a, j) => `<div class="answer"><div class="a-label">Answer${q.answers.length > 1 ? ' ' + (j + 1) : ''}${site ? '' : ` · ${esc(q.answerFrom[j])}`}</div>${richText(a)}</div>`;
  const rest = q.answers.slice(1);
  const link = (s) => (q.links.has(s) ? `<a class="tag src" href="${safeUrl(q.links.get(s))}" target="_blank" rel="noopener noreferrer">${esc(s)} ↗</a>` : `<span class="tag src">${esc(s)}</span>`);
  return `
    <article class="qa-card" tabindex="-1">
      <div class="qa-q"><span class="qnum">${i + 1}.</span><h3>${esc(q.text)}</h3></div>
      <div class="qa-body">
        ${q.why.length ? `<p class="why">${esc(q.why.join(' · '))}</p>` : ''}
        <div class="qa-tags">
          ${[...q.sources].map(link).join('')}
          ${(q.also || []).length ? `<span class="tag good">Also on ${esc(listNames(q.also))}</span>` : ''}
          <span class="tag">${esc(q.subject)}</span>
          ${jdTagsHtml(q.text)}${roundTag(q)}
          ${q.difficulty ? `<span class="tag">${esc(q.difficulty)}</span>` : ''}
        </div>
        ${q.answers.length ? `${answer(q.answers[0], 0)}
          ${rest.length ? `<div class="more-answers hidden">${rest.map((a, j) => answer(a, j + 1)).join('')}</div>
            <button class="btn small more-btn" type="button" aria-expanded="false">Show ${plural(rest.length, 'more answer')}</button>` : ''}`
          : `<p class="none">No answer given on ${esc(site || listNames([...q.sources]))}.</p>${aiAnswerFor(q) ? aiAnswerBlock(q, site) : ''}`}
        ${qaActions(q, site, !q.answers.length)}
        ${practiceLinks(q)}
      </div>
    </article>`;
}

function reviewHtml(r) {
  return `
    <div class="result">
      <div class="title">${esc(r.title || r.job_title || 'Review')}${r.rating ? ` · ${esc(r.rating)}/5` : ''}</div>
      ${r.pros ? `<div class="pros"><b>Pros</b>${esc(tidyText(r.pros))}</div>` : ''}
      ${r.cons ? `<div class="cons"><b>Cons</b>${esc(tidyText(r.cons))}</div>` : ''}
      ${r.body ? richText(r.body) : ''}
      <div class="meta">${r.job_title ? esc(r.job_title) + ' · ' : ''}${r.review_date ? esc(r.review_date) + ' · ' : ''}Pulled ${fmtDate(r.created_at)}</div>
    </div>`;
}

// ---------- side panel (signed in) ----------
function renderPanel(name, d) {
  $('#panel').innerHTML = `
    ${jdPanelHtml(d)}
    ${aiPanelHtml()}
    <section class="section">
      <h2>Your saved prep</h2>
      ${hasExtension() ? '' : '<p class="note warn">The Prepify Capture extension isn\'t connected, so sources can\'t be pulled.</p>'}
      <p class="note">Saved in this browser, on this computer, until you delete it or sign out. None of it is stored on a server.</p>
      <div class="actions">
        <button class="btn small" id="panel-check">Run source check</button>
        <button class="btn small danger" id="panel-clear">Delete all saved prep</button>
      </div>
    </section>`;
  wireAiPanel();
  wireJdPanel(d);
  $('#panel-check').onclick = () => runSourceCheck(name);
  confirmClick($('#panel-clear'), () => { dropPulls(); ai.state = {}; store.companies = {}; delete store.jd; flushStore(); rerender(); });
}

// ---------- wiring ----------
$('#home-form').onsubmit = (e) => { e.preventDefault(); go($('#home-q').value); };
$('#top-form').onsubmit = (e) => { e.preventDefault(); go($('#top-q').value); };
$('#logo-home').onclick = (e) => { e.preventDefault(); history.pushState({}, '', '/'); showHome(); };
$$('.example').forEach(c => c.onclick = () => { $('#home-q').value = c.textContent; go(c.textContent); });

$('#home-research').onclick = async () => {
  const q = $('#home-q').value.trim();
  if (!q) { $('#home-q').focus(); return; }
  await go(q);
  if (signedIn() && lastParsed && lastParsed.query === q && lastData.parsed.company) pullSources(companyName(lastData));
};

// ---------- dialogs and the keyboard ----------
const topDialog = () => [...$$('.modal:not(.hidden)')].at(-1) || null;
const closeDialog = (el) => el.remove();
// What Escape does in each dialog. The welcome isn't here: it has to be answered.
const DIALOG_ESCAPE = {
  'ai-modal': closeAiConsent, 'jd-modal': closeJdModal, 'signin-modal': (el) => el.classList.add('hidden'),
  'login-modal': () => hideLoginPrompt(loginQueue[0].site), 'official-modal': closeDialog, 'groq-modal': closeDialog,
  'save-modal': closeDialog, 'diag-modal': () => { diag.active = false; renderDiag(); },
  'practice-modal': () => { if (practice.mock) finishMock(); else closePractice(); }
};
const dialogStops = (el) => [...el.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select, textarea, summary, iframe')]
  .filter(x => x.offsetParent !== null);

// Opening a dialog moves the focus into it; closing it gives the focus back to what opened it.
let dialogShown = null;
let dialogOpener = null;
new MutationObserver(() => {
  const top = topDialog();
  if (top === dialogShown) return;
  const was = dialogShown;
  if (!was) dialogOpener = document.activeElement;
  dialogShown = top;
  const at = document.activeElement;
  if (top) { if (!top.contains(at)) (dialogStops(top)[0] || top).focus(); }
  else if ((at === document.body || was.contains(at)) && dialogOpener && dialogOpener.isConnected) dialogOpener.focus();
}).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

document.addEventListener('keydown', (e) => {
  const dialog = topDialog();
  if (dialog && e.key === 'Escape' && DIALOG_ESCAPE[dialog.id]) DIALOG_ESCAPE[dialog.id](dialog);
  if (dialog && e.key === 'Tab') {                 // stay inside the dialog
    const stops = dialogStops(dialog);
    const i = stops.indexOf(document.activeElement);
    const next = i < 0 ? 0 : e.shiftKey ? (i === 0 ? stops.length - 1 : -1) : (i === stops.length - 1 ? 0 : -1);
    if (stops.length && next >= 0) { e.preventDefault(); stops[next].focus(); }
  }
  // "/" focuses the search box
  if (dialog || e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  e.preventDefault();
  const box = $('#results').classList.contains('hidden') ? $('#home-q') : $('#top-q');
  box.focus(); box.select();
});

// initial load: auth first, so the first render knows guest vs signed in
(async () => {
  await loadAuth();
  const params = new URLSearchParams(location.search);
  params.get('q') ? go(params.get('q'), false, params.get('src')) : showHome();
})();
