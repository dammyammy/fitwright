# Fitwright

**Will it fit? Ask, and check.**

Fitwright is a chat-driven floor-plan fit checker. You describe your room and what you want in it in plain words; a Nexus-routed model places the furniture through tool calls, and a deterministic geometry engine returns every verdict — overlaps, out-of-room pieces, door swings, walkways, TV viewing distance and ceiling height. The model proposes; the rules decide.

Built for the **Fireworks Ultra-fast Buildathon** (Dec 14–20, 2026).

![Fitwright planner: a 400 × 360 cm living room with a 75″ TV, sofa, coffee table and floor lamp, fit verdict and tool trace](screenshot.png)

## Why it is different

- **Measured verdicts, not model guesswork.** The assistant can only change the room through seven tools (`set_room`, `add_item`, `move_item`, `remove_item`, `find_spot`, `get_room`, `check_fit`). Every result is computed by `geometry.js`, a pure ES module shared between browser and server.
- **One geometry module, two runtimes.** The UI recomputes checks locally on every drag, rotate or resize; the server runs the same module when the model calls a tool. No divergence, no second implementation.
- **The model router is swappable.** Chat calls go to Nexus (`model: auto`), which routes to the right model per request. Nothing in the geometry or UI depends on which model served the turn.
- **No build step, no framework, no dependencies.** Node 20+ server, vanilla ES modules and SVG in the browser.

## Run it

```sh
NEXUS_BASE_URL=https://api.fireworks.ai/inference/v1 \
NEXUS_API_KEY=fw_… \
node server.mjs
# Fitwright on http://127.0.0.1:4321 (provider: auto via Nexus)
```

`NEXUS_BASE_URL` is the OpenAI-compatible base URL (ending in `/v1`); `NEXUS_MODEL` defaults to `auto`. If `NEXUS_BASE_URL` is unset and `CLIPROXY_URL` is set, the server uses `$CLIPROXY_URL/v1` with model `nexus-auto` and `CLIPROXY_API_KEY` — that is how this build was developed and tested against Nexus Auto.

Without a provider configured the planner still works fully (drag, rotate, fit checks); only the chat box reports that Nexus is not configured.

```sh
node --test tests/*.test.mjs   # 24 tests, geometry + agent loop
```

The chat endpoint (`POST /api/ask`) only accepts loopback clients in this build.

## How a turn works

1. `POST /api/ask` receives `{ room, message, history }`.
2. `agent.js` sends the message plus `tools.js`'s OpenAI tool schemas to `<base>/chat/completions` with `model: auto`.
3. For each tool call the model makes, `runTool()` validates arguments, normalizes the room (`geometry.js`) and returns the new room state and issues.
4. After every piece is placed and every error is fixed, the model replies in plain words. If the model spends its turn budget, one tool-free call produces the summary; if that fails, a deterministic summary is built from the final room.
5. The UI shows the reply, a collapsible trace of the tool calls and how the geometry engine decided, the served model name and token usage.

## Fit rules (`geometry.js`)

All measurements are centimetres from the back-left corner (x left→right, y back→front). Rooms are 150–1200 cm wide and deep, ceilings 200–400 cm; pieces snap to 90° rotations.

| Check | Level | Rule |
| --- | --- | --- |
| Out of room | error | footprint must lie inside the room |
| Overlap | error | solid footprints may not overlap (TV on its stand excepted) |
| Door swing | error | nothing may sit inside the door's interior quarter-circle sector (hinge side, wall, swing direction and width all matter) |
| TV support | error | a TV must sit within the width of a `tv_stand` footprint |
| Too tall | warning | piece height above ceiling height |
| Walkway | warning | unrelated pieces closer than 45 cm edge-to-edge |
| Too close | warning | natural pairs have their own minimum: sofa/loveseat/armchair↔coffee 25 cm, dining chair↔table 15 cm, chair↔desk 15 cm, bed/crib↔side table 10 cm, sofa↔side table 10 cm, coffee↔side table 10 cm, bed↔dresser 30 cm |
| TV viewing distance | warning | nearest seat to TV screen: recommended 1.6×–3.2× screen diagonal, ideal 2.3× |

`findSpot()` searches a 5 cm grid in four rotations for the nearest position that causes no errors and is what the **Find a spot** button and the `find_spot` tool use.

## Catalogue

`sofa`, `loveseat`, `armchair`, `sectional`, `coffee`, `side_table`, `tv_stand`, `tv` (43/55/65/75/85″ and custom, computed from screen diagonal), `dining_table`, `dining_chair`, `desk`, `chair`, `bed_double`, `bed_king`, `wardrobe`, `dresser`, `bookshelf`, `rug`, `plant`, `floor_lamp`, `ottoman`, `crib`. Custom width/depth/height can be passed for any non-TV piece.

## Files

- `geometry.js` — catalogue, normalization, footprints, door sector, fit checks, spot finder. Pure ES module, no DOM.
- `tools.js` — tool schemas and `runTool()`; the only way room state changes on the server.
- `agent.js` — tool-calling loop, prompt, turn budget, summary fallback.
- `server.mjs` — dependency-free HTTP server: static UI, `/api/config`, `/api/ask`, `/api/spot`, `/api/health`.
- `public/index.html`, `public/app.js`, `public/styles.css` — planner UI (SVG floor plan, drag/rotate, catalogue, issues, chat + trace).
- `tests/` — `node:test` suites for geometry and the agent loop (scripted provider, no network).

## Buildathon notes

- Nexus use: chat turns are routed through the Nexus Auto router (`nexus-auto` / `auto`); the served model name and token usage are shown in each reply and returned by `/api/ask`.
- All geometry is local and deterministic; no room data leaves the machine except the model conversation.
- Known limits: single rectangular room with one door; no persistence beyond `localStorage`; chat endpoint is loopback-only; no multi-user accounts.
