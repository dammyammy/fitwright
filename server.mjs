// server.mjs — dependency-free Node HTTP server. Serves the planner UI and the /api/ask endpoint.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { ask, providerConfigured, providerModel, AgentError } from './agent.js';
import { normalizeRoom, defaultRoom, CATALOGUE, findSpot, tvSize } from './geometry.js';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4321);
const MAX_BODY = 64 * 1024;

const publicFiles = {
  '/': ['public/index.html', 'text/html; charset=utf-8'],
  '/app.js': ['public/app.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['public/styles.css', 'text/css; charset=utf-8'],
  '/geometry.js': ['geometry.js', 'text/javascript; charset=utf-8'],
  '/plan-core.js': ['plan-core.js', 'text/javascript; charset=utf-8'],
  '/planner3d.js': ['public/planner3d.js', 'text/javascript; charset=utf-8'],
  '/planner/palettes.js': ['public/planner/palettes.js', 'text/javascript; charset=utf-8'],
  '/planner/mesh-util.js': ['public/planner/mesh-util.js', 'text/javascript; charset=utf-8'],
  '/planner/bridge.js': ['public/planner/bridge.js', 'text/javascript; charset=utf-8'],
  '/planner/dom.js': ['public/planner/dom.js', 'text/javascript; charset=utf-8'],
  '/planner/room-geo.js': ['public/planner/room-geo.js', 'text/javascript; charset=utf-8'],
  '/planner/state.js': ['public/planner/state.js', 'text/javascript; charset=utf-8'],
  '/planner/builders.js': ['public/planner/builders.js', 'text/javascript; charset=utf-8'],
  '/planner/stage.js': ['public/planner/stage.js', 'text/javascript; charset=utf-8'],
  '/planner/items.js': ['public/planner/items.js', 'text/javascript; charset=utf-8'],
  '/planner/selection.js': ['public/planner/selection.js', 'text/javascript; charset=utf-8'],
  '/planner/views.js': ['public/planner/views.js', 'text/javascript; charset=utf-8'],
  '/planner/busy.js': ['public/planner/busy.js', 'text/javascript; charset=utf-8'],
  '/planner/interact.js': ['public/planner/interact.js', 'text/javascript; charset=utf-8'],
  '/planner/ui.js': ['public/planner/ui.js', 'text/javascript; charset=utf-8'],
  '/planner/actions.js': ['public/planner/actions.js', 'text/javascript; charset=utf-8'],
  '/planner/photo.js': ['public/planner/photo.js', 'text/javascript; charset=utf-8'],
  '/logo.svg': ['public/logo.svg', 'image/svg+xml; charset=utf-8'],
};

function json(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(text);
}

async function readBody(req) {
  const length = Number(req.headers['content-length'] || 0);
  if (length > MAX_BODY) throw new AgentError('Request is too large.', 413);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw new AgentError('Request is too large.', 413);
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
  catch { throw new AgentError('Request body is not valid JSON.', 400); }
}

function localAddress(req) {
  return (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
}
const isLoopback = addr => addr === '127.0.0.1' || addr === '::1' || addr === 'localhost';

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (req.method === 'GET' && publicFiles[url.pathname]) {
      const [file, type] = publicFiles[url.pathname];
      const body = await readFile(join(here, file));
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
      res.end(body);
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/config') {
      const env = process.env;
      return json(res, 200, {
        provider: providerConfigured(env) ? 'nexus' : 'none',
        model: providerModel(env),
        catalogue: Object.entries(CATALOGUE).map(([type, c]) => ({ type, label: c.label, w: c.w, d: c.d, h: c.h, ...(type === 'tv' ? { screen_inches: c.screen_inches } : {}) })),
        tvSizes: [43, 55, 65, 75, 85].map(inches => ({ inches, ...tvSize(inches) })),
      });
    }
    if (req.method === 'GET' && url.pathname === '/api/health') return json(res, 200, { ok: true });
    if (req.method === 'POST' && url.pathname === '/api/ask') {
      if (!isLoopback(localAddress(req))) return json(res, 403, { error: 'The AI endpoint is only available on localhost in this build.' });
      const body = await readBody(req);
      const result = await ask({ room: body.room, message: body.message, history: body.history });
      return json(res, 200, { room: result.room, reply: result.reply, trace: result.trace, model: result.model, usage: result.usage });
    }
    if (req.method === 'POST' && url.pathname === '/api/spot') {
      const body = await readBody(req);
      const room = normalizeRoom(body.room && typeof body.room === 'object' ? body.room : defaultRoom());
      if (!room.items.some(i => i.id === body.id)) return json(res, 404, { error: 'No item with that id.' });
      const spot = findSpot(room, body.id);
      if (!spot.found) return json(res, 200, { found: false, room, message: 'No spot found where it fits without errors.' });
      const items = room.items.map(i => i.id === body.id ? { ...i, ...spot.item, id: i.id } : i);
      return json(res, 200, { found: true, moved: spot.moved, room: normalizeRoom({ ...room, items }) });
    }
    json(res, 404, { error: 'Not found.' });
  } catch (e) {
    if (e instanceof AgentError) return json(res, e.status, { error: e.message });
    console.error(e);
    json(res, 500, { error: 'Something went wrong on the server.' });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Fitwright on http://127.0.0.1:${PORT} (provider: ${providerConfigured() ? providerModel() + ' via Nexus' : 'not configured'})`);
  });
}
export { server };
