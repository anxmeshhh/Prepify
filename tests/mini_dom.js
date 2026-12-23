// Just enough of a browser's DOM to run content.js on made-up pages in node, with no dependency.
const VOID = /^(br|hr|img|input|meta|link)$/;
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'" };
const decode = (t) => t.replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (_, e) => ENT[e]);
const BLOCK = /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|DIV|DL|DD|DT|FOOTER|FORM|H[1-6]|HEADER|LI|MAIN|NAV|OL|P|PRE|SECTION|TABLE|TR|UL)$/;

class Text { constructor(t) { this.nodeType = 3; this.data = t; } get textContent() { return this.data; } }
class El {
  constructor(tag, attrs, base) { this.nodeType = 1; this.tagName = tag.toUpperCase(); this.attrs = attrs; this.childNodes = []; this.parentElement = null; this.base = base; this.style = {}; }
  get children() { return this.childNodes.filter(n => n.nodeType === 1); }
  get id() { return this.attrs.id || ''; }
  get className() { return this.attrs.class || ''; }
  get href() { return this.attrs.href === undefined ? '' : new URL(this.attrs.href, this.base).href; }
  get dataset() { return Object.fromEntries(Object.entries(this.attrs).filter(([k]) => k.startsWith('data-')).map(([k, v]) => [k.slice(5).replace(/-(.)/g, (_, c) => c.toUpperCase()), v])); }
  getAttribute(n) { return n in this.attrs ? this.attrs[n] : null; }
  get textContent() { return this.childNodes.map(n => n.textContent).join(''); }
  get innerText() {
    const walk = (n) => n.nodeType === 3 ? n.data.replace(/\s+/g, ' ') : n.tagName === 'BR' ? '\n' : /^(SCRIPT|STYLE)$/.test(n.tagName) ? ''
      : n.tagName === 'PRE' ? '\n' + n.textContent + '\n' : (BLOCK.test(n.tagName) ? '\n' : '') + n.childNodes.map(walk).join('') + (BLOCK.test(n.tagName) ? '\n' : '');
    return walk(this).replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  get nextElementSibling() { const s = this.parentElement ? this.parentElement.children : []; return s[s.indexOf(this) + 1] || null; }
  get previousElementSibling() { const s = this.parentElement ? this.parentElement.children : []; return s[s.indexOf(this) - 1] || null; }
  get isConnected() { let n = this; while (n.parentElement) n = n.parentElement; return n.tagName === '#ROOT'; }
  get offsetParent() { return this.parentElement; }
  getBoundingClientRect() { return { height: 100 }; }
  remove() { const p = this.parentElement; if (p) p.childNodes.splice(p.childNodes.indexOf(this), 1); this.parentElement = null; }
  contains(o) { for (; o; o = o.parentElement) if (o === this) return true; return false; }
  closest(sel) { let n = this; while (n && n.tagName !== '#ROOT') { if (n.matches(sel)) return n; n = n.parentElement; } return null; }
  matches(sel, scope) { return split(sel, ',').some(s => fits(this, steps(s), scope)); }
  querySelectorAll(sel) {
    const out = [], parts = split(sel, ',').map(steps);
    const walk = (e) => e.children.forEach(c => { if (parts.some(p => fits(c, p, this))) out.push(c); walk(c); });
    walk(this);
    return out;
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  appendChild() {} addEventListener() {}
}
function split(s, ch) {                      // on ch, outside [] and ()
  const out = ['']; let depth = 0;
  for (const c of s) { if ('[('.includes(c)) depth++; if ('])'.includes(c)) depth--; if (c === ch && !depth) out.push(''); else out[out.length - 1] += c; }
  return out.map(x => x.trim()).filter(Boolean);
}
const steps = (s) => split(s.replace(/\s*>\s*/g, ' >'), ' ');
function one(e, s, scope) {
  if (s === ':scope') return e === scope;
  const re = /^([a-zA-Z][\w-]*|\*)|^\.([\w-]+)|^#([\w-]+)|^\[([\w-]+)(?:([*^$]?=)"([^"]*)"( i)?)?\]|^:not\(([^)]+)\)/;
  for (let rest = s; rest;) {
    const m = rest.match(re);
    if (!m) throw new Error('mini_dom: unsupported selector ' + s);
    rest = rest.slice(m[0].length);
    if (m[1] && m[1] !== '*' && e.tagName !== m[1].toUpperCase()) return false;
    if (m[2] && !e.className.split(/\s+/).includes(m[2])) return false;
    if (m[3] && e.id !== m[3]) return false;
    if (m[8] && e.matches(m[8])) return false;
    if (m[4]) {
      let v = e.getAttribute(m[4]), w = m[6];
      if (v === null) return false;
      if (m[7]) { v = v.toLowerCase(); w = w.toLowerCase(); }
      if (m[5] === '=' ? v !== w : m[5] === '*=' ? !v.includes(w) : m[5] === '^=' ? !v.startsWith(w) : m[5] === '$=' ? !v.endsWith(w) : false) return false;
    }
  }
  return true;
}
function fits(e, st, scope) {
  const s = st[st.length - 1], child = s.startsWith('>');
  if (!one(e, child ? s.slice(1) : s, scope)) return false;
  if (st.length === 1) return !child || e.parentElement === scope;
  for (let p = e.parentElement; p; p = child ? null : p.parentElement) if (fits(p, st.slice(0, -1), scope)) return true;
  return false;
}
function parse(html, base) {
  const root = new El('#root', {}, base);
  let cur = root;
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9]+)\s*>|<([a-zA-Z0-9]+)((?:\s+[\w-]+(?:="[^"]*")?)*)\s*\/?>|[^<]+/g;
  for (const m of html.matchAll(re)) {
    if (m[1]) { let n = cur; while (n !== root && n.tagName !== m[1].toUpperCase()) n = n.parentElement; if (n !== root) cur = n.parentElement; continue; }
    if (m[2]) {
      const attrs = {};
      for (const a of (m[3] || '').matchAll(/([\w-]+)(?:="([^"]*)")?/g)) attrs[a[1]] = decode(a[2] || '');
      const e = new El(m[2], attrs, base);
      e.parentElement = cur; cur.childNodes.push(e);
      if (!VOID.test(m[2].toLowerCase())) cur = e;
      continue;
    }
    if (!m[0].startsWith('<!')) cur.childNodes.push(new Text(decode(m[0])));
  }
  return root;
}
module.exports = { parse };
