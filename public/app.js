import { normalizeRoom, roomIssues } from '/src/geometry.js';
import { fromFitPreserving } from '/planner/bridge.js';
import { wrightBusy } from '/planner/wright.js';
import { cachedConfig, loadConfig } from '/planner/config.js';
import { initSettings, openSettings } from '/planner/settings.js';
import { byokHeaders, byokSource, offerByok, openByokSettings } from '/planner/byok.js';
import {
  ATTACH_ATTEMPTS,
  ATTACH_MAX_CHARS,
  checkImageFile,
  encodeStep,
  fitScale,
  verdictCopy,
} from '/src/chat-core.js';

const $ = (id) => document.getElementById(id);
const PROMPTS = [
  'Add a sofa, a coffee table in front of it, a TV on a stand and a plant in the corner',
  'Turn this room into a home office with a desk, a chair and a bookshelf',
  'Fit a double bed, two nightstands and a wardrobe without blocking the door',
];
let planner = null;
let history = [];
let sending = false;
let askController = null;
let lastAsk = null;
let attachment = null;
let configured = true;
let greeting = null;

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
  checkImageFile(file);
  const bitmap = await loadImage(file);
  const w0 = bitmap.width || bitmap.naturalWidth,
    h0 = bitmap.height || bitmap.naturalHeight;
  let scale = fitScale(w0, h0);
  for (let attempt = 0; attempt < ATTACH_ATTEMPTS; attempt++) {
    const step = encodeStep(w0, h0, attempt, scale);
    const canvas = document.createElement('canvas');
    canvas.width = step.width;
    canvas.height = step.height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, step.width, step.height);
    ctx.drawImage(bitmap, 0, 0, step.width, step.height);
    const dataUrl = canvas.toDataURL('image/jpeg', step.quality);
    if (dataUrl.length <= ATTACH_MAX_CHARS) {
      if (bitmap.close) bitmap.close();
      return { dataUrl, name: file.name || 'image', width: step.width, height: step.height };
    }
    scale = step.nextScale;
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

function syncRoomLabel() {
  const label = $('wrightRoom');
  if (label) label.textContent = ($('roomBtnName') && $('roomBtnName').textContent.trim()) || '';
}

function renderChips() {
  const box = $('chips');
  if (!box) return;
  const show = configured && !sending && history.length === 0;
  box.hidden = !show;
  if (!show) {
    box.replaceChildren();
    return;
  }
  box.replaceChildren(
    ...PROMPTS.map((text) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn';
      b.textContent = text;
      b.addEventListener('click', () => {
        const input = $('prompt');
        if (!input || sending) return;
        input.value = text;
        const form = $('composer');
        if (form) form.requestSubmit();
      });
      return b;
    }),
  );
}

function applyConfig(next) {
  configured = next;
  const p = $('prompt');
  if (p) p.placeholder = configured ? 'Tell Wright what you want in the room…' : 'Power up Wright in Settings';
  syncComposer();
}

function syncMessengerSettings() {
  const button = $('messengerSettings');
  if (!button) return;
  if (!cachedConfig().readOnly) {
    button.title = 'Settings';
    button.setAttribute('aria-label', 'Settings');
    return;
  }
  const label =
    byokSource() === 'personal'
      ? 'Settings — using your Fireworks key'
      : 'Settings — using shared key';
  button.title = label;
  button.setAttribute('aria-label', label);
}

function syncComposer() {
  const input = $('prompt'),
    sendBtn = $('send'),
    offline = $('chatOffline');
  if (input) input.disabled = !configured;
  if (sendBtn) sendBtn.disabled = !configured || sending;
  if (offline) offline.hidden = configured;
  renderChips();
}

function resetChat() {
  if (askController) {
    askController.abort();
    askController = null;
  }
  history = [];
  lastAsk = null;
  const box = $('messages');
  if (box && greeting) {
    const chips = $('chips');
    box.replaceChildren(greeting.cloneNode(true));
    if (chips) box.append(chips);
  }
  setAttachment(null);
  syncRoomLabel();
  syncComposer();
  scrollMessages();
}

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
  const tools = trace.filter((t) => t.type === 'tool');
  if (!tools.length) return null;
  const details = document.createElement('details');
  const summary = document.createElement('summary');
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

function restorePrompt(message) {
  const input = $('prompt');
  if (input && message && !input.value) input.value = message;
}

function quotaActions(grant, message, image) {
  const row = document.createElement('div');
  row.className = 'msg-actions';
  const use = document.createElement('button');
  use.type = 'button';
  use.className = 'btn';
  use.textContent = 'Use your own Fireworks key';
  use.addEventListener('click', () => {
    offerByok(grant, () => {
      restorePrompt(message);
      if (image && !attachment) setAttachment(image);
      const input = $('prompt');
      if (input) input.focus();
      pushMessage('assistant', 'Your key is ready for this chat session. Press Send to retry your message.');
    });
    row.remove();
  });
  const later = document.createElement('button');
  later.type = 'button';
  later.className = 'btn';
  later.textContent = 'Try later';
  later.addEventListener('click', () => row.remove());
  row.append(use, later);
  return row;
}
async function sendPrompt(text, image = null) {
  if (sending || !configured) return;
  const message = text.trim();
  if (!message && !image) return;
  sending = true;
  wrightBusy('ai', true);
  syncComposer();
  pushMessage('user', message, null, image);
  const pending = pushMessage('assistant', 'Planning…');
  pending.classList.add('thinking');
  const ctl = new AbortController();
  askController = ctl;
  try {
    const res = await fetch('/api/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...byokHeaders() },
      body: JSON.stringify({
        room: planner.getRoom(),
        message,
        history,
        image: image ? image.dataUrl : null,
      }),
      signal: ctl.signal,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const error = new Error((data && data.error) || `Request failed (HTTP ${res.status}).`);
      error.payload = data;
      throw error;
    }
    if (!data) throw new Error('The server returned an unexpected response.');
    pending.remove();
    const historyText = message || 'Use the attached image as context.';
    history = [
      ...history,
      { role: 'user', content: historyText },
      { role: 'assistant', content: data.reply },
    ].slice(-8);
    lastAsk = data;
    const steps = Array.isArray(data.steps) ? data.steps : [];
    const finalRoom = steps.length && steps.at(-1) && steps.at(-1).room ? steps.at(-1).room : data.room;
    if (finalRoom) {
      planner.setDecRoom(fromFitPreserving(finalRoom, planner.toDec()));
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
    if (e && e.name === 'AbortError') return;
    pending.remove();
    if (image && !attachment) setAttachment(image);
    restorePrompt(message);
    const payload = e && e.payload;
    const quota = payload && payload.code === 'provider_quota' && payload.byok && payload.byok.grant;
    const text = e && e.message ? e.message : 'Wright could not reach the model service.';
    if (quota) pushMessage('error', text, quotaActions(payload.byok.grant, message, image));
    else pushMessage('error', text);
  } finally {
    if (askController === ctl) askController = null;
    sending = false;
    wrightBusy('ai', false);
    syncComposer();
    const prompt = $('prompt');
    if (prompt && !$('messenger').hidden) prompt.focus();
  }
}

async function init() {
  planner = await waitForPlanner();
  planner.onRoomChange(() => renderVerdict());
  renderVerdict();
  const box = $('messages');
  if (box && box.firstElementChild) greeting = box.firstElementChild.cloneNode(true);
  syncRoomLabel();
  const resetBtn = $('chatReset');
  if (resetBtn)
    resetBtn.addEventListener('click', () => {
      resetChat();
      const p = $('prompt');
      if (p && configured && !$('messenger').hidden) p.focus();
    });
  window.addEventListener('fitwright:room-context', () => resetChat());
  window.addEventListener('wright:open', () => syncRoomLabel());
  initSettings();
  const messengerSettings = $('messengerSettings');
  if (messengerSettings)
    messengerSettings.addEventListener('click', () => {
      if (cachedConfig().readOnly) openByokSettings();
      else openSettings();
    });
  window.addEventListener('fitwright:byok', syncMessengerSettings);
  window.addEventListener('fitwright:config', (e) => {
    const cfg = (e && e.detail) || {};
    applyConfig(Boolean(cfg.configured));
    syncMessengerSettings();
  });
  loadConfig().then((cfg) => {
    applyConfig(Boolean(cfg.configured));
    syncMessengerSettings();
  });
  syncMessengerSettings();
  syncComposer();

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
