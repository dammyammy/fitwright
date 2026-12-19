// tools.js — the tool surface the model drives. Every mutation is validated and normalized here;
// the model never edits room state directly.
import {
  CATALOGUE, normalizeRoom, normalizeItem, itemLabel, roomIssues, findSpot, footprint, formatCm, tvSize,
} from './geometry.js';

export const TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'get_room',
      description: 'Read the current room: size, door, every item with its id, position (cm from back-left), rotation, size, and the list of current fit errors and warnings.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_room',
      description: 'Change the room dimensions, ceiling height, door or room shape. All values in cm. Shape: kind "cut" (one corner cut off at 45°, size), "l" (rectangle taken out of one corner, notch_width × notch_depth), "round", or "rect" for a plain rectangle.',
      parameters: {
        type: 'object', additionalProperties: false,
        properties: {
          width: { type: 'number', description: 'Room width (x), 150–1200 cm' },
          depth: { type: 'number', description: 'Room depth (y), 150–1200 cm' },
          height: { type: 'number', description: 'Ceiling height, 200–400 cm' },
          door_wall: { type: 'string', enum: ['north', 'south', 'west', 'east'] },
          door_offset: { type: 'number', description: 'Distance from the start of that wall (left for north/south, back for west/east) to the door opening, cm' },
          door_width: { type: 'number', description: 'Door opening width, 60–140 cm' },
          door_swing: { type: 'string', enum: ['in', 'out'] },
          door_hinge: { type: 'string', enum: ['low', 'high'], description: 'Hinge at the low-coordinate or high-coordinate side of the opening' },
          shape_kind: { type: 'string', enum: ['rect', 'cut', 'l', 'round'], description: 'Room shape; "rect" makes it a plain rectangle' },
          shape_corner: { type: 'string', enum: ['bl', 'br', 'fl', 'fr'], description: 'Which corner is cut or notched: back-left, back-right, front-left, front-right' },
          shape_size: { type: 'number', description: 'For shape_kind "cut": the corner cut size, cm (20–900)' },
          shape_notch_width: { type: 'number', description: 'For shape_kind "l": notch width, cm' },
          shape_notch_depth: { type: 'number', description: 'For shape_kind "l": notch depth, cm' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_item',
      description: 'Add a piece of furniture at a position in cm from the back-left corner. Use a catalogue type; the piece gets its catalogue size unless you pass width/depth/height (cm). For a TV pass screen_inches and place it over a tv_stand. Wall pieces (window, opening, wall_cabinet, wall_art, wreath) need a wall and sit flat against it; x is along the wall (or y for west/east).',
      parameters: {
        type: 'object', required: ['type', 'x', 'y'], additionalProperties: false,
        properties: {
          type: { type: 'string', enum: Object.keys(CATALOGUE) },
          name: { type: 'string', description: 'Optional custom label, e.g. "blue sofa"' },
          x: { type: 'number', description: 'Centre x, cm from the left wall' },
          y: { type: 'number', description: 'Centre y, cm from the back wall' },
          rotation: { type: 'number', description: '0, 90, 180 or 270 degrees clockwise' },
          width: { type: 'number', description: 'Width across the front, cm' },
          depth: { type: 'number', description: 'Depth front to back, cm' },
          height: { type: 'number', description: 'Height, cm' },
          screen_inches: { type: 'number', description: 'TV screen size in inches (24–100)' },
          wall: { type: 'string', enum: ['north', 'south', 'west', 'east'], description: 'Wall for a wall piece: window, opening, wall_cabinet, wall_art, wreath' },
          elev: { type: 'number', description: 'Height off the floor, cm, for a raised piece (soundbar, speaker, table_lamp, wall pieces)' },
          locked: { type: 'boolean', description: 'Lock the piece so later steps do not move or remove it' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'move_item',
      description: 'Move, rotate or resize an existing item by id. Pass only the fields that change. Locked items cannot be moved; unlock with locked: false first.',
      parameters: {
        type: 'object', required: ['id'], additionalProperties: false,
        properties: {
          id: { type: 'string' },
          x: { type: 'number' }, y: { type: 'number' }, rotation: { type: 'number' },
          width: { type: 'number' }, depth: { type: 'number' }, height: { type: 'number' },
          screen_inches: { type: 'number' },
          wall: { type: 'string', enum: ['north', 'south', 'west', 'east'] },
          elev: { type: 'number' },
          locked: { type: 'boolean' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'remove_item',
      description: 'Remove an item by id.',
      parameters: { type: 'object', required: ['id'], additionalProperties: false, properties: { id: { type: 'string' } } },
    },
  },
  {
    type: 'function',
    function: {
      name: 'find_spot',
      description: 'Search for the nearest position and rotation where the item causes no fit errors, and move it there. Use this instead of guessing coordinates when something does not fit.',
      parameters: { type: 'object', required: ['id'], additionalProperties: false, properties: { id: { type: 'string' } } },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_fit',
      description: 'Run the deterministic fit checks on the current room and return all errors and warnings in plain words.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
];

export function roomSummary(room) {
  const { issues } = roomIssues(room);
  return {
    room: {
      width: room.width, depth: room.depth, height: room.height,
      door: room.door,
      ...(room.shape ? { shape: room.shape } : {}),
    },
    items: room.items.map(it => ({
      id: it.id, type: it.type, label: itemLabel(it),
      x: it.x, y: it.y, rotation: it.rotation, width: it.w, depth: it.d, height: it.h,
      ...(it.type === 'tv' ? { screen_inches: it.screen_inches } : {}),
      ...(it.wall ? { wall: it.wall } : {}),
      ...(it.elev ? { elev: it.elev } : {}),
      ...(it.locked ? { locked: true } : {}),
      ...(it.group ? { group: it.group } : {}),
    })),
    issues: issues.map(({ level, code, items, message }) => ({ level, code, items, message })),
    ok: issues.filter(i => i.level === 'error').length === 0,
  };
}

function fail(message) {
  return { ok: false, error: message };
}

/** Execute one tool call against a room, returning `{ room, result }`. `room` is a new normalized room. */
export function runTool(room, name, args = {}) {
  const a = args && typeof args === 'object' && !Array.isArray(args) ? args : {};
  switch (name) {
    case 'get_room':
      return { room, result: roomSummary(room) };
    case 'set_room': {
      const next = { ...room, door: { ...room.door } };
      if (a.width != null) next.width = a.width;
      if (a.depth != null) next.depth = a.depth;
      if (a.height != null) next.height = a.height;
      if (a.door_wall != null) next.door.wall = a.door_wall;
      if (a.door_offset != null) next.door.offset = a.door_offset;
      if (a.door_width != null) next.door.width = a.door_width;
      if (a.door_swing != null) next.door.swing = a.door_swing;
      if (a.door_hinge != null) next.door.hinge = a.door_hinge;
      if (a.shape_kind != null) {
        if (a.shape_kind === 'rect') next.shape = null;
        else if (a.shape_kind === 'round') next.shape = { kind: 'round' };
        else if (a.shape_kind === 'cut') next.shape = { kind: 'cut', corner: a.shape_corner ?? room.shape?.corner ?? 'fr', size: a.shape_size ?? room.shape?.size ?? 80 };
        else if (a.shape_kind === 'l') next.shape = { kind: 'l', corner: a.shape_corner ?? room.shape?.corner ?? 'fr', notchWidth: a.shape_notch_width ?? room.shape?.notchWidth ?? 200, notchDepth: a.shape_notch_depth ?? room.shape?.notchDepth ?? 200 };
        else return { room, result: fail('shape_kind must be rect, cut, l or round') };
      } else if (next.shape && (a.shape_corner != null || a.shape_size != null || a.shape_notch_width != null || a.shape_notch_depth != null)) {
        const s = { ...next.shape };
        if (a.shape_corner != null) s.corner = a.shape_corner;
        if (s.kind === 'cut' && a.shape_size != null) s.size = a.shape_size;
        if (s.kind === 'l') { if (a.shape_notch_width != null) s.notchWidth = a.shape_notch_width; if (a.shape_notch_depth != null) s.notchDepth = a.shape_notch_depth; }
        next.shape = s;
      }
      const normalized = normalizeRoom(next);
      return { room: normalized, result: roomSummary(normalized) };
    }
    case 'add_item': {
      if (!a.type) return { room, result: fail('type is required') };
      if (a.x == null || a.y == null) return { room, result: fail('x and y are required') };
      const raw = {
        type: a.type, name: a.name, x: a.x, y: a.y, rotation: a.rotation ?? 0,
        w: a.width, d: a.depth, h: a.height, screen_inches: a.screen_inches,
        wall: a.wall, elev: a.elev, locked: a.locked, group: a.group,
      };
      let it;
      try { it = normalizeItem(raw, room); } catch (e) { return { room, result: fail(e.message) }; }
      it.id = `i${room.nextId}`;
      const next = normalizeRoom({ ...room, items: [...room.items, it], nextId: room.nextId + 1 });
      const sum = roomSummary(next);
      return { room: next, result: { ok: true, added: sum.items.find(i => i.id === it.id), issues: sum.issues } };
    }
    case 'move_item': {
      const idx = room.items.findIndex(i => i.id === a.id);
      if (idx < 0) return { room, result: fail(`No item with id "${a.id}".`) };
      const cur = room.items[idx];
      if (cur.locked === true && a.locked !== false) return { room, result: fail(`The ${itemLabel(cur)} is locked. Unlock it with locked: false first.`) };
      const raw = {
        ...cur, name: a.name ?? cur.name,
        x: a.x ?? cur.x, y: a.y ?? cur.y, rotation: a.rotation ?? cur.rotation,
        w: a.width ?? cur.w, d: a.depth ?? cur.d, h: a.height ?? cur.h,
        screen_inches: a.screen_inches ?? cur.screen_inches,
        wall: a.wall ?? cur.wall, elev: a.elev ?? cur.elev,
        locked: a.locked ?? cur.locked, group: a.group ?? cur.group,
      };
      let it;
      try { it = normalizeItem(raw, room); } catch (e) { return { room, result: fail(e.message) }; }
      it.id = cur.id;
      const items = room.items.slice();
      items[idx] = it;
      const next = normalizeRoom({ ...room, items });
      const sum = roomSummary(next);
      return { room: next, result: { ok: true, moved: sum.items.find(i => i.id === cur.id), issues: sum.issues } };
    }
    case 'remove_item': {
      const found = room.items.find(i => i.id === a.id);
      if (!found) return { room, result: fail(`No item with id "${a.id}".`) };
      if (found.locked === true) return { room, result: fail(`The ${itemLabel(found)} is locked. Unlock it with locked: false first.`) };
      const next = normalizeRoom({ ...room, items: room.items.filter(i => i.id !== a.id) });
      const sum = roomSummary(next);
      return { room: next, result: { ok: true, removed: a.id, issues: sum.issues } };
    }
    case 'find_spot': {
      if (!room.items.some(i => i.id === a.id)) return { room, result: fail(`No item with id "${a.id}".`) };
      let spot;
      try { spot = findSpot(room, a.id); } catch (e) { return { room, result: fail(e.message) }; }
      if (!spot.found) return { room, result: { ok: false, error: `No spot found where the ${itemLabel(room.items.find(i => i.id === a.id))} fits without errors.`, issues: roomSummary(room).issues } };
      const items = room.items.map(i => i.id === a.id ? { ...i, ...spot.item, id: i.id } : i);
      const next = normalizeRoom({ ...room, items });
      const sum = roomSummary(next);
      return { room: next, result: { ok: true, moved: spot.moved, placed: sum.items.find(i => i.id === a.id), issues: sum.issues } };
    }
    case 'check_fit':
      return { room, result: roomSummary(room) };
    default:
      return { room, result: fail(`Unknown tool "${name}".`) };
  }
}

export function describeFootprint(it) {
  const fp = footprint(it);
  return `${itemLabel(it)} at (${formatCm(fp.x0)}–${formatCm(fp.x1)}, ${formatCm(fp.y0)}–${formatCm(fp.y1)})`;
}
export { tvSize };
