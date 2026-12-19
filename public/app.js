/* Fitwright chat + geometry verdict glue around the 3D planner (planner3d.js). */
import { normalizeRoom, roomIssues } from '/geometry.js';
import { fromFitPreserving } from '/planner/bridge.js';
import { wrightBusy } from '/planner/wright.js';

const $ = id => document.getElementById(id);
let planner = null;
let history = [];
let sending = false;
let lastAsk = null;

function waitForPlanner() {
  if (window.__fitwrightPlanner) return Promise.resolve(window.__fitwrightPlanner);
  return new Promise(resolve => {
    const t = setInterval(() => {
      if (window.__fitwrightPlanner) { clearInterval(t); resolve(window.__fitwrightPlanner); }
    }, 30);
  });
}

/* ---------- geometry verdict ---------- */

function verdictCopy(issues) {
  const errors = issues.filter(i => i.level === 'error');
  const warnings = issues.filter(i => i.level === 'warning');
  if (errors.length) return { cls: 'v-no', badge: 'Doesn’t fit', text: `${errors.length} problem${errors.length === 1 ? '' : 's'} blocks this layout.` };
  if (warnings.length) return { cls: 'v-trade', badge: 'Fits, with trade-offs', text: `${warnings.length} thing${warnings.length === 1 ? '' : 's'} to watch.` };
  return { cls: 'v-fits', badge: 'All clear', text: 'No overlaps, blocked doors or tight walkways.' };
}

function renderVerdict() {
  if (!planner) return;
  const room = planner.getRoom();
  const result = roomIssues(room);
  const list = result.issues || [];
  const verdict = $('verdict');
  const badge = $('verdict-badge');
  const text = $('verdict-text');
  const issues = $('issues');
  const copy = verdictCopy(list);
  if (verdict) verdict.className = `verdict ${copy.cls}`;
  if (badge) badge.textContent = copy.badge;
  if (text) text.textContent = copy.text;
  if (issues) {
    issues.textContent = '';
    if (!list.length) {
      const clear = document.createElement('div');
      clear.className = 'clear';
      clear.textContent = 'Checked: overlaps, walkways, door swing, TV distance.';
      issues.append(clear);
      return;
    }
    for (const issue of list) {
      const row = document.createElement('div');
      row.className = `issue ${issue.level === 'error' ? 'error' : 'warning'}`;
      const ic = document.createElement('span');
      ic.className = 'ic';
      ic.textContent = issue.level === 'error' ? '✕' : '!';
      const tx = document.createElement('span');
      tx.className = 'tx';
      tx.textContent = issue.message;
      row.append(ic, tx);
      if (issue.items && issue.items.length) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = 'Show';
        btn.addEventListener('click', () => {
          planner.select(issue.items[0]);
        });
        row.append(btn);
      }
      issues.append(row);
    }
  }
}

/* ---------- chat ---------- */

function scrollMessages() {
  const box = $('messages');
  if (box) requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
}

function renderFormatted(el, text) {
  for (const line of String(text).split('\n')) {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    for (const part of parts) {
      if (!part) continue;
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        const strong = document.createElement('strong');
        strong.textContent = part.slice(2, -2);
        el.append(strong);
      } else {
        el.append(document.createTextNode(part));
      }
    }
    el.append(document.createElement('br'));
  }
  if (el.lastChild && el.lastChild.nodeName === 'BR') el.lastChild.remove();
}

function pushMessage(role, text, extra = null) {
  const box = $('messages');
  if (!box) return document.createElement('div');
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  const p = document.createElement('p');
  renderFormatted(p, text);
  div.append(p);
  if (extra) div.append(extra);
  box.append(div);
  scrollMessages();
  return div;
}

function traceDetails(trace) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const tools = trace.filter(t => t.type === 'tool');
  summary.textContent = `${tools.length} tool call${tools.length === 1 ? '' : 's'} — how the geometry engine decided`;
  details.append(summary);
  const ol = document.createElement('ol');
  for (const t of tools) {
    const li = document.createElement('li');
    const code = document.createElement('code');
    code.textContent = t.name;
    li.append(code, ` — ${t.summary}`);
    ol.append(li);
  }
  details.append(ol);
  return details;
}

async function sendPrompt(text) {
  if (sending) return;
  const message = text.trim();
  if (!message) return;
  sending = true;
  wrightBusy('ai', true);
  const sendBtn = $('send');
  if (sendBtn) sendBtn.disabled = true;
  pushMessage('user', message);
  const pending = pushMessage('assistant', 'Thinking…');
  pending.classList.add('thinking');
  try {
    const res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room: planner.getRoom(), message, history }),
    });
    const data = await res.json().catch(() => ({}));
    pending.remove();
    if (!res.ok) {
      pushMessage('error', data.error || `Request failed (${res.status}).`);
      return;
    }
    history = [...history, { role: 'user', content: message }, { role: 'assistant', content: data.reply }].slice(-8);
    lastAsk = data;
    if (Array.isArray(data.steps) && data.steps.length) {
      // One checkpoint per mutating tool call, so Undo steps back through the AI's changes.
      for (const step of data.steps) {
        if (step && step.room) planner.setDecRoom(fromFitPreserving(step.room, planner.toDec()));
      }
      renderVerdict();
    } else if (data.room) {
      planner.setDecRoom(fromFitPreserving(data.room, planner.toDec()));
      renderVerdict();
    }
    const meta = document.createElement('span');
    meta.className = 'meta';
    const tokens = data.usage ? ` · ${data.usage.total_tokens} tokens` : '';
    meta.textContent = `Model: ${data.model || 'auto'}${tokens}`;
    const div = pushMessage('assistant', data.reply || 'Done.', traceDetails(data.trace || []));
    div.append(meta);
    scrollMessages();
    if (data.photo && data.photo.requested) {
      const note = pushMessage('assistant', 'Rendering a photo of the room…');
      note.classList.add('thinking');
      const result = planner.renderPhoto ? await planner.renderPhoto({ samples: data.photo.samples || 64 }) : { ok: false, error: 'Photo rendering is not available in this planner.' };
      note.remove();
      if (result.ok) pushMessage('assistant', `Photo rendered (${result.samples} passes) and saved as a PNG.`);
      else pushMessage('error', result.error || 'Could not render the photo.');
    }
  } catch (e) {
    pending.remove();
    pushMessage('error', `Could not reach the server: ${e.message}`);
  } finally {
    sending = false;
    wrightBusy('ai', false);
    if (sendBtn) sendBtn.disabled = false;
    const prompt = $('prompt');
    if (prompt) prompt.focus();
  }
}

/* ---------- provider pill ---------- */

async function loadProvider() {
  const provider = $('provider');
  const label = $('provider-label');
  if (!provider || !label) return;
  try {
    const res = await fetch('/api/config');
    const cfg = await res.json();
    if (cfg.provider === 'nexus') {
      provider.classList.add('ready');
      label.textContent = `Nexus → ${cfg.model === 'auto' ? 'auto-routed model' : cfg.model}`;
    } else {
      provider.classList.add('off');
      label.textContent = 'Nexus not configured — chat is off, planner works';
    }
  } catch {
    provider.classList.add('off');
    label.textContent = 'Nexus not reachable — planner works';
  }
}

/* ---------- wiring ---------- */

async function init() {
  planner = await waitForPlanner();
  planner.onRoomChange(() => renderVerdict());
  renderVerdict();

  const composer = $('composer');
  if (composer) composer.addEventListener('submit', e => {
    e.preventDefault();
    const input = $('prompt');
    if (!input) return;
    const text = input.value;
    if (!text.trim()) return;
    input.value = '';
    sendPrompt(text);
  });
  const prompt = $('prompt');
  if (prompt) prompt.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      composer.requestSubmit();
    }
  });

  loadProvider();

  window.__fitwright = {
    get room() { return planner.getRoom(); },
    get lastAsk() { return lastAsk; },
    setRoom(r) { planner.setRoom(normalizeRoom(r)); renderVerdict(); },
    issues: () => roomIssues(planner.getRoom()),
  };
}

init();
