(() => {
  if (window.__prepifyLoaded) return;
  window.__prepifyLoaded = true;

  const host = location.hostname;
  const SOURCE = host.includes('ambitionbox') ? 'AmbitionBox'
    : host.includes('indeed') ? 'Indeed'
    : host.includes('reddit') ? 'Reddit'
    : host.includes('leetcode') ? 'LeetCode'
    : host.includes('prepinsta') ? 'PrepInsta'
    : host.includes('naukri') ? 'Code360'
    : host.includes('geeksforgeeks') ? 'GeeksforGeeks'
    : 'Glassdoor';

  // ---------- helpers ----------
  // Messages to the extension. After the extension is reloaded this page's copy is orphaned and
  // chrome.runtime throws; resolve with null instead of crashing.
  const send = (m) => new Promise(res => {
    try { chrome.runtime.sendMessage(m, r => res(chrome.runtime.lastError ? null : r)); }
    catch (e) { res(null); }
  });
  const clean = (t) => (t || '').replace(/\s+/g, ' ').trim();
  const isLeaf = (el) => el.children.length === 0;

  // Leaf elements whose whole text matches a label, e.g. "Pros", "Interview Questions".
  function findLabels(root, re) {
    const out = [];
    root.querySelectorAll('*').forEach(el => {
      if (!isLeaf(el)) return;
      const t = clean(el.textContent).replace(/[:：]$/, '');
      if (t && t.length < 40 && re.test(t)) out.push(el);
    });
    return out;
  }

  // Text that follows a label: the next sibling (walking up a few levels), else the
  // parent's text with the label removed.
  function valueAfter(label) {
    const labelText = clean(label.textContent);
    let node = label;
    for (let i = 0; i < 3 && node; i++, node = node.parentElement) {
      const sib = node.nextElementSibling;
      if (sib && clean(sib.textContent)) return clean(sib.textContent);
    }
    const p = label.parentElement;
    return p ? clean(p.textContent.replace(labelText, '')) : '';
  }

  // Smallest ancestor of a label that also contains the other label kind (e.g. Pros + Cons).
  function cardOf(label, otherRe) {
    let el = label.parentElement;
    while (el && el !== document.body) {
      if (findLabels(el, otherRe).length && clean(el.textContent).length < 6000) return el;
      el = el.parentElement;
    }
    return label.parentElement;
  }

  // "Question 1Tell me about..." -> "Tell me about..."
  const stripQLabel = (t) => t.replace(/^\s*(question|q)\s*\d+\s*[:.)\-]?\s*/i, '').replace(/^\d{1,2}[.)]\s+/, '')
    .replace(/^follow[- ]?ups?( questions?)?\s*[:\-]\s*/i, '');

  // ---------- the page as an ordered list of short texts (paragraphs, list items, headings, labels) ----------
  const BLOCKS = 'p, li, div, pre, ul, ol, table, section, article, h1, h2, h3, h4, h5, h6';
  const textOf = (el) => clean(el.querySelector('br') ? el.innerText : el.textContent);   // <br> separates words
  const CLUTTER = 'nav, aside, footer, form, button, script, style, [class*="related" i], [class*="recommend" i], [class*="sidebar" i], [class*="comment" i]';
  // a page wrapper can carry such a class too ("right-sidebar" on the whole page): what holds the title isn't clutter
  const isClutter = (el) => el.matches(CLUTTER) && !el.querySelector('h1, main, article');
  function inClutter(el, root) {
    for (; el && el !== root; el = el.parentElement) if (isClutter(el)) return true;
    return false;
  }
  function chunks(root) {
    const out = [];
    const walk = (el) => {
      if (el !== root && isClutter(el)) return;
      const own = clean([...el.childNodes].filter(n => n.nodeType === 3).map(n => n.data).join(' '));
      if (!el.querySelector(BLOCKS) && (own || !el.children.length || /^(P|LI|PRE|H[1-6])$/.test(el.tagName))) {
        const text = textOf(el);
        if (text) out.push({ el, text });
        return;
      }
      if (own) out.push({ el, text: own });
      [...el.children].forEach(walk);
    };
    walk(root);
    return out;
  }
  const isHeading = ({ el, text }) => {
    if (/^H[1-6]$/.test(el.tagName)) return true;
    const bold = /^(STRONG|B)$/.test(el.tagName) ? el : el.querySelector('strong, b');
    return !!bold && text.length < 100 && clean(bold.textContent) === text;
  };

  // ---------- is this text an interview question? ----------
  const UI_TEXT = /^(answer (this )?question|(add|write|view|see|show)( your| an| all| more)? answers?.*|helpful.*|share|report|save|reply|follow|read more|show more|see more|try solving.*|next( question)?|previous( question)?|\(?\d+ questions?\)?|upvote|downvote|copy link)$/i;
  const PROMO = /\b(our|prime|free|paid)\s+(\w+\s+)?(courses?|batch|channel|newsletter|webinar|community)\b|\b(enrol+|subscribe|sign up|join (us|our|now)|upskill|follow us|whatsapp|telegram|click here|contact us)\b/i;
  const isPromo = (t) => PROMO.test(t) && !/^why\b.*\?$/i.test(t);          // "Why do you want to join our company?"
  // a candidate asking other candidates, not an interviewer asking a candidate
  const ME = /\bI\b|\b[Mm]y\b|\b(?:should|can|do|did|will|would|if|am|have|when) i\b/;       // not the i of a loop
  const CHATTER = /\b(any ?one|any ?body|you guys|offer letter|joining date|results? (come|came|out|declared|announced|mail)|notice period|congrats)\b/i;
  const TASK = /^(given|you are given|find|write|implement|design|reverse|explain|describe|print|check|count|return|tell me|introduce yourself|differen(ce|tiate)|what|why|how|when|where|which|who|define|compare|convert|sort|detect|merge|delete|remove|insert|create|build|calculate|compute|swap|rotate|draw|solve|walk me|determine|can you|do you|are you|have you|is|are|does|do)\b/i;
  const looksAsked = (t) => t.length > 5 && t.length < 1500 && !UI_TEXT.test(t) && !isPromo(t)
    && !ME.test(t) && !CHATTER.test(t) && (/\?$/.test(t) || (TASK.test(t) && !/\b(we|our)\b/i.test(t)));   // "Why should we hire you?"
  const CONTINUES = /^(input|output|example|constraints?|sample|explanation|note|hint)\b/i;   // the rest of a coding problem

  // One text can hold several questions: "1. ... 2. ..." (only when the numbers really count up, so "size 3. Find"
  // stays whole) or "What is SQL? What is Java?". A question leaning on the one before it stays with it.
  function splitGlued(t) {
    const marks = [...t.matchAll(/(?:^|\s)(?:Q\s?)?(\d{1,2})[.):]\s+/gi)];
    if (marks.length > 1 && !marks[0].index && marks.every((m, i) => Number(m[1]) === Number(marks[0][1]) + i)) {
      return marks.map((m, i) => clean(t.slice(m.index + m[0].length, i + 1 < marks.length ? marks[i + 1].index : undefined)));
    }
    const out = [];
    t.split(/(?<=\?)\s+/).forEach(s => {
      const alone = /\?$/.test(s) && TASK.test(s) && !/\b(it|its|they|them|their|that|this|these|those)\b/i.test(s);
      if (!out.length || alone) out.push(s); else out[out.length - 1] += ' ' + s;
    });
    return out;
  }

  // ---------- rounds ----------
  const ROUND_WORDS = /\b(round|online (assessment|test)|phone screen|screening|onsite|technical|coding|aptitude|managerial|hr|group discussion|machine coding|system design|assessment|written test)\b|^(?:[\w-]+ ){0,2}interview$/i;
  const isRoundName = (t) => t.length < 100 && ROUND_WORDS.test(t) && !/\?$/.test(t)
    && !/\b(rounds|process|journey|experiences?|overview|syllabus|tips|preparation|eligibility)\b/i.test(t) && !/^\d+[.)].*\b(questions?|problems?)$/i.test(t);
  const TIPS = /\b(tips?|advice|suggestions?|topics to prepare)\b/i;
  const THE_END = /^(related|also (read|check|see)|recommended|similar|more (articles|interview)|you (may|might) (also )?like|read (also|more)|comments?\b|leave a|share (this|your)|about the author|suggested|must read)/i;
  // One entry per round, in page order: a repeated "Round 2" goes on with the one already there.
  function openRound(xp, name) {
    const no = (name.match(/\bround\s*[-#]?\s*(\d+)/i) || [])[1];
    let round = xp.rounds.find(x => clean(x.name).toLowerCase() === name.toLowerCase()
      || (no && !/onsite/i.test(name) && (x.name.match(/^round\s*[-#]?\s*(\d+)/i) || [])[1] === no));
    if (!round) { round = { name, detail: '' }; xp.rounds.push(round); }
    return round;
  }
  // "Round 1" on its own line, its kind on a later one: "Round 1 - Online Coding Test"
  function nameRound(round, t) {
    if (!/^round\s*\d+$/i.test(round.name) || t.length > 50 || !ROUND_WORDS.test(t) || /[.?]$/.test(t)) return false;
    round.name += ' - ' + t;
    return true;
  }
  const roundKind = (round) => round && (clean(round.name.replace(/^round\s*[-#]?\s*\d+\s*[-:–|]*\s*/i, '').replace(/\([^)]*\d+\s*(min|hour|hr)[^)]*\)/i, '')) || undefined);
  const addLine = (o, k, t) => { o[k] = [o[k], t].filter(Boolean).join('\n').slice(0, 4000); };

  // Questions printed on their own, outside any candidate's write-up.
  function extractQuestions(cards) {
    const out = [];
    const list = chunks(document.body).filter(c => !cards.some(card => card.contains(c.el)));
    list.forEach(({ text }, i) => {
      const numbered = /^Q\s?\d+[.):]\s*\S/i.test(text);
      const labelled = i && /^((interview )?questions?|(question|q)\s*\d+)$/i.test(list[i - 1].text.replace(/[:：]$/, ''));
      if (!numbered && !labelled) return;
      const next = (list[i + 1] || {}).text || '';
      const a = next.match(/^(?:A\s?\d*[.):]|Ans(?:wer)?\s*[.:-])\s*(.+)$/i);
      const parts = splitGlued(text).map(stripQLabel).filter(t => numbered ? t.length > 5 && !isPromo(t) : looksAsked(t));
      parts.forEach(t => out.push({ text: t, answers: a && parts.length === 1 ? [a[1]] : [] }));
    });
    return out;
  }

  function numberFrom(el) {
    if (!el) return null;
    const aria = el.getAttribute('aria-label') || el.getAttribute('title');
    const m = (aria || el.textContent || '').match(/(\d(?:\.\d)?)/);
    return m ? parseFloat(m[1]) : null;
  }

  function extractReviews() {
    const out = [];
    const proRe = /^(pros|likes?)$/i;
    const conRe = /^(cons|dislikes?)$/i;
    const seen = new Set();

    findLabels(document, proRe).forEach(proLabel => {
      const card = cardOf(proLabel, conRe);
      if (!card || seen.has(card)) return;
      seen.add(card);

      const conLabel = findLabels(card, conRe)[0];
      const heading = card.querySelector('h1,h2,h3,h4,h5,[class*="title" i],[data-test*="title" i]');
      const ratingEl = card.querySelector('[aria-label*="rating" i],[class*="rating" i],[data-test*="rating" i]');
      const dateEl = card.querySelector('time,[class*="date" i]');
      const jobEl = card.querySelector('[class*="job" i],[class*="designation" i],[data-test*="job" i]');

      out.push({
        title: clean(heading && heading.textContent),
        rating: numberFrom(ratingEl),
        pros: valueAfter(proLabel),
        cons: conLabel ? valueAfter(conLabel) : '',
        job_title: clean(jobEl && jobEl.textContent),
        date: clean(dateEl && (dateEl.getAttribute('datetime') || dateEl.textContent))
      });
    });
    return out;
  }

  // ---------- interview experiences: one candidate's whole write-up, kept structured ----------
  // Section labels used inside experience cards on Glassdoor ("Application", "Interview",
  // "Interview questions [2]") and AmbitionBox ("Round 1 - Aptitude Test", "Interview Preparation Tips").
  const XP_LABEL = /^(application|interview|interview process|interview questions?\s*[\[(]?\d*[\])]?|interview preparation tips|interview tips|preparation tips|tips?|round\s*\d+.*|topics to prepare.*|i applied via .*)$/i;
  const XP_HEAD = /^.{2,100}\sinterview(\s+questions?)?(\s*(and|&)\s*answers?)?$/i;      // "Data Analyst Interview"
  const MONTH = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
  const DATE_RE = new RegExp(`\\b(\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH},?\\s+\\d{4}|${MONTH}\\s+\\d{1,2},?\\s+\\d{4}|${MONTH},?\\s+\\d{4}|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{4}|\\d{4}-\\d{2}-\\d{2}|(?:\\d+\\+?|an?)\\s+(?:days?|weeks?|months?|years?)\\s+ago|yesterday)\\b`, 'i');
  const OUTCOME_RE = /^(accepted offer|declined offer|no offer|got offer|offer|selected|not selected|rejected|no response|under process)$/i;
  const EXPERIENCE_RE = /^(positive|neutral|negative) experience$/i;
  const DIFFICULTY_RE = /^(very easy|easy|average|moderate|difficult|hard|very difficult) interview$|^difficulty[:\s]+.+$/i;
  const PLACE_RE = /^(?:.*\b(?:candidate|employee) in )?((?:new )?(?:bengaluru|bangalore|hyderabad|pune|chennai|mumbai|delhi|gurgaon|gurugram|noida|kolkata|ahmedabad|kochi|coimbatore|trivandrum|thiruvananthapuram|jaipur|indore|chandigarh|mysuru|mysore|bhubaneswar|nagpur|lucknow|remote)\b[\w ,]{0,40})$/i;
  const SKIP_SECTION = /^(skills evaluated|skills asked|company website|other people|top questions|what people are saying)/i;

  // The element holding exactly one write-up: from its title ("Data Analyst Interview") up to just below
  // the element that also holds the next one or the page's own title.
  function experienceCards() {
    const heads = [...document.querySelectorAll('h2, h3, h4, h5, [class*="title" i], [data-test*="title" i]')].filter(h => {
      const t = clean(h.textContent);
      return XP_HEAD.test(t) && !XP_LABEL.test(t) && !/\b(this|your|the|related|similar|more)\s+interview|^(top|popular|common)\b/i.test(t) && !inClutter(h, document.body);
    }).filter((h, i, all) => !all.some(o => o !== h && o.contains(h)));
    const cards = heads.map(h => {
      let el = h;
      while (el.parentElement && !/^(BODY|MAIN)$/.test(el.parentElement.tagName) && !el.parentElement.querySelector('h1')
        && heads.filter(o => el.parentElement.contains(o)).length === 1) el = el.parentElement;
      return el;
    });
    // write-ups without such a title: the smallest element with two or more section labels
    findLabels(document, XP_LABEL).filter(l => !cards.some(c => c.contains(l))).forEach(label => {
      let el = label.parentElement;
      for (let i = 0; i < 10 && el && el !== document.body && clean(el.textContent).length <= 8000; i++, el = el.parentElement) {
        if (cards.some(c => el.contains(c))) return;
        if (findLabels(el, XP_LABEL).length >= 2) { cards.push(el); return; }
      }
    });
    return cards.filter((c, i) => cards.indexOf(c) === i && !cards.some(o => o !== c && c.contains(o)));
  }

  const emptyExperience = () => ({ role: '', date: '', location: '', outcome: '', experience: '', difficulty: '',
                                   application: '', process: '', rounds: [], questions: [], tips: '', url: location.href });

  function readExperience(card) {
    const xp = emptyExperience();
    const list = chunks(card);
    const head = list.find(c => XP_HEAD.test(c.text) && !XP_LABEL.test(c.text)) || list.find(c => isHeading(c) && !XP_LABEL.test(c.text));
    if (head) xp.role = head.text.replace(/\s+interview(\s+questions?)?(\s*(and|&)\s*answers?)?$/i, '').slice(0, 120);
    let section = 'meta';
    let round = null;
    let cur = null;            // the question being read
    let expect = null;         // what the last label announced: 'question' or 'answer'
    let numbered = false;      // questions here carry labels, so unlabelled text isn't one
    let when = '';
    const ask = (text) => {
      text = stripQLabel(text);
      cur = null;
      if (text.length < 4 || UI_TEXT.test(text) || isPromo(text)) return;
      cur = { text, answers: [], round_type: roundKind(round) };
      xp.questions.push(cur);
    };
    list.forEach(c => {
      const { el, text } = c;
      if (c === head || UI_TEXT.test(text)) return;
      const name = text.replace(/[:：]$/, '');
      if (!xp.outcome && OUTCOME_RE.test(text)) { xp.outcome = text; return; }
      if (!xp.experience && EXPERIENCE_RE.test(text)) { xp.experience = text; return; }
      if (!xp.difficulty && DIFFICULTY_RE.test(text)) { xp.difficulty = text.replace(/^difficulty[:\s]+/i, ''); return; }
      if (/^i applied via/i.test(text)) {
        xp.application = text;
        when = (text.match(new RegExp(`interviewed (?:in|on|before)\\s+(${MONTH}\\s+\\d{4})`, 'i')) || [])[1] || '';
        return;
      }
      if (text.length < 100 && XP_LABEL.test(name)) {
        cur = expect = round = null;
        numbered = false;
        if (/^application$/i.test(name)) section = 'application';
        else if (/^(interview|interview process)$/i.test(name)) section = 'process';
        else if (/^round\s*\d+/i.test(name)) { section = 'round'; round = openRound(xp, name); }
        else if (/^interview questions?/i.test(name)) section = 'questions';
        else section = 'tips';
        return;
      }
      if (SKIP_SECTION.test(text)) { section = 'skip'; return; }
      if (section === 'skip') return;
      if (section === 'meta') {
        const d = !xp.date && text.length < 60 && text.match(DATE_RE);
        if (d) xp.date = d[0];
        const place = !xp.location && text.match(PLACE_RE);
        if (place) xp.location = place[1];
        return;
      }
      if (section !== 'questions' && section !== 'round') { addLine(xp, section, text); return; }
      if (/^(question|q)\s*\d+$/i.test(name)) { expect = 'question'; numbered = true; cur = null; return; }
      if (/^(\d+\s+)?(answers?|interview answers?|ans)$/i.test(name)) { expect = 'answer'; return; }
      const answer = cur && text.match(/^(?:A\s?\d*[.):]|Ans(?:wer)?\s*[.:-])\s*(.+)$/i);
      if (answer) { cur.answers.push(answer[1]); expect = 'more answer'; return; }
      const parts = splitGlued(text);
      if (/^Q\s?\d+[.):]\s*\S/i.test(text)) { numbered = true; expect = null; (parts.length > 1 ? parts : [text]).forEach(ask); return; }
      if (expect === 'question') { expect = null; ask(text); return; }
      if (cur && expect === 'answer') { cur.answers.push(text); expect = 'more answer'; return; }
      if (cur && expect === 'more answer') { cur.answers[cur.answers.length - 1] += '\n' + text; return; }
      if (cur && CONTINUES.test(text)) { cur.text += ' ' + text; return; }
      if (section === 'questions' && !numbered) { parts.forEach(ask); return; }
      if (section === 'round') {
        if (nameRound(round, text)) return;
        if (!numbered && el.tagName === 'LI' && looksAsked(text)) { parts.forEach(ask); return; }
        addLine(round, 'detail', text);
      }
    });
    xp.date = xp.date || when;
    return xp;
  }

  function extractExperiences(cards = experienceCards()) {
    return cards.map(readExperience).filter(xp => xp.process || xp.questions.length || xp.rounds.length || xp.application);
  }

  // The same question asked again in another round: the first round stays in round_type, others go to more_rounds.
  function addRounds(into, rounds) {
    rounds.filter(Boolean).forEach(r => {
      if (!into.round_type) into.round_type = r;
      else if (r !== into.round_type && !(into.more_rounds || []).includes(r)) into.more_rounds = [...(into.more_rounds || []), r];
    });
  }

  // A question with what is known about where it came from (role, date and page are optional extras).
  const sourced = (q, xp) => ({ ...q, role: xp.role || undefined, date: xp.date || undefined, url: xp.url });

  // Everything readable on this page. Questions found inside experiences are also listed on
  // their own (with their answers) so the Q&A view has them too.
  function collect() {
    if (ARTICLE_SOURCES[SOURCE] && isArticlePage()) return readArticlePage();
    const cards = SOURCE === 'Reddit' ? [] : experienceCards();
    const experiences = SOURCE === 'Reddit' ? [extractRedditThread()].filter(Boolean) : extractExperiences(cards);
    const questions = [];
    const seen = new Map();
    const add = (q) => {
      const k = q.text.toLowerCase();
      const have = seen.get(k);
      if (have) { q.answers.forEach(a => { if (!have.answers.includes(a)) have.answers.push(a); }); addRounds(have, [q.round_type, ...(q.more_rounds || [])]); }
      else { const nq = { ...q, answers: [...q.answers] }; seen.set(k, nq); questions.push(nq); }
    };
    experiences.forEach(xp => xp.questions.forEach(q => add(sourced(q, xp))));
    if (SOURCE !== 'Reddit') extractQuestions(cards).forEach(add);
    return { questions, reviews: extractReviews(), experiences };
  }
  if (window.__prepifyTest) window.__prepifyTest.collect = collect;   // test pages only

  function companyFromPage() {
    // "Stripe Interview Questions" / "Stripe Reviews" -> "Stripe"
    const h1 = document.querySelector('h1');
    const t = clean((h1 && h1.textContent) || document.title);
    return t.replace(/\b(interview|reviews?|salaries|questions?|experience|jobs?|working at)\b.*$/i, '').trim() || null;
  }

  // ---------- UI ----------
  const btn = document.createElement('button');
  btn.textContent = 'Save to Prepify';
  Object.assign(btn.style, {
    position: 'fixed', right: '20px', bottom: '20px', zIndex: 2147483647,
    padding: '10px 14px', border: '1px solid #2a3040', borderRadius: '8px',
    background: '#12151c', color: '#e6e8ee', font: '600 13px system-ui, sans-serif',
    cursor: 'pointer', boxShadow: '0 4px 16px rgba(0,0,0,.4)'
  });
  document.documentElement.appendChild(btn);

  const toast = document.createElement('div');
  Object.assign(toast.style, {
    position: 'fixed', right: '20px', bottom: '70px', zIndex: 2147483647,
    padding: '10px 14px', borderRadius: '8px', background: '#12151c', color: '#e6e8ee',
    border: '1px solid #2a3040', font: '13px system-ui, sans-serif', display: 'none',
    maxWidth: '320px', boxShadow: '0 4px 16px rgba(0,0,0,.4)'
  });
  document.documentElement.appendChild(toast);

  let timer;
  function showToast(text) {
    toast.textContent = text;
    toast.style.display = 'block';
    clearTimeout(timer);
    timer = setTimeout(() => (toast.style.display = 'none'), 5000);
  }

  chrome.runtime.onMessage.addListener((m) => { if (m.type === 'toast') showToast(m.text); });

  btn.addEventListener('click', () => {
    btn.disabled = true;
    const { questions, reviews, experiences } = collect();
    if (!questions.length && !reviews.length && !experiences.length) {
      showToast('Nothing recognised on this page. Select a question and right-click, then choose Save selection.');
      btn.disabled = false;
      return;
    }
    send({
      type: 'capture',
      payload: { source: SOURCE, url: location.href, company_name: companyFromPage(), questions, reviews, experiences }
    }).then((resp) => {
      btn.disabled = false;
      if (!resp) {
        showToast('Prepify Capture was updated or is not responding. Reload this page and try again.');
      } else if (!resp.ok) {
        showToast('Prepify: ' + resp.error);
      } else {
        showToast(`Saved ${experiences.length} experiences, ${questions.length} questions and ${reviews.length} reviews to Prepify`);
      }
    });
  });

  // ---------- research mode: this tab was opened by Prepify in the background ----------
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const slug = (t) => t.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // ---------- does a link or title name this company? ----------
  // First words that many different companies share: "Tech" alone is not Tech Mahindra, nor "Morgan" Morgan Stanley.
  const SHARED_FIRST = new Set(('tata tech bank morgan american deutsche texas general united national global first new the ' +
    'data standard royal indian hindustan reliance state aditya bharat bajaj adani mahindra hdfc icici axis media ' +
    'digital physics landt').split(' '));
  // The names to look for, best first: the full name without its legal suffix, then its first word if that is telling.
  function companyNames(company) {
    const full = slug(company).replace(/-(pvt|private|ltd|limited|inc|corp|corporation|company|co|llc|llp|plc)(?=-|$)/g, '');
    const first = full.split('-')[0];
    return [...new Set(SHARED_FIRST.has(first) ? [full] : [full, first])].filter(Boolean);
  }
  // Which of the names a text or address mentions (0 = the best one), or -1. Whole words only, so "Meta" isn't
  // found in "metaminds"; dashes don't matter ("J.P. Morgan" is JPMorgan), and "HCLTech" counts as HCL.
  function namedAs(text, names) {
    const t = slug(text);
    return names.findIndex(n => new RegExp(`(^|-)${[...n.replace(/-/g, '')].join('-?')}(tech)?(-|$)`).test(t));
  }
  // The same for a company address on Glassdoor, AmbitionBox or Indeed, which may spell out initials
  // (Tata-Consultancy-Services for TCS). Returns the best link naming the company, or undefined.
  function bestCompanyLink(links, company) {
    const names = companyNames(company);
    const short = /^[a-z]{3,5}$/.test(slug(company)) ? slug(company) : null;
    const rank = (h) => {
      const path = h.replace(/^https?:\/\/[^/]+/, '');
      const n = namedAs(path, names);
      return n >= 0 ? n : short && slug(path).split('-').map(w => w[0]).join('').includes(short) ? names.length : -1;
    };
    return links.map(h => [rank(h), h]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0]).map(x => x[1])[0];
  }

  function isInterviewPage() {
    if (SOURCE === 'Glassdoor') return /\/Interview\//i.test(location.pathname);
    if (SOURCE === 'AmbitionBox') return /\/interviews\//i.test(location.pathname);
    if (SOURCE === 'Indeed') return /\/cmp\/[^/]+\/interviews/i.test(location.pathname);
    if (ARTICLE_SOURCES[SOURCE]) return isArticlePage();
    return false;
  }

  // A bot check (Cloudflare / "Help us protect Glassdoor") rather than real content.
  function looksBlocked() {
    const title = document.title.toLowerCase();
    const t = document.body ? document.body.innerText.slice(0, 3000).toLowerCase() : '';
    return /just a moment|attention required|access denied|help us protect|security check|blocked/.test(title)
      || /verify you are human|unusual traffic|checking your browser|help us protect glassdoor|press (and|&) hold|additional verification required|are you a robot|complete the security check/.test(t);
  }

  // A real sign-in wall: a login URL, or a visible dialog asking to sign in. Plain "Sign in"
  // links in the site header don't count (they appear on every page).
  function looksLikeLoginWall() {
    if (/\/(profile\/login|member\/|login|signin|account\/login)/i.test(location.pathname)) return true;
    const dialogs = [...document.querySelectorAll('[role="dialog"], [aria-modal="true"], [class*="modal" i]')]
      .filter(d => d.offsetParent !== null || getComputedStyle(d).position === 'fixed');
    if (dialogs.some(d => /sign in|log in|continue with google|create (a free )?account|sign up/i.test(d.innerText || ''))) return true;
    // Glassdoor's wall is a bottom sheet, not a dialog: "Continue with Google" / "Continue with Apple or email".
    // Only called once a page has yielded nothing, so this text alone is enough.
    const t = document.body ? document.body.innerText : '';
    return /continue with apple or email|continue with google|sign in to (see|read|continue|unlock)|join (now )?to (see|unlock|continue)/i.test(t);
  }

  const pageDetail = () => `${document.title.slice(0, 80)} (${location.pathname})`;

  // A compact outline of the page (tags, classes, data-test ids, a little text) sent with failures so
  // the source check report shows how the site actually lays out its content.
  function domOutline(limit = 3500) {
    const root = document.querySelector('main, article, [role="main"], #content, .content') || document.body;
    const out = [];
    let size = 0;
    const walk = (el, depth) => {
      if (size > limit || depth > 9 || /^(SCRIPT|STYLE|SVG|NOSCRIPT|IFRAME|PATH|LINK|META)$/i.test(el.tagName)) return;
      const own = clean([...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ')).slice(0, 60);
      const cls = typeof el.className === 'string' ? el.className.split(/\s+/).filter(Boolean).slice(0, 2).join('.') : '';
      const dt = el.getAttribute('data-test') || el.getAttribute('data-testid') || '';
      if (own || dt || el.children.length > 1) {
        const line = '  '.repeat(Math.min(depth, 8)) + el.tagName.toLowerCase() + (cls ? '.' + cls : '') + (dt ? `[${dt}]` : '') + (own ? ` "${own}"` : '');
        out.push(line);
        size += line.length + 1;
      }
      [...el.children].slice(0, 14).forEach(c => walk(c, depth + 1));
    };
    if (root) walk(root, 0);
    return out.join('\n').slice(0, limit);
  }

  // The site's own "page not found" page (PrepInsta: "404 Error - Oops").
  function looksNotFound() {
    const h1 = clean((document.querySelector('h1') || {}).textContent || '');
    return /\b404\b|not found|page (doesn.t|does not) exist|oo+ps\b/i.test(document.title + ' | ' + h1);
  }

  // Pop-ups, ad modals, "allow notifications" banners, sticky bars and embedded frames (ads, Google's
  // sign-in bubble) are removed before reading so their text never ends up in results. Only used in
  // tabs Prepify opened in the background; nothing is clicked or accepted.
  function removeOverlays() {
    const noisy = /(modal|popup|pop-up|overlay|onesignal|subscribe|newsletter|cookie|consent|banner|advert|adsbygoogle|\bads?\b|promo|offer|interstitial|toast|notification|push)/i;
    [...document.querySelectorAll('body *')].forEach(el => {
      if (!el.isConnected) return;
      if (el.matches('iframe, ins, [role="dialog"], [aria-modal="true"]')) { el.remove(); return; }
      const style = getComputedStyle(el);
      const tag = (el.id || '') + ' ' + (typeof el.className === 'string' ? el.className : '');
      const floating = style.position === 'fixed' || style.position === 'sticky';
      if ((floating && el.getBoundingClientRect().height > 60) || (noisy.test(tag) && style.position !== 'static')) el.remove();
    });
  }

  // From a search or company page, find the company's interview page.
  function findInterviewUrl(company) {
    // without the query: a search page's own links all carry the company there (?keyword=Target)
    const links = [...document.querySelectorAll('a[href]')].map(a => a.href.split(/[?#]/)[0]);
    const best = (re) => bestCompanyLink(links.filter(h => re.test(h)), company);
    if (SOURCE === 'Glassdoor') {
      const direct = best(/\/Interview\/.+-Interview-Questions-E\d+/i);
      if (direct) return direct;
      const page = best(/(?:EI_IE|-E)\d+[.\d,]*\.htm/i);
      if (page) return `${location.origin}/Interview/${slug(company)}-Interview-Questions-E${page.match(/(?:EI_IE|-E)(\d+)[.\d,]*\.htm/i)[1]}.htm`;
    } else if (SOURCE === 'AmbitionBox') {
      const direct = best(/\/interviews\/[^/]+-interview-questions/i);
      if (direct) return direct;
      const re = /\/(?:overview|reviews|salaries)\/([a-z0-9-]+?)-(?:overview|reviews|salaries)\b/i;
      const page = best(re);
      // last resort: AmbitionBox slugs usually match the company name
      return `${location.origin}/interviews/${page ? page.match(re)[1] : slug(company)}-interview-questions`;
    } else if (SOURCE === 'Indeed') {
      const direct = best(/\/cmp\/[^/]+\/interviews/i);
      if (direct) return direct;
      const page = best(/\/cmp\/[^/]+/i);
      if (page) return `${location.origin}/cmp/${page.match(/\/cmp\/([^/]+)/i)[1]}/interviews`;
    }
    return null;
  }

  // ---------- Indeed company pages ----------
  // Indeed company slugs are usually the name in Title-Case with dashes: /cmp/Target-Corporation, /cmp/Target
  function indeedGuesses(company) {
    const words = company.replace(/[^A-Za-z0-9 &]/g, ' ').split(/\s+/).filter(Boolean)
      .map(w => w.length <= 4 && w === w.toUpperCase() ? w : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
    const full = words.join('-');
    const first = SHARED_FIRST.has(slug(words[0] || '')) ? null : words[0];     // /cmp/Tech is another company
    return [...new Set([full, first].filter(Boolean))].map(slg => `${location.origin}/cmp/${slg}/interviews`);
  }

  // ---------- Reddit (old.reddit.com) ----------
  function redditThreadLinks(company) {
    const names = companyNames(company);
    const seen = new Set();
    return [...document.querySelectorAll('a.search-title, a.title, a[data-event-action="title"]')]
      .filter(a => {
        const h = a.href.split('?')[0];
        const t = (a.textContent || '').toLowerCase();
        if (!/\/comments\//.test(h) || seen.has(h)) return false;
        if (namedAs(t, names) < 0 || !/interview|hiring|offer|round|placement|recruit|selected|rejected|onsite|\boa\b|assessment|experience/.test(t)) return false;
        seen.add(h);
        return true;
      })
      .map(a => a.href.split('?')[0].replace('://www.reddit.com', '://old.reddit.com'));
  }

  function extractRedditThread() {
    const thing = document.querySelector('#siteTable .thing.link') || document.querySelector('.thing.link');
    if (!thing) return null;
    const titleEl = thing.querySelector('a.title');
    const body = thing.querySelector('.usertext-body');
    const bodyText = body ? (body.innerText || '').trim().slice(0, 4000) : '';
    const comments = [...document.querySelectorAll('.commentarea > .sitetable > .thing.comment')]
      .map(c => {
        const entry = c.querySelector(':scope > .entry');
        const text = entry && entry.querySelector('.usertext-body') ? entry.querySelector('.usertext-body').innerText.trim() : '';
        const scoreEl = entry && entry.querySelector('.score.unvoted');
        const score = parseInt((scoreEl && (scoreEl.getAttribute('title') || scoreEl.textContent)) || '0', 10) || 0;
        return { text: text.slice(0, 1500), score };
      })
      .filter(c => c.text && !/^\[(deleted|removed)\]$/.test(c.text))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
    const time = thing.querySelector('time');
    const xp = emptyExperience();
    if (body) readWriteUp(body, xp);
    return {
      ...xp, role: clean(titleEl && titleEl.textContent), date: time ? (time.getAttribute('datetime') || '').slice(0, 10) : '',
      location: thing.dataset.subreddit ? 'r/' + thing.dataset.subreddit : '', process: bodyText,
      discussion: comments, score: parseInt(thing.dataset.score || '0', 10) || 0,
      comments: parseInt(thing.dataset.commentsCount || '0', 10) || 0,
      url: location.href.split('?')[0].replace('://old.reddit.com', '://www.reddit.com')
    };
  }

  // ---------- article sources: a search/list page, then up to 4 article pages ----------
  // article: is this page a single write-up?  link: is this href an article worth reading?
  // fallback(company): where to go when the list page has nothing.
  const ARTICLE_SOURCES = {
    GeeksforGeeks: {
      article: () => /interview/i.test(document.title + ' ' + location.pathname) && !/\/(search|tag|category)\b/i.test(location.pathname),
      link: (h) => /geeksforgeeks\.org\/[a-z0-9-]+/.test(h) && !/\/(tag|category|search|user)\//.test(h),
      fallback: (c) => /\/tag\//.test(location.pathname) ? null : `${location.origin}/tag/${slug(c)}/`
    },
    LeetCode: {
      article: () => /\/discuss\/(post\/\d+|interview-experience\/\d+|[a-z-]+\/\d+)/i.test(location.pathname),
      link: (h) => /leetcode\.com\/discuss\/(post\/\d+|interview-experience\/\d+|[a-z-]+\/\d+)/i.test(h),
      fallback: () => null
    },
    PrepInsta: {
      article: () => /prepinsta\.com\/[a-z0-9-]+\/[a-z0-9-]+/i.test(location.href) && !/[?&]s=/.test(location.search),
      link: (h) => /prepinsta\.com\/[a-z0-9-]+\/[a-z0-9-]*(interview|recruitment|selection|placement|syllabus|pattern|questions)/i.test(h),
      fallback: (c) => {
        const hub = `${location.origin}/${companyNames(c).pop()}/`;
        return location.href.split('?')[0] === hub ? null : hub;
      }
    },
    Code360: {
      article: () => /\/code360\/interview-experiences\/[^/]+\/[^/?#]+/i.test(location.pathname),
      link: (h) => /naukri\.com\/code360\/interview-experiences\/[^/]+\/[^/?#]+/i.test(h),
      fallback: (c) => {
        const first = companyNames(c).pop();
        return location.pathname.endsWith('/' + first) ? null : `${location.origin}/code360/interview-experiences/${first}`;
      }
    }
  };

  const firstPersonOutcome = (t) => {
    const m = t.match(/\bI\s+(?:was|got|am|have been)\s+(?:finally\s+)?(selected|rejected|hired)\b(?!\s+(?:for|to|in)\s+(?:the\s+)?(?:next|second|third|final|\d|round|technical|hr|interview))/i);
    return m ? (/rejected/i.test(m[1]) ? 'Rejected' : 'Selected') : /\bI\s+(?:received|got|accepted)\s+(?:an|the)\s+offer\b(?! letter\?)/i.test(t) ? 'Selected' : '';
  };

  function isArticlePage() {
    const cfg = ARTICLE_SOURCES[SOURCE];
    return !!cfg && !!document.querySelector('article h1, main h1, h1') && cfg.article();
  }

  // Article links on a search or list page that mention the company, best matches first.
  function articleLinks(company, extra = []) {
    const cfg = ARTICLE_SOURCES[SOURCE];
    const names = [...new Set([...extra.map(slug), ...companyNames(company)])].filter(Boolean);
    const rank = new Map();
    const seen = new Set();
    return [...document.querySelectorAll('a[href]')]
      .filter(a => {
        const h = a.href.split('#')[0].split('?')[0];
        const text = (a.textContent + ' ' + h).toLowerCase();
        if (seen.has(h) || h === location.href.split('?')[0] || !cfg.link(h)) return false;
        const n = namedAs(text, names);
        if (n < 0 || !/interview|experience|question|recruit|selection|placement|round|syllabus|pattern/.test(text)) return false;
        seen.add(h);
        rank.set(h, n);
        return true;
      })
      .map(a => a.href.split('#')[0].split('?')[0])
      .sort((a, b) => rank.get(a) - rank.get(b));
  }

  // Question-and-answer pages (PrepInsta, GfG "interview questions"): a heading or bold line that is a
  // question, followed by its answer, until the next question.
  function extractQA(root) {
    const isQuestion = (t) => t.length > 8 && t.length < 400 && !isPromo(t) && (/\?$/.test(t) || /^(q|question)\s*\d+/i.test(t));
    const nodes = [...root.querySelectorAll('h2, h3, h4, h5, p, li, strong, b, pre')].filter(el => !inClutter(el, root));
    const out = [];
    let cur = null;
    nodes.forEach(el => {
      const t = clean(el.textContent);
      if (!t) return;
      const headingish = /^H[2-5]$/.test(el.tagName) || (/^(STRONG|B)$/.test(el.tagName) && el.parentElement && clean(el.parentElement.textContent) === t);
      if (headingish && isQuestion(t)) {
        cur = { text: stripQLabel(t).replace(/^[:.)\-\s]+/, ''), answers: [], _parts: [] };
        out.push(cur);
        return;
      }
      if (headingish && /^H[2-4]$/.test(el.tagName)) { cur = null; return; }
      if (cur && /^(P|LI|PRE)$/.test(el.tagName) && cur._parts.join(' ').length < 2500) {
        cur._parts.push((el.tagName === 'LI' ? '- ' : '') + (el.tagName === 'PRE' ? el.innerText : t).replace(/^(ans(wer)?|solution)\s*[:.-]\s*/i, ''));
      }
    });
    return out.map(q => ({ text: q.text, answers: q._parts.length ? [q._parts.join('\n')] : [] }))
              .filter(q => q.text.length > 8);
  }

  // One article page -> payload parts. Q&A pages give questions with answers; write-ups give an experience.
  function readArticlePage(inBackgroundTab = false) {
    if (inBackgroundTab) removeOverlays();     // never alter a page the user is looking at
    const root = document.querySelector('article, .entry-content, [class*="post-content" i], main') || document.body;
    const qa = extractQA(root);
    const xp = extractArticle();
    if (qa.length >= 3 && xp.rounds.length < 2) {
      return { questions: qa.map(q => sourced(q, xp)), reviews: [], experiences: [] };
    }
    const byText = new Map(qa.map(q => [q.text, q]));
    xp.questions = xp.questions.map(q => ({ ...q, answers: (byText.get(q.text) || q).answers }));
    return { questions: xp.questions.map(q => sourced(q, xp)), reviews: [], experiences: [xp] };
  }

  // One article = one experience: title, date, rounds (from headings), questions, write-up.
  function extractArticle() {
    const root = document.querySelector('article, .entry-content, [class*="post-content" i], [class*="discuss" i] [class*="content" i], main') || document.body;
    const h1 = root.querySelector('h1') || document.querySelector('h1');
    const title = clean(h1 && h1.textContent);
    const xp = emptyExperience();
    xp.role = title.replace(/\s*[-|:]\s*GeeksforGeeks.*$/i, '');
    xp.date = clean((document.querySelector('time') || {}).textContent || '');
    readWriteUp(root, xp);
    return xp;
  }

  // Rounds, questions, tips, date and outcome of a free-form write-up, read from top to bottom.
  function readWriteUp(root, xp) {
    let round = null;
    let section = 'intro';
    let problem = null;        // a numbered problem's title, waiting for its statement
    let last = null;
    const intro = [];
    const add = (t) => {
      t = stripQLabel(t);
      last = xp.questions.find(q => q.text === t);
      if (last) addRounds(last, [roundKind(round)]);
      else { last = { text: t, answers: [], round_type: roundKind(round) }; xp.questions.push(last); }
    };
    const list = chunks(root);
    for (const c of list) {
      const { el, text } = c;
      if (el.tagName === 'H1' || UI_TEXT.test(text)) continue;
      if (!xp.date) {
        const d = text.length < 80 && /^(last updated|published|updated|posted)\b/i.test(text) && text.match(DATE_RE);
        if (d) { xp.date = d[0]; continue; }
      }
      const verdict = text.match(/^(?:final )?(?:verdict|outcome|result|status)\s*[:\-–]\s*(.{3,40})$/i);
      if (verdict && /select|reject|offer|hired|pass|fail|waitlist|pending|no response/i.test(verdict[1])) { xp.outcome = verdict[1].replace(/\.$/, ''); continue; }
      if (isHeading(c)) {
        const name = text.replace(/[:：]$/, '');
        if (THE_END.test(name)) break;
        if (/^(faqs?|frequently asked questions)$/i.test(name)) { section = 'skip'; round = null; continue; }   // about applying, not asked in it
        problem = last = null;
        if (section === 'skip' && !isRoundName(name)) continue;
        if (TIPS.test(name)) { section = 'tips'; round = null; }
        else if (isRoundName(name)) { section = 'round'; round = openRound(xp, name); }
        else if (/\?$/.test(name) && looksAsked(name)) add(name);
        else if (round && /^\d+[.)]\s/.test(name)) problem = stripQLabel(name);
        else if (/^H[1-3]$/.test(el.tagName)) { section = 'intro'; round = null; }     // another part of the page
        continue;
      }
      if (isPromo(text) || section === 'skip') continue;
      if (section === 'tips') { addLine(xp, 'tips', text); continue; }
      if (last && CONTINUES.test(text)) { last.text += ' ' + text; continue; }
      if (round && nameRound(round, text)) continue;
      if (problem) {
        add(/\b(questions?|problems?)$/i.test(problem) ? text : `${problem}: ${text}`);
        problem = null;
        continue;
      }
      // "Then he asked: What is paging?" -> the question without the story before it
      const parts = splitGlued(text).map(t => /\?$/.test(t) && !TASK.test(t) ? t.split(/(?<=[.!:])\s+/).pop() : t);
      const story = el.tagName !== 'LI' && /\b(interviewer|round|then|asked)\b/i;      // prose: only what is clearly asked
      const asked = parts.map(stripQLabel).filter(t => looksAsked(t) && (/\?$/.test(t) || !story || (round && !story.test(t))));
      // in a round's list where most items are clearly questions, the short ones are too ("Minimum window substring")
      const items = round && el.tagName === 'LI' ? [...el.parentElement.children].map(textOf) : [];
      if (!asked.length && items.filter(looksAsked).length * 2 >= items.length && items.length > 1 && text.length > 5 && !CHATTER.test(text) && !ME.test(text)) asked.push(text);
      if (asked.length) asked.forEach(add); else last = null;
      if (round) addLine(round, 'detail', text);
      else if (intro.join(' ').length < 900) intro.push(text);
    }
    xp.process = intro.join('\n');
    xp.outcome = xp.outcome || firstPersonOutcome(list.map(c => c.text).join(' '));
    xp.questions = xp.questions.slice(0, 40);
  }

  async function settle() {
    // single-page apps keep rendering after load: check every 300 ms and go on once the text has stopped
    // changing for about a second (at most ~7 s for slow pages)
    let last = -1;
    let stable = 0;
    for (let i = 0; i < 24; i++) {
      await sleep(300);
      const len = document.body ? document.body.innerText.length : 0;
      stable = len === last && len > 500 ? stable + 1 : 0;
      if (stable >= 3) break;
      last = len;
    }
  }

  async function researchMode() {
    const job = await send({ type: 'research:whoami' });
    if (!job) return;
    btn.style.display = 'none';
    await settle();

    const fail = (status) => send({ type: 'research:result', status, url: location.href, detail: pageDetail(), outline: domOutline() });
    // Automatic checks ("Just a moment...") usually finish by themselves in a real browser within
    // seconds; give the site's own check time before asking the user. Nothing here bypasses it.
    for (let i = 0; i < 10 && looksBlocked(); i++) await sleep(2000);
    if (looksBlocked()) return fail('blocked');

    // Reddit (old.reddit.com, plain HTML): queue the best threads from search, then read each one
    if (SOURCE === 'Reddit') {
      if (/\/comments\//.test(location.pathname)) {
        const xp = extractRedditThread();
        if (!xp) return send({ type: 'research:partial', payload: { questions: [], reviews: [], experiences: [] }, url: location.href });
        const payload = { source: SOURCE, url: location.href, company_name: job.company,
                          questions: xp.questions.map(q => sourced(q, xp)), reviews: [], experiences: [xp] };
        return send({ type: 'research:partial', payload, url: location.href });
      }
      const threads = redditThreadLinks(job.company);
      if (threads.length) return send({ type: 'research:queue', urls: threads.slice(0, 4), step: `reading ${Math.min(threads.length, 4)} threads` });
      return fail(looksLikeLoginWall() ? 'login' : 'not-found');
    }

    // Indeed: the company page may be missing from search; try its usual address directly
    if (SOURCE === 'Indeed') {
      const guesses = indeedGuesses(job.company);
      const notFoundPage = /not found|page doesn.t exist|can.t find|404/i.test(document.title + ' ' + (document.body ? document.body.innerText.slice(0, 800) : ''));
      if (isInterviewPage() && notFoundPage) {
        const next = guesses.find(u => !location.href.startsWith(u));
        if (next) return send({ type: 'research:navigate', url: next, step: 'trying another company page' });
        return fail('not-found');
      }
      if (!isInterviewPage() && !findInterviewUrl(job.company)) {
        if (guesses[0]) return send({ type: 'research:navigate', url: guesses[0], step: 'opening company page' });
      }
    }

    // Article sources (GeeksforGeeks, LeetCode Discuss, PrepInsta, Code360): queue a few articles, read each
    if (ARTICLE_SOURCES[SOURCE] && looksNotFound()) {
      if (job.reading) return send({ type: 'research:partial', payload: { questions: [], reviews: [], experiences: [] }, url: location.href });
      const next = job.located ? null : ARTICLE_SOURCES[SOURCE].fallback(job.company);   // a located page needs no guessing
      if (next && next !== location.href) return send({ type: 'research:navigate', url: next, step: 'opening the company page' });
      return fail('not-found');
    }
    if (ARTICLE_SOURCES[SOURCE]) {
      if (job.reading || isArticlePage()) {
        const payload = { source: SOURCE, url: location.href, company_name: job.company, ...readArticlePage(true) };
        return send({ type: 'research:partial', payload, url: location.href });
      }
      const links = articleLinks(job.company, job.match || []);
      if (links.length) return send({ type: 'research:queue', urls: links.slice(0, 4), step: `reading ${Math.min(links.length, 4)} articles` });
      const next = job.located ? null : ARTICLE_SOURCES[SOURCE].fallback(job.company);
      if (next && next !== location.href) return send({ type: 'research:navigate', url: next, step: 'opening company page' });
      return fail(looksLikeLoginWall() ? 'login' : 'not-found');
    }

    if (!isInterviewPage()) {
      // look for the company's interview link first: header "Sign in" text is not a wall
      const next = findInterviewUrl(job.company);
      if (next && next !== location.href) return send({ type: 'research:navigate', url: next, step: 'opening interview page' });
      return fail(looksLikeLoginWall() ? 'login' : 'not-found');
    }

    const { questions, reviews, experiences } = collect();
    if (!questions.length && !reviews.length && !experiences.length) return fail(looksLikeLoginWall() ? 'login' : 'empty');
    send({
      type: 'research:result', status: 'done', url: location.href,
      payload: { source: SOURCE, url: location.href, company_name: job.company, questions, reviews, experiences }
    });
  }

  // ---------- sign-in tab: Prepify asked the user to sign in here; report when the wall is gone ----------
  async function loginWatch() {
    const info = await send({ type: 'login:whoami' });
    if (!info) return;
    btn.style.display = 'none';
    const onAuthPage = () => /\/(login|signin|sign-in|account|auth|oauth|profile\/login|member)\b/i.test(location.pathname);
    const cleared = () => document.body && document.body.innerText.length > 500
      && !onAuthPage() && !looksBlocked() && !looksLikeLoginWall();
    await settle();
    // sign-in often finishes without a full reload, so keep checking for ~10 minutes
    for (let i = 0; i < 200; i++) {
      if (cleared()) { send({ type: 'login:cleared' }); return; }
      await sleep(3000);
    }
  }

  researchMode();
  loginWatch();
})();
