import { ask, planSpace, AgentError } from './agent.js';
import { CSP, cspWithNonce } from './csp.js';
import {
  DEFAULT_MODEL,
  FIREWORKS_BASE_URL,
  parseBaseUrl,
  parseModel,
  publicBaseUrl,
  requireHostedBaseUrl,
  validApiKey,
} from './provider.js';

const SESSION_COOKIE = '__Host-fitwright_session';
const SESSION_PREFIX = 'fitwright-session-v1';
const MAX_ASK_BODY = 9 * 1024 * 1024;
const MAX_SPACE_BODY = 64 * 1024;
const MAX_RESPONSE_BODY = 4 * 1024 * 1024;
const MAX_MODEL_TOKENS = 2000;
const GUARD_TIMEOUT_MS = 5000;
const BYOK_PREFIX = 'fitwright-byok-v1';
const BYOK_TTL_SECONDS = 600;
const BYOK_KEY_HEADER = 'x-fitwright-byok-key';
const BYOK_GRANT_HEADER = 'x-fitwright-byok-grant';
const HOSTED_QUOTA_MESSAGE =
  'The shared Fitwright AI budget is out of credits right now, so hosted chat is paused. You can keep going with your own Fireworks key or any OpenAI-compatible provider for this session, or try again later.';
const VISITOR_QUOTA_MESSAGE =
  'Your provider key is out of credits or over its quota. Check your provider account, or open Settings to forget it and go back to the shared key.';

const DEFAULT_LIMITS = {
  globalTokenLimit: 5_000_000,
  sessionTokenLimit: 250_000,
  sessionRequestLimit: 60,
  requestTokenLimit: 120_000,
  rateLimitPerMinute: 20,
  rateLimitPerHour: 120,
  sessionRatePerMinute: 10,
  sessionTtlSeconds: 86400,
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function intEnv(env, name, fallback) {
  const raw = env ? env[name] : undefined;
  if (raw === undefined || raw === null || raw === '') return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : fallback;
}

export function readLimits(env) {
  return {
    globalTokenLimit: intEnv(env, 'GLOBAL_TOKEN_LIMIT', DEFAULT_LIMITS.globalTokenLimit),
    sessionTokenLimit: intEnv(env, 'SESSION_TOKEN_LIMIT', DEFAULT_LIMITS.sessionTokenLimit),
    sessionRequestLimit: intEnv(env, 'SESSION_REQUEST_LIMIT', DEFAULT_LIMITS.sessionRequestLimit),
    requestTokenLimit: intEnv(env, 'REQUEST_TOKEN_LIMIT', DEFAULT_LIMITS.requestTokenLimit),
    rateLimitPerMinute: intEnv(env, 'RATE_LIMIT_PER_MINUTE', DEFAULT_LIMITS.rateLimitPerMinute),
    rateLimitPerHour: intEnv(env, 'RATE_LIMIT_PER_HOUR', DEFAULT_LIMITS.rateLimitPerHour),
    sessionRatePerMinute: intEnv(env, 'SESSION_RATE_PER_MINUTE', DEFAULT_LIMITS.sessionRatePerMinute),
    sessionTtlSeconds: intEnv(env, 'SESSION_TTL_SECONDS', DEFAULT_LIMITS.sessionTtlSeconds),
  };
}

function base64url(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64url(text) {
  const normalized = text.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function randomToken(bytes = 18) {
  return base64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

function sessionKey(env) {
  const secret = typeof env?.NEXUS_API_KEY === 'string' ? env.NEXUS_API_KEY.trim() : '';
  if (!validApiKey(secret)) return null;
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function createSessionToken(env, now = Date.now()) {
  const key = await sessionKey(env);
  if (!key) return null;
  const ttl = readLimits(env).sessionTtlSeconds;
  const exp = Math.floor(now / 1000) + ttl;
  const sid = randomToken();
  const data = `${SESSION_PREFIX}.${sid}.${exp}`;
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return { token: `${data}.${base64url(new Uint8Array(signature))}`, sid, exp, ttl };
}

export async function verifySessionToken(env, token, now = Date.now()) {
  if (typeof token !== 'string' || !token || token.length > 512) return '';
  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== SESSION_PREFIX) return '';
  const [, sid, expText, sigText] = parts;
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(sid)) return '';
  if (!/^\d{1,12}$/.test(expText)) return '';
  const exp = Number(expText);
  if (exp <= Math.floor(now / 1000)) return '';
  const key = await sessionKey(env);
  if (!key) return '';
  let signature;
  try {
    signature = fromBase64url(sigText);
  } catch {
    return '';
  }
  const data = `${parts[0]}.${sid}.${expText}`;
  const valid = await crypto.subtle.verify('HMAC', key, signature, encoder.encode(data));
  return valid ? sid : '';
}

export async function createByokGrant(env, sid, now = Date.now(), ttlSeconds = BYOK_TTL_SECONDS) {
  const key = await sessionKey(env);
  if (!key || !sid) return null;
  const exp = Math.floor(now / 1000) + ttlSeconds;
  const data = `${BYOK_PREFIX}.${sid}.${exp}`;
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(data));
  return `${data}.${base64url(new Uint8Array(signature))}`;
}

export async function verifyByokGrant(env, token, sid, now = Date.now()) {
  if (typeof token !== 'string' || !token || !sid || token.length > 512) return false;
  const parts = token.split('.');
  if (parts.length !== 4 || parts[0] !== BYOK_PREFIX) return false;
  const [, grantSid, expText, sigText] = parts;
  if (grantSid !== sid) return false;
  if (!/^\d{1,12}$/.test(expText)) return false;
  if (Number(expText) <= Math.floor(now / 1000)) return false;
  const key = await sessionKey(env);
  if (!key) return false;
  let signature;
  try {
    signature = fromBase64url(sigText);
  } catch {
    return false;
  }
  const data = `${parts[0]}.${grantSid}.${expText}`;
  try {
    return await crypto.subtle.verify('HMAC', key, signature, encoder.encode(data));
  } catch {
    return false;
  }
}

function cookieValue(request, name) {
  const raw = request.headers.get('cookie') || '';
  for (const part of raw.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return '';
}

function sessionCookieHeader(token, ttl) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${ttl}`;
}

function providerFromEnv(env) {
  const apiKey = typeof env?.NEXUS_API_KEY === 'string' ? env.NEXUS_API_KEY.trim() : '';
  const baseUrl = parseBaseUrl(env?.NEXUS_BASE_URL || FIREWORKS_BASE_URL);
  const model = parseModel(env?.NEXUS_MODEL || DEFAULT_MODEL);
  if (!baseUrl || !baseUrl.startsWith('https://') || !model || !validApiKey(apiKey)) return null;
  return { baseUrl, apiKey, model, redirect: 'manual' };
}

function hostedConfigStatus(provider) {
  if (!provider) {
    return {
      configured: false,
      provider: 'none',
      model: '',
      baseUrl: '',
      keySet: false,
      source: 'hosted',
      persistent: true,
      available: true,
      readOnly: true,
    };
  }
  return {
    configured: true,
    provider: 'nexus',
    model: provider.model,
    baseUrl: publicBaseUrl(provider.baseUrl),
    keySet: true,
    source: 'hosted',
    persistent: true,
    available: true,
    readOnly: true,
  };
}

function jsonResponse(status, body, extraHeaders = {}, maxBytes = 0) {
  const text = JSON.stringify(body);
  if (maxBytes > 0 && encoder.encode(text).byteLength > maxBytes) {
    return jsonResponse(502, { error: 'The response is too large.' });
  }
  return new Response(text, {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': CSP,
      ...extraHeaders,
    },
  });
}

function errorResponse(error) {
  if (error instanceof AgentError) {
    const headers =
      Number.isFinite(error.retryAfter) && error.retryAfter > 0
        ? { 'Retry-After': String(Math.ceil(error.retryAfter)) }
        : {};
    const body = { error: error.message };
    if (error.code) body.code = error.code;
    if (error.byok && typeof error.byok === 'object') body.byok = error.byok;
    return jsonResponse(error.status || 500, body, headers);
  }
  console.error('[worker] unexpected error', error && error.name ? error.name : 'unknown');
  return jsonResponse(500, { error: 'Something went wrong on the server.' });
}

function sameSiteOk(request) {
  const site = (request.headers.get('sec-fetch-site') || '').toLowerCase();
  return !site || site === 'same-origin' || site === 'none';
}

function sameOriginRequest(request, url) {
  if (!sameSiteOk(request)) return false;
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).origin === url.origin;
  } catch {
    return false;
  }
}

function strictSameOrigin(request, url) {
  if (!sameSiteOk(request)) return false;
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).origin === url.origin;
  } catch {
    return false;
  }
}

function isJson(request) {
  const type = (request.headers.get('content-type') || '').toLowerCase().split(';')[0].trim();
  return type === 'application/json';
}

async function requireSession(request, env) {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!token) return '';
  return verifySessionToken(env, token);
}

async function readJsonBody(request, limit) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > limit) throw new AgentError('Request is too large.', 413);
  if (!request.body) return {};
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new AgentError('Request is too large.', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!size) return {};
  const all = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    all.set(chunk, offset);
    offset += chunk.byteLength;
  }
  let parsed;
  try {
    parsed = JSON.parse(decoder.decode(all));
  } catch {
    throw new AgentError('Request body is not valid JSON.', 400);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new AgentError('Request body must be a JSON object.', 400);
  }
  return parsed;
}

async function ipKey(request) {
  const raw = (request.headers.get('cf-connecting-ip') || '').trim() || 'unknown';
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(raw));
  let hex = '';
  for (const byte of new Uint8Array(digest)) hex += byte.toString(16).padStart(2, '0');
  return hex;
}

export function estimateTokens(payload) {
  let body = payload;
  if (typeof payload === 'string') {
    try {
      body = JSON.parse(payload);
    } catch {
      return 0;
    }
  }
  if (!body || typeof body !== 'object') return 0;
  let chars = 0;
  let images = 0;
  for (const message of Array.isArray(body.messages) ? body.messages : []) {
    if (!message || typeof message !== 'object') continue;
    if (typeof message.content === 'string') chars += message.content.length;
    else if (Array.isArray(message.content)) {
      for (const part of message.content) {
        if (part && part.type === 'text' && typeof part.text === 'string') chars += part.text.length;
        else if (part && part.type === 'image_url') images += 1;
        else chars += JSON.stringify(part || '').length;
      }
    }
    if (message.tool_calls) chars += JSON.stringify(message.tool_calls).length;
    if (typeof message.name === 'string') chars += message.name.length;
    if (typeof message.tool_call_id === 'string') chars += message.tool_call_id.length;
  }
  if (body.tools) chars += JSON.stringify(body.tools).length;
  if (body.tool_choice && typeof body.tool_choice !== 'string') chars += JSON.stringify(body.tool_choice).length;
  const maxTokens = Number(body.max_tokens);
  const output = Number.isFinite(maxTokens) && maxTokens > 0 ? Math.min(maxTokens, MAX_MODEL_TOKENS) : 1200;
  const input = Math.ceil(chars / 2) + images * 5000;
  return Math.ceil(input * 1.2) + output + 512;
}

function guardStub(env) {
  try {
    if (
      !env ||
      !env.USAGE_GUARD ||
      typeof env.USAGE_GUARD.idFromName !== 'function' ||
      typeof env.USAGE_GUARD.get !== 'function'
    )
      throw new Error('missing guard');
    return env.USAGE_GUARD.get(env.USAGE_GUARD.idFromName('global'));
  } catch {
    throw new AgentError('Usage guard is not configured. Try again shortly.', 503);
  }
}

async function callGuard(stub, path, body) {
  let res;
  try {
    res = await stub.fetch(`https://guard${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(GUARD_TIMEOUT_MS),
    });
  } catch {
    throw new AgentError('Usage guard is unavailable. Try again shortly.', 503);
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const status = data && Number.isInteger(data.status) ? data.status : 503;
    const message =
      data && typeof data.error === 'string' && data.error
        ? data.error
        : 'Usage guard is unavailable. Try again shortly.';
    throw new AgentError(message, status);
  }
  if (!data || data.ok !== true) {
    const status = data && Number.isInteger(data.status) ? data.status : 429;
    const message = data && typeof data.error === 'string' && data.error ? data.error : 'Usage limit reached.';
    const error = new AgentError(message, status);
    if (data && Number.isFinite(data.retryAfter)) error.retryAfter = Math.max(1, Math.ceil(data.retryAfter));
    throw error;
  }
  return data;
}

function createShapeGate(maxRequestTokens) {
  let requestUsed = 0;
  return {
    async reserve(payload) {
      let body = payload;
      if (typeof payload === 'string') {
        try {
          body = JSON.parse(payload);
        } catch {
          throw new AgentError('Invalid model request.', 502);
        }
      }
      if (!body || typeof body !== 'object') throw new AgentError('Invalid model request.', 502);
      const maxTokens = Number(body.max_tokens);
      if (!Number.isFinite(maxTokens) || maxTokens <= 0 || maxTokens > MAX_MODEL_TOKENS)
        throw new AgentError('Model token limit exceeded.', 502);
      const estimate = estimateTokens(body);
      if (!Number.isFinite(estimate) || estimate <= 0)
        throw new AgentError('Invalid model request.', 502);
      if (requestUsed + estimate > maxRequestTokens)
        throw new AgentError('This request exceeds the per-request AI usage limit.', 429);
      requestUsed += estimate;
      return { id: 'visitor', tokens: estimate };
    },
    async settle() {},
  };
}

function usageTokens(usage, reserved) {
  if (!usage || typeof usage !== 'object') return reserved;
  const total = Number(usage.total_tokens);
  if (Number.isFinite(total) && total > 0) return Math.ceil(total);
  const prompt = Number(usage.prompt_tokens);
  const completion = Number(usage.completion_tokens);
  if (Number.isFinite(prompt) && Number.isFinite(completion) && prompt + completion > 0)
    return Math.ceil(prompt + completion);
  return reserved;
}

function createBudgetGate({ stub, sid, requestId, maxRequestTokens }) {
  let requestUsed = 0;
  let sequence = 0;
  return {
    async reserve(payload) {
      let body = payload;
      if (typeof payload === 'string') {
        try {
          body = JSON.parse(payload);
        } catch {
          throw new AgentError('Invalid model request.', 502);
        }
      }
      if (!body || typeof body !== 'object') throw new AgentError('Invalid model request.', 502);
      const maxTokens = Number(body.max_tokens);
      if (!Number.isFinite(maxTokens) || maxTokens <= 0 || maxTokens > MAX_MODEL_TOKENS)
        throw new AgentError('Model token limit exceeded.', 502);
      const estimate = estimateTokens(body);
      if (!Number.isFinite(estimate) || estimate <= 0)
        throw new AgentError('Invalid model request.', 502);
      if (requestUsed + estimate > maxRequestTokens)
        throw new AgentError('This request exceeds the per-request AI usage limit.', 429);
      const reservationId = `${requestId}:${++sequence}`;
      await callGuard(stub, '/reserve', { sid, requestId: reservationId, tokens: estimate });
      requestUsed += estimate;
      return { id: reservationId, tokens: estimate };
    },
    async settle(reservation, usage) {
      if (!reservation) return;
      const actual = usageTokens(usage, reservation.tokens);
      await callGuard(stub, '/settle', { sid, requestId: reservation.id, actual });
      requestUsed = Math.max(0, requestUsed + actual - reservation.tokens);
    },
  };
}

function guardOk(extra = {}) {
  return new Response(JSON.stringify({ ok: true, ...extra }), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function guardDeny(status, error, retryAfter = 0) {
  const body = { ok: false, status, error };
  if (retryAfter > 0) body.retryAfter = Math.ceil(retryAfter);
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function guardError(status, error) {
  return new Response(JSON.stringify({ ok: false, status, error }), {
    status: 500,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function cloneState(state) {
  const copyMap = (value) =>
    Object.fromEntries(Object.entries(value || {}).map(([key, item]) => [key, { ...item }]));
  return {
    version: 1,
    globalUsed: Number(state.globalUsed) || 0,
    sessions: copyMap(state.sessions),
    ips: copyMap(state.ips),
    reservations: copyMap(state.reservations),
  };
}

function pruneState(state, now, ttlMs) {
  for (const [sid, session] of Object.entries(state.sessions)) {
    if (!session || now - Number(session.createdAt || 0) > ttlMs) delete state.sessions[sid];
  }
  for (const [key, ip] of Object.entries(state.ips)) {
    if (!ip || now - Number(ip.hourStart || 0) > 2 * 3_600_000) delete state.ips[key];
  }
  for (const [id, reservation] of Object.entries(state.reservations)) {
    if (!reservation || now - Number(reservation.createdAt || 0) > 15 * 60_000)
      delete state.reservations[id];
  }
}

export class UsageGuard {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.state = null;
    this.queue = Promise.resolve();
    ctx.blockConcurrencyWhile(async () => {
      this.state = await this.load();
    });
  }

  async load() {
    const stored = await this.ctx.storage.get('state');
    if (stored && typeof stored === 'object' && stored.version === 1) return cloneState(stored);
    return { version: 1, globalUsed: 0, sessions: {}, ips: {}, reservations: {} };
  }

  enqueue(fn) {
    const run = this.queue.then(fn, fn);
    this.queue = run.then(
      () => {},
      () => {},
    );
    return run;
  }

  async fetch(request) {
    return this.enqueue(async () => {
      try {
        const url = new URL(request.url);
        let body;
        try {
          body = await request.json();
        } catch {
          return guardDeny(400, 'Invalid guard request.');
        }
        if (!body || typeof body !== 'object') return guardDeny(400, 'Invalid guard request.');
        if (url.pathname === '/admit') return await this.admit(body);
        if (url.pathname === '/reserve') return await this.reserve(body);
        if (url.pathname === '/settle') return await this.settle(body);
        return guardDeny(404, 'Not found.');
      } catch {
        return guardError(503, 'Usage storage is unavailable.');
      }
    });
  }

  async admit(body) {
    const limits = readLimits(this.env);
    const now = Date.now();
    const sid = typeof body.sid === 'string' ? body.sid : '';
    const ip = typeof body.ip === 'string' ? body.ip : '';
    if (!sid || !ip || sid.length > 128 || ip.length > 128)
      return guardDeny(400, 'Invalid guard request.');
    const next = cloneState(this.state);
    pruneState(next, now, limits.sessionTtlSeconds * 1000);
    let session = next.sessions[sid];
    if (!session) {
      session = { createdAt: now, used: 0, requests: 0, minuteStart: now, minuteCount: 0 };
      next.sessions[sid] = session;
    }
    if (session.requests >= limits.sessionRequestLimit)
      return guardDeny(429, 'This session has reached its request quota. Reload the page to start a new session.');
    if (now - session.minuteStart >= 60_000) {
      session.minuteStart = now;
      session.minuteCount = 0;
    }
    if (session.minuteCount >= limits.sessionRatePerMinute)
      return guardDeny(
        429,
        'Too many requests in this session. Wait a minute and try again.',
        (60_000 - (now - session.minuteStart)) / 1000,
      );
    let ipState = next.ips[ip];
    if (!ipState) {
      ipState = { minuteStart: now, minuteCount: 0, hourStart: now, hourCount: 0 };
      next.ips[ip] = ipState;
    }
    if (now - ipState.minuteStart >= 60_000) {
      ipState.minuteStart = now;
      ipState.minuteCount = 0;
    }
    if (now - ipState.hourStart >= 3_600_000) {
      ipState.hourStart = now;
      ipState.hourCount = 0;
    }
    if (ipState.minuteCount >= limits.rateLimitPerMinute)
      return guardDeny(
        429,
        'Too many requests. Wait a minute and try again.',
        (60_000 - (now - ipState.minuteStart)) / 1000,
      );
    if (ipState.hourCount >= limits.rateLimitPerHour)
      return guardDeny(
        429,
        'Too many requests this hour. Try again later.',
        (3_600_000 - (now - ipState.hourStart)) / 1000,
      );
    session.requests += 1;
    session.minuteCount += 1;
    ipState.minuteCount += 1;
    ipState.hourCount += 1;
    await this.ctx.storage.put('state', next);
    this.state = next;
    return guardOk();
  }

  async reserve(body) {
    const limits = readLimits(this.env);
    const now = Date.now();
    const sid = typeof body.sid === 'string' ? body.sid : '';
    const requestId = typeof body.requestId === 'string' ? body.requestId : '';
    const tokens = Number(body.tokens);
    if (!sid || !requestId || requestId.length > 128 || !Number.isFinite(tokens) || tokens <= 0)
      return guardDeny(400, 'Invalid guard request.');
    if (tokens > limits.requestTokenLimit)
      return guardDeny(429, 'This request exceeds the per-request AI usage limit.');
    const next = cloneState(this.state);
    pruneState(next, now, limits.sessionTtlSeconds * 1000);
    const session = next.sessions[sid];
    if (!session) return guardDeny(401, 'Session expired. Reload the page and try again.');
    if (next.globalUsed + tokens > limits.globalTokenLimit)
      return guardDeny(429, 'Hosted AI usage budget reached. Try again later.');
    if (session.used + tokens > limits.sessionTokenLimit)
      return guardDeny(429, 'This session has reached its AI usage quota. Reload the page to start a new session.');
    if (next.reservations[requestId]) return guardDeny(409, 'Duplicate reservation.');
    next.globalUsed += tokens;
    session.used += tokens;
    next.reservations[requestId] = { sid, tokens, createdAt: now };
    await this.ctx.storage.put('state', next);
    this.state = next;
    return guardOk({ reserved: tokens });
  }

  async settle(body) {
    const limits = readLimits(this.env);
    const sid = typeof body.sid === 'string' ? body.sid : '';
    const requestId = typeof body.requestId === 'string' ? body.requestId : '';
    const actual = Number(body.actual);
    if (!sid || !requestId || !Number.isFinite(actual) || actual < 0)
      return guardDeny(400, 'Invalid guard request.');
    const next = cloneState(this.state);
    const reservation = next.reservations[requestId];
    if (!reservation) return guardDeny(404, 'Reservation not found.');
    if (reservation.sid !== sid) return guardDeny(403, 'Reservation mismatch.');
    const charged = Math.min(Math.ceil(actual), limits.requestTokenLimit);
    const delta = charged - reservation.tokens;
    delete next.reservations[requestId];
    next.globalUsed = Math.max(0, next.globalUsed + delta);
    const session = next.sessions[sid];
    if (session) session.used = Math.max(0, session.used + delta);
    await this.ctx.storage.put('state', next);
    this.state = next;
    return guardOk();
  }
}

async function handleIndex(request, env, url) {
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'GET, HEAD' });
  if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function')
    return jsonResponse(404, { error: 'Not found.' });
  const assetRequest = new Request(`${url.origin}/`, { method: 'GET' });
  const assetResponse = await env.ASSETS.fetch(assetRequest);
  if (!assetResponse.ok) return assetResponse;
  const html = await assetResponse.text();
  const marker = '<script type="importmap">';
  const hasMap = html.includes(marker);
  const nonce = randomToken();
  const body = hasMap ? html.replace(marker, `<script type="importmap" nonce="${nonce}">`) : html;
  const headers = new Headers(assetResponse.headers);
  headers.delete('content-length');
  headers.delete('content-encoding');
  headers.delete('etag');
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'no-cache');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'no-referrer');
  headers.set('Content-Security-Policy', hasMap ? cspWithNonce(nonce) : CSP);
  const provider = providerFromEnv(env);
  if (provider) {
    const existing = cookieValue(request, SESSION_COOKIE);
    const sid = await verifySessionToken(env, existing);
    if (!sid) {
      const session = await createSessionToken(env);
      if (session) headers.append('Set-Cookie', sessionCookieHeader(session.token, session.ttl));
    }
  }
  return new Response(request.method === 'HEAD' ? null : body, { status: 200, headers });
}

async function handleConfig(request, env, url) {
  if (!sameOriginRequest(request, url))
    return jsonResponse(403, { error: 'Cross-site requests are not allowed.' });
  const provider = providerFromEnv(env);
  if (!provider) return jsonResponse(200, hostedConfigStatus(null));
  const sid = await requireSession(request, env);
  if (!sid) return jsonResponse(401, { error: 'Session expired. Reload the page and try again.' });
  return jsonResponse(200, hostedConfigStatus(provider));
}

async function admitRequest(request, env, sid, maxBodyBytes) {
  if (!isJson(request)) throw new AgentError('Send JSON with Content-Type: application/json.', 415);
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > maxBodyBytes) throw new AgentError('Request is too large.', 413);
  const limits = readLimits(env);
  const stub = guardStub(env);
  const ip = await ipKey(request);
  await callGuard(stub, '/admit', { sid, ip });
  return { stub, limits };
}

function byokFromRequest(request) {
  const key = (request.headers.get(BYOK_KEY_HEADER) || '').trim();
  if (!key) return { key: '', grant: '' };
  return { key, grant: (request.headers.get(BYOK_GRANT_HEADER) || '').trim() };
}

function byokChoice(bodyByok) {
  if (bodyByok === undefined || bodyByok === null || bodyByok === '') return { mode: 'fireworks' };
  if (!bodyByok || typeof bodyByok !== 'object' || Array.isArray(bodyByok))
    throw new AgentError('Send provider settings as JSON.', 400);
  const mode = bodyByok.mode;
  if (mode === undefined || mode === null || mode === '' || mode === 'fireworks')
    return { mode: 'fireworks' };
  if (mode === 'openai-compatible')
    return { mode: 'openai-compatible', baseUrl: bodyByok.baseUrl, model: bodyByok.model };
  throw new AgentError('Choose Fireworks or an OpenAI-compatible provider.', 400);
}

async function resolveProvider(request, env, provider, sid, bodyByok) {
  const byok = byokFromRequest(request);
  const choice = byokChoice(bodyByok);
  if (!byok.key) {
    if (choice.mode === 'openai-compatible')
      throw new AgentError('Enter an API key for your provider to use a custom endpoint.', 400);
    return { provider, visitor: false };
  }
  if (!byok.grant || !(await verifyByokGrant(env, byok.grant, sid)))
    throw new AgentError('Your own-key offer expired. Try the hosted service again to get a new one.', 403);
  if (!validApiKey(byok.key))
    throw new AgentError('That provider key does not look valid. Check it and try again.', 400);
  if (choice.mode === 'fireworks')
    return {
      provider: {
        baseUrl: FIREWORKS_BASE_URL,
        apiKey: byok.key,
        model: DEFAULT_MODEL,
        redirect: 'manual',
      },
      visitor: true,
    };
  const baseUrl = requireHostedBaseUrl(choice.baseUrl);
  if (typeof choice.model !== 'string' || !choice.model.trim())
    throw new AgentError('Enter a model name for your provider.', 400);
  const model = parseModel(choice.model);
  if (!model) throw new AgentError('Enter a valid model name for your provider.', 400);
  return {
    provider: { baseUrl, apiKey: byok.key, model, redirect: 'manual' },
    visitor: true,
  };
}

async function withProviderError(env, sid, visitor, run) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof AgentError && error.code === 'provider_quota') {
      if (visitor) {
        error.message = VISITOR_QUOTA_MESSAGE;
      } else {
        error.message = HOSTED_QUOTA_MESSAGE;
        const grant = await createByokGrant(env, sid);
        if (grant) error.byok = { grant, expiresInSeconds: BYOK_TTL_SECONDS };
      }
    }
    throw error;
  }
}

async function handleByokGrant(request, env, url) {
  if (!strictSameOrigin(request, url))
    return jsonResponse(403, { error: 'Cross-site requests are not allowed.' });
  const provider = providerFromEnv(env);
  if (!provider) return jsonResponse(503, { error: 'Hosted AI is not configured on this server.' });
  const sid = await requireSession(request, env);
  if (!sid) return jsonResponse(401, { error: 'Session expired. Reload the page and try again.' });
  if (!isJson(request)) return jsonResponse(415, { error: 'Send JSON with Content-Type: application/json.' });
  await readJsonBody(request, 1024);
  const ttl = readLimits(env).sessionTtlSeconds;
  const grant = await createByokGrant(env, sid, Date.now(), ttl);
  if (!grant) return jsonResponse(503, { error: 'Own-key sessions are not available right now.' });
  return jsonResponse(200, { grant, expiresInSeconds: ttl });
}

async function handleAsk(request, env, url) {
  if (!strictSameOrigin(request, url))
    return jsonResponse(403, { error: 'Cross-site requests are not allowed.' });
  const provider = providerFromEnv(env);
  if (!provider) return jsonResponse(503, { error: 'Hosted AI is not configured on this server.' });
  const sid = await requireSession(request, env);
  if (!sid) return jsonResponse(401, { error: 'Session expired. Reload the page and try again.' });
  const { stub, limits } = await admitRequest(request, env, sid, MAX_ASK_BODY);
  const body = await readJsonBody(request, MAX_ASK_BODY);
  const active = await resolveProvider(request, env, provider, sid, body.byok);
  const requestId = randomToken();
  const gate = active.visitor
    ? createShapeGate(limits.requestTokenLimit)
    : createBudgetGate({ stub, sid, requestId, maxRequestTokens: limits.requestTokenLimit });
  const out = await withProviderError(env, sid, active.visitor, () =>
    ask({
      room: body.room,
      message: body.message,
      history: body.history,
      image: body.image,
      provider: active.provider,
      budget: gate,
    }),
  );
  return jsonResponse(200, out, {}, MAX_RESPONSE_BODY);
}

async function handleSpace(request, env, url) {
  if (!strictSameOrigin(request, url))
    return jsonResponse(403, { error: 'Cross-site requests are not allowed.' });
  const provider = providerFromEnv(env);
  if (!provider) return jsonResponse(503, { error: 'Hosted AI is not configured on this server.' });
  const sid = await requireSession(request, env);
  if (!sid) return jsonResponse(401, { error: 'Session expired. Reload the page and try again.' });
  const { stub, limits } = await admitRequest(request, env, sid, MAX_SPACE_BODY);
  const body = await readJsonBody(request, MAX_SPACE_BODY);
  const active = await resolveProvider(request, env, provider, sid, body.byok);
  const requestId = randomToken();
  const gate = active.visitor
    ? createShapeGate(limits.requestTokenLimit)
    : createBudgetGate({ stub, sid, requestId, maxRequestTokens: limits.requestTokenLimit });
  const out = await withProviderError(env, sid, active.visitor, () =>
    planSpace({ description: body.description, provider: active.provider, budget: gate }),
  );
  return jsonResponse(200, out, {}, MAX_RESPONSE_BODY);
}

async function handleApi(request, env, url) {
  const path = url.pathname;
  if (path === '/api/config') {
    if (request.method !== 'GET')
      return jsonResponse(
        405,
        { error: 'Provider settings are managed by the server and are read-only.' },
        { Allow: 'GET' },
      );
    return handleConfig(request, env, url);
  }
  if (path === '/api/ask') {
    if (request.method !== 'POST') return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'POST' });
    return handleAsk(request, env, url);
  }
  if (path === '/api/space') {
    if (request.method !== 'POST') return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'POST' });
    return handleSpace(request, env, url);
  }
  if (path === '/api/byok/grant') {
    if (request.method !== 'POST') return jsonResponse(405, { error: 'Method not allowed.' }, { Allow: 'POST' });
    return handleByokGrant(request, env, url);
  }
  if (path === '/api/config/test')
    return jsonResponse(403, { error: 'Provider settings are managed by the server and are read-only.' });
  return jsonResponse(404, { error: 'Not found.' });
}

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      if (url.pathname.startsWith('/api/')) return await handleApi(request, env, url);
      if (url.pathname === '/') return await handleIndex(request, env, url);
      if (env && env.ASSETS && typeof env.ASSETS.fetch === 'function') return await env.ASSETS.fetch(request);
      return jsonResponse(404, { error: 'Not found.' });
    } catch (error) {
      return errorResponse(error);
    }
  },
};
