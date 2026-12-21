import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { AgentError } from './errors.js';
import { CSP, cspWithNonce, json, handleApi, sessionCookie, trustedHost } from './routes.js';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const PORT = Number(process.env.PORT || 4321);

const publicFiles = {
  '/': ['public/index.html', 'text/html; charset=utf-8'],
  '/app.js': ['public/app.js', 'text/javascript; charset=utf-8'],
  '/styles.css': ['public/styles.css', 'text/css; charset=utf-8'],
  '/src/geometry.js': ['src/geometry.js', 'text/javascript; charset=utf-8'],
  '/src/chat-core.js': ['src/chat-core.js', 'text/javascript; charset=utf-8'],
  '/src/plan-core.js': ['src/plan-core.js', 'text/javascript; charset=utf-8'],
  '/src/templates.js': ['src/templates.js', 'text/javascript; charset=utf-8'],
  '/src/space.js': ['src/space.js', 'text/javascript; charset=utf-8'],
  '/src/tools.js': ['src/tools.js', 'text/javascript; charset=utf-8'],
  '/src/provider-url.js': ['src/provider-url.js', 'text/javascript; charset=utf-8'],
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
  '/planner/wright.js': ['public/planner/wright.js', 'text/javascript; charset=utf-8'],
  '/planner/wizard.js': ['public/planner/wizard.js', 'text/javascript; charset=utf-8'],
  '/planner/config.js': ['public/planner/config.js', 'text/javascript; charset=utf-8'],
  '/planner/settings.js': ['public/planner/settings.js', 'text/javascript; charset=utf-8'],
  '/logo.svg': ['public/logo.svg', 'image/svg+xml; charset=utf-8'],
  '/planner-board.html': ['media/planner-board.html', 'text/html; charset=utf-8'],
};

const server = createServer(async (req, res) => {
  try {
    if (!trustedHost(req)) {
      json(res, 403, { error: 'Requests must use the loopback host (127.0.0.1, localhost or [::1]).' });
      return;
    }
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (req.method === 'GET' && publicFiles[url.pathname]) {
      const [file, type] = publicFiles[url.pathname];
      let body = await readFile(join(root, file));
      const headers = {
        'Content-Type': type,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': CSP,
      };
      if (url.pathname === '/') {
        const nonce = randomBytes(18).toString('base64url');
        body = Buffer.from(body.toString('utf8').replace('<script type="importmap">', `<script type="importmap" nonce="${nonce}">`));
        headers['Content-Security-Policy'] = cspWithNonce(nonce);
        headers['Set-Cookie'] = sessionCookie();
      }
      res.writeHead(200, headers);
      res.end(body);
      return;
    }
    if (await handleApi(req, res, url)) return;
    json(res, 404, { error: 'Not found.' });
  } catch (e) {
    if (e instanceof AgentError) return json(res, e.status, { error: e.message });
    console.error(e);
    json(res, 500, { error: 'Something went wrong on the server.' });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Fitwright on http://127.0.0.1:${PORT} (AI requests run through the local server; key in the OS keyring)`);
  });
}
export { server };
