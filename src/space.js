import { normalizeRoom, defaultRoom } from './geometry.js';
import { TEMPLATE_IDS, templateById, templateRoom } from './templates.js';

export const MAX_ROOMS = 12;

function cleanText(v, max) {
  if (typeof v !== 'string') return '';
  return [...v]
    .map((ch) => (ch.codePointAt(0) <= 31 ? ' ' : ch))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export function cleanSpaceName(v) {
  return cleanText(v, 60) || 'My space';
}

export function cleanRoomName(v, fallback = 'Room') {
  return cleanText(v, 40) || fallback;
}

export function uniqueRoomName(name, names = []) {
  const base = cleanRoomName(name, 'Room');
  const taken = new Set((Array.isArray(names) ? names : []).map((n) => cleanText(n, 40).toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  for (let n = 2; n < 1000; n++) {
    const candidate = `${base} ${n}`.slice(0, 40).trim();
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  return base;
}

export function spaceFileSlug(name) {
  const slug = cleanSpaceName(name)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return slug || 'space';
}

export function isFitRoom(raw) {
  return !!raw && typeof raw === 'object' && !Array.isArray(raw.rooms) && ('width' in raw || 'items' in raw);
}

export function normalizeSpaceRoom(raw, index = 0) {
  if (raw && typeof raw === 'object' && raw.fit && typeof raw.fit === 'object') {
    return { name: cleanRoomName(raw.name, `Room ${index + 1}`), fit: normalizeRoom(raw.fit) };
  }
  return { name: cleanRoomName(raw && raw.name, `Room ${index + 1}`), fit: normalizeRoom(raw) };
}

export function normalizeSpace(raw) {
  if (isFitRoom(raw)) {
    return { name: 'My space', current: 0, rooms: [{ name: 'My room', fit: normalizeRoom(raw) }] };
  }
  const src = raw && typeof raw === 'object' ? raw : {};
  const list = Array.isArray(src.rooms) ? src.rooms.slice(0, MAX_ROOMS) : [];
  const rooms = list
    .filter((r) => r && typeof r === 'object')
    .map((r, i) => normalizeSpaceRoom(r, i));
  if (!rooms.length) {
    rooms.push({ name: 'My room', fit: normalizeRoom(defaultRoom()) });
  }
  const current = Math.min(rooms.length - 1, Math.max(0, Math.round(Number(src.current) || 0)));
  return { name: cleanSpaceName(src.name), current, rooms };
}

export function normalizePlan(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const list = Array.isArray(src.rooms) ? src.rooms.slice(0, MAX_ROOMS) : [];
  const rooms = [];
  for (const r of list) {
    if (!r || typeof r !== 'object') continue;
    const template = TEMPLATE_IDS.includes(r.template) ? r.template : 'empty';
    const room = { template, name: cleanRoomName(r.name, templateById(template).label) };
    const width = Number(r.width);
    const depth = Number(r.depth);
    if (Number.isFinite(width) && width > 0) room.width = Math.round(width);
    if (Number.isFinite(depth) && depth > 0) room.depth = Math.round(depth);
    rooms.push(room);
  }
  if (!rooms.length) rooms.push({ template: 'living', name: 'Living room' });
  return { name: cleanSpaceName(src.name), rooms };
}

export function planToSpace(plan) {
  const norm = normalizePlan(plan);
  return {
    name: norm.name,
    current: 0,
    rooms: norm.rooms.map((r) => ({
      name: r.name,
      fit: templateRoom(r.template, { width: r.width, depth: r.depth }),
    })),
  };
}

export function spaceToFile(space) {
  const norm = normalizeSpace(space);
  return { version: 1, kind: 'fitwright-space', name: norm.name, current: norm.current, rooms: norm.rooms };
}
