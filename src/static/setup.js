/* Prepify: what a person adds once: the Chrome extension, and their own Groq API key for the AI features (saved only
   in this computer's settings). The steps with pictures are on /guide (templates/guide.html). Uses helpers from search.js ($, esc, getJson, toast, auth, rerender) at call time. */

const SETUP = { status: null };

function setupModal(id, html, { closable = false } = {}) {
  let el = $('#' + id);
  if (el) return el;                       // already open: never wipe what the person is typing
  {
    el = document.createElement('div');
    el.id = id;
    el.className = 'modal';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    document.body.appendChild(el);
    if (closable) el.addEventListener('click', (e) => { if (e.target === el) el.remove(); });
  }
  el.innerHTML = html;
  return el;
}

// ---------- the person's own Groq key ----------
function openGroqKey(firstRun = false) {
  const el = setupModal('groq-modal', `
    <form class="modal-box welcome-box" id="groq-form" aria-labelledby="groq-title" novalidate>
      <h2 id="groq-title">Add your Groq API key</h2>
      <p class="modal-sub">Free, and it takes about a minute</p>
      <p class="modal-sub">Prepify's AI features (tidying questions, reading job descriptions, the company brief and model answers)
        run on your own Groq key. It's saved only in this computer's settings.</p>
      <ol class="login-steps">
        <li>Open <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer">console.groq.com/keys</a> and sign in.</li>
        <li>Click <b>Create API key</b> and copy it.</li>
        <li>Paste it below.</li>
      </ol>
      <p class="modal-sub"><a href="/guide#groq" target="_blank" rel="noopener">See the steps with pictures</a></p>
      <div class="field">
        <label for="groq-key">Groq API key</label>
        <input id="groq-key" name="groq-key" type="password" autocomplete="off" spellcheck="false" placeholder="gsk_…" required />
      </div>
      <div class="form-error hidden" id="groq-error" role="alert"></div>
      <div class="actions">
        <button class="btn primary" type="submit" id="groq-go">Save key</button>
        <button class="btn small" type="button" id="groq-skip">${firstRun ? 'Skip for now' : 'Cancel'}</button>
      </div>
      ${firstRun ? '<p class="modal-note">Without a key everything except the AI features works. You can add it later from the side panel.</p>' : ''}
    </form>`, { closable: !firstRun });
  setTimeout(() => $('#groq-key').focus(), 0);
  $('#groq-skip').onclick = () => el.remove();
  $('#groq-form').onsubmit = async (e) => {
    e.preventDefault();
    const err = $('#groq-error');
    const btn = $('#groq-go');
    err.classList.add('hidden');
    btn.disabled = true;
    btn.textContent = 'Checking the key…';
    try {
      const r = await getJson('/api/setup/groq', { method: 'POST', body: JSON.stringify({ key: $('#groq-key').value.trim() }) });
      if (r.ai) auth.ai = r.ai;
      if (SETUP.status) SETUP.status.groq_key = true;
      el.remove();
      renderSetupBars();
      toast('Groq key saved. AI features are ready.');
      rerender();
    } catch (ex) {
      err.textContent = ex.message;
      err.classList.remove('hidden');
      btn.disabled = false;
      btn.textContent = 'Save key';
    }
  };
}

// ---------- the Chrome extension ----------
function openExtensionHelp(then) {
  const el = setupModal('ext-modal', `
    <div class="modal-box">
      <h2 id="ext-title">Prepify extension not added</h2>
      <p>Prepify needs its Chrome extension to bring in questions from the sites. You add it once, and the guide shows every click.</p>
      <p class="modal-note">Already added it? Reload this page.</p>
      <div class="actions">
        <a class="btn primary" href="/guide#extension" target="_blank" rel="noopener" id="ext-guide">Show me how</a>
        <button class="btn" type="button" onclick="location.reload()">Reload page</button>
        <button class="btn" type="button" id="ext-later">Later</button>
      </div>
    </div>`);
  el.setAttribute('aria-labelledby', 'ext-title');
  $('#ext-later').onclick = () => { el.remove(); if (then) then(); };
  setTimeout(() => $('#ext-guide').focus(), 0);
}

// What is still missing, at the top of every page until it's added.
function renderSetupBars() {
  if (!SETUP.status) return;
  const ext = hasExtension() ? '' : `
    <div class="notice"><p><b>Prepify extension not added.</b> Without it, Prepify can't bring in results from the sites.</p>
      <a class="btn small" href="/guide#extension" target="_blank" rel="noopener">Show me how</a>
      <button class="btn small" type="button" onclick="location.reload()">Reload page</button></div>`;
  const key = SETUP.status.groq_key ? '' : `
    <div class="notice"><p><b>Groq API key not added.</b> Only the AI features need it, and it's free.</p>
      <a class="btn small" href="/guide#groq" target="_blank" rel="noopener">Show me how</a>
      <button class="btn small" type="button" data-setup-key>Add key</button></div>`;
  $$('[data-setup]').forEach(el => { el.innerHTML = ext + key; });
  $$('[data-setup-key]').forEach(b => b.onclick = () => openGroqKey(false));
}

// ---------- on start ----------
async function checkSetup() {
  try { localStorage.removeItem('prepify.profile'); } catch (e) { /* storage blocked */ }   // name and Gmail older versions kept
  try {
    SETUP.status = await getJson('/api/setup');
  } catch (e) {
    return;                                  // server unreachable: the page shows its own error
  }
  if (!SETUP.status.local) return;          // a hosted copy has no first-run setup
  renderSetupBars();
  if (location.hash === '#groq-key') {       // from the guide
    history.replaceState(history.state, '', location.pathname + location.search);
    openGroqKey(false);
  } else if (!hasExtension() && !sessionStorageFlag('prepify.ext.asked')) openExtensionHelp(askForKey);
  else askForKey();
}
function askForKey() {
  if (!SETUP.status.groq_key && !sessionStorageFlag('prepify.groq.asked')) openGroqKey(true);
}

// ask for the key once per browser session, not on every page load
function sessionStorageFlag(name) {
  try {
    if (sessionStorage.getItem(name)) return true;
    sessionStorage.setItem(name, '1');
  } catch (e) { /* storage blocked: ask anyway */ }
  return false;
}

window.addEventListener('load', checkSetup);
