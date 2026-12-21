import { loadConfig, cachedConfig, saveConfig, clearConfig, testConfig } from './config.js';
import { DEFAULT_MODEL, FIREWORKS_BASE_URL, parseBaseUrl, parseHostedBaseUrl } from '/src/provider-url.js';

let wired = false;
let busy = false;
let dialogMode = 'manual';
let selectedMode = 'fireworks';
let key = '';
let grant = '';
let providerMode = 'fireworks';
let activeBaseUrl = '';
let activeModel = '';
let retry = null;
let pendingGrant = '';
let authRequest = 0;
let requestController = null;

function el(id) {
  return document.getElementById(id);
}

function hasActiveByok() {
  return Boolean(key && grant);
}

function activeLabel() {
  return providerMode === 'fireworks' ? 'Fireworks key' : 'OpenAI-compatible key';
}

function setStatus(message, kind = '') {
  const box = el('settingsStatus');
  if (!box) return;
  box.textContent = message || '';
  box.hidden = !message;
  box.className = `settings-status${kind ? ` ${kind}` : ''}`;
}

function clearAvailable() {
  const cfg = cachedConfig();
  return cfg.readOnly ? hasActiveByok() : Boolean(cfg.configured);
}

function saveText() {
  const cfg = cachedConfig();
  if (!cfg.readOnly) return 'Save';
  return hasActiveByok() && providerMode === selectedMode ? 'Replace key' : 'Use my key';
}

function setBusy(next, action = '') {
  busy = next;
  for (const id of ['settingsSave', 'settingsTest', 'settingsClear', 'settingsCustom']) {
    const button = el(id);
    if (!button) continue;
    if (id === 'settingsClear') button.disabled = busy || !clearAvailable();
    else button.disabled = busy;
  }
  const save = el('settingsSave');
  if (save) save.textContent = busy ? (cachedConfig().readOnly ? 'Authorizing…' : 'Saving…') : saveText();
  const test = el('settingsTest');
  if (test) test.textContent = busy && action === 'test' ? 'Testing…' : 'Test connection';
}

function normalizeBaseUrl(value) {
  const raw = String(value || '').trim();
  try {
    return new URL(raw).toString().replace(/\/+$/, '');
  } catch {
    return raw.replace(/\/+$/, '');
  }
}

function values() {
  const custom = selectedMode === 'openai-compatible';
  const base = el('settingsBaseUrl');
  const model = el('settingsModel');
  const apiKey = el('settingsApiKey');
  return {
    baseUrl: custom && base ? base.value.trim() : FIREWORKS_BASE_URL,
    model: custom && model ? model.value.trim() : DEFAULT_MODEL,
    apiKey: apiKey ? apiKey.value.trim() : '',
  };
}

function canKeepLocalKey(v) {
  const cfg = cachedConfig();
  if (cfg.readOnly || !cfg.keySet) return false;
  return normalizeBaseUrl(cfg.baseUrl) === normalizeBaseUrl(v.baseUrl);
}

function updateKeyPlaceholder() {
  const input = el('settingsApiKey');
  if (!input) return;
  const cfg = cachedConfig();
  if (cfg.readOnly) {
    input.placeholder =
      selectedMode === 'fireworks' ? 'Paste your Fireworks API key' : 'Paste your provider API key';
    return;
  }
  input.placeholder =
    cfg.keySet && canKeepLocalKey(values())
      ? 'Stored in the OS keyring — leave blank to keep the current key'
      : selectedMode === 'fireworks'
        ? 'Paste your Fireworks API key'
        : 'Paste your provider API key';
}

function validateHosted(v) {
  if (selectedMode === 'openai-compatible') {
    if (!v.baseUrl) return { field: 'settingsBaseUrl', message: 'Enter the provider base URL.' };
    if (!parseHostedBaseUrl(v.baseUrl))
      return {
        field: 'settingsBaseUrl',
        message: 'Enter a public HTTPS provider base URL, for example https://api.openai.com/v1.',
      };
    if (!v.model) return { field: 'settingsModel', message: 'Enter a model name for your provider.' };
  }
  if (!v.apiKey)
    return {
      field: 'settingsApiKey',
      message: selectedMode === 'fireworks' ? 'Paste your Fireworks API key.' : 'Paste your provider API key.',
    };
  return null;
}

function validateLocal(v) {
  if (!v.baseUrl) return { field: 'settingsBaseUrl', message: 'Enter the provider base URL.' };
  if (!parseBaseUrl(v.baseUrl))
    return {
      field: 'settingsBaseUrl',
      message: 'Enter a valid http(s) provider base URL, for example https://api.openai.com/v1.',
    };
  if (!v.model) return { field: 'settingsModel', message: 'Enter a model name for your provider.' };
  if (!v.apiKey && !canKeepLocalKey(v))
    return { field: 'settingsApiKey', message: 'Enter an API key for this provider.' };
  return null;
}

function renderCopy() {
  const cfg = cachedConfig();
  const lede = el('providerSettingsLede');
  const fireworksHint = el('settingsFireworksHint');
  const customHint = el('settingsCustomHint');
  const keyLabel = el('settingsKeyLabel');
  const state = el('settingsState');
  const toggle = el('settingsCustom');
  const customFields = el('settingsCustomFields');
  const fireworksFields = el('settingsFireworksFields');
  const test = el('settingsTest');
  const clear = el('settingsClear');
  const cancel = el('settingsCancel');
  if (lede) {
    lede.textContent = cfg.readOnly
      ? 'Hosted Fitwright uses a shared server-managed Nexus Auto connection by default. You can bring your own provider key for this session; it stays in this tab only, is never saved to browser storage or logged, and is sent through the Fitwright Worker only to the provider you choose.'
      : 'Choose Fireworks or an OpenAI-compatible provider. The key is stored in the operating system credential store (Keychain, Credential Manager or Secret Service) and used only by the local Fitwright server to call your provider; the key never reaches browser storage.';
  }
  if (fireworksHint) {
    fireworksHint.textContent = cfg.readOnly
      ? 'Fireworks requests go through the Fitwright Worker to the fixed Fireworks endpoint. The shared key pays for the default connection; your own Fireworks account pays when you use your own key.'
      : 'Fireworks requests go through the local Fitwright server to the fixed Fireworks endpoint. Your Fireworks account pays for usage.';
  }
  if (customHint) {
    customHint.textContent = cfg.readOnly
      ? 'Requests go from this browser through the Fitwright Worker directly to the base URL you enter. Your key is sent only to that endpoint, and usage is billed by that provider, not Fitwright. Use a public HTTPS URL; localhost, private networks and redirects are blocked.'
      : 'Requests go from the local Fitwright server directly to the base URL you enter. Your key is sent only to that endpoint, and usage is billed by that provider, not Fitwright. http, https and local-network URLs are allowed.';
  }
  if (keyLabel) keyLabel.textContent = selectedMode === 'fireworks' ? 'Fireworks API key' : 'Provider API key';
  if (toggle) toggle.checked = selectedMode === 'openai-compatible';
  if (customFields) customFields.hidden = selectedMode !== 'openai-compatible';
  if (fireworksFields) fireworksFields.hidden = selectedMode === 'openai-compatible';
  if (test) test.hidden = Boolean(cfg.readOnly);
  if (clear) {
    clear.hidden = !clearAvailable();
    clear.textContent = cfg.readOnly ? 'Forget key' : 'Remove key';
  }
  if (cancel) cancel.textContent = dialogMode === 'quota' ? 'Try later' : 'Cancel';
  if (state) {
    if (cfg.readOnly) {
      if (hasActiveByok()) {
        state.textContent =
          providerMode === 'fireworks'
            ? `Active in this tab: your ${activeLabel()}`
            : `Active in this tab: your ${activeLabel()} at ${activeBaseUrl} · model ${activeModel}`;
        state.className = 'settings-state ok';
      } else if (cfg.configured) {
        state.textContent = `Shared Fitwright key active · Nexus Auto · model ${cfg.model}${cfg.baseUrl ? ` · ${cfg.baseUrl}` : ''}`;
        state.className = 'settings-state ok';
      } else {
        state.textContent = 'Hosted AI is not configured on this server yet. The planner and templates still work.';
        state.className = 'settings-state';
      }
    } else if (cfg.configured) {
      const where = cfg.persistent === false ? 'Saved in the OS keyring for this session' : 'Saved in the OS keyring';
      state.textContent = `Powered up · ${where} · model ${cfg.model}${cfg.baseUrl ? ` · ${cfg.baseUrl}` : ''}`;
      state.className = 'settings-state ok';
    } else if (cfg.available === false) {
      state.textContent = 'The OS credential store is not available. Unlock or install a system keyring (GNOME Keyring, KWallet or macOS/Windows credential storage) to save a key.';
      state.className = 'settings-state';
    } else {
      state.textContent = 'Wright is not powered up yet. Add a Fireworks or OpenAI-compatible provider key to use chat and space descriptions.';
      state.className = 'settings-state';
    }
  }
}

function fillForm() {
  const cfg = cachedConfig();
  const base = el('settingsBaseUrl');
  const model = el('settingsModel');
  const apiKey = el('settingsApiKey');
  if (base && model) {
    if (cfg.readOnly) {
      if (hasActiveByok() && providerMode === 'openai-compatible') {
        base.value = activeBaseUrl;
        model.value = activeModel;
      } else {
        base.value = '';
        model.value = '';
      }
    } else {
      base.value = cfg.baseUrl || '';
      model.value = cfg.model || '';
    }
  }
  if (apiKey) apiKey.value = '';
  renderCopy();
  updateKeyPlaceholder();
  setBusy(false);
}

function focusFirst() {
  if (selectedMode === 'openai-compatible') {
    const base = el('settingsBaseUrl');
    if (base) return base.focus();
  }
  const apiKey = el('settingsApiKey');
  if (apiKey) apiKey.focus();
}

function showDialog() {
  wire();
  const dlg = el('providerSettings');
  if (!dlg) return;
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else dlg.setAttribute('open', '');
  focusFirst();
}

function closeDialog(cancel) {
  authRequest += 1;
  busy = false;
  if (requestController) {
    requestController.abort();
    requestController = null;
  }
  pendingGrant = '';
  if (cancel) retry = null;
  const apiKey = el('settingsApiKey');
  if (apiKey) apiKey.value = '';
  setStatus('');
  setBusy(false);
  const dlg = el('providerSettings');
  if (!dlg) return;
  if (typeof dlg.close === 'function') {
    if (dlg.open) dlg.close();
  } else dlg.removeAttribute('open');
}

function explain(err) {
  return err && err.message ? err.message : 'Something went wrong.';
}

function failValidation(problem) {
  if (!problem) return false;
  setStatus(problem.message, 'error');
  const field = el(problem.field);
  if (field) field.focus();
  return true;
}

async function authorizeByok() {
  let nextGrant = dialogMode === 'quota' ? pendingGrant : '';
  if (!nextGrant) {
    const request = ++authRequest;
    const ctl = new AbortController();
    requestController = ctl;
    try {
      const res = await fetch('/api/byok/grant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
        signal: ctl.signal,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok)
        throw new Error((data && data.error) || `Could not start your own-key session (HTTP ${res.status}).`);
      nextGrant = data && typeof data.grant === 'string' ? data.grant : '';
      if (!nextGrant) throw new Error('The server did not authorize this own-key session. Try again.');
    } catch (err) {
      if (request !== authRequest || (err && err.name === 'AbortError')) return null;
      setBusy(false);
      setStatus(explain(err), 'error');
      return null;
    } finally {
      if (requestController === ctl) requestController = null;
    }
    if (request !== authRequest) return null;
  }
  return nextGrant;
}

async function submitHosted(v) {
  setBusy(true, 'save');
  setStatus('Authorizing this session…');
  const nextGrant = await authorizeByok();
  if (!nextGrant) return;
  key = v.apiKey;
  grant = nextGrant;
  providerMode = selectedMode;
  activeBaseUrl =
    selectedMode === 'openai-compatible' ? parseHostedBaseUrl(v.baseUrl) || v.baseUrl : FIREWORKS_BASE_URL;
  activeModel = selectedMode === 'fireworks' ? DEFAULT_MODEL : v.model;
  const apiKey = el('settingsApiKey');
  if (apiKey) apiKey.value = '';
  setBusy(false);
  notify();
  const callback = retry;
  retry = null;
  closeDialog(false);
  if (typeof callback === 'function') callback();
}

async function submitLocal(v) {
  setBusy(true, 'save');
  setStatus('Saving…');
  try {
    await saveConfig(v);
    fillForm();
    setStatus('Wright is powered up.', 'ok');
    setTimeout(() => closeDialog(false), 700);
  } catch (err) {
    setBusy(false);
    setStatus(explain(err), 'error');
  }
}

function wire() {
  if (wired) return;
  const dlg = el('providerSettings');
  const form = el('settingsForm');
  if (!dlg || !form) return;
  wired = true;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    const cfg = cachedConfig();
    const v = values();
    const problem = cfg.readOnly ? validateHosted(v) : validateLocal(v);
    if (failValidation(problem)) return;
    if (cfg.readOnly) await submitHosted(v);
    else await submitLocal(v);
  });
  const toggle = el('settingsCustom');
  if (toggle)
    toggle.addEventListener('change', () => {
      selectedMode = toggle.checked ? 'openai-compatible' : 'fireworks';
      const apiKey = el('settingsApiKey');
      if (apiKey) apiKey.value = '';
      setStatus('');
      renderCopy();
      updateKeyPlaceholder();
      setBusy(false);
      focusFirst();
    });
  const base = el('settingsBaseUrl');
  if (base) base.addEventListener('input', updateKeyPlaceholder);
  const test = el('settingsTest');
  if (test)
    test.addEventListener('click', async () => {
      if (busy || cachedConfig().readOnly) return;
      const v = values();
      if (failValidation(validateLocal(v))) return;
      setBusy(true, 'test');
      setStatus('Testing the connection…');
      try {
        const out = await testConfig(v);
        setStatus(
          `Connection works · ${out.model}${typeof out.latencyMs === 'number' ? ` · ${out.latencyMs} ms` : ''}`,
          'ok',
        );
      } catch (err) {
        setStatus(explain(err), 'error');
      }
      setBusy(false);
    });
  const clear = el('settingsClear');
  if (clear)
    clear.addEventListener('click', async () => {
      if (busy) return;
      const cfg = cachedConfig();
      if (cfg.readOnly) {
        if (!hasActiveByok()) return;
        setBusy(true, 'clear');
        setStatus('Forgetting your key…');
        clearByok();
        fillForm();
        setStatus('Key forgotten. Future messages use the shared Fitwright key.', 'ok');
        setBusy(false);
        return;
      }
      if (!cfg.configured) return;
      setBusy(true, 'clear');
      setStatus('Removing the key from the OS keyring…');
      try {
        await clearConfig();
        fillForm();
        setStatus('Key removed from the OS keyring.', 'ok');
      } catch (err) {
        setStatus(explain(err), 'error');
      }
      setBusy(false);
    });
  const cancel = el('settingsCancel');
  if (cancel) cancel.addEventListener('click', () => closeDialog(true));
  const close = el('providerSettingsClose');
  if (close) close.addEventListener('click', () => closeDialog(true));
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeDialog(true);
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) closeDialog(true);
  });
  window.addEventListener('fitwright:config', () => {
    if (dlg.open) fillForm();
  });
  loadConfig().then(() => {
    if (dlg.open) fillForm();
  });
}

function notify() {
  window.dispatchEvent(
    new CustomEvent('fitwright:byok', {
      detail: { source: byokSource(), mode: providerMode, label: byokLabel() },
    }),
  );
}

export function byokHeaders() {
  if (!key || !grant) return {};
  return {
    'X-Fitwright-Byok-Key': key,
    'X-Fitwright-Byok-Grant': grant,
  };
}

export function byokConfig() {
  if (!key || !grant) return null;
  if (providerMode === 'fireworks') return { mode: 'fireworks' };
  return { mode: 'openai-compatible', baseUrl: activeBaseUrl, model: activeModel };
}

export function byokSource() {
  return hasActiveByok() ? 'personal' : 'shared';
}

export function byokLabel() {
  if (!hasActiveByok()) return 'Settings — using shared key';
  return providerMode === 'fireworks'
    ? 'Settings — using your Fireworks key'
    : 'Settings — using your OpenAI-compatible key';
}

export function clearByok() {
  key = '';
  grant = '';
  providerMode = 'fireworks';
  activeBaseUrl = '';
  activeModel = '';
  retry = null;
  pendingGrant = '';
  const apiKey = el('settingsApiKey');
  if (apiKey) apiKey.value = '';
  notify();
  if (wired) {
    const dlg = el('providerSettings');
    if (dlg && dlg.open) fillForm();
  }
}

export function openSettings() {
  const dlg = el('providerSettings');
  if (!dlg) return;
  dialogMode = 'manual';
  pendingGrant = '';
  retry = null;
  const cfg = cachedConfig();
  selectedMode =
    cfg.readOnly
      ? hasActiveByok() && providerMode === 'openai-compatible'
        ? 'openai-compatible'
        : 'fireworks'
      : cfg.configured && (normalizeBaseUrl(cfg.baseUrl) !== FIREWORKS_BASE_URL || (cfg.model && cfg.model !== DEFAULT_MODEL))
        ? 'openai-compatible'
        : 'fireworks';
  fillForm();
  setStatus('');
  showDialog();
}

export function closeSettings() {
  closeDialog(true);
}

export function offerByok(nextGrant, onRetry) {
  if (!nextGrant) return;
  pendingGrant = nextGrant;
  dialogMode = 'quota';
  retry = typeof onRetry === 'function' ? onRetry : null;
  selectedMode = 'fireworks';
  fillForm();
  setStatus('');
  showDialog();
}

export function initSettings() {
  if (wired) return;
  wire();
  const openBtn = el('settingsBtn');
  if (openBtn) openBtn.addEventListener('click', openSettings);
  for (const id of ['chatOfflineSetup', 'wizardOfflineSetup']) {
    const button = el(id);
    if (button) button.addEventListener('click', openSettings);
  }
}
