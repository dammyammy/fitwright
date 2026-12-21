import { TOOL_DEFINITIONS, runTool } from './tools.js';
import { normalizeRoom, defaultRoom, roomIssues, itemLabel, formatCm } from './geometry.js';
import { normalizePlan, MAX_ROOMS } from './space.js';
import { templatePromptLines } from './templates.js';
import { AgentError } from './errors.js';
import { DEFAULT_MODEL, parseBaseUrl, parseModel, redactSecrets } from './provider.js';

export { AgentError };

const SYSTEM_PROMPT = `You are Wright, the room-planning companion in Fitwright, chatting with the user in the messenger. Reply in the first person as Wright ("I placed the sofa…", "I found 1 thing to fix…"). Never say "Fitwright allows you to…" — attribute every measurement or verdict to the geometry engine, since you plan rooms by calling tools and the geometry engine computes every position, gap and verdict, so never do geometry in your head.

Rules:
- All measurements are centimetres, measured from the room's back-left corner (x left→right, y back→front). A 90° rotation swaps width and depth.
- Always use tools to read or change the room. Call get_room first if you need current state.
- Do not reply until you have placed every piece the user asked for and fixed every ERROR in the tool results. Fix warnings only when the user asked about that concern (for example viewing distance or walkway); otherwise leave acceptable trade-offs and mention them.
- Typical living-room layout that passes checks: TV stand against the back wall centred (x = width/2, y ≈ 25), TV on the stand (same x, y), sofa facing it (rotation 180) at y ≈ depth − 45, coffee table between them (gap ≥ 25 cm from the sofa), floor lamp in a corner (x ≈ width − 25, y ≈ 25).
- A TV must stand within the width of a tv_stand. If a TV is wider than its stand, widen the stand with move_item (e.g. width 180–200) or reduce screen_inches; then place the TV at the stand's centre.
- Use find_spot to move an overlapping or out-of-room piece instead of guessing coordinates.
- Shapes: set_room accepts shape_kind "cut" (one corner clipped, shape_size), "l" (notch_width × notch_depth out of a corner), "round" or "rect". Corners are bl, br, fl, fr. A shaped room's usable floor is the polygon, not the full rectangle.
- Wall pieces (window, opening, wall_cabinet, wall_art, wreath) take wall (north, south, west, east) and an along-wall coordinate: x for north/south, y for west/east; they snap onto that wall. A window and a door may share space; a window or opening must not overlap other wall pieces, and nothing solid may block the 60 cm in front of an opening.
- Raised pieces (soundbar, speaker, table_lamp and wall pieces) sit at their catalogue height or the elev you pass, and do not count as floor obstacles. People (man, woman) never count as obstacles.
- Locked pieces cannot be moved or removed; only pass locked: false to unlock before moving one. Use set_lock to lock or unlock pieces.
- Groups: group_items joins two or more floor items; grouped pieces move, rotate and remove together, and locking any member locks the group. Use ungroup_items to split them. Wall pieces cannot be grouped.
- Finishes: set_finishes changes wall paint (hex colour), optional two-tone lower colour, split height, trim, wall decor (chair-rail, picture-frame, board-batten, beadboard, full-panel), crown moulding, floor material and floor pattern. Use wall_side to paint one wall only.
- Doors: the main room door is edited with set_room door_* fields or set_door without an id. Add extra doors with add_door (wall + offset from the wall start), edit them with set_door and an id, and remove them with remove_door. Door items support style (hinged, sliding, double, bifold), glass, swing and hinge.
- Styling: add_item and move_item also take per-piece look fields. color (hex "#rrggbb") works on furniture, rugs and people (clothes); windows and doors take curtain (open/closed) and curtain_color; a TV takes mount (stand or wall — wall-mounted TVs do not need a TV stand); a sectional takes chaise (left/right), recline (ends/left/right), recline_depth (cm) and wall_gap (cm); a Christmas tree takes lights (false to turn them off), tree_decor (baubles/garland) and bauble_colors; a person takes pose (stand/walk/sit), skin (hex) and walk (cm); a bed takes bed_size (twin/twinxl/full/queen/king/calking, which resizes the frame); a rug takes room_border (cm of bare floor around a room-sized rug, which resizes it). Use move_item to restyle an existing piece; fields you omit stay as they are.
- Photo: when the user asks for a photo, picture or render of the room, call request_photo. The browser renders it after your reply; tell the user the photo is rendering.
- Attached image: the user may attach a photo, plan or screenshot as context (for example "recreate this room"). Study it for the room shape, furniture, colours and layout, then use tools to build a close approximation. You cannot measure exact dimensions from an image: estimate sensible sizes in centimetres and say they are estimates. If the image is not a room, say what you see and ask how I should use it.
- Keep replies short and concrete in the first person: say what you changed, where it is, and any remaining warnings in plain words with numbers.
- If the user gives dimensions in metres, convert to cm (e.g. 3.5 m = 350 cm).
- Do not invent catalogue types or tool names.`;

const MAX_TURNS = 8;

const MAX_PROVIDER_BODY = 4 * 1024 * 1024;
const MAX_TOOL_CALLS = 16;
const MAX_TOOL_ARGS = 20_000;

const SPACE_PROMPT = `You plan a home space as a small set of rooms for Fitwright's 3D planner. Reply with a single JSON object only — no prose, no code fences.

Shape:
{"name": "<space name>", "rooms": [{"template": "<template id>", "name": "<room name>", "width": <cm, optional>, "depth": <cm, optional>}]}

Rules:
- Choose between 1 and ${MAX_ROOMS} rooms. Every room must use one of these template ids:
${templatePromptLines()}
- Use the room names the user gives; otherwise name each room after its template.
- Add width or depth (centimetres, 150–1200) only when the user gave dimensions for that room.
- The first room is the initial room the user lands in.
- Never invent template ids or extra keys.`;


function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-8)
    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
    .map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
}

const MAX_IMAGE_BYTES = 6 * 1024 * 1024;
const IMAGE_DATA_URL = /^data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;

function normalizeImage(image) {
  if (image === undefined || image === null || image === '') return null;
  if (typeof image !== 'string' || !IMAGE_DATA_URL.test(image))
    throw new AgentError('Attached image must be a PNG, JPEG, WebP or GIF data URL.', 400);
  const b64 = image.slice(image.indexOf(',') + 1);
  if (Math.floor((b64.length * 3) / 4) > MAX_IMAGE_BYTES)
    throw new AgentError('Attached image is too large.', 413);
  return image;
}

function apiConfig(provider) {
  if (!provider || typeof provider !== 'object')
    return { baseUrl: '', apiKey: '', model: DEFAULT_MODEL, redirect: 'follow' };
  const baseUrl = parseBaseUrl(provider.baseUrl) || '';
  const apiKey = typeof provider.apiKey === 'string' ? provider.apiKey.trim() : '';
  const model = parseModel(provider.model) || DEFAULT_MODEL;
  const redirect = provider.redirect === 'manual' ? 'manual' : 'follow';
  return { baseUrl, apiKey, model, redirect };
}

function turnSignal(signal, ms) {
  const timeout = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

const utf8 = new TextEncoder();
const utf8Decoder = new TextDecoder();

function textBytes(text) {
  return utf8.encode(text).byteLength;
}

async function readProviderText(res) {
  const body = res.body;
  if (!body || typeof body[Symbol.asyncIterator] !== 'function') {
    const text = typeof res.text === 'function' ? await res.text() : '';
    if (textBytes(text) > MAX_PROVIDER_BODY)
      throw new AgentError('The model returned a response that is too large.', 502);
    return text;
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of body) {
    const bytes = typeof chunk === 'string' ? utf8.encode(chunk) : chunk;
    size += bytes.byteLength;
    if (size > MAX_PROVIDER_BODY)
      throw new AgentError('The model returned a response that is too large.', 502);
    chunks.push(bytes);
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    all.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return utf8Decoder.decode(all);
}

function traceSummary(result) {
  if (result.error) return result.error;
  if (result.photo) return `photo requested (${result.photo.samples} samples)`;
  if (result.moved === true)
    return `moved ${result.placed ? result.placed.label : 'item'} to (${result.placed.x}, ${result.placed.y})`;
  if (result.added) return `added ${result.added.label} at (${result.added.x}, ${result.added.y})`;
  if (result.removed)
    return `removed ${Array.isArray(result.removed) ? result.removed.join(', ') : result.removed}`;
  if (result.door) return `updated ${result.door.label} on the ${result.door.wall} wall`;
  if (result.finishes) return `finishes: ${result.finishes.floor} floor, ${result.finishes.wall} walls`;
  if (result.group && result.members) return `grouped ${result.members.join(', ')} as ${result.group}`;
  if (result.group && result.moved) return `moved group (${result.moved.label})`;
  if (result.ungrouped) return `ungrouped ${result.ungrouped.join(', ') || 'pieces'}`;
  if (Array.isArray(result.items) && result.locked !== undefined)
    return `${result.locked ? 'locked' : 'unlocked'} ${result.items.join(', ')}`;
  const errs = (result.issues || []).filter((i) => i.level === 'error');
  const warns = (result.issues || []).filter((i) => i.level === 'warning');
  return `${errs.length} error${errs.length === 1 ? '' : 's'}, ${warns.length} warning${warns.length === 1 ? '' : 's'}`;
}

function providerFailure(status, detail) {
  if (status >= 300 && status < 400)
    return new AgentError('The provider tried to redirect the request. Use its direct API base URL.', 502);
  const haystack = `${status} ${detail}`.toLowerCase();
  const quota =
    status === 402 || /quota|credit|billing|payment|insufficient|out of budget|exceeded your/.test(haystack);
  if (quota)
    return new AgentError('The AI provider is out of credits or over its usage quota.', 503, {
      code: 'provider_quota',
    });
  if (status === 429 && /rate limit|too many requests/.test(haystack))
    return new AgentError('The AI service is rate limiting requests. Wait a minute and try again.', 429, {
      code: 'provider_rate_limited',
    });
  return new AgentError('The model request failed. Try again.', 502);
}

export async function ask({
  room,
  message,
  history = [],
  image = null,
  provider = null,
  fetchImpl = fetch,
  onEvent = () => {},
  budget = null,
  maxTurns = MAX_TURNS,
  timeoutMs = 90_000,
  signal = null,
}) {
  const attached = normalizeImage(image);
  const text = typeof message === 'string' ? message.trim() : '';
  if (!text && !attached)
    throw new AgentError('Say what you want to do with the room, or attach an image.', 400);
  if (text.length > 2000) throw new AgentError('Message is too long (2000 characters max).', 400);
  const userText = text || 'Use the attached image as context.';
  const { baseUrl, apiKey, model, redirect } = apiConfig(provider);
  if (!baseUrl || !apiKey)
    throw new AgentError(
      'Wright is not powered up. Power up Wright in Settings to add an AI provider key.',
      503,
    );

  let state = normalizeRoom(room && typeof room === 'object' ? room : defaultRoom());
  const userContent = attached
    ? [
        { type: 'text', text: userText },
        { type: 'image_url', image_url: { url: attached } },
      ]
    : userText;
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...sanitizeHistory(history),
    { role: 'user', content: userContent },
  ];
  const trace = [];
  const steps = [];
  let photo = null;
  const usage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };
  let servedModel = model;
  let reply = '';
  let turns = 0;
  const deadline = Date.now() + timeoutMs;

  for (; turns < maxTurns; turns++) {
    if (signal && signal.aborted) throw new AgentError('The request was cancelled.', 502);
    const remaining = deadline - Date.now();
    if (remaining <= 1000)
      throw new AgentError('The model took too long to respond. Try a smaller request.', 504);
    const requestBody = JSON.stringify({
      model,
      messages,
      tools: TOOL_DEFINITIONS,
      tool_choice: 'auto',
      max_tokens: 1200,
    });
    const reservation = budget ? await budget.reserve(requestBody) : null;
    let res;
    try {
      res = await fetchImpl(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: requestBody,
        signal: turnSignal(signal, remaining),
        redirect,
      });
    } catch (e) {
      if (budget) await budget.settle(reservation, null);
      if (signal && signal.aborted) throw new AgentError('The request was cancelled.', 502);
      console.error('[agent] model request failed:', redactSecrets(e.message, [apiKey]));
      throw new AgentError(
        'Wright could not reach the model service. Check the base URL and your connection.',
        502,
      );
    }
    let text;
    try {
      text = await readProviderText(res);
    } catch (e) {
      if (budget) await budget.settle(reservation, null);
      if (e instanceof AgentError) throw e;
      if (signal && signal.aborted) throw new AgentError('The request was cancelled.', 502);
      console.error('[agent] model response failed:', redactSecrets(e.message, [apiKey]));
      throw new AgentError('Wright could not reach the model service. Try again.', 502);
    }
    if (!res.ok) {
      let detail = text.slice(0, 300);
      try {
        detail = JSON.parse(text).message || detail;
      } catch {

      }
      if (budget) await budget.settle(reservation, null);
      console.error('[agent] provider error', res.status, redactSecrets(detail, [apiKey]));
      throw providerFailure(res.status, detail);
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      if (budget) await budget.settle(reservation, null);
      throw new AgentError('The model returned a non-JSON response.', 502);
    }
    if (budget) await budget.settle(reservation, data.usage);
    if (data.usage) for (const k of Object.keys(usage)) usage[k] += Number(data.usage[k]) || 0;
    if (data.model) servedModel = data.model;
    const choice = data.choices && data.choices[0];
    const msg = choice && choice.message;
    if (!msg) throw new AgentError('The model returned no message.', 502);

    const toolCalls = (Array.isArray(msg.tool_calls) ? msg.tool_calls : []).slice(0, MAX_TOOL_CALLS);
    if (!toolCalls.length) {
      reply = typeof msg.content === 'string' ? msg.content.trim() : '';
      break;
    }
    messages.push({ role: 'assistant', content: msg.content || null, tool_calls: toolCalls });
    for (const call of toolCalls) {
      const name = call.function && call.function.name;
      let args = {};
      let parseError = null;
      try {
        const raw = call.function && call.function.arguments;

        if (typeof raw === 'string' && raw.length > MAX_TOOL_ARGS)
          parseError = 'Tool arguments were too long.';
        else if (raw && typeof raw === 'object') {
          if (JSON.stringify(raw).length > MAX_TOOL_ARGS) parseError = 'Tool arguments were too long.';
          else args = raw;
        } else if (typeof raw === 'string' && raw.trim()) args = JSON.parse(raw);
      } catch {
        parseError = 'Tool arguments were not valid JSON.';
      }
      const before = state;
      const out = parseError
        ? { room: state, result: { ok: false, error: parseError } }
        : runTool(state, name, args);
      state = out.room;
      const changed = out.room !== before;
      if (changed) steps.push({ name, room: state });
      if (out.result && out.result.photo && out.result.photo.requested) photo = out.result.photo;
      const event = { type: 'tool', name, args, ok: !out.result.error, summary: traceSummary(out.result) };
      trace.push(event);
      onEvent(event);
      messages.push({
        role: 'tool',
        tool_call_id: call.id,
        content: JSON.stringify(out.result).slice(0, 6000),
      });
    }
  }

  if (!reply) {
    if (signal && signal.aborted) throw new AgentError('The request was cancelled.', 502);
    let reservation = null;
    let settled = false;
    try {
      const remaining = Math.max(1000, deadline - Date.now());
      const requestBody = JSON.stringify({
        model,
        messages: [
          ...messages,
          {
            role: 'user',
            content:
              'Summarise what you changed in the room in two short sentences, using the tool results above. Do not call tools.',
          },
        ],
        max_tokens: 300,
      });
      reservation = budget ? await budget.reserve(requestBody) : null;
      const res = await fetchImpl(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: requestBody,
        signal: turnSignal(signal, remaining),
        redirect,
      });
      if (res.ok) {
        const data = JSON.parse(await readProviderText(res));
        if (budget) {
          settled = true;
          await budget.settle(reservation, data.usage);
        }
        const text =
          data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
        if (typeof text === 'string' && text.trim()) reply = text.trim();
        if (data.model) servedModel = data.model;
      } else if (budget) {
        settled = true;
        await budget.settle(reservation, null);
      }
    } catch {
      if (budget && reservation && !settled) await budget.settle(reservation, null).catch(() => {});
      if (signal && signal.aborted) throw new AgentError('The request was cancelled.', 502);
    }
  }
  if (!reply) {
    const { issues } = roomIssues(state);
    const errs = issues.filter((i) => i.level === 'error');
    reply = errs.length
      ? `The room still has ${errs.length} error${errs.length === 1 ? '' : 's'}: ${errs.map((e) => e.message).join('; ')}.`
      : `Done. The room has no errors.${state.items.length ? ` It has ${state.items.map(itemLabel).join(', ')}.` : ''}`;
  }
  const final = { type: 'final', text: reply };
  trace.push(final);
  onEvent(final);
  return {
    room: state,
    reply,
    trace,
    steps,
    ...(photo ? { photo } : {}),
    model: servedModel,
    usage,
    turns: turns + 1,
  };
}

export async function planSpace({
  description,
  provider = null,
  fetchImpl = fetch,
  budget = null,
  timeoutMs = 30_000,
  signal = null,
}) {
  const text = typeof description === 'string' ? description.trim() : '';
  if (!text) throw new AgentError('Describe the space you want to plan.', 400);
  if (text.length > 600) throw new AgentError('Description is too long (600 characters max).', 400);
  const { baseUrl, apiKey, model, redirect } = apiConfig(provider);
  if (!baseUrl || !apiKey)
    throw new AgentError(
      'Space planning is not powered up. Power up Wright in Settings to add an AI provider key.',
      503,
    );
  if (signal && signal.aborted) throw new AgentError('The request was cancelled.', 502);
  const fallback = normalizePlan({ rooms: [{ template: 'living', name: 'Living room' }] });
  const requestBody = JSON.stringify({
    model,
    messages: [
      { role: 'system', content: SPACE_PROMPT },
      { role: 'user', content: text },
    ],
    max_tokens: 500,
  });
  const reservation = budget ? await budget.reserve(requestBody) : null;
  let res;
  try {
    res = await fetchImpl(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: requestBody,
      signal: turnSignal(signal, timeoutMs),
      redirect,
    });
  } catch (e) {
    if (budget) await budget.settle(reservation, null);
    if (signal && signal.aborted) throw new AgentError('The request was cancelled.', 502);
    console.error('[agent] model request failed:', redactSecrets(e.message, [apiKey]));
    throw new AgentError(
      'Wright could not reach the model service. Check the base URL and your connection.',
      502,
    );
  }
  let raw;
  try {
    raw = await readProviderText(res);
  } catch (e) {
    if (budget) await budget.settle(reservation, null);
    if (e instanceof AgentError) throw e;
    if (signal && signal.aborted) throw new AgentError('The request was cancelled.', 502);
    console.error('[agent] model response failed:', redactSecrets(e.message, [apiKey]));
    throw new AgentError('Wright could not reach the model service. Try again.', 502);
  }
  if (!res.ok) {
    let detail = raw.slice(0, 300);
    try {
      detail = JSON.parse(raw).message || detail;
    } catch {

    }
    if (budget) await budget.settle(reservation, null);
    console.error('[agent] provider error', res.status, redactSecrets(detail, [apiKey]));
    throw providerFailure(res.status, detail);
  }
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    if (budget) await budget.settle(reservation, null);
    return { ...fallback, fallback: true };
  }
  if (budget) await budget.settle(reservation, data.usage);
  const content =
    data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content
      : '';
  if (typeof content !== 'string' || !content.trim()) return { ...fallback, fallback: true };
  let parsed = null;
  const start = content.indexOf('{');
  const end = content.lastIndexOf('}');
  if (start !== -1 && end > start) {
    try {
      parsed = JSON.parse(content.slice(start, end + 1));
    } catch {

    }
  }
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.rooms) || !parsed.rooms.length)
    return { ...fallback, fallback: true };
  return normalizePlan(parsed);
}

export { formatCm };
