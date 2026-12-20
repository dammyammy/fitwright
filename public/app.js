/* Messenger + geometry verdict glue around the 3D planner (planner3d.js): sends turns to /api/ask, shows tool traces. */
import { normalizeRoom, roomIssues } from '/geometry.js';
import { fromFitPreserving } from '/planner/bridge.js';
import { wrightBusy } from '/planner/wright.js';

const $ = (id) => document.getElementById(id);
let planner = null;
let history = [];
let sending = false;
let lastAsk = null;
let attachment = null;

/* ---------- image attachments ----------
   Photos are downscaled in the browser before upload: the server caps an attachment at 6 MB and the
   model only needs enough detail to read the room. Longest side 1568 px, JPEG, stepping quality down if needed. */
const ATTACH_MAX_SIDE = 1568;
const ATTACH_MAX_CHARS = 4_500_000;

function loadImage(file) {
  if (typeof createImageBitmap === 'function') return createImageBitmap(file);
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('decode failed'));
    };
    img.src = url;
  });
}

async function encodeAttachment(file) {
  if (!file || !/^image\//.test(file.type || ''))
    throw new Error('Choose an image file (PNG, JPEG, WebP or GIF).');
  if (file.size > 25 * 1024 * 1024) throw new Error('That image is over 25 MB. Use a smaller one.');
  const bitmap = await loadImage(file);
  const w0 = bitmap.width || bitmap.naturalWidth,
    h0 = bitmap.height || bitmap.naturalHeight;
  if (!w0 || !h0) throw new Error('That image could not be read.');
  let scale = Math.min(1, ATTACH_MAX_SIDE / Math.max(w0, h0));
  for (let attempt = 0; attempt < 4; attempt++) {
    const w = Math.max(1, Math.round(w0 * scale)),
      h = Math.max(1, Math.round(h0 * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bitmap, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86 - attempt * 0.1);
    if (dataUrl.length <= ATTACH_MAX_CHARS) {
      if (bitmap.close) bitmap.close();
      return { dataUrl, name: file.name || 'image', width: w, height: h };
    }
    scale *= 0.7;
  }
  if (bitmap.close) bitmap.close();
  throw new Error('That image is too large to attach. Try a smaller one.');
}

function setAttachment(next) {
  attachment = next;
  const row = $('attachRow'),
    thumb = $('attachThumb'),
    name = $('attachName');
  if (row) row.hidden = !next;
  if (next) {
    if (thumb) {
      thumb.src = next.dataUrl;
      thumb.alt = `Attached image: ${next.name}`;
    }
    if (name) name.textContent = next.name;
  } else {
    if (thumb) thumb.removeAttribute('src');
    if (name) name.textContent = '';
  }
  const btn = $('attachBtn');
  if (btn) btn.setAttribute('aria-label', next ? 'Replace attached image' : 'Attach an image');
}

function waitForPlanner() {
  if (window.__fitwrightPlanner) return Promise.resolve(window.__fitwrightPlanner);
  return new Promise((resolve) => {
    const t = setInterval(() => {
      if (window.__fitwrightPlanner) {
        clearInterval(t);
        resolve(window.__fitwrightPlanner);
      }
    }, 30);
  });
}

/* ---------- geometry verdict ---------- */

function verdictCopy(issues) {
  const errors = issues.filter((i) => i.level === 'error');
  const warnings = issues.filter((i) => i.level === 'warning');
  if (errors.length)
    return {
      cls: 'v-no',
      badge: 'Doesn’t fit',
      text: `${errors.length} problem${errors.length === 1 ? '' : 's'} blocks this layout.`,
    };
  if (warnings.length)
    return {
      cls: 'v-trade',
      badge: 'Fits, with trade-offs',
      text: `${warnings.length} thing${warnings.length === 1 ? '' : 's'} to watch.`,
    };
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
  if (box)
    requestAnimationFrame(() => {
      box.scrollTop = box.scrollHeight;
    });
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

function pushMessage(role, text, extra = null, image = null) {
  const box = $('messages');
  if (!box) return document.createElement('div');
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  if (text) {
    const p = document.createElement('p');
    renderFormatted(p, text);
    div.append(p);
  }
  if (image) {
    const img = document.createElement('img');
    img.className = 'msg-attach';
    img.src = image.dataUrl;
    img.alt = `Attached image: ${image.name}`;
    div.append(img);
  }
  if (extra) div.append(extra);
  box.append(div);
  scrollMessages();
  return div;
}

function traceDetails(trace) {
  const details = document.createElement('details');
  const summary = document.createElement('summary');
  const tools = trace.filter((t) => t.type === 'tool');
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

async function sendPrompt(text, image = null) {
  if (sending) return;
  const message = text.trim();
  if (!message && !image) return;
  sending = true;
  wrightBusy('ai', true);
  const sendBtn = $('send');
  if (sendBtn) sendBtn.disabled = true;
  pushMessage('user', message, null, image);
  const pending = pushMessage('assistant', 'Planning…');
  pending.classList.add('thinking');
  try {
    const payload = { room: planner.getRoom(), message, history };
    if (image) payload.image = image.dataUrl;
    const res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    pending.remove();
    if (!res.ok) {
      if (image && !attachment) setAttachment(image);
      pushMessage('error', data.error || `Request failed (${res.status}).`);
      return;
    }
    const historyText = message || 'Use the attached image as context.';
    history = [
      ...history,
      { role: 'user', content: historyText },
      { role: 'assistant', content: data.reply },
    ].slice(-8);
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
    pushMessage('assistant', data.reply || 'Done.', traceDetails(data.trace || []));
    scrollMessages();
    if (data.photo && data.photo.requested) {
      const note = pushMessage('assistant', 'Rendering a photo of the room…');
      note.classList.add('thinking');
      const result = planner.renderPhoto
        ? await planner.renderPhoto({ samples: data.photo.samples || 64 })
        : { ok: false, error: 'Photo rendering is not available in this planner.' };
      note.remove();
      if (result.ok)
        pushMessage('assistant', `Photo rendered (${result.samples} passes) and saved as a PNG.`);
      else pushMessage('error', result.error || 'Could not render the photo.');
    }
  } catch (e) {
    pending.remove();
    if (image && !attachment) setAttachment(image);
    pushMessage('error', `Wright could not reach the server: ${e.message}`);
  } finally {
    sending = false;
    wrightBusy('ai', false);
    if (sendBtn) sendBtn.disabled = false;
    const prompt = $('prompt');
    if (prompt && !$('messenger').hidden) prompt.focus();
  }
}

/* ---------- wiring ---------- */

async function init() {
  planner = await waitForPlanner();
  planner.onRoomChange(() => renderVerdict());
  renderVerdict();

  const composer = $('composer');
  if (composer)
    composer.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('prompt');
      if (!input) return;
      const text = input.value;
      if (!text.trim() && !attachment) return;
      if (sending) return;
      const image = attachment;
      input.value = '';
      setAttachment(null);
      sendPrompt(text, image);
    });
  const attachBtn = $('attachBtn'),
    attachInput = $('attachInput');
  if (attachBtn && attachInput) attachBtn.addEventListener('click', () => attachInput.click());
  if (attachInput)
    attachInput.addEventListener('change', async () => {
      const file = attachInput.files && attachInput.files[0];
      attachInput.value = '';
      if (!file) return;
      try {
        setAttachment(await encodeAttachment(file));
        const prompt = $('prompt');
        if (prompt) prompt.focus();
      } catch (e) {
        pushMessage('error', e.message || 'Could not attach that image.');
      }
    });
  const attachRemove = $('attachRemove');
  if (attachRemove)
    attachRemove.addEventListener('click', () => {
      setAttachment(null);
      const p = $('prompt');
      if (p) p.focus();
    });
  const prompt = $('prompt');
  if (prompt)
    prompt.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        composer.requestSubmit();
      }
    });

  window.__fitwright = {
    get room() {
      return planner.getRoom();
    },
    get lastAsk() {
      return lastAsk;
    },
    setRoom(r) {
      planner.setRoom(normalizeRoom(r));
      renderVerdict();
    },
    issues: () => roomIssues(planner.getRoom()),
  };
}

init();
