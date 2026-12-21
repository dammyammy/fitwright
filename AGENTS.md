# AGENTS.md

## Project

Fitwright is a chat-driven floor-plan fit checker. A space holds multiple rooms; each room starts from a template and Wright changes the active room's state only through `src/tools.js`; `src/geometry.js` computes verdicts. Vanilla ES modules, Node 20+ server, three.js via exact-version CDN import map in `public/index.html`. No build step, no framework, no runtime npm dependencies; dev-only lint tooling is allowed.

## Commands

```bash
npm start          # node src/server.mjs -> http://127.0.0.1:4321
npm test           # node --test tests/*.test.mjs
npm run lint       # ESLint: JS/MJS, CSS, HTML, comments
npm run check      # lint + node --check + tests
node --test tests/geometry.test.mjs   # single suite
```

Chat provider: the unified **Provider settings** dialog (header gear, messenger pill, offline notice, hosted quota) defaults to Fireworks with Nexus Auto and asks only for a Fireworks API key; **Use an OpenAI-compatible provider** reveals base URL, model and key fields. In local mode it posts `{baseUrl, apiKey, model}` to the local server, which stores it as JSON in the OS credential store (`src/keychain.js` / `src/provider-store.js`). The browser never stores or receives the key; `GET /api/config` returns only a status projection. The server runs provider calls for `POST /api/ask`, `POST /api/space` and `POST /api/config/test`. Provider routes require a per-process `HttpOnly; SameSite=Strict` session cookie set on `/`, plus loopback client/Host, same-origin and JSON checks. Without a provider, the messenger and space description point to Settings; templates and the planner still work. All API routes are loopback-only.

## Layout

- `src/geometry.js` — Fitwright format: cm, back-left origin, 51-type `CATALOGUE`, `normalizeRoom()`, `roomIssues()`, `findSpot()`.
- `src/templates.js` — 6 room templates (`ROOM_TEMPLATES`, `TEMPLATE_IDS`, `templateById()`, `templateRoom()`, `templatePromptLines()`), fit format with no item ids.
- `src/space.js` — space layer: `MAX_ROOMS = 12`, `normalizeSpace()`, `normalizePlan()`, `planToSpace()`, `isFitRoom()`, name cleaners.
- `src/plan-core.js` — planner format: metres, centre origin, 48 `CATALOG_SPECS`, `checkRoom()`, placement rules.
- `src/tools.js` — 15 `TOOL_DEFINITIONS` schemas and `runTool()`; only mutation path for the active room.
- `src/provider.js` — provider validation, key redaction and connection test; `src/errors.js` exports `AgentError`.
- `src/keychain.js` — OS credential-store backends; `src/provider-store.js` — keyring-backed provider config and status projection.
- `src/agent.js` — server-side tool-calling loop, `SYSTEM_PROMPT`, `MAX_TURNS = 8`, summary fallback; `planSpace()` for the wizard's describe path.
- `src/routes.js` — `/api/health`, `/api/spot`, `/api/config`, `/api/config/test`, `/api/ask`, `/api/space`, session cookie, CSP.
- `src/server.mjs` — static + API server; `publicFiles` maps URL paths to repo files. `src/agent.js`, `src/provider.js`, `src/provider-url.js`, `src/errors.js`, `src/keychain.js`, `src/provider-store.js` and `src/csp.js` are server-only and not served.
- `src/worker.mjs` — hosted Cloudflare Worker chat; shared server-managed key by default, visitor key in tab memory for custom endpoints, quota fallback.
- `src/provider-url.js` — shared base-URL validation for browser and Worker.
- `wrangler.jsonc` — Worker deployment config.
- `src/chat-core.js` — pure browser/test helpers.
- `public/index.html`, `public/app.js`, `public/styles.css` — shell UI.
- `public/planner3d.js` — planner entry.
- `public/planner/` — 20 modules: `config`, `palettes`, `bridge`, `dom`, `mesh-util`, `room-geo`, `state`, `builders`, `stage`, `items`, `selection`, `views`, `busy`, `interact`, `ui`, `actions`, `photo`, `wright`, `wizard`, `settings`.
- `tests/` — `node:test` suites: geometry, tools, bridge, agent loop, routes, keychain, provider validation, chat helpers, space/templates, worker, repo invariants. 136 tests.
- `media/` — all screenshots, videos and the visual board: `media/screenshot.png`, `media/screenshots/`, `media/videos/`, `media/planner-board.html`.

## Invariants

- `src/geometry.js` and `src/plan-core.js` remain separate engines. `public/planner/bridge.js` is the only unit/origin/type converter.
- `CATALOGUE` = 51 types, `CATALOG_SPECS` = 48 specs, `FIT_TYPE_ROWS` = 51 rows, `FIT_GROUPS` = 9 groups, `TOOL_DEFINITIONS` = 15 tools; `tests/repo.test.mjs` enforces these.
- Changing either catalogue requires updating `FIT_TYPE_ROWS`, `FIT_GROUPS`, builders in `public/planner/builders.js`, and bridge tests.
- `roomIssues()` is the single source for the planner's verdict, checks list, room badges and Wright state; `checkRoom()` supplies planner-only detail rules (wall cabinets, curtains, reclining, TV support, openings) to the per-piece inspector. `roomIssues()` and `checkRoom()` encode the same product rules; fix both and add tests.
- Normalize at boundaries: server `normalizeRoom()`; browser `fromFit()` / `fromFitPreserving()`. Planner-only state survives AI edits through `fromFitPreserving()`.
- Import paths: `public/app.js` uses `/src/...`; `public/planner/*.js` uses `../../src/...`; `tests/*.mjs` uses `../src/...`. New browser files must be added to `publicFiles`.
- `SYSTEM_PROMPT` and tool descriptions are product surface; do not rewrite wording unless asked.
- Space model: a space is `{name, current, rooms:[{name, fit}]}`; each room's `name` lives in the space layer, not in fit format. Chat/Wright always edits the active room (`planner.getRoom()`).
- Persistence is local: `localStorage` key `fitwright.space.v1` (file kind `fitwright-space`, version 1) plus JSON space save/open (room menu, and the wizard footer for a fresh session); legacy `fitwright.room.v1` and legacy single-room files migrate to a one-room space on load. Opening a file closes the wizard and reframes the camera. Provider settings live in the OS credential store only; never fall back to plaintext files or browser storage, and never return the key to the browser.
- Comments are forbidden in JS/MJS, CSS and HTML; ESLint enforces this without suppression comments.

## Conventions

- Pure logic in `src/`; no DOM there.
- Escape user strings with `esc()` from `public/planner/dom.js`; never inject raw room/item HTML.
- Use existing `public/styles.css` tokens and dark-mode overrides.
- Put new screenshots, videos and presentation assets under `media/` only.
- Keep server dependency-free; no runtime npm dependencies.
- Prettier: `.prettierrc.json` (`singleQuote`, `printWidth: 110`, `tabWidth: 2`, `arrowParens: always`).

## Boundaries

- Run `npm run check` after changes.
- When starting work on a big feature, update `media/planner-board.html` with the planned feature; update it again when the feature is done (counts, limits, cards).
- Keep API routes loopback-only; no secrets or `.env` in the repo. Provider storage is OS-keyring-only via `src/provider-store.js`; never add plaintext key storage or return the key to the browser.
- No build tooling (bundler, framework, Tailwind, TypeScript) without approval.
