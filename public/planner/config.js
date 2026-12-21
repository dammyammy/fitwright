let latest = {
  configured: false,
  provider: 'none',
  model: '',
  source: 'none',
  baseUrl: '',
  keySet: false,
  persistent: false,
  available: true,
  readOnly: false,
};

function stateFrom(cfg) {
  const data = cfg && typeof cfg === 'object' ? cfg : {};
  const configured = Boolean(data.configured);
  return {
    configured,
    provider: configured ? data.provider || 'nexus' : 'none',
    model: typeof data.model === 'string' ? data.model : '',
    source: configured ? data.source || 'keychain' : 'none',
    baseUrl: typeof data.baseUrl === 'string' ? data.baseUrl : '',
    keySet: Boolean(data.keySet),
    persistent: Boolean(data.persistent),
    available: data.available !== false,
    readOnly: Boolean(data.readOnly),
  };
}

function adopt(next) {
  latest = stateFrom(next);
  window.dispatchEvent(new CustomEvent('fitwright:config', { detail: latest }));
  return latest;
}

async function api(path, options = {}) {
  const res = await fetch(path, options);
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) throw new Error((body && body.error) || `Request failed (HTTP ${res.status}).`);
  return body;
}

export async function loadConfig() {
  try {
    return adopt(await api('/api/config'));
  } catch (error) {
    return adopt({ ...latest, configured: false, available: false, error: error.message });
  }
}

export function cachedConfig() {
  return latest;
}

export function reloadConfig() {
  return loadConfig();
}

export async function saveConfig(values) {
  const body = await api('/api/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });
  return adopt(body);
}

export async function clearConfig() {
  const body = await api('/api/config', { method: 'DELETE', headers: { 'Content-Type': 'application/json' } });
  return adopt(body);
}

export async function testConfig(values) {
  return api('/api/config/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });
}
