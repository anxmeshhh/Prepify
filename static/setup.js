/* Prepify: first run on the person's own PC: their own Groq API key for the AI features (saved only in this
   computer's settings). Uses helpers from search.js ($, esc, getJson, toast, auth, rerender) at call time. */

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

// ---------- on start ----------
async function checkSetup() {
  try { localStorage.removeItem('prepify.profile'); } catch (e) { /* storage blocked */ }   // name and Gmail older versions kept
  try {
    SETUP.status = await getJson('/api/setup');
  } catch (e) {
    return;                                  // server unreachable: the page shows its own error
  }
  if (!SETUP.status.local) return;          // a hosted copy has no first-run setup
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
