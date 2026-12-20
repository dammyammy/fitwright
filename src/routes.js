import { randomBytes, timingSafeEqual } from 'node:crypto';
import { AgentError } from './errors.js';
import { normalizeRoom, defaultRoom, findSpot } from './geometry.js';
import { ask, planSpace } from './agent.js';
import { testProviderConnection } from './provider.js';
import {
  configStatus,
  getProviderConfig,
  removeProviderConfig,
  saveProviderConfig,
} from './provider-store.js';

const MAX_BODY = 64 * 1024;
const ASK_BODY_LIMIT = 9 * 1024 * 1024;
const SESSION_COOKIE = 'fitwright_session';
const session = randomBytes(32).toString('base64url');

const CSP_BASE = [
  "default-src 'self'",
  "script-src 'self' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  'font-src https://fonts.gstatic.com',
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
  "form-action 'self'",
];

export const CSP = CSP_BASE.join('; ');

export function cspWithNonce(nonce) {
  return CSP_BASE.map((part) =>
    part.startsWith('script-src ') ? `${part} 'nonce-${nonce}'` : part,
  ).join('; ');
}

export function sessionToken() {
  return session;
}

export function sessionCookie() {
  return `${SESSION_COOKIE}=${session}; HttpOnly; SameSite=Strict; Path=/`;
}

function cookieValue(req, name) {
  const raw = String(req.headers.cookie || '');
  for (const part of raw.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return '';
}

export function hasSession(req) {
  const got = Buffer.from(cookieValue(req, SESSION_COOKIE));
  const want = Buffer.from(session);
  return got.length === want.length && timingSafeEqual(got, want);
}

export function json(res, status, body, extraHeaders = {}) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': CSP,
    ...extraHeaders,
  });
  res.end(text);
}

export async function readBody(req, limit = MAX_BODY) {
  const length = Number(req.headers['content-length'] || 0);
  if (length > limit) throw new AgentError('Request is too large.', 413);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new AgentError('Request is too large.', 413);
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new AgentError('Request body is not valid JSON.', 400);
  }
}

export function localAddress(req) {
  return (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
}
export const isLoopback = (addr) => addr === '127.0.0.1' || addr === '::1' || addr === 'localhost';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

export function trustedHost(req) {
  const host = String(req.headers.host || '')
    .trim()
    .toLowerCase();
  if (!host) return false;
  let name = host;
  let port = null;
  if (host.startsWith('[')) {
    const end = host.indexOf(']');
    if (end === -1) return false;
    name = host.slice(0, end + 1);
    const rest = host.slice(end + 1);
    if (rest) {
      if (rest[0] !== ':') return false;
      port = rest.slice(1);
    }
  } else {
    const colon = host.indexOf(':');
    if (colon !== -1) {
      if (host.indexOf(':', colon + 1) !== -1) return false;
      name = host.slice(0, colon);
      port = host.slice(colon + 1);
    }
  }
  if (!LOOPBACK_HOSTS.has(name)) return false;
  if (port !== null && (!/^\d{1,5}$/.test(port) || Number(port) > 65535)) return false;
  return true;
}

export function sameOrigin(req) {
  const site = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (site && site !== 'same-origin' && site !== 'none') return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === String(req.headers.host || '').toLowerCase();
  } catch {
    return false;
  }
}

export function isJson(req) {
  return (
    String(req.headers['content-type'] || '')
      .toLowerCase()
      .split(';')[0]
      .trim() === 'application/json'
  );
}

function gate(req, res, options = {}) {
  if (!isLoopback(localAddress(req))) {
    json(res, 403, { error: 'This endpoint is only available on localhost in this build.' });
    return false;
  }
  if (!sameOrigin(req)) {
    json(res, 403, { error: 'Cross-site requests are not allowed.' });
    return false;
  }
  if (options.json !== false && !isJson(req)) {
    json(res, 415, { error: 'Send JSON with Content-Type: application/json.' });
    return false;
  }
  if (options.session && !hasSession(req)) {
    json(res, 401, { error: 'Session expired. Reload the page and try again.' });
    return false;
  }
  return true;
}

async function handleConfig(req, res, url) {
  if (url.pathname === '/api/config') {
    if (req.method === 'GET') {
      if (!gate(req, res, { json: false, session: true })) return true;
      json(res, 200, await configStatus());
      return true;
    }
    if (req.method === 'POST') {
      if (!gate(req, res, { session: true })) return true;
      const body = await readBody(req);
      json(res, 200, await saveProviderConfig(body));
      return true;
    }
    if (req.method === 'DELETE') {
      if (!gate(req, res, { session: true })) return true;
      json(res, 200, await removeProviderConfig());
      return true;
    }
    return false;
  }
  if (req.method === 'POST' && url.pathname === '/api/config/test') {
    if (!gate(req, res, { session: true })) return true;
    const body = await readBody(req);
    const resolved = await getProviderConfig();
    const out = await testProviderConnection(body, { resolved });
    json(res, 200, out);
    return true;
  }
  return false;
}

async function handleAsk(req, res) {
  if (!gate(req, res, { session: true })) return true;
  const body = await readBody(req, ASK_BODY_LIMIT);
  const provider = await getProviderConfig();
  const out = await ask({
    room: body.room,
    message: body.message,
    history: body.history,
    image: body.image,
    provider,
  });
  json(res, 200, out);
  return true;
}

async function handleSpace(req, res) {
  if (!gate(req, res, { session: true })) return true;
  const body = await readBody(req);
  const provider = await getProviderConfig();
  json(res, 200, await planSpace({ description: body.description, provider }));
  return true;
}

export async function handleApi(req, res, url) {
  if (!trustedHost(req)) {
    json(res, 403, { error: 'Requests must use the loopback host (127.0.0.1, localhost or [::1]).' });
    return true;
  }
  if (req.method === 'GET' && url.pathname === '/api/health') {
    json(res, 200, { ok: true });
    return true;
  }
  if (req.method === 'POST' && url.pathname === '/api/spot') {
    if (!gate(req, res)) return true;
    const body = await readBody(req);
    const room = normalizeRoom(body.room && typeof body.room === 'object' ? body.room : defaultRoom());
    if (!room.items.some((i) => i.id === body.id)) {
      json(res, 404, { error: 'No item with that id.' });
      return true;
    }
    const spot = findSpot(room, body.id);
    if (!spot.found) {
      json(res, 200, { found: false, room, message: 'No spot found where it fits without errors.' });
      return true;
    }
    const items = room.items.map((i) => (i.id === body.id ? { ...i, ...spot.item, id: i.id } : i));
    json(res, 200, { found: true, moved: spot.moved, room: normalizeRoom({ ...room, items }) });
    return true;
  }
  if (url.pathname === '/api/config' || url.pathname === '/api/config/test') {
    if (await handleConfig(req, res, url)) return true;
  }
  if (req.method === 'POST' && url.pathname === '/api/ask') return handleAsk(req, res);
  if (req.method === 'POST' && url.pathname === '/api/space') return handleSpace(req, res);
  return false;
}
