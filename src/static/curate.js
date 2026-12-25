/* Prepify: the curated results. Every pulled question once, with all its sources and answers, best first,
   and the interview process as candidates reported it. Plain rules, no AI and no page access, so
   tests/test_curate.py can run this file as it is. */

// ---------- when two texts are the same ----------
// Case, spacing and punctuation don't matter, except where they are the question: C, C++ and C# or == and ===.
const words = (t) => String(t ?? '').toLowerCase()
  .replace(/\+\+|={2,3}|!==?|&&|\|\||(?<=\b[a-z])#/g, (m) => ' op' + [...m].map(c => c.charCodeAt(0)).join('') + ' ')
  .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
const norm = words;
// The same, also ignoring "Q1." numbering and a trailing "Read more".
const dupKey = (t) => words(String(t ?? '')
  .replace(/^\s*(?:q(?:uestion)?\s*\d+\s*[:.)\-]|\d{1,2}\s*[.)](?!\d))\s*/i, '')
  .replace(/\b(read more|show more|see more)\b/gi, ' '));

// The key a question's AI tidying, model answer and practice are saved under.
const qKey = (q) => q.group || norm(q.text);
// Saved results are looked up by question text: "constructor" must not find what every object has built in.
const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined);

const RX_CACHE = new Map();
function rxFor(pattern) {
  if (!RX_CACHE.has(pattern)) {
    try { RX_CACHE.set(pattern, new RegExp(pattern, 'i')); } catch (e) { RX_CACHE.set(pattern, /(?!)/); }
  }
  return RX_CACHE.get(pattern);
}

// ---------- the subject of a question ----------
// From its wording (sites rarely label it). First match wins, so specific subjects come before broad ones like HR.
const SUBJECTS = [
  ['SQL & DBMS', /\b(sql|dbms|rdbms|databases?|normali[sz]ation|primary key|foreign key|acid( propert\w+)?|inner join|outer join|left join|right join|sql joins?|stored procedures?|indexing|nosql|mongodb|mysql|postgres(ql)?|(second|third|nth|top \d+) highest salary|highest salary|employee table|from the \w+ table|write (a|an) (sql )?query|sql query)\b/i],
  ['OOP', /\b(oops?|object[- ]oriented|inheritance|polymorphism|encapsulation|abstraction|overloading|overriding|abstract class(es)?)\b/i],
  ['System Design', /\b(system design|design (a|an|the) (?!test|experiment|survey|query|table)|architecture|scalab|high[- ]level design|low[- ]level design|microservices?|load balanc|distributed system|concurrent users)/i],
  ['Data & ML', /\b(machine learning|ml model|data science|forecast|regression(?! test)|classification|neural|deep learning|llm|nlp|statistic|a\/b test)/i],
  ['Coding & DSA', /\b(arrays?|strings?|linked ?lists?|binary trees?|trees?|graphs?|sort(ing)?(?! out)|binary search|dynamic programming|recursion|(?<!(tech|technology|full) )stacks?|queues?|hash ?maps?|palindromes?|fibonacci|reverse|algorithms?|time complexity|leetcode|coding|write a (function|program|code))\b/i],
  ['OS & Networks', /\b(operating systems?|multithreading|threads?|deadlocks?|semaphores?|paging|virtual memory|computer networks?|networking|tcp|udp|osi model|ip address(es)?|dns)\b/i],
  ['Cloud & DevOps', /\b(cloud|aws|azure|gcp|docker|kubernetes|devops|ci\/?cd|git|jenkins|linux)\b/i],
  ['Languages & Frameworks', /(c\+\+|\bc#|\bc language|\bc and c\b|\b(java|python|javascript|typescript|react|angular|spring|node(\.js)?|\.net|html|css|django|flask|golang|kotlin|pointers?)\b)/i],
  ['Aptitude & Reasoning', /\b(aptitude|puzzles?|reasoning|probability|percentages?|ratios?|time and work|logical)\b/i],
  ['Projects & Experience', /\b(projects?|internship|product you built|worked on|final year|your role|previous (job|company)|experience)\b/i],
  ['HR & Behavioral', /\b(yourself|why|strengths?|weakness(es)?|relocat\w*|shifts?|salary|ctc|notice period|team|conflicts?|disagree\w*|challeng\w+|goals?|five years|hobb\w+|motivat\w+|pressure|join|tell me about a time|situation|career|manager)\b/i]
];
function subjectOf(q) {
  if (q.category && q.category !== 'Other') return q.category;
  const hit = SUBJECTS.find(([, re]) => re.test(q.text));
  return hit ? hit[0] : 'General';
}

// ---------- when something was reported ----------
// The site's own words: "Mar 2026", "2026-03-04", "2 weeks ago" (counted back from the day it was pulled).
// 0 when not known, which includes 03/04/2026: that is March or April depending on the site.
const AGO = { minute: 0, hour: 0, day: 1, week: 7, month: 30, year: 365 };
function xpTime(x) {
  const text = String(x.date || '').trim();
  const ago = text.match(/(\d+|an?)\+?\s+(minute|hour|day|week|month|year)s?\s+ago/i);
  const num = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  let t = 0;
  if (ago) t = Date.parse(x.created_at || '') - (+ago[1] || 1) * AGO[ago[2].toLowerCase()] * 864e5;
  else if (num) {
    const [a, b, y] = num.slice(1).map(Number);
    if (a > 12 || b > 12 || a === b) t = Date.UTC(y, (a > 12 ? b : a) - 1, a > 12 ? a : b);
  } else if (/^\d{4}-\d{2}-\d{2}|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b.*\d{4}/i.test(text)) t = Date.parse(text);
  return t > 0 && t <= Date.now() + 864e5 ? t : 0;
}
const byDateDesc = (a, b) => xpTime(b) - xpTime(a);

// ---------- the rounds a question was asked in ----------
// Saved as the site worded them: the first in round_type, any others in more_rounds.
const reportedRounds = (q) => [q.round_type, ...(q.more_rounds || [])].filter(Boolean);
function addRounds(into, q) {
  reportedRounds(q).forEach(r => {
    if (!into.round_type) into.round_type = r;
    else if (!reportedRounds(into).includes(r)) into.more_rounds = [...(into.more_rounds || []), r];
  });
}

// ---------- every question once ----------
// One entry per question: its sources, all its answers and who gave them, and how many experiences include it.
function pulledQuestions(d) {
  if (!d) return [];
  const seen = new Map();
  const add = (q, source, url, x) => {
    if (!q || !q.text) return;
    const k = dupKey(q.group || q.text) || q.text;
    let it = seen.get(k);
    if (!it) {
      it = { text: q.text, group: q.group || norm(q.text), answers: [], answerFrom: [], sources: new Set(), links: new Map(),
             url, experiences: new Set(), roles: new Set(), rounds: new Set(), at: 0 };
      seen.set(k, it);
    }
    it.sources.add(source);
    if (url && !it.links.has(source)) it.links.set(source, url);
    (q.answers || []).forEach(a => {
      if (!a || it.answers.some(h => dupKey(h) === dupKey(a))) return;
      it.answers.push(a);
      it.answerFrom.push(source);
    });
    if (it.category === undefined && q.category && q.category !== 'Other') it.category = q.category;
    reportedRounds(q).map(roundName).filter(Boolean).forEach(r => it.rounds.add(r));
    it.likely_round = it.likely_round || roundName(q.likely_round);
    it.difficulty = it.difficulty || q.difficulty;
    const role = x ? x.role : q.role_title;
    if (role && role !== 'General') it.roles.add(role);
    if (x) it.experiences.add(x);
    it.at = Math.max(it.at, xpTime(q), x ? xpTime(x) : 0);
  };
  (d.questions || []).forEach(q => add(q, q.source, q.url));
  (d.experiences || []).forEach(x => (x.questions || []).forEach(q => add(q, x.source, x.url, x)));
  const all = [...seen.values()];
  // nobody said which round: go by the one the AI tidying finds typical
  all.forEach(it => { if (!it.rounds.size && it.likely_round) it.rounds.add(it.likely_round); });
  return all;
}

// ---------- does it fit the search ----------
const ROUND_SUBJECTS = {
  HR: ['HR & Behavioral'], Behavioural: ['HR & Behavioral'], Managerial: ['HR & Behavioral', 'Projects & Experience'],
  'System design': ['System Design'], Coding: ['Coding & DSA'], 'Online assessment': ['Coding & DSA', 'Aptitude & Reasoning'],
  Aptitude: ['Aptitude & Reasoning'], Puzzles: ['Aptitude & Reasoning'], 'Machine coding': ['Coding & DSA', 'Languages & Frameworks'],
  Technical: ['SQL & DBMS', 'OOP', 'System Design', 'Data & ML', 'Coding & DSA', 'OS & Networks', 'Cloud & DevOps', 'Languages & Frameworks', 'Projects & Experience'],
  'Case study': ['Data & ML', 'Aptitude & Reasoning']
};
const roleWords = (t) => norm(t).replace(/\bsde\b/g, 'software development engineer').replace(/\bswe\b/g, 'software engineer').split(' ').filter(Boolean);
function roleFits(title, role) {
  const have = new Set(roleWords(title));
  const want = roleWords(role);
  return want.length > 0 && want.every(w => have.has(w));
}
// Which parts of the search a question fits: its role, a round, a topic.
function searchFit(q, p) {
  const out = [];
  if (p.role && [...q.roles].some(r => roleFits(r, p.role))) out.push(p.role);
  // the site or the tidy-up named the round: go by that; otherwise by the subjects usually asked in it
  const round = (p.rounds || []).find(r => q.rounds.size ? [...q.rounds].some(x => norm(x) === norm(r)) : (ROUND_SUBJECTS[r] || []).includes(q.subject));
  if (round) out.push(/round|assessment|discussion|study|puzzles/i.test(round) ? round : `${round} round`);
  (p.topics || []).forEach(t => { if (rxFor(t.pattern).test(q.text)) out.push(t.name); });
  return out;
}

// ---------- the ranked list ----------
// Fits the search first, then reported most often by independent people, then most recent, then has an answer.
function curateQuestions(d) {
  const list = pulledQuestions(d);
  list.forEach(q => {
    q.subject = subjectOf(q);
    q.fit = searchFit(q, d.parsed || {});
    // separate experiences count separately; a site that only lists the question counts once
    const told = new Set([...q.experiences].map(x => x.source));
    q.reports = q.experiences.size + [...q.sources].filter(s => !told.has(s)).length;
    q.why = [
      q.fit.length && `Matches your search: ${q.fit.join(', ')}`,
      q.sources.size > 1 && `Asked on ${q.sources.size} sites`,
      q.experiences.size > 1 && `In ${q.experiences.size} experiences`,
      q.at && `Last reported ${new Date(q.at).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`
    ].filter(Boolean);
  });
  list.sort((a, b) => b.fit.length - a.fit.length || b.reports - a.reports || b.at - a.at ||
                      (b.answers.length > 0) - (a.answers.length > 0));
  // home: the site it is listed under, where it ranks best (on a tie, the one that gave the answer)
  const listed = new Map();
  list.forEach(q => {
    const at = [...q.sources].map(s => [s, listed.get(s) || 0]);
    at.forEach(([s, n]) => listed.set(s, n + 1));
    q.home = at.reduce((a, b) => (b[1] < a[1] || (b[1] === a[1] && b[0] === q.answerFrom[0]) ? b : a))[0];
  });
  return list;
}

// Ranked questions or experiences by provider, the one with most first: [{ name, items }].
function byProvider(items) {
  const by = new Map();
  items.forEach(x => { const name = x.home || x.source; if (!by.has(name)) by.set(name, []); by.get(name).push(x); });
  return [...by].map(([name, list]) => ({ name, items: list })).sort((a, b) => b.items.length - a.items.length);
}

// How the refined questions came from the ones the sources gave: given = left + merged + refined.
function madeFrom(given, tags, refined) {
  const marks = given.map(q => own(tags, norm(q.text)));
  const left = marks.filter(t => t && t.k === false).length;
  return { given: given.length, tidied: marks.filter(t => t && t.k !== false).length, left, merged: given.length - left - refined };
}

// Experiences: the searched role first, then the newest.
function curateExperiences(d) {
  const role = (d.parsed || {}).role;
  const fits = (x) => (role && roleFits(x.role, role) ? 1 : 0);
  return [...(d.experiences || [])].sort((a, b) => fits(b) - fits(a) || byDateDesc(a, b));
}

// ---------- the interview process, as reported ----------
const ROUND_TYPES = [
  ['Group discussion', /\b(gd|group discussions?)\b/i],
  ['Machine coding', /\bmachine coding\b/i],
  ['System design', /\b(system design|hld|lld|(high|low)[- ]level design)\b/i],
  ['Online assessment', /\b(oa|online (assessments?|tests?|exams?)|assessments?|written (tests?|exams?)|coding tests?|hackerrank|codility|hackerearth|amcat|cocubes|nqt)\b/i],
  ['Aptitude', /\baptitude\b/i],
  ['Managerial', /\b(managerial|hiring manager|manager)\b/i],
  ['HR', /\b(hr|human resources?)\b/i],
  ['Behavioural', /\b(behaviou?ral|bar raiser|culture fit)\b/i],
  ['Case study', /\bcase (study|interview)\b/i],
  ['Puzzles', /\bpuzzles?\b/i],
  ['Resume screening', /\b(resume|cv|profile) (screening|shortlisting)\b/i],
  ['Coding', /\b(coding|dsa|programming)\b/i],
  ['Technical', /\b(technical|tech)\b/i]
];
const NOT_A_ROUND = /\b(questions?|experiences?|tips?|preparation|prepare|conclusion|verdict|result|overview|process)\b/i;
const NEGATED = /\b(no|not|without|skipped|never|instead of|wasn't|isn't|didn't have)\b[^.,;]{0,25}$/i;

// One name per kind of round: "Online Test", "Technical Interview 2" and the AI's labels would each be their own filter.
const roundName = (t) => (t && !NOT_A_ROUND.test(t) && (ROUND_TYPES.find(([, re]) => re.test(t)) || [])[0]) || undefined;

// The rounds one candidate named, in the order they gave them: [type, type...]
function roundsOf(x) {
  const listed = (x.rounds || []).map(r => String(r.name || '').replace(/^\s*round\s*\d+\s*[:.\-–(]*\s*/i, '').trim())
    .map(roundName).filter(Boolean);
  // and the rounds the write-up names outright ("Round 2 was technical", "an HR interview")
  const text = String(x.process || '');
  const found = [];
  const rx = /\bround\s*\d+\s*(?:was|is|:|-|–)?\s*(?:an?|the)?\s*([\w-]+(?: [\w-]+)?)|\b((?:[\w-]+ ){0,2}[\w-]+)\s+(?:rounds?|interviews?|tests?|assessments?|exams?)\b|\bgroup discussion\b/gi;
  for (const m of text.matchAll(rx)) {
    if (NEGATED.test(text.slice(0, m.index)) || /\b(no|not|without|skipped)\b/i.test(m[0])) continue;
    const type = (ROUND_TYPES.find(([, re]) => re.test(m[0])) || [])[0];
    if (type && found.at(-1) !== type) found.push(type);
  }
  return new Set(found).size > new Set(listed).size ? found : listed;      // whichever tells more
}

// { rounds: [{ name, n }], based, total, disagree }: n is how many of the "based" experiences mention the round.
function processSummary(d) {
  const all = (d.experiences || []).map(roundsOf);
  const told = all.filter(r => r.length);
  const by = new Map();
  told.forEach(rounds => [...new Set(rounds)].forEach(name => {
    const r = by.get(name) || { name, n: 0, place: 0 };
    r.n += 1;
    r.place += (rounds.indexOf(name) + 0.5) / rounds.length;       // how far into the process it came
    by.set(name, r);
  }));
  const rounds = [...by.values()].sort((a, b) => a.place / a.n - b.place / b.n || b.n - a.n);
  const before = (a, b) => told.some(r => r.includes(a) && r.includes(b) && r.indexOf(a) < r.indexOf(b));
  const disagree = rounds.some((a, i) => rounds.slice(i + 1).some(b => before(a.name, b.name) && before(b.name, a.name)));
  return { rounds: rounds.map(({ name, n }) => ({ name, n })), based: told.length, total: all.length, disagree };
}
