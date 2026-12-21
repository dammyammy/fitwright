# UI captures

Current build captures used by `../presentation.html`. Desktop shots are 1600×900 at 2× (3200×1800); mobile shots are 390×844 at 2× (780×1688).

| File | Size | Shows |
| --- | --- | --- |
| `01-wizard-templates.png` | 3200×1800 | First-run wizard, template path: six room templates with previews |
| `02-wizard-describe.png` | 3200×1800 | First-run wizard, describe path: plain-language space description |
| `03-empty-room.png` | 3200×1800 | Living room started from a template, empty room, All clear |
| `04-planning.png` | 3200×1800 | Wright planning: the model's tool loop in flight |
| `05-furnished-all-clear.png` | 3200×1800 | One-prompt living room (sofa, coffee table, TV stand, rug, plant), All clear |
| `06-tool-trace.png` | 3200×1800 | Same turn with the expanded tool trace and per-call geometry results |
| `07-tradeoff-walkway.png` | 3200×1800 | Four-turn chat: add lamp, pull the coffee table to the sofa, move the lamp 30 cm left: "Fits, with trade-offs" — "Only 30 cm to walk between the coffee and the lamp" |
| `08-tradeoff-tool-trace.png` | 3200×1800 | Trade-off turn with the expanded trace: `get_room` (0/0), `move_item` (0 errors, 2 warnings), `move_item` (0/1), `check_fit` (0/1) |
| `09-tradeoff-chat-end.png` | 3200×1800 | Trade-off chat at the end of the reply with the verdict panel |
| `10-floor-plan.png` | 3200×1800 | 2D floor plan view with door swing, furniture and verdict |
| `11-preview-3d.png` | 3200×1800 | Preview mode: the 3D room fills the window, floating view controls only |
| `12-preview-floor-plan.png` | 3200×1800 | Preview mode on the floor-plan view |
| `13-dark-mode.png` | 3200×1800 | Dark theme across planner, panels and messenger |
| `14-dock-collapsed-dark.png` | 3200×1800 | Dark theme with the Wright dock collapsed to the orb |
| `15-dock-collapsed-light.png` | 3200×1800 | Light theme with the Wright dock collapsed to the orb |
| `16-attachment-preview.png` | 3200×1800 | Attached room image with a typed prompt in the messenger composer |
| `17-spaces-three-rooms.png` | 3200×1800 | Space with three rooms: room menu open, summary "3 rooms · all clear" |
| `18-settings-empty.png` | 3200×1800 | Provider settings dialog, no provider configured: Fireworks default, "Use an OpenAI-compatible provider" switch |
| `19-settings-tested.png` | 3200×1800 | Provider settings, OpenAI-compatible mode after Test connection: "Connection works · mock-model · 14 ms" |
| `20-settings-saved.png` | 3200×1800 | Provider settings after Save: "Powered up · Saved in the OS keyring for this session", key placeholder, Remove key |
| `21-mobile-planner.png` | 780×1688 | Mobile: planner with 3D room and bottom tab bar |
| `22-mobile-room-sheet.png` | 780×1688 | Mobile: room settings sheet over the room |
| `23-mobile-catalog-sheet.png` | 780×1688 | Mobile: catalogue sheet |
| `24-mobile-messenger.png` | 780×1688 | Mobile: Wright messenger ready, composer and suggested prompts |

Provider settings captures use the unified dialog (Fireworks by default, switch to an OpenAI-compatible provider) against a local mock provider (`http://127.0.0.1:4412/v1`, model `mock-model`); no real key, URL or provider account appears in the media.

Hero image for the README is `../screenshot.png` (1600×900 capture of the furnished All clear room with the chat and tool trace).

The walkthrough video is `../videos/fitwright-walkthrough-60s.mp4` (60.3 s, 1600×900, H.264), recorded on the same UI: wizard, four chat turns, tool trace, floor plan, preview, themes, provider settings dialog and dock.
