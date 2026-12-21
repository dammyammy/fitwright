import { loadConfig, cachedConfig, saveConfig, clearConfig, testConfig } from './config.js';

let wired = false;

function el(id) {
  return document.getElementById(id);
}

function setStatus(message, kind = '') {
  const box = el('settingsStatus');
  if (!box) return;
  box.textContent = message || '';
  box.hidden = !message;
  box.className = `settings-status${kind ? ` ${kind}` : ''}`;
}

function setBusy(busy, action) {
  for (const id of ['settingsSave', 'settingsTest', 'settingsClear']) {
    const b = el(id);
    if (b) b.disabled = busy || (id === 'settingsClear' && !cachedConfig().configured);
  }
  const save = el('settingsSave');
  if (save) save.textContent = busy && action === 'save' ? 'Saving…' : 'Save';
  const test = el('settingsTest');
  if (test) test.textContent = busy && action === 'test' ? 'Testing…' : 'Test connection';
}

function fillForm() {
  const cfg = cachedConfig();
  const form = el('settingsForm');
  const lede = el('settingsLede');
  const base = el('settingsBaseUrl');
  const key = el('settingsApiKey');
  const model = el('settingsModel');
  const state = el('settingsState');
  if (lede) {
    if (!lede.dataset.localText) lede.dataset.localText = lede.textContent;
    lede.textContent = cfg.readOnly
      ? 'Hosted Fitwright uses a server-managed Nexus Auto connection. Chat and space planning run through the hosted server; no key is stored in your browser.'
      : lede.dataset.localText;
  }
  if (form) form.hidden = Boolean(cfg.readOnly);
  if (cfg.readOnly) {
    if (state) {
      if (cfg.configured) {
        state.textContent = `Hosted · powered by Nexus Auto · model ${cfg.model}${cfg.baseUrl ? ` · ${cfg.baseUrl}` : ''}`;
        state.className = 'settings-state ok';
      } else {
        state.textContent = 'Hosted AI is not configured on this server yet. The planner and templates still work.';
        state.className = 'settings-state';
      }
    }
    return;
  }
  if (base) base.value = cfg.baseUrl || '';
  if (key) {
    key.value = '';
    key.placeholder = cfg.keySet
      ? 'Stored in the OS keyring — leave blank to keep the current key'
      : 'Paste your provider API key';
    key.required = !cfg.keySet;
  }
  if (model) model.value = cfg.model || '';
  if (state) {
    if (cfg.configured) {
      const where = cfg.persistent === false ? 'Saved in the OS keyring for this session' : 'Saved in the OS keyring';
      state.textContent = `Powered up · ${where} · model ${cfg.model}${cfg.baseUrl ? ` · ${cfg.baseUrl}` : ''}`;
      state.className = 'settings-state ok';
    } else if (cfg.available === false) {
      state.textContent = 'The OS credential store is not available. Unlock or install a system keyring (GNOME Keyring, KWallet or macOS/Windows credential storage) to save a key.';
      state.className = 'settings-state';
    } else {
      state.textContent = 'Wright is not powered up yet. Add an OpenAI-compatible provider key to use chat and space descriptions.';
      state.className = 'settings-state';
    }
  }
  const clear = el('settingsClear');
  if (clear) clear.hidden = !cfg.configured;
  setBusy(false);
}

function values() {
  const baseUrl = (el('settingsBaseUrl') && el('settingsBaseUrl').value.trim()) || '';
  const apiKey = (el('settingsApiKey') && el('settingsApiKey').value.trim()) || '';
  const model = (el('settingsModel') && el('settingsModel').value.trim()) || '';
  return { baseUrl, apiKey, model };
}

export function openSettings() {
  const dlg = el('settings');
  if (!dlg) return;
  fillForm();
  setStatus('');
  if (typeof dlg.showModal === 'function') {
    if (!dlg.open) dlg.showModal();
  } else dlg.setAttribute('open', '');
  if (cachedConfig().readOnly) {
    const close = el('settingsClose');
    if (close) close.focus();
    return;
  }
  const base = el('settingsBaseUrl');
  if (base) base.focus();
}

export function closeSettings() {
  const dlg = el('settings');
  if (!dlg) return;
  if (typeof dlg.close === 'function') {
    if (dlg.open) dlg.close();
  } else dlg.removeAttribute('open');
}

function explain(err) {
  return err && err.message ? err.message : 'Something went wrong.';
}

export function initSettings() {
  if (wired) return;
  wired = true;
  const dlg = el('settings');
  const openBtn = el('settingsBtn');
  if (openBtn) openBtn.addEventListener('click', openSettings);
  for (const id of ['chatOfflineSetup', 'wizardOfflineSetup']) {
    const b = el(id);
    if (b)
      b.addEventListener('click', () => {
        const wizard = el('wizard');
        if (wizard && wizard.open) {
          if (typeof wizard.close === 'function') wizard.close();
        }
        openSettings();
      });
  }
  if (!dlg) return;
  const closeBtn = el('settingsClose');
  if (closeBtn) closeBtn.addEventListener('click', closeSettings);
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) closeSettings();
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeSettings();
    }
  });
  const form = el('settingsForm');
  if (form)
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (cachedConfig().readOnly) {
        setStatus('Provider settings are managed by the server and are read-only.', 'error');
        return;
      }
      const v = values();
      if (!v.baseUrl) {
        setStatus('Enter the provider base URL.', 'error');
        el('settingsBaseUrl').focus();
        return;
      }
      if (!v.apiKey && !cachedConfig().keySet) {
        setStatus('Enter your API key.', 'error');
        el('settingsApiKey').focus();
        return;
      }
      setBusy(true, 'save');
      setStatus('Saving…');
      try {
        await saveConfig(v);
        fillForm();
        setStatus('Wright is powered up.', 'ok');
        setTimeout(closeSettings, 700);
      } catch (err) {
        setBusy(false);
        setStatus(explain(err), 'error');
      }
    });
  const testBtn = el('settingsTest');
  if (testBtn)
    testBtn.addEventListener('click', async () => {
      if (cachedConfig().readOnly) {
        setStatus('Provider settings are managed by the server and are read-only.', 'error');
        return;
      }
      const v = values();
      if (!v.baseUrl) {
        setStatus('Enter the provider base URL first.', 'error');
        el('settingsBaseUrl').focus();
        return;
      }
      if (!v.apiKey && !cachedConfig().keySet) {
        setStatus('Enter your API key first.', 'error');
        el('settingsApiKey').focus();
        return;
      }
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
  const clearBtn = el('settingsClear');
  if (clearBtn)
    clearBtn.addEventListener('click', async () => {
      if (cachedConfig().readOnly) {
        setStatus('Provider settings are managed by the server and are read-only.', 'error');
        return;
      }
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
  window.addEventListener('fitwright:config', () => {
    if (dlg.open) fillForm();
  });
  loadConfig().then(() => {
    if (dlg.open) fillForm();
  });
}
