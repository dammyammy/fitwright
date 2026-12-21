# Fitwright

**Will it fit? Ask, and check.**

Fitwright is a chat-driven floor-plan fit checker. You plan a space made of rooms — starting from a template or a description — then describe what you want in the active room in plain words; a Nexus-routed model places the furniture through tool calls, and a deterministic geometry engine returns every verdict — overlaps, out-of-room pieces, door swings, walkways, TV viewing distance and ceiling height. The model proposes; the rules decide.

Built for the **Fireworks Ultra-fast Buildathon** (Dec 14–20, 2026).

![Fitwright planner: a 420 × 360 cm living room in 3D with a sofa, rug, coffee table, TV on a stand and a plant, geometry verdict, and the Wright chat with its tool trace](media/screenshot.png)

## Why it is different

- **Measured verdicts, not model guesswork.** The assistant can only change the room through 15 tools (`get_room`, `set_room`, `set_finishes`, `add_item`, `move_item`, `remove_item`, `add_door`, `set_door`, `remove_door`, `group_items`, `ungroup_items`, `set_lock`, `find_spot`, `check_fit`, `request_photo`). Every result is computed by `src/geometry.js`, a pure ES module shared between browser and server.
- **Shapes, wall openings, doors and locks.** Rooms can be rectangular, a rectangle with one clipped corner, an L, or round. Windows, openings, wall cabinets, art and wreaths sit on a named wall; a window may share a wall stretch with a door, and a 60 cm zone in front of an opening must stay clear. Extra doors are wall items with a style (hinged, sliding, double, bifold), glass, swing and hinge side; the main door stays editable too. Raised pieces (soundbars, speakers, lamps, wall pieces) and people never count as floor obstacles. Any piece can be locked so later chat steps leave it alone, and floor pieces can be grouped so chat moves, turns and removes them together.
- **Finishes through chat.** Wall paint (including per-wall paints and two-tone lower colours), trim, wall decor, crown moulding, floor material and floor pattern are part of the shared room format, so chat can read and change them and the planner shows the result.
- **Per-piece styling through chat.** Furniture, rug and clothing colours, window and door curtains, TV stand vs wall mount, sectional chaise and recline, Christmas tree lights and decorations, person pose/skin/walk, bed size and room-sized rugs are part of the shared item format. Chat can set them on `add_item` and change them on `move_item`, and styling the AI did not mention survives an AI edit instead of resetting.
- **Per-step undo and photo on request.** Each mutating chat tool call is its own planner checkpoint, so Undo steps back through an AI turn one change at a time. Asking for a photo makes the browser render the current view with the path tracer and save a PNG; it needs WebGL 2 with float textures.
- **Two geometry engines, kept in sync.** The 3D planner (`src/plan-core.js`) computes detailed clearance, paint, floor and shape rules in the browser; Fitwright's `src/geometry.js` computes the chat/tool verdicts, and the browser converts between the two room formats. The verdict panel, the planner's checks list, room badges and Wright's state all derive from the shared `src/geometry.js` `roomIssues()` result; `checkRoom()` adds planner-only detail rules (wall cabinets, curtains, reclining, TV support, openings) to the per-piece inspector.
- **Spaces with multiple rooms.** A space holds up to 12 rooms. A first-run wizard starts it from one of six room templates (living room, bedroom, dining room, home office, kitchen, empty) or from a plain-language description (the local server asks the provider to pick templates and room names; the browser builds the rooms from local templates). The room menu switches, duplicates, adds and removes rooms, flags every room with something to watch, and names both the space and each room. Wright always edits the active room; switching rooms starts a fresh conversation, and the messenger header shows which room you are editing. Save the space to a JSON file named after the space (`fitwright-<space>.json`) and open it again later from the room menu or from the wizard's **Open a saved file…** button on a fresh session; reopening restores every room, its shape, door, wall pieces and planner-only pieces, and legacy single-room files open as a one-room space. The 40-second walkthrough is at [`media/videos/fitwright-spaces-40s.mp4`](media/videos/fitwright-spaces-40s.mp4) and the two-room capture at [`media/screenshots/16-spaces-two-rooms.png`](media/screenshots/16-spaces-two-rooms.png).
- **3D room, real furniture.** The planner is a full three.js room — drag, rotate, resize, wall paint, floors, room shapes, path-traced photo mode, and a preview mode that expands the room to fill the window and brings the side panels back unchanged on exit (button or Esc) — with 51 catalogue types grouped into Seating, Tables, Storage, Kitchen, Bedroom, TV & sound, Decor, Doors & windows and People. Chat changes keep the planner's paint, trim, decor and planner-only pieces.
- **Wright, in the messenger.** Wright is the room-planning companion you talk to in the messenger, speaking in the first person and placing pieces through the tools; the orb beside the hint line shows what the planner is doing by glow and motion alone — a breathing halo when ready, corner brackets when a piece is picked, a traced room outline while the model or the renderer works, crossing rings on a view change, a gold “?” while the geometry engine has something to watch, and a check when the room saves. Clicking the orb opens the messenger (with the checks list when something needs a look). An empty conversation offers three one-click prompts, and **New chat** clears the conversation in the active room. Drawn in the same grid-paper and cobalt tokens as the rest of the UI, with a dark-mode palette; a six-state persona sheet lives at `media/screenshots/15-wright-persona-fitwright.png`.
- **The model router is swappable.** Chat calls go to Fireworks with Nexus Auto by default, or to any OpenAI-compatible provider configured in Settings. Nothing in the geometry or UI depends on which model served the turn.
- **Attach a photo, plan or screenshot.** Drop an image into the messenger and ask Wright to recreate the room; the browser downscales it (1568 px longest side, JPEG) before sending it as context, and Wright says which sizes are estimates. Images are not persisted and history stays text-only.
- **No build step, no framework, no runtime npm dependencies.** Node 20+ server, vanilla ES modules, and three.js loaded from jsDelivr through an exact-version import map.

## Run it

```sh
node src/server.mjs
# Fitwright on http://127.0.0.1:4321
```

Open Settings (the gear in the header, **Settings** in the messenger, or **Power up Wright** in an offline notice). Fireworks mode asks only for a Fireworks API key and keeps the endpoint and model fixed at `https://api.fireworks.ai/inference/v1` and `auto`. Turn on **Use an OpenAI-compatible provider** to enter a base URL, model and key instead. The local Fitwright server stores the settings and key in the operating system credential store (macOS Keychain, Windows Credential Manager, or Linux Secret Service via `secret-tool` or `python3-dbus`). The key never enters browser storage or the repo; the browser only receives a status summary (configured, model, base URL) and never the key back. **Test connection** runs a minimal `/chat/completions` request from the local server with key redaction in errors.

The hosted Worker at `https://fitwright.tech1m.workers.dev` uses a shared server-managed Fireworks key by default. If that budget runs out, the same Settings dialog accepts a visitor key kept only in the tab's memory: Fireworks mode sends it only to the fixed Fireworks endpoint, while OpenAI-compatible mode sends it only to the public HTTPS base URL entered. Hosted custom destinations reject localhost, private and internal addresses, credentials, query strings, fragments and redirects; the shared key is never sent to a custom URL. Local mode keeps loopback security and allows local-network custom endpoints.

The local server owns provider access: `src/provider-store.js` reads and writes the OS keyring, `src/agent.js` runs the tool loop, and `src/routes.js` exposes `GET/POST/DELETE /api/config`, `POST /api/config/test`, `POST /api/ask` and `POST /api/space`. Those routes require a per-process `HttpOnly; SameSite=Strict` session cookie issued when the page loads, a loopback client and `Host`, a same-origin request and `Content-Type: application/json`. The planner and template wizard work without a provider; the messenger and describe path show a **Power up Wright** notice that opens Settings.

The browser talks only to `127.0.0.1`: `public/app.js` posts chat turns to `/api/ask` and `public/planner/wizard.js` posts space descriptions to `/api/space`. Images are downscaled in the browser to a 1568 px longest side (JPEG, stepping quality down to fit), accepted as PNG, JPEG, WebP or GIF, capped at 25 MB before downscale, and are not persisted; history stays text-only. Sizes read from an image are estimates.

```sh
npm run lint    # ESLint over JS/MJS, CSS and HTML; comments are errors
npm run check   # lint, node --check over every JS file, then the test suite
node --test tests/*.test.mjs   # geometry, tools, bridge, agent loop, routes, keychain, provider validation, chat helpers, space/templates, hosted Worker and repo invariants
```

All API routes accept only loopback clients and loopback `Host` authorities (`127.0.0.1`, `localhost`, `[::1]`) in this build; `/api/spot`, `/api/config`, `/api/ask` and `/api/space` additionally enforce same-origin and JSON, and the provider routes require the session cookie. Static responses send a strict Content-Security-Policy (`script-src 'self' https://cdn.jsdelivr.net`, no inline scripts; inline styles allowed for dynamic planner colours).

## How a turn works

1. The browser posts the active room, message, history and optional `image` to `POST /api/ask`; the local server loads the provider settings from the OS keyring.
2. `src/agent.js` sends the message plus `src/tools.js`'s OpenAI tool schemas to `<base>/chat/completions` with the configured model (for example `auto`) and the stored key.
3. For each tool call the model makes, `runTool()` validates arguments, normalizes the room (`src/geometry.js`) and returns the new room state and issues.
4. After every piece is placed and every error is fixed, the model replies in plain words. If the model spends its turn budget, one tool-free call produces the summary; if that fails, a deterministic summary is built from the final room.
5. The UI shows the reply and a collapsible trace of the tool calls and how the geometry engine decided.

## Fit rules (`src/geometry.js`)

All measurements are centimetres from the back-left corner (x left→right, y back→front). Rooms are 150–1200 cm wide and deep, ceilings 200–400 cm; pieces snap to 90° rotations.

| Check | Level | Rule |
| --- | --- | --- |
| Out of room | error | footprint must lie inside the room, including the usable polygon of a shaped room |
| Overlap | error | solid footprints may not overlap (TV on its stand excepted); raised pieces, people and wall pieces are excluded |
| Wall overlap | error | two wall pieces on the same wall may not overlap (a window sharing a door is exempt) |
| Blocked opening | error | no solid piece may sit in the 60 cm zone on the room side of a window or opening |
| Door swing | error | nothing may sit inside the door's interior quarter-circle sector (hinge side, wall, swing direction and width all matter) |
| TV support | error | a TV must sit within the width of a `tv_stand` footprint, unless it is wall-mounted (`mount: 'wall'`) |
| Too tall | warning | piece height above ceiling height |
| Walkway | warning | unrelated pieces closer than 45 cm edge-to-edge |
| Too close | warning | natural pairs have their own minimum: sofa/loveseat/armchair↔coffee 25 cm, dining chair↔table 15 cm, chair↔desk 15 cm, bed/crib↔side table 10 cm, sofa↔side table 10 cm, coffee↔side table 10 cm, bed↔dresser 30 cm |
| TV viewing distance | warning | nearest seat to TV screen: recommended 1.6×–3.2× screen diagonal, ideal 2.3× |

Wall pieces (`window`, `opening`, `wall_cabinet`, `wall_art`, `wreath`) take `wall` (north, south, west, east) and an along-wall coordinate — `x` on north/south walls, `y` on west/east — and snap onto that wall facing into the room. A missing `wall` defaults to north; an unknown wall drops the item.

`findSpot()` searches a 5 cm grid in four rotations for the nearest position that causes no errors and is what the **Find a spot** button and the `find_spot` tool use.

## Catalogue

51 types: `sofa`, `loveseat`, `armchair`, `sectional`, `coffee`, `side_table`, `tv_stand`, `tv` (50/55/75/85/100″ and custom, computed from screen diagonal), `dining_table`, `dining_chair`, `desk`, `chair`, `bed_double`, `bed_king`, `single_bed`, `crib`, `wardrobe`, `dresser`, `bookshelf`, `nightstand`, `rug`, `plant`, `floor_lamp`, `ottoman`, `recliner`, `end_table`, `sofa_table`, `counter`, `sink_unit`, `cooker`, `fridge`, `dishwasher`, `wall_cabinet`, `island`, `stool`, `fireplace`, `soundbar`, `speaker`, `subwoofer`, `tower_speaker`, `bookshelf_speaker`, `table_lamp`, `wall_art`, `christmas_tree`, `wreath`, `gifts`, `window`, `opening`, `door`, `man`, `woman`. Custom width/depth/height can be passed for any non-TV piece; `elev` raises a piece off the floor.

## Files

- `src/geometry.js` — catalogue, normalization, footprints, door sector, fit checks, spot finder. Pure ES module, no DOM.
- `src/tools.js` — tool schemas and `runTool()`; the only way room state changes through Wright.
- `src/agent.js` — tool-calling loop, prompt, turn budget, summary fallback, `planSpace()` for the wizard's describe path.
- `src/provider.js` — provider input validation, key redaction and connection test; `src/errors.js` holds the shared `AgentError`.
- `src/keychain.js` — OS credential-store backends (macOS Keychain, Windows Credential Manager, Linux Secret Service) with no plaintext fallback.
- `src/provider-store.js` — provider config stored as JSON in the OS keyring; status projection never includes the key.
- `src/templates.js` — six room templates shared by the wizard and the space prompt.
- `src/space.js` — space model: normalization, plan validation, template instantiation, legacy-room detection.
- `src/server.mjs` — dependency-free HTTP server: static UI plus browser ES modules, API routes, strict CSP and the session cookie.
- `src/routes.js` — API route handlers and JSON/body helpers used by `src/server.mjs`.
- `public/index.html`, `public/app.js`, `public/styles.css` — planner shell: Fitwright header, messenger/verdict panels, three.js stage DOM.
- `public/planner3d.js` — planner entry: wires the modules below, installs the shell UI and boots the page.
- `public/planner/` — planner modules: `config` (provider status client), `palettes` (finishes), `bridge` (Fitwright ↔ planner room conversion), `dom`, `mesh-util`, `room-geo`, `state` (space state and persistence), `builders` (furniture), `stage` (three.js scene), `items`, `selection`, `views`, `busy`, `interact` (pointer + render loop), `ui`, `actions`, `photo` (path-traced renders), `wright` (orb and messenger open/close), `wizard` (first-run and new-space wizard), `settings` (AI provider settings dialog).
- `src/plan-core.js` — room geometry, builders' dimensions, fit checks and placement rules shared by the 3D planner; converted to/from Fitwright's `geometry.js` room format at the planner boundary.
- `src/chat-core.js` — pure messenger helpers (attachment encode plan, verdict copy) shared by the browser and tests.
- `tests/` — `node:test` suites for geometry, tools, the room bridge, the agent loop (scripted provider, no network), API routes (mock req/res), provider validation, the chat helpers, spaces/templates and repo invariants.
- `media/` — screenshots, videos and the visual board: `media/screenshot.png` (hero), `media/screenshots/` (24 feature captures, catalogued in `media/screenshots/README.md`), `media/videos/fitwright-walkthrough-60s.mp4` (60-second full-app walkthrough), `media/presentation.html` (self-contained slide deck), `media/planner-board.html` (standalone board of the planner, spaces, the Wright tool loop, the catalogue and the fit rules).
- `AGENTS.md` — notes for agents working in the repo: layout, architecture invariants and boundaries.

## Buildathon notes

- Nexus use: chat turns can be routed through the Nexus Auto router (`auto` / `nexus-auto`) by configuring it in Settings; the served model name and token usage come back from the provider's `/chat/completions` response.
- Prior work: Fitwright is a separate project. The 3D planner's rendering and UI modules (`public/planner/`) were adapted from the author's earlier private room planner; `src/plan-core.js` (room geometry, placement rules and fit checks) and everything else were written for Fitwright.
- Third-party: three.js, three-mesh-bvh, three-gpu-pathtracer (MIT); three Google fonts (SIL OFL).
- Fit rules (`src/geometry.js`) section: verdicts are measured, and every reply's numbers come from the engine; arrangement suggestions and any sizes estimated from an attached image are estimates.
- AI assistance: built with an AI coding agent (omp in T3 Code, using Nexus Auto); design decisions, review and the demo narration are the author's.
- All geometry is local and deterministic; no room data leaves the machine except the model conversation.
- Known limits: photo rendering runs in the browser and needs WebGL 2 with float textures (it cannot render on the server or on devices without that support); the provider key lives in the OS credential store and requires an unlocked system keyring (Linux needs a Secret Service provider and `secret-tool` or `python3-dbus`; on a session-only keyring it may not survive logout); no persistence beyond `localStorage`, the OS keyring and space-file save/open; no multi-user accounts or collaboration.
