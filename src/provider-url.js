export const DEFAULT_MODEL = 'auto';
export const FIREWORKS_BASE_URL = 'https://api.fireworks.ai/inference/v1';
const MAX_BASE_URL = 2048;
const BLOCKED_HOST_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.arpa',
  '.lan',
  '.intranet',
  '.localdomain',
  '.test',
  '.invalid',
  '.example',
  '.nip.io',
  '.sslip.io',
  '.xip.io',
  '.localtest.me',
  '.lvh.me',
  '.vcap.me',
];

export function hasControl(value) {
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

function parseIPv4(host) {
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const octets = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const value = Number(part);
    if (value > 255) return null;
    octets.push(value);
  }
  return octets;
}

function isPublicIPv4([a, b, c]) {
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;
  if (a === 192 && b === 88 && c === 99) return false;
  if (a === 192 && b === 168) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a === 198 && b === 51 && c === 100) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  if (a >= 224) return false;
  return true;
}

function isPublicIPv6(host) {
  if (host === '::' || host === '::1') return false;
  if (host.startsWith('::ffff:')) return false;
  if (/^fe[89ab][0-9a-f]:/.test(host)) return false;
  if (/^f[cd][0-9a-f]{2}:/.test(host)) return false;
  if (/^fe[c-f][0-9a-f]:/.test(host)) return false;
  if (/^ff[0-9a-f]{2}:/.test(host)) return false;
  if (/^2001:db8:/.test(host)) return false;
  if (host.startsWith('2002:') || host.startsWith('64:ff9b:')) return false;
  return true;
}

function isPublicHostname(host) {
  if (!host || host.length > 253 || host.endsWith('.')) return false;
  if (host.startsWith('[') && host.endsWith(']')) {
    const inner = host.slice(1, -1).toLowerCase();
    return inner.includes(':') && isPublicIPv6(inner);
  }
  const lower = host.toLowerCase();
  if (lower.includes(':')) return isPublicIPv6(lower);
  const ipv4 = parseIPv4(lower);
  if (ipv4) return isPublicIPv4(ipv4);
  if (/^\d+(?:\.\d+)*$/.test(lower)) return false;
  if (lower === 'localhost') return false;
  if (BLOCKED_HOST_SUFFIXES.some((suffix) => lower.endsWith(suffix))) return false;
  const labels = lower.split('.');
  if (labels.length < 2) return false;
  return labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
}

export function parseHostedBaseUrl(value) {
  const baseUrl = parseBaseUrl(value);
  if (!baseUrl) return null;
  let url;
  try {
    url = new URL(baseUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:') return null;
  if (!isPublicHostname(url.hostname)) return null;
  return baseUrl;
}
