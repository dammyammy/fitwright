# AGENTS.md

## Project

Fitwright — a chat-driven floor-plan fit checker. You describe a room and what you want in it; a Nexus-routed model changes the room through tools, and deterministic geometry returns every verdict (overlaps, out-of-room, door swings, walkways, TV distance). The model proposes; the rules decide.

No build step, no framework, no runtime npm dependencies. Vanilla ES modules, Node 20+ server, three.js via exact-version CDN import map in `public/index.html`.

## Commands

```bash
npm start          # node src/server.mjs → http://127.0.0.1:4321
npm test           # node --test tests/*.test.mjs
npm run check      # node --check over src/, public/, tests/ + full test suite
node --test tests/geometry.test.mjs   # single suite
```

Formatting: Prettier config in `.prettierrc.json` (`singleQuote`, `printWidth: 110`, `tabWidth: 2`, `arrowParens: always`). Run `bunx prettier@3.3.3 --write <files>` when available; match existing style otherwise.

Chat needs a provider: `NEXUS_BASE_URL` + `NEXUS_API_KEY` (or `CLIPROXY_URL` + `CLIPROXY_API_KEY`, model `nexus-auto`). Without one, the planner still works; only the messenger reports it is unconfigured. `POST /api/ask` is loopback-only.

## Layout

- `src/geometry.js` — Fitwright room format: cm from the back-left corner, 51-type `CATALOGUE`, normalization, fit checks (`roomIssues`), spot finder (`findSpot`). Pure ES module, no DOM.
- `src/plan-core.js` — planner's internal model: metres from the room centre, 48 `CATALOG_SPECS`, detailed fit checks (`checkRoom`) and placement rules. Shared with the browser.
- `src/tools.js` — 15 OpenAI tool schemas (`TOOL_DEFINITIONS`) and `runTool()`; the only way room state changes on the server.
- `src/agent.js` — tool-calling loop, `SYSTEM_PROMPT`, 8-turn budget (`MAX_TURNS`), summary fallback.
- `src/routes.js` — `/api/config`, `/api/health`, `/api/ask`, `/api/spot`; body limits and loopback check.
- `src/server.mjs` — dependency-free static + API server. `publicFiles` maps URL paths to repo-root-relative files.
- `src/chat-core.js` — pure browser/test helpers (attachment encode plan, verdict copy).
- `public/index.html`, `public/app.js`, `public/styles.css` — shell UI: header, messenger, verdict panel, stage DOM.
- `public/planner3d.js` — planner entry; wires the modules and boots the page.
- `public/planner/` — 17 modules: `palettes`, `bridge`, `dom`, `mesh-util`, `room-geo`, `state`, `builders`, `stage`, `items`, `selection`, `views`, `busy`, `interact`, `ui`, `actions`, `photo`, `wright`.
- `tests/` — `node:test` suites: geometry, tools, bridge, agent loop (scripted provider, no network), routes (mock req/res), chat helpers. 72 tests.
- `planner-board.html` — standalone visual board of the planner, tools, catalogue and fit rules.
- `screenshots/`, `screenshot.png` — UI captures used by the README.

## Architecture invariants

- **Two geometry engines, one bridge.** `src/geometry.js` is the verdict for `/api/ask`, `src/tools.js` and the messenger badge. `src/plan-core.js` powers the planner's live checks. `public/planner/bridge.js` is the only module allowed to translate units/origins or map catalogue types (`FIT_TYPE_ROWS` covers all 51 Fitwright types across 9 groups). Do not merge the engines or add a second converter.
- **Catalogue changes are cross-cutting.** Changing either `CATALOGUE` or `CATALOG_SPECS` requires updating `FIT_TYPE_ROWS`, `FIT_GROUPS`, builder mapping in `public/planner/builders.js`, and `tests/bridge.test.mjs`. Current shape: 51 Fitwright types → 48 planner specs.
- **Fit rules must agree.** `roomIssues()` and `checkRoom()` encode the same product rules. Fix a rule in both; add a test in `tests/geometry.test.mjs` (and `tests/bridge.test.mjs` if conversion is involved).
- **Tool surface is the only mutation path.** Chat changes room state only through `src/tools.js` `runTool()`. Keep tool schemas and behavior in sync; `tests/tools.test.mjs` covers them.
- **Room state is normalized at every boundary.** Server: `normalizeRoom()` in `src/geometry.js`. Browser: `fromFit()` / `fromFitPreserving()` in `public/planner/bridge.js`. Styling/paint/decor/planner-only pieces must survive AI edits via `fromFitPreserving()`.
- **No root-level module URLs.** `public/app.js` imports `/src/geometry.js`, `/src/chat-core.js`, `/planner/bridge.js`, `/planner/wright.js`. `public/planner/*.js` import `../../src/...`. `tests/*.mjs` import `../src/...`. If you add a browser-served file, register it in `src/server.mjs` `publicFiles`.
- **`SYSTEM_PROMPT` and tool descriptions are product surface.** Do not rewrite their wording unless the task explicitly asks for it.
- **Persistence is local.** `localStorage` (`fitwright.room.v1`) plus JSON room-file save/open; no accounts, sharing, or server-side room storage.

## Conventions

- Small modules with a single responsibility; pure logic in `src/` so tests can import it in Node without a DOM.
- Browser DOM rendering escapes user strings (`esc()` in `public/planner/dom.js`). Never inject room/item text as raw HTML.
- Follow existing UI tokens in `public/styles.css` (paper-and-terracotta light palette, dark-mode overrides) rather than adding a new palette.
- No new npm dependencies unless asked. Keep the server dependency-free.

## Boundaries

- Run `npm run check` after changes; it is the full static + test gate. Do not claim a pass without observing it.
- Chat endpoint stays loopback-only; do not expose it publicly or add server-side secrets to the repo.
- Do not commit API keys or `.env` files.
- Do not rewrite `SYSTEM_PROMPT` wording or tool descriptions as cleanup.
- Do not add build tooling (bundler, framework, Tailwind, TypeScript) without explicit approval.
