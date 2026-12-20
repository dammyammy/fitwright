import { ask, planSpace, providerConfigured, providerModel, AgentError } from './agent.js';
import { normalizeRoom, defaultRoom, CATALOGUE, findSpot, tvSize } from './geometry.js';

const MAX_BODY = 64 * 1024;

const MAX_ASK_BODY = 8 * 1024 * 1024;

export function json(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "frame-ancestors 'none'",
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

function requestSignal(res) {
  const ctl = new AbortController();
  res.once('close', () => {
    if (!res.writableEnded) ctl.abort();
  });
  return ctl.signal;
}

function gate(req, res) {
  if (!isLoopback(localAddress(req))) {
    json(res, 403, { error: 'The AI endpoint is only available on localhost in this build.' });
    return false;
  }
  if (!sameOrigin(req)) {
    json(res, 403, { error: 'Cross-site requests are not allowed.' });
    return false;
  }
  if (!isJson(req)) {
    json(res, 415, { error: 'Send JSON with Content-Type: application/json.' });
    return false;
  }
  return true;
}

export async function handleApi(req, res, url) {
  if (!trustedHost(req)) {
    json(res, 403, { error: 'Requests must use the loopback host (127.0.0.1, localhost or [::1]).' });
    return true;
  }
  if (req.method === 'GET' && url.pathname === '/api/config') {
    const env = process.env;
    json(res, 200, {
      provider: providerConfigured(env) ? 'nexus' : 'none',
      model: providerModel(env),
      catalogue: Object.entries(CATALOGUE).map(([type, c]) => ({
        type,
        label: c.label,
        w: c.w,
        d: c.d,
        h: c.h,
        ...(type === 'tv' ? { screen_inches: c.screen_inches } : {}),
      })),
      tvSizes: [43, 55, 65, 75, 85].map((inches) => ({ inches, ...tvSize(inches) })),
    });
    return true;
  }
  if (req.method === 'GET' && url.pathname === '/api/health') {
    json(res, 200, { ok: true });
    return true;
  }
  if (req.method === 'POST' && url.pathname === '/api/ask') {
    if (!gate(req, res)) return true;
    const signal = requestSignal(res);
    const body = await readBody(req, MAX_ASK_BODY);
    const result = await ask({
      room: body.room,
      message: body.message,
      history: body.history,
      image: body.image,
      signal,
    });
    json(res, 200, {
      room: result.room,
      reply: result.reply,
      trace: result.trace,
      steps: result.steps || [],
      ...(result.photo ? { photo: result.photo } : {}),
      model: result.model,
      usage: result.usage,
    });
    return true;
  }
  if (req.method === 'POST' && url.pathname === '/api/space') {
    if (!gate(req, res)) return true;
    const signal = requestSignal(res);
    const body = await readBody(req);
    const plan = await planSpace({ description: body.description, signal });
    json(res, 200, plan);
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
  return false;
}
