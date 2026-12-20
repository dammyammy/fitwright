import { AgentError } from './errors.js';

export const DEFAULT_MODEL = 'auto';
const MAX_BASE_URL = 2048;
const MAX_API_KEY = 4096;
const MAX_MODEL = 200;

function hasControl(value) {
  for (const ch of value) {
    const code = ch.codePointAt(0);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

export function parseBaseUrl(value) {
  if (typeof value !== 'string' || hasControl(value)) return null;
  const raw = value.trim();
  if (!raw || raw.length > MAX_BASE_URL || /\s/.test(raw)) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username || url.password || url.search || url.hash) return null;
  return url.toString().replace(/\/+$/, '');
}

export function requireBaseUrl(value) {
  const baseUrl = parseBaseUrl(value);
  if (!baseUrl)
    throw new AgentError(
      'Enter a valid http(s) provider base URL, for example https://api.fireworks.ai/inference/v1.',
      400,
    );
  return baseUrl;
}

export function parseModel(value) {
  if (value === undefined || value === null || value === '') return DEFAULT_MODEL;
  if (typeof value !== 'string') return null;
  const model = value.trim();
  if (!model) return DEFAULT_MODEL;
  if (model.length > MAX_MODEL || hasControl(model)) return null;
  return model;
}

export function validApiKey(value) {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= MAX_API_KEY &&
    !hasControl(value)
  );
}

export function normalizeProviderInput(input, existing = null) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new AgentError('Send provider settings as JSON.', 400);
  const baseUrl = requireBaseUrl(input.baseUrl);
  const model = parseModel(input.model);
  if (!model) throw new AgentError('Enter a valid model name.', 400);
  let apiKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : '';
  if (apiKey) {
    if (!validApiKey(apiKey)) throw new AgentError('That API key does not look valid.', 400);
  } else if (existing && validApiKey(existing.apiKey)) {
    apiKey = existing.apiKey;
  } else {
    throw new AgentError('Enter an API key.', 400);
  }
  return { baseUrl, apiKey, model };
}

export function publicBaseUrl(raw) {
  try {
    const url = new URL(raw);
    url.username = '';
    url.password = '';
    return url.toString().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function redactSecrets(text, secrets) {
  let out = String(text || '');
  for (const secret of new Set(secrets.filter(Boolean))) out = out.split(secret).join('[redacted]');
  return out;
}

export async function testProviderConnection(input = {}, options = {}) {
  const { fetchImpl = fetch, signal = null, timeoutMs = 15_000, resolved = null } = options;
  const baseUrl = requireBaseUrl(input.baseUrl ? input.baseUrl : resolved && resolved.baseUrl);
  const model = parseModel(input.model ? input.model : resolved && resolved.model);
  if (!model) throw new AgentError('Enter a valid model name.', 400);
  let apiKey = typeof input.apiKey === 'string' ? input.apiKey.trim() : '';
  if (apiKey) {
    if (!validApiKey(apiKey)) throw new AgentError('That API key does not look valid.', 400);
  } else {
    apiKey = (resolved && resolved.apiKey) || '';
    if (!apiKey) throw new AgentError('Enter an API key.', 400);
  }
  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const started = Date.now();
  let res;
  try {
    res = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: 'Reply with OK.' }],
        max_tokens: 8,
        stream: false,
      }),
      signal: combined,
    });
  } catch (e) {
    if (signal && signal.aborted) throw new AgentError('The connection test was cancelled.', 499);
    if (e && (e.name === 'TimeoutError' || e.name === 'AbortError'))
      throw new AgentError('The provider did not respond in time. Check the base URL and try again.', 502);
    throw new AgentError(
      'Could not reach the provider. Check the base URL and your connection.',
      502,
    );
  }
  if (!res.ok) {
    let detail = '';
    try {
      detail = String(await res.text())
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 300);
    } catch {
      detail = '';
    }
    detail = redactSecrets(detail, [apiKey, resolved && resolved.apiKey]);
    throw new AgentError(
      `The provider rejected the connection (HTTP ${res.status})${detail ? `: ${detail}` : '.'}`,
      502,
    );
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return {
    ok: true,
    model: data && typeof data.model === 'string' && data.model ? data.model : model,
    latencyMs: Date.now() - started,
  };
}
