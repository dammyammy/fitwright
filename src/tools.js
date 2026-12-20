// tools.js — the tool surface the model drives. Every mutation is validated and normalized here;
// the model never edits room state directly.
import {
  CATALOGUE,
  normalizeRoom,
  normalizeItem,
  itemLabel,
  roomIssues,
  findSpot,
  footprint,
  formatCm,
  tvSize,
  FINISH_PAINTS,
  FINISH_FLOORS,
  FINISH_DECORS,
  FINISH_TRIMS,
  FINISH_PATTERNS,
  floorPattern,
  floorPatterns,
  isWallItem,
  groupMembers,
  groupLocked,
} from './geometry.js';

const WALL_ENUM = ['north', 'south', 'west', 'east'];
const DOOR_STYLE_ENUM = ['hinged', 'sliding', 'double', 'bifold'];
const STYLE_PROPS = {
  color: { type: 'string', description: 'Body colour as hex "#rrggbb" (clothes for a person)' },
  curtain: {
    type: 'string',
    enum: ['none', 'open', 'closed'],
    description: 'For a window or door: curtains off, open or closed',
  },
  curtain_color: { type: 'string', description: 'Curtain colour as hex "#rrggbb"' },
  mount: {
    type: 'string',
    enum: ['stand', 'wall'],
    description: 'For a TV: on a TV stand or mounted on the wall',
  },
  chaise: {
    type: 'string',
    enum: ['left', 'right'],
    description: 'For a sectional: which side the chaise/long side is on, as you sit on it',
  },
  recline: {
    type: 'string',
    enum: ['none', 'ends', 'left', 'right'],
    description: 'For a sectional: which seats recline',
  },
  recline_depth: { type: 'number', description: 'For a sectional with recline: footrest reach, cm (30–100)' },
  wall_gap: { type: 'number', description: 'For a sectional with recline: clearance behind it, cm (0–80)' },
  lights: { type: 'boolean', description: 'For a Christmas tree: lights on or off' },
  tree_decor: {
    type: 'string',
    enum: ['none', 'baubles', 'garland'],
    description: 'For a Christmas tree: decorations',
  },
  bauble_colors: {
    type: 'string',
    enum: ['red-gold', 'silver-blue', 'gold', 'multicolour', 'white-silver'],
    description: 'For a decorated Christmas tree: bauble palette',
  },
  pose: {
    type: 'string',
    enum: ['stand', 'walk', 'sit'],
    description: 'For a person: standing, walking or sitting',
  },
  skin: { type: 'string', description: 'For a person: skin tone as hex "#rrggbb"' },
  walk: { type: 'number', description: 'For a walking person: walk distance, cm (30–1200)' },
  bed_size: {
    type: 'string',
    enum: ['twin', 'twinxl', 'full', 'queen', 'king', 'calking'],
    description: 'For a bed: mattress size; sets the frame size to match',
  },
  room_border: {
    type: 'number',
    description:
      'For a rug: fit it to the room with this much floor showing around it, cm (0 = wall to wall); changes the rug size to fill the room',
  },
};
const BED_FRAME = {
  twin: ['single_bed', 105, 206],
  twinxl: ['single_bed', 105, 218],
  full: ['bed_double', 145, 206],
  queen: ['bed_double', 160, 218],
  king: ['bed_double', 201, 218],
  calking: ['bed_double', 191, 228],
};

export const TOOL_DEFINITIONS = [
  {
    type: 'function',
    function: {
      name: 'get_room',
      description:
        'Read the current room: size, main door, extra doors, finishes (wall paint, floor, trim, decor), every item with its id, position (cm from back-left), rotation, size, lock/group, and the list of current fit errors and warnings.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_room',
      description:
        'Change the room dimensions, ceiling height, main door or room shape. All values in cm. Shape: kind "cut" (one corner cut off at 45°, size), "l" (rectangle taken out of one corner, notch_width × notch_depth), "round", or "rect" for a plain rectangle.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          width: { type: 'number', description: 'Room width (x), 150–1200 cm' },
          depth: { type: 'number', description: 'Room depth (y), 150–1200 cm' },
          height: { type: 'number', description: 'Ceiling height, 200–400 cm' },
          door_wall: { type: 'string', enum: WALL_ENUM },
          door_offset: {
            type: 'number',
            description:
              'Distance from the start of that wall (left for north/south, back for west/east) to the door opening, cm',
          },
          door_width: { type: 'number', description: 'Door opening width, 60–140 cm' },
          door_swing: { type: 'string', enum: ['in', 'out'] },
          door_hinge: {
            type: 'string',
            enum: ['low', 'high'],
            description: 'Hinge at the low-coordinate or high-coordinate side of the opening',
          },
          shape_kind: {
            type: 'string',
            enum: ['rect', 'cut', 'l', 'round'],
            description: 'Room shape; "rect" makes it a plain rectangle',
          },
          shape_corner: {
            type: 'string',
            enum: ['bl', 'br', 'fl', 'fr'],
            description: 'Which corner is cut or notched: back-left, back-right, front-left, front-right',
          },
          shape_size: {
            type: 'number',
            description: 'For shape_kind "cut": the corner cut size, cm (20–900)',
          },
          shape_notch_width: { type: 'number', description: 'For shape_kind "l": notch width, cm' },
          shape_notch_depth: { type: 'number', description: 'For shape_kind "l": notch depth, cm' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_finishes',
      description:
        'Read or change the room finishes: wall paint colour, optional two-tone bottom colour, where the two colours meet, trim colour, wall decor (chair rail, panelling), crown moulding, floor material and floor pattern. Colours are hex "#rrggbb". Pass wall_side to paint only one wall, or reset_side to clear a wall\'s own paint.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          wall: { type: 'string', enum: FINISH_PAINTS, description: 'Main wall paint colour (hex)' },
          lower: { type: 'string', description: 'Bottom wall colour (hex), or "none" for one colour' },
          split: { type: 'number', description: 'Height where two wall colours meet, cm (30–399)' },
          trim: { type: 'string', enum: FINISH_TRIMS, description: 'Trim colour (hex)' },
          decor: {
            type: 'string',
            enum: FINISH_DECORS,
            description: 'Wall decor: none, chair-rail, picture-frame, board-batten, beadboard, full-panel',
          },
          rail: { type: 'number', description: 'Height of the chair rail / top rail, cm (30–399)' },
          crown: { type: 'boolean', description: 'Crown moulding on or off' },
          floor: { type: 'string', enum: FINISH_FLOORS, description: 'Floor material' },
          floor_pattern: {
            type: 'string',
            description:
              'Floor laying pattern: plank straight/across/wide/herringbone/chevron or tile grid/offset/diagonal/checker',
          },
          wall_side: {
            type: 'string',
            enum: WALL_ENUM,
            description: 'Paint only this wall instead of all walls (use with wall/lower)',
          },
          reset_side: {
            type: 'string',
            enum: WALL_ENUM,
            description: "Remove this wall's own paint so it matches the rest",
          },
          reset_side_paints: { type: 'boolean', description: 'Remove all per-wall paints' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_item',
      description:
        'Add a piece of furniture at a position in cm from the back-left corner. Use a catalogue type; the piece gets its catalogue size unless you pass width/depth/height (cm). For a TV pass screen_inches and place it over a tv_stand. Wall pieces (window, opening, wall_cabinet, wall_art, wreath, door) need a wall and sit flat against it; x is along the wall (or y for west/east). Doors accept style (hinged/sliding/double/bifold), glass (panel/full), swing (in/out) and hinge (low/high).',
      parameters: {
        type: 'object',
        required: ['type', 'x', 'y'],
        additionalProperties: false,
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
          wall: {
            type: 'string',
            enum: WALL_ENUM,
            description: 'Wall for a wall piece: window, opening, wall_cabinet, wall_art, wreath, door',
          },
          elev: {
            type: 'number',
            description:
              'Height off the floor, cm, for a raised piece (soundbar, speaker, table_lamp, wall pieces)',
          },
          locked: { type: 'boolean', description: 'Lock the piece so later steps do not move or remove it' },
          group: {
            type: 'string',
            description: 'Optional group id; pieces in the same group move, rotate and remove together',
          },
          style: {
            type: 'string',
            enum: DOOR_STYLE_ENUM,
            description: 'For a door: hinged, sliding, double or bifold',
          },
          glass: {
            type: 'string',
            enum: ['panel', 'full'],
            description: 'For a door: glazed panel or full glass',
          },
          swing: {
            type: 'string',
            enum: ['in', 'out'],
            description: 'For a door: swings into or out of the room',
          },
          hinge: {
            type: 'string',
            enum: ['low', 'high'],
            description: 'For a door: hinge side along the wall',
          },
          ...STYLE_PROPS,
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'move_item',
      description:
        'Move, rotate or resize an existing item by id. Pass only the fields that change. Locked items (or any piece in a locked group) cannot be moved; unlock with locked: false first. Moving a grouped piece moves the whole group by the same amount.',
      parameters: {
        type: 'object',
        required: ['id'],
        additionalProperties: false,
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          x: { type: 'number' },
          y: { type: 'number' },
          rotation: { type: 'number' },
          width: { type: 'number' },
          depth: { type: 'number' },
          height: { type: 'number' },
          screen_inches: { type: 'number' },
          wall: { type: 'string', enum: WALL_ENUM },
          elev: { type: 'number' },
          locked: { type: 'boolean' },
          group: { type: 'string', description: 'Group id; pass "" to remove the piece from its group' },
          style: { type: 'string', enum: DOOR_STYLE_ENUM, description: 'For a door' },
          glass: { type: 'string', enum: ['panel', 'full'], description: 'For a door' },
          swing: { type: 'string', enum: ['in', 'out'], description: 'For a door' },
          hinge: { type: 'string', enum: ['low', 'high'], description: 'For a door' },
          ...STYLE_PROPS,
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'remove_item',
      description:
        'Remove an item by id. Removing a grouped piece removes the whole group. Locked pieces (or a locked group) cannot be removed until unlocked.',
      parameters: {
        type: 'object',
        required: ['id'],
        additionalProperties: false,
        properties: { id: { type: 'string' } },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'add_door',
      description:
        'Add a second door on a wall. offset is the distance from the start of that wall (left for north/south, back for west/east) to the opening, cm. The main room door is edited with set_room or set_door without an id.',
      parameters: {
        type: 'object',
        required: ['wall', 'offset'],
        additionalProperties: false,
        properties: {
          wall: { type: 'string', enum: WALL_ENUM },
          offset: { type: 'number', description: 'Start of the opening from the wall start, cm' },
          width: { type: 'number', description: 'Opening width, 60–140 cm' },
          swing: { type: 'string', enum: ['in', 'out'] },
          hinge: { type: 'string', enum: ['low', 'high'] },
          style: { type: 'string', enum: DOOR_STYLE_ENUM },
          glass: { type: 'string', enum: ['panel', 'full'] },
          name: { type: 'string' },
          locked: { type: 'boolean' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_door',
      description:
        'Edit a door. With an id it edits that extra door (wall/offset/width/style/glass/swing/hinge); without an id it edits the main room door (wall/offset/width/swing/hinge).',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          id: { type: 'string', description: 'Id of an extra door item; omit to edit the main room door' },
          wall: { type: 'string', enum: WALL_ENUM },
          offset: { type: 'number' },
          width: { type: 'number' },
          swing: { type: 'string', enum: ['in', 'out'] },
          hinge: { type: 'string', enum: ['low', 'high'] },
          style: { type: 'string', enum: DOOR_STYLE_ENUM },
          glass: { type: 'string', enum: ['panel', 'full'] },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'remove_door',
      description:
        'Remove an extra door item by id. The main room door cannot be removed; move it with set_door instead.',
      parameters: {
        type: 'object',
        required: ['id'],
        additionalProperties: false,
        properties: { id: { type: 'string' } },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'group_items',
      description:
        'Group two or more floor items so they move, rotate and remove together. Wall pieces cannot be grouped. Existing groups are merged if ids from different groups are passed.',
      parameters: {
        type: 'object',
        required: ['ids'],
        additionalProperties: false,
        properties: {
          ids: { type: 'array', items: { type: 'string' }, minItems: 2, description: 'Item ids to group' },
          name: { type: 'string', description: 'Optional group id; generated when omitted' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ungroup_items',
      description:
        'Ungroup pieces: pass ids of any pieces in a group (or a group id) to make them independent again.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ids: { type: 'array', items: { type: 'string' }, description: 'Item ids to ungroup' },
          group: { type: 'string', description: 'Group id to dissolve' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_lock',
      description:
        'Lock or unlock one or more pieces. Locked pieces cannot be moved or removed. Locking any piece in a group locks the whole group.',
      parameters: {
        type: 'object',
        required: ['ids', 'locked'],
        additionalProperties: false,
        properties: {
          ids: { type: 'array', items: { type: 'string' }, minItems: 1 },
          locked: { type: 'boolean' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'find_spot',
      description:
        'Search for the nearest position and rotation where the item causes no fit errors, and move it there. Use this instead of guessing coordinates when something does not fit.',
      parameters: {
        type: 'object',
        required: ['id'],
        additionalProperties: false,
        properties: { id: { type: 'string' } },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'check_fit',
      description:
        'Run the deterministic fit checks on the current room and return all errors and warnings in plain words.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
  {
    type: 'function',
    function: {
      name: 'request_photo',
      description:
        'Ask the planner to render a photo-quality image of the current view after this turn. Use when the user asks for a photo, picture or render of the room.',
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          samples: { type: 'number', description: 'Target path-trace samples, 16–512 (default 64)' },
        },
      },
    },
  },
];

export function roomSummary(room) {
  const { issues } = roomIssues(room);
  return {
    room: {
      width: room.width,
      depth: room.depth,
      height: room.height,
      door: room.door,
      doors: room.doors,
      finishes: {
        wall: room.wall,
        lower: room.lower,
        split: room.split,
        paints: room.paints,
        trim: room.trim,
        decor: room.decor,
        rail: room.rail,
        crown: room.crown,
        floor: room.floor,
        floorPattern: room.floorPattern,
      },
      ...(room.shape ? { shape: room.shape } : {}),
    },
    items: room.items.map((it) => ({
      id: it.id,
      type: it.type,
      label: itemLabel(it),
      x: it.x,
      y: it.y,
      rotation: it.rotation,
      width: it.w,
      depth: it.d,
      height: it.h,
      ...(it.type === 'tv' ? { screen_inches: it.screen_inches } : {}),
      ...(it.wall ? { wall: it.wall } : {}),
      ...(it.elev ? { elev: it.elev } : {}),
      ...(it.locked ? { locked: true } : {}),
      ...(it.group ? { group: it.group } : {}),
      ...(it.type === 'door'
        ? {
            ...(it.style ? { style: it.style } : {}),
            ...(it.glass ? { glass: it.glass } : {}),
            ...(it.swing ? { swing: it.swing } : {}),
            ...(it.hinge ? { hinge: it.hinge } : {}),
          }
        : {}),
      ...(it.color ? { color: it.color } : {}),
      ...(it.curtain ? { curtain: it.curtain } : {}),
      ...(it.curtain_color ? { curtain_color: it.curtain_color } : {}),
      ...(it.mount ? { mount: it.mount } : {}),
      ...(it.chaise ? { chaise: it.chaise } : {}),
      ...(it.recline
        ? { recline: it.recline, recline_depth: it.recline_depth ?? 64, wall_gap: it.wall_gap ?? 10 }
        : {}),
      ...(it.lights === false ? { lights: false } : {}),
      ...(it.tree_decor ? { tree_decor: it.tree_decor } : {}),
      ...(it.bauble_colors ? { bauble_colors: it.bauble_colors } : {}),
      ...(it.pose ? { pose: it.pose } : {}),
      ...(it.skin ? { skin: it.skin } : {}),
      ...(it.walk != null ? { walk: it.walk } : {}),
      ...(it.bed_size ? { bed_size: it.bed_size } : {}),
      ...(it.room_border != null ? { room_border: it.room_border } : {}),
    })),
    issues: issues.map(({ level, code, items, message }) => ({ level, code, items, message })),
    ok: issues.filter((i) => i.level === 'error').length === 0,
  };
}

function fail(message) {
  return { ok: false, error: message };
}

// Tool styling arguments → fit item fields. Unset arguments keep the current item's value (or nothing on add).
function styleFields(a, cur, room) {
  const out = {};
  if (a.color != null) out.color = a.color;
  if (a.curtain != null) out.curtain = a.curtain === 'none' ? undefined : a.curtain;
  if (a.curtain_color != null) out.curtain_color = a.curtain_color;
  if (a.mount != null) out.mount = a.mount;
  if (a.chaise != null) out.chaise = a.chaise;
  if (a.recline != null) out.recline = a.recline === 'none' ? undefined : a.recline;
  if (a.recline_depth != null) out.recline_depth = a.recline_depth;
  if (a.wall_gap != null) out.wall_gap = a.wall_gap;
  if (a.lights != null) out.lights = a.lights === false ? false : undefined;
  if (a.tree_decor != null) out.tree_decor = a.tree_decor === 'none' ? undefined : a.tree_decor;
  if (a.bauble_colors != null) out.bauble_colors = a.bauble_colors;
  if (a.pose != null) out.pose = a.pose;
  if (a.skin != null) out.skin = a.skin;
  if (a.walk != null) out.walk = a.walk;
  const type = cur ? cur.type : a.type;
  if (a.bed_size != null && BED_FRAME[a.bed_size]) {
    const [t, w, d] = BED_FRAME[a.bed_size];
    if (type && ['bed_double', 'bed_king', 'single_bed', 'crib'].includes(type)) {
      out.type = t;
      out.w = w;
      out.d = d;
      out.bed_size = a.bed_size;
      if (cur && cur.type !== t) out.h = t === 'bed_double' ? 50 : 95;
    }
  }
  if (a.room_border != null && type === 'rug') {
    const border = Math.min(100, Math.max(0, Number(a.room_border) || 0));
    out.room_border = border;
    out.w = Math.max(2, room.width - 2 * border);
    out.d = Math.max(2, room.depth - 2 * border);
  }
  return out;
}

const wallCentre = (it) => (it.wall === 'north' || it.wall === 'south' ? it.x : it.y);

function applyDoorItemEdits(room, it, a) {
  const wall = a.wall ?? it.wall;
  if (!WALL_ENUM.includes(wall)) return 'wall must be north, south, west or east';
  const width = a.width != null ? Number(a.width) : it.w;
  if (!Number.isFinite(width) || width < 60 || width > 140) return 'width must be 60–140 cm';
  const oldCentre = wallCentre(it);
  const offset = a.offset != null ? Number(a.offset) : oldCentre - width / 2;
  if (!Number.isFinite(offset)) return 'offset must be a number';
  const centre = offset + width / 2;
  const next = {
    ...it,
    w: width,
    wall,
    rotation: wall === 'north' ? 0 : wall === 'south' ? 180 : wall === 'west' ? 90 : 270,
    ...(a.name != null ? { name: a.name } : {}),
  };
  if (wall === 'north') {
    next.x = centre;
    next.y = 0;
  } else if (wall === 'south') {
    next.x = centre;
    next.y = room.depth;
  } else if (wall === 'west') {
    next.x = 0;
    next.y = centre;
  } else {
    next.x = room.width;
    next.y = centre;
  }
  return next;
}

function rotateGroup(room, target, deg) {
  const members = groupMembers(room, target);
  if (members.some((o) => o.locked === true)) return false;
  if (members.length === 1) {
    members[0].rotation = (((members[0].rotation + deg) % 360) + 360) % 360;
    return true;
  }
  const fps = members.map((m) => footprint(m));
  const cx = (Math.min(...fps.map((f) => f.x0)) + Math.max(...fps.map((f) => f.x1))) / 2;
  const cy = (Math.min(...fps.map((f) => f.y0)) + Math.max(...fps.map((f) => f.y1))) / 2;
  const a = (deg * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  const next = members.map((m) => ({
    ...m,
    x: Math.round((cx + (m.x - cx) * c - (m.y - cy) * s) * 10) / 10,
    y: Math.round((cy + (m.x - cx) * s + (m.y - cy) * c) * 10) / 10,
    rotation: (((m.rotation + deg) % 360) + 360) % 360,
  }));
  members.forEach((m, i) => {
    m.x = next[i].x;
    m.y = next[i].y;
    m.rotation = next[i].rotation;
  });
  return true;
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
        else if (a.shape_kind === 'cut')
          next.shape = {
            kind: 'cut',
            corner: a.shape_corner ?? room.shape?.corner ?? 'fr',
            size: a.shape_size ?? room.shape?.size ?? 80,
          };
        else if (a.shape_kind === 'l')
          next.shape = {
            kind: 'l',
            corner: a.shape_corner ?? room.shape?.corner ?? 'fr',
            notchWidth: a.shape_notch_width ?? room.shape?.notchWidth ?? 200,
            notchDepth: a.shape_notch_depth ?? room.shape?.notchDepth ?? 200,
          };
        else return { room, result: fail('shape_kind must be rect, cut, l or round') };
      } else if (
        next.shape &&
        (a.shape_corner != null ||
          a.shape_size != null ||
          a.shape_notch_width != null ||
          a.shape_notch_depth != null)
      ) {
        const s = { ...next.shape };
        if (a.shape_corner != null) s.corner = a.shape_corner;
        if (s.kind === 'cut' && a.shape_size != null) s.size = a.shape_size;
        if (s.kind === 'l') {
          if (a.shape_notch_width != null) s.notchWidth = a.shape_notch_width;
          if (a.shape_notch_depth != null) s.notchDepth = a.shape_notch_depth;
        }
        next.shape = s;
      }
      const normalized = normalizeRoom(next);
      return { room: normalized, result: roomSummary(normalized) };
    }
    case 'set_finishes': {
      const next = { ...room };
      const hex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
      if (a.wall != null && !FINISH_PAINTS.includes(String(a.wall).toLowerCase()))
        return { room, result: fail('wall must be one of the paint colours') };
      if (a.lower != null && a.lower !== 'none' && !hex(a.lower))
        return { room, result: fail('lower must be a hex colour or "none"') };
      if (a.trim != null && !FINISH_TRIMS.includes(String(a.trim).toLowerCase()))
        return { room, result: fail('trim must be one of the trim colours') };
      if (a.decor != null && !FINISH_DECORS.includes(a.decor))
        return { room, result: fail('decor must be one of the wall decor styles') };
      if (a.floor != null && !FINISH_FLOORS.includes(a.floor))
        return { room, result: fail('floor must be one of the floor materials') };
      if (a.floor_pattern != null && !floorPatterns(a.floor ?? next.floor).includes(a.floor_pattern))
        return { room, result: fail('floor_pattern does not fit that floor material') };
      if (a.wall_side != null) {
        if (!WALL_ENUM.includes(a.wall_side))
          return { room, result: fail('wall_side must be north, south, west or east') };
        const cur = { ...(next.paints?.[a.wall_side] || { wall: next.wall, lower: next.lower || null }) };
        if (a.wall != null) cur.wall = a.wall;
        if (a.lower != null) cur.lower = a.lower === 'none' ? null : a.lower;
        next.paints = { ...(next.paints || {}), [a.wall_side]: cur };
      } else {
        if (a.wall != null) next.wall = a.wall;
        if (a.lower != null) next.lower = a.lower === 'none' ? null : a.lower;
      }
      if (a.split != null) next.split = a.split;
      if (a.trim != null) next.trim = a.trim;
      if (a.decor != null) next.decor = a.decor;
      if (a.rail != null) next.rail = a.rail;
      if (a.crown != null) next.crown = !!a.crown;
      if (a.floor != null) next.floor = a.floor;
      if (a.floor_pattern != null) next.floorPattern = floorPattern(next.floor, a.floor_pattern);
      if (a.reset_side != null) {
        if (!WALL_ENUM.includes(a.reset_side))
          return { room, result: fail('reset_side must be north, south, west or east') };
        next.paints = { ...(next.paints || {}) };
        delete next.paints[a.reset_side];
      }
      if (a.reset_side_paints === true) next.paints = {};
      const normalized = normalizeRoom(next);
      const sum = roomSummary(normalized);
      return { room: normalized, result: { ok: true, finishes: sum.room.finishes, issues: sum.issues } };
    }
    case 'add_item': {
      if (!a.type) return { room, result: fail('type is required') };
      if (a.x == null || a.y == null) return { room, result: fail('x and y are required') };
      const raw = {
        type: a.type,
        name: a.name,
        x: a.x,
        y: a.y,
        rotation: a.rotation ?? 0,
        w: a.width,
        d: a.depth,
        h: a.height,
        screen_inches: a.screen_inches,
        wall: a.wall,
        elev: a.elev,
        locked: a.locked,
        group: a.group,
        style: a.style,
        glass: a.glass,
        swing: a.swing,
        hinge: a.hinge,
        ...styleFields(a, null, room),
      };
      let it;
      try {
        it = normalizeItem(raw, room);
      } catch (e) {
        return { room, result: fail(e.message) };
      }
      if (isWallItem(it)) delete it.group;
      it.id = `i${room.nextId}`;
      const next = normalizeRoom({ ...room, items: [...room.items, it], nextId: room.nextId + 1 });
      const sum = roomSummary(next);
      return {
        room: next,
        result: { ok: true, added: sum.items.find((i) => i.id === it.id), issues: sum.issues },
      };
    }
    case 'move_item': {
      const idx = room.items.findIndex((i) => i.id === a.id);
      if (idx < 0) return { room, result: fail(`No item with id "${a.id}".`) };
      const cur = room.items[idx];
      const unlocking = a.locked === false;
      if ((cur.locked === true || groupLocked(room, cur)) && !unlocking) {
        return {
          room,
          result: fail(
            `The ${itemLabel(cur)} is locked${cur.locked === true ? '' : ' (its group is locked)'}. Unlock it with locked: false first.`,
          ),
        };
      }
      const grouped = !isWallItem(cur) && groupMembers(room, cur).length > 1;
      const moving = a.x != null || a.y != null || a.rotation != null;
      const touchingGroup = a.group !== undefined;
      if (grouped && moving && touchingGroup)
        return { room, result: fail('Ungroup the pieces before editing one piece on its own.') };
      if (cur.type === 'door') {
        const merged = applyDoorItemEdits(room, cur, a);
        if (typeof merged === 'string') return { room, result: fail(merged) };
        Object.assign(cur, merged);
        const items = room.items.slice();
        items[idx] = normalizeItem(
          {
            ...cur,
            style: a.style ?? cur.style,
            glass: a.glass ?? cur.glass,
            swing: a.swing ?? cur.swing,
            hinge: a.hinge ?? cur.hinge,
            locked: a.locked ?? cur.locked,
            group: undefined,
            ...styleFields(a, cur, room),
          },
          room,
        );
        items[idx].id = cur.id;
        const next = normalizeRoom({ ...room, items });
        const sum = roomSummary(next);
        return {
          room: next,
          result: { ok: true, moved: sum.items.find((i) => i.id === cur.id), issues: sum.issues },
        };
      }
      if (grouped && moving && !touchingGroup) {
        if (
          a.width != null ||
          a.depth != null ||
          a.height != null ||
          a.screen_inches != null ||
          a.elev != null ||
          a.wall != null
        ) {
          return {
            room,
            result: fail('Ungroup the pieces before resizing or changing one piece on its own.'),
          };
        }
        const items = room.items.slice();
        const work = items.map((i) => ({ ...i }));
        const target = work[idx];
        if (a.x != null || a.y != null) {
          const dx = a.x != null ? a.x - target.x : 0;
          const dy = a.y != null ? a.y - target.y : 0;
          if (membersLocked(work, target))
            return { room, result: fail(`The group is locked. Unlock it with locked: false first.`) };
          for (const m of groupMembers({ items: work }, target)) {
            m.x = Math.round((m.x + dx) * 10) / 10;
            m.y = Math.round((m.y + dy) * 10) / 10;
          }
        }
        if (a.rotation != null) {
          const deg = a.rotation - target.rotation;
          if (!rotateGroup({ items: work }, target, deg))
            return { room, result: fail('The group could not be rotated.') };
        }
        const next = normalizeRoom({ ...room, items: work });
        const sum = roomSummary(next);
        return {
          room: next,
          result: {
            ok: true,
            moved: sum.items.find((i) => i.id === cur.id),
            group: true,
            issues: sum.issues,
          },
        };
      }
      const raw = {
        ...cur,
        name: a.name ?? cur.name,
        x: a.x ?? cur.x,
        y: a.y ?? cur.y,
        rotation: a.rotation ?? cur.rotation,
        w: a.width ?? cur.w,
        d: a.depth ?? cur.d,
        h: a.height ?? cur.h,
        screen_inches: a.screen_inches ?? cur.screen_inches,
        wall: a.wall ?? cur.wall,
        elev: a.elev ?? cur.elev,
        locked: a.locked ?? cur.locked,
        group: a.group !== undefined ? (a.group === '' || a.group == null ? undefined : a.group) : cur.group,
        ...styleFields(a, cur, room),
      };
      let it;
      try {
        it = normalizeItem(raw, room);
      } catch (e) {
        return { room, result: fail(e.message) };
      }
      if (isWallItem(it)) delete it.group;
      it.id = cur.id;
      const items = room.items.slice();
      items[idx] = it;
      const next = normalizeRoom({ ...room, items });
      const sum = roomSummary(next);
      return {
        room: next,
        result: { ok: true, moved: sum.items.find((i) => i.id === cur.id), issues: sum.issues },
      };
    }
    case 'remove_item': {
      const found = room.items.find((i) => i.id === a.id);
      if (!found) return { room, result: fail(`No item with id "${a.id}".`) };
      if (found.locked === true || groupLocked(room, found))
        return {
          room,
          result: fail(
            `The ${itemLabel(found)} is locked${found.locked === true ? '' : ' (its group is locked)'}. Unlock it with locked: false first.`,
          ),
        };
      const remove = new Set(groupMembers(room, found).map((i) => i.id));
      const next = normalizeRoom({ ...room, items: room.items.filter((i) => !remove.has(i.id)) });
      const sum = roomSummary(next);
      return { room: next, result: { ok: true, removed: [...remove], issues: sum.issues } };
    }
    case 'add_door': {
      if (!WALL_ENUM.includes(a.wall))
        return { room, result: fail('wall must be north, south, west or east') };
      if (a.offset == null || !Number.isFinite(Number(a.offset)))
        return { room, result: fail('offset is required (cm from the start of the wall)') };
      const width = a.width != null ? Number(a.width) : 85;
      if (!Number.isFinite(width) || width < 60 || width > 140)
        return { room, result: fail('width must be 60–140 cm') };
      const wallLen = a.wall === 'north' || a.wall === 'south' ? room.width : room.depth;
      const offset = Number(a.offset);
      if (offset < 0 || offset + width > wallLen)
        return { room, result: fail(`offset must leave the ${width} cm door on the ${wallLen} cm wall`) };
      const centre = offset + width / 2;
      if (
        room.door &&
        room.door.wall === a.wall &&
        centre + width / 2 > room.door.offset + 0.5 &&
        centre - width / 2 < room.door.offset + room.door.width - 0.5
      )
        return { room, result: fail('That door would overlap the main room door on the same wall.') };
      if (
        room.items.some(
          (it) =>
            it.type === 'door' &&
            it.wall === a.wall &&
            centre + width / 2 > wallCentre(it) - it.w / 2 + 0.5 &&
            centre - width / 2 < wallCentre(it) + it.w / 2 - 0.5,
        )
      )
        return { room, result: fail('That door would overlap another door on the same wall.') };
      const pos =
        a.wall === 'north'
          ? { x: centre, y: 0 }
          : a.wall === 'south'
            ? { x: centre, y: room.depth }
            : a.wall === 'west'
              ? { x: 0, y: centre }
              : { x: room.width, y: centre };
      let it;
      try {
        it = normalizeItem(
          {
            type: 'door',
            name: a.name,
            x: pos.x,
            y: pos.y,
            wall: a.wall,
            w: width,
            h: 205,
            locked: a.locked,
            style: a.style,
            glass: a.glass,
            swing: a.swing,
            hinge: a.hinge,
          },
          room,
        );
      } catch (e) {
        return { room, result: fail(e.message) };
      }
      it.id = `i${room.nextId}`;
      const next = normalizeRoom({ ...room, items: [...room.items, it], nextId: room.nextId + 1 });
      const sum = roomSummary(next);
      return {
        room: next,
        result: { ok: true, added: sum.items.find((i) => i.id === it.id), issues: sum.issues },
      };
    }
    case 'set_door': {
      if (a.id == null) {
        const next = { ...room, door: { ...room.door } };
        if (a.wall != null) next.door.wall = a.wall;
        if (a.offset != null) next.door.offset = a.offset;
        if (a.width != null) next.door.width = a.width;
        if (a.swing != null) next.door.swing = a.swing;
        if (a.hinge != null) next.door.hinge = a.hinge;
        if (a.style != null || a.glass != null)
          return {
            room,
            result: fail('The main door has no style or glass; use add_door for a styled door item.'),
          };
        const normalized = normalizeRoom(next);
        return { room: normalized, result: roomSummary(normalized) };
      }
      const idx = room.items.findIndex((i) => i.id === a.id);
      if (idx < 0) return { room, result: fail(`No item with id "${a.id}".`) };
      const cur = room.items[idx];
      if (cur.type !== 'door') return { room, result: fail(`Item "${a.id}" is a ${cur.type}, not a door.`) };
      if (cur.locked === true)
        return { room, result: fail('The door is locked. Unlock it with locked: false first.') };
      const merged = applyDoorItemEdits(room, cur, a);
      if (typeof merged === 'string') return { room, result: fail(merged) };
      let it;
      try {
        it = normalizeItem(
          {
            ...merged,
            id: cur.id,
            style: a.style ?? cur.style,
            glass: a.glass ?? cur.glass,
            swing: a.swing ?? cur.swing,
            hinge: a.hinge ?? cur.hinge,
            locked: cur.locked,
            group: undefined,
          },
          room,
        );
      } catch (e) {
        return { room, result: fail(e.message) };
      }
      const items = room.items.slice();
      items[idx] = it;
      const next = normalizeRoom({ ...room, items });
      const sum = roomSummary(next);
      return {
        room: next,
        result: { ok: true, door: sum.items.find((i) => i.id === cur.id), issues: sum.issues },
      };
    }
    case 'remove_door': {
      const idx = room.items.findIndex((i) => i.id === a.id);
      if (idx < 0) return { room, result: fail(`No item with id "${a.id}".`) };
      const cur = room.items[idx];
      if (cur.type !== 'door') return { room, result: fail(`Item "${a.id}" is a ${cur.type}, not a door.`) };
      if (cur.locked === true)
        return { room, result: fail('The door is locked. Unlock it with locked: false first.') };
      const next = normalizeRoom({ ...room, items: room.items.filter((i) => i.id !== a.id) });
      const sum = roomSummary(next);
      return { room: next, result: { ok: true, removed: a.id, issues: sum.issues } };
    }
    case 'group_items': {
      const ids = Array.isArray(a.ids) ? [...new Set(a.ids)] : [];
      if (ids.length < 2) return { room, result: fail('Pass at least two item ids to group.') };
      const found = ids.map((id) => room.items.find((i) => i.id === id));
      const missing = ids.filter((_, i) => !found[i]);
      if (missing.length) return { room, result: fail(`No item with id "${missing[0]}".`) };
      if (found.some(isWallItem))
        return { room, result: fail('Wall pieces cannot be grouped; only floor pieces can.') };
      const existing = found.map((i) => i.group).filter(Boolean);
      const gid = a.name ? String(a.name).trim().slice(0, 60) : existing[0] || `g${room.nextId}`;
      if (!gid) return { room, result: fail('Group id cannot be empty.') };
      const items = room.items.map((i) => {
        const member = found.includes(i) || (i.group && existing.includes(i.group) && !isWallItem(i));
        if (!member) return i;
        return { ...i, group: gid };
      });
      const next = normalizeRoom({ ...room, items });
      const sum = roomSummary(next);
      return {
        room: next,
        result: {
          ok: true,
          group: gid,
          members: sum.items.filter((i) => i.group === gid).map((i) => i.id),
          issues: sum.issues,
        },
      };
    }
    case 'ungroup_items': {
      const ids = Array.isArray(a.ids) ? a.ids : [];
      const groupId = typeof a.group === 'string' && a.group.trim() ? a.group.trim() : null;
      if (!ids.length && !groupId) return { room, result: fail('Pass ids or a group id to ungroup.') };
      if (ids.length) {
        const missing = ids.filter((id) => !room.items.some((i) => i.id === id));
        if (missing.length) return { room, result: fail(`No item with id "${missing[0]}".`) };
      }
      const groupIds = new Set(ids.map((id) => room.items.find((i) => i.id === id)?.group).filter(Boolean));
      if (groupId) groupIds.add(groupId);
      const items = room.items.map((i) => {
        if (!i.group) return i;
        if (groupIds.has(i.group) || ids.includes(i.id)) {
          const c = { ...i };
          delete c.group;
          return c;
        }
        return i;
      });
      const next = normalizeRoom({ ...room, items });
      const sum = roomSummary(next);
      return { room: next, result: { ok: true, ungrouped: [...groupIds], issues: sum.issues } };
    }
    case 'set_lock': {
      const ids = Array.isArray(a.ids) ? [...new Set(a.ids)] : [];
      if (!ids.length) return { room, result: fail('Pass at least one item id.') };
      if (typeof a.locked !== 'boolean') return { room, result: fail('locked must be true or false.') };
      const missing = ids.filter((id) => !room.items.some((i) => i.id === id));
      if (missing.length) return { room, result: fail(`No item with id "${missing[0]}".`) };
      const items = room.items.map((i) => {
        if (!ids.includes(i.id)) return i;
        const c = { ...i };
        if (a.locked) c.locked = true;
        else delete c.locked;
        return c;
      });
      const next = normalizeRoom({ ...room, items });
      const sum = roomSummary(next);
      return { room: next, result: { ok: true, locked: a.locked, items: ids, issues: sum.issues } };
    }
    case 'find_spot': {
      const target = room.items.find((i) => i.id === a.id);
      if (!target) return { room, result: fail(`No item with id "${a.id}".`) };
      if (target.locked === true || groupLocked(room, target))
        return {
          room,
          result: fail(`The ${itemLabel(target)} is locked. Unlock it with locked: false first.`),
        };
      if (!isWallItem(target) && groupMembers(room, target).length > 1)
        return { room, result: fail(`Ungroup the pieces before finding a spot for one piece.`) };
      let spot;
      try {
        spot = findSpot(room, a.id);
      } catch (e) {
        return { room, result: fail(e.message) };
      }
      if (!spot.found)
        return {
          room,
          result: {
            ok: false,
            error: `No spot found where the ${itemLabel(target)} fits without errors.`,
            issues: roomSummary(room).issues,
          },
        };
      const items = room.items.map((i) => (i.id === a.id ? { ...i, ...spot.item, id: i.id } : i));
      const next = normalizeRoom({ ...room, items });
      const sum = roomSummary(next);
      return {
        room: next,
        result: {
          ok: true,
          moved: spot.moved,
          placed: sum.items.find((i) => i.id === a.id),
          issues: sum.issues,
        },
      };
    }
    case 'check_fit':
      return { room, result: roomSummary(room) };
    case 'request_photo': {
      const samples = Math.min(512, Math.max(16, Math.round(Number(a.samples) || 64)));
      return {
        room,
        result: {
          ok: true,
          photo: { requested: true, samples },
          note: 'The planner will render a photo of the current view in the browser after this reply.',
        },
      };
    }
    default:
      return { room, result: fail(`Unknown tool "${name}".`) };
  }
}

function membersLocked(items, target) {
  return groupMembers({ items }, target).some((o) => o.locked === true);
}

export { tvSize, FINISH_PATTERNS };
