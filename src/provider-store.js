import { platformKeychain } from './keychain.js';
import { normalizeProviderInput, publicBaseUrl, DEFAULT_MODEL } from './provider.js';
import { AgentError } from './errors.js';

let backend = null;

export function setKeychainBackend(next) {
  backend = next;
}

export function resetKeychainBackend() {
  backend = null;
}

function keychain() {
  if (!backend) backend = platformKeychain();
  return backend;
}

function storeError(error) {
  if (error instanceof AgentError) return error;
  return new AgentError(
    error && error.message ? error.message : 'Fitwright could not access the OS credential store.',
    503,
  );
}

function emptyStatus(extra = {}) {
  return {
    configured: false,
    provider: 'none',
    model: '',
    baseUrl: '',
    keySet: false,
    source: 'none',
    persistent: false,
    available: true,
    ...extra,
  };
}

export async function getProviderConfig() {
  let found;
  try {
    found = await keychain().read();
  } catch (error) {
    throw storeError(error);
  }
  if (!found || typeof found.value !== 'string' || !found.value) return null;
  let data;
  try {
    data = JSON.parse(found.value);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const baseUrl = typeof data.baseUrl === 'string' ? data.baseUrl : '';
  const apiKey = typeof data.apiKey === 'string' ? data.apiKey : '';
  const model = typeof data.model === 'string' && data.model ? data.model : DEFAULT_MODEL;
  if (!baseUrl || !apiKey) return null;
  return { baseUrl, apiKey, model, persistent: found.persistent !== false };
}

function statusFrom(cfg, persistent) {
  return {
    configured: true,
    provider: 'nexus',
    model: cfg.model,
    baseUrl: publicBaseUrl(cfg.baseUrl),
    keySet: true,
    source: 'keychain',
    persistent,
    available: true,
  };
}

export async function configStatus() {
  try {
    const cfg = await getProviderConfig();
    if (!cfg) return emptyStatus();
    return statusFrom(cfg, cfg.persistent);
  } catch (error) {
    return emptyStatus({ available: false, error: error.message });
  }
}

export async function saveProviderConfig(input) {
  const existing = await getProviderConfig();
  const cfg = normalizeProviderInput(input, existing);
  const value = JSON.stringify({ baseUrl: cfg.baseUrl, apiKey: cfg.apiKey, model: cfg.model });
  let result;
  try {
    result = await keychain().write(value);
  } catch (error) {
    throw storeError(error);
  }
  return statusFrom(cfg, result.persistent !== false);
}

export async function removeProviderConfig() {
  try {
    await keychain().remove();
  } catch (error) {
    throw storeError(error);
  }
  return emptyStatus();
}
