import { defaultRoom, roomIssues } from '../../src/geometry.js';
import {
  normalizeSpace,
  cleanSpaceName,
  cleanRoomName,
  uniqueRoomName,
  planToSpace,
  MAX_ROOMS,
} from '../../src/space.js';
import { templateRoom, templateById } from '../../src/templates.js';
import { fromFit, toFit as toFitRoom } from './bridge.js';
import { formatLength } from '../../src/plan-core.js';
import { $ } from './dom.js';

export const hooks = {};

export { MAX_ROOMS };
export const SPACE_KEY = 'fitwright.space.v1';
export const LEGACY_KEY = 'fitwright.room.v1';

function decRoom(entry, index = 0) {
  const dec = fromFit(entry.fit);
  dec.name = cleanRoomName(entry.name, index === 0 ? 'My room' : `Room ${index + 1}`);
  return dec;
}

function loadSpace() {
  try {
    const raw = JSON.parse(localStorage.getItem(SPACE_KEY));
    if (raw && typeof raw === 'object') return { space: normalizeSpace(raw), fresh: false };
  } catch {

  }
  try {
    const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY));
    if (legacy && typeof legacy === 'object') {
      const space = normalizeSpace({
        name: 'My space',
        current: 0,
        rooms: [{ name: 'My room', fit: legacy }],
      });
      return { space, fresh: false };
    }
  } catch {

  }
  return {
    space: normalizeSpace({ name: 'My space', rooms: [{ name: 'My room', fit: defaultRoom() }] }),
    fresh: true,
  };
}

const loaded = loadSpace();

export const store = {
  unit: 'cm',
  spaceName: loaded.space.name,
  current: loaded.space.current,
  rooms: loaded.space.rooms.map((r, i) => decRoom(r, i)),
  fresh: loaded.fresh,
};

export function spaceToFile() {
  return {
    version: 1,
    kind: 'fitwright-space',
    name: store.spaceName,
    current: store.current,
    rooms: store.rooms.map((r) => ({ name: r.name, fit: toFitRoom(r) })),
  };
}

export const toFit = () => toFitRoom(room());
let onRoomChange = null;
export const setRoomChange = (fn) => {
  onRoomChange = fn;
};
export function save() {
  let fit;
  try {
    fit = toFit();
    localStorage.setItem(SPACE_KEY, JSON.stringify(spaceToFile()));
  } catch {

  }
  if (typeof onRoomChange === 'function') onRoomChange(fit || toFit());
  if (typeof hooks.saved === 'function') hooks.saved();
}
export const room = () => store.rooms[store.current];
export const getItem = (id) => room().items.find((i) => i.id === id);
export const roomCount = () => store.rooms.length;

export function setSpace(space) {
  const norm = normalizeSpace(space);
  store.spaceName = norm.name;
  store.rooms = norm.rooms.map((r, i) => decRoom(r, i));
  store.current = norm.current;
  store.fresh = false;
  S.selectedId = null;
  if (typeof hooks.roomContextChanged === 'function') hooks.roomContextChanged();
}
export function roomIssueCounts() {
  return store.rooms.map((r) => roomIssues(toFitRoom(r)).issues.length);
}
export function issueSummary(problems) {
  const n = problems.length;
  if (!n) return 'All clear';
  const errors = problems.filter((p) => p.level === 'error').length;
  if (errors) return `${errors} ${errors === 1 ? 'problem' : 'problems'} to fix`;
  return `${n} ${n === 1 ? 'thing' : 'things'} to watch`;
}

export function applyPlan(plan) {
  setSpace(planToSpace(plan));
}

export function switchRoom(index) {
  const i = Math.min(store.rooms.length - 1, Math.max(0, Math.round(Number(index) || 0)));
  if (i === store.current) return false;
  store.current = i;
  S.selectedId = null;
  save();
  hooks.rebuildAll();
  if (typeof hooks.roomContextChanged === 'function') hooks.roomContextChanged();
  return true;
}

export function addRoom(templateId = 'empty', name = '', size = {}) {
  if (store.rooms.length >= MAX_ROOMS) return -1;
  const tpl = templateById(templateId) || templateById('empty');
  checkpoint();
  const fit = templateRoom(tpl.id, size);
  const roomName = cleanRoomName(name, store.rooms.some((r) => r.name === tpl.label) ? `Room ${store.rooms.length + 1}` : tpl.label);
  store.rooms.push(decRoom({ name: roomName, fit }, store.rooms.length));
  store.current = store.rooms.length - 1;
  S.selectedId = null;
  save();
  hooks.rebuildAll();
  if (typeof hooks.roomContextChanged === 'function') hooks.roomContextChanged();
  return store.current;
}

export function removeRoom(index = store.current) {
  if (store.rooms.length <= 1) return false;
  const i = Math.min(store.rooms.length - 1, Math.max(0, Math.round(Number(index) || 0)));
  checkpoint();
  store.rooms.splice(i, 1);
  if (store.current > i) store.current -= 1;
  if (store.current >= store.rooms.length) store.current = store.rooms.length - 1;
  S.selectedId = null;
  save();
  hooks.rebuildAll();
  if (typeof hooks.roomContextChanged === 'function') hooks.roomContextChanged();
  return true;
}
export function duplicateRoom(index = store.current) {
  if (store.rooms.length >= MAX_ROOMS || !store.rooms[index]) return -1;
  checkpoint();
  const src = store.rooms[index];
  const name = uniqueRoomName(src.name, store.rooms.map((r) => r.name));
  store.rooms.splice(index + 1, 0, { ...src, name });
  store.current = index + 1;
  S.selectedId = null;
  save();
  hooks.rebuildAll();
  if (typeof hooks.roomContextChanged === 'function') hooks.roomContextChanged();
  return store.current;
}

export function renameRoom(index, name) {
  const i = Math.min(store.rooms.length - 1, Math.max(0, Math.round(Number(index) || 0)));
  if (!store.rooms[i]) return;
  store.rooms[i].name = cleanRoomName(name, `Room ${i + 1}`);
  if (i === store.current) {
    hooks.rebuildAll();
    return;
  }
  save();
  if (typeof hooks.renderRoomMenu === 'function') hooks.renderRoomMenu();
}

export function setSpaceName(name) {
  store.spaceName = cleanSpaceName(name);
  save();
  if (typeof hooks.renderRoomMenu === 'function') hooks.renderRoomMenu();
}

export const S = {
  selectedId: null,
  wallMode: 'auto',
  snapOn: true,
  view: 'overview',
  warnings: {},
  levels: {},
  problems: [],
  delConfirm: false,
  paintTarget: 'all',
  tvMountPref: 'stand',
  groupPick: null,
  photo: null,
  dirty: true,
  wallSig: '',
  firstFrame: false,
  tw: null,
  drag: null,
  down: null,
  catCollapsed: new Set(),
  grab: null,
  grabUp: 0,
};
const undoStack = [],
  redoStack = [],
  snapshot = () => JSON.stringify({ spaceName: store.spaceName, rooms: store.rooms, current: store.current });
export function checkpoint() {
  undoStack.push(snapshot());
  if (undoStack.length > 80) undoStack.shift();
  redoStack.length = 0;
  updateUndo();
}
function restore(s) {
  S.groupPick = null;
  const o = JSON.parse(s);
  store.spaceName = o.spaceName || store.spaceName;
  store.rooms = o.rooms;
  store.current = o.current || 0;
  if (S.selectedId && !getItem(S.selectedId)) S.selectedId = null;
  hooks.rebuildAll();
}
export function redo() {
  const s = redoStack.pop();
  if (!s) return;
  undoStack.push(snapshot());
  restore(s);
  hooks.toast('Redone');
}
export function undo() {
  const s = undoStack.pop();
  if (!s) return;
  redoStack.push(snapshot());
  restore(s);
  hooks.toast('Undone');
}
export function updateUndo() {
  $('#undoBtn').disabled = !undoStack.length;
  $('#redoBtn').disabled = !redoStack.length;
}
export const UNDO = { label: 'Undo', fn: () => undo() };

export const isIn = () => store.unit === 'in';
export function fmt(m) {
  return formatLength(m, store.unit);
}
export const toUnit = (m) => (isIn() ? Math.round(m / 0.0254) : Math.round(m * 100));
export const fromUnit = (v) => (isIn() ? v * 0.0254 : v / 100);
export const unitLabel = () => (isIn() ? 'in' : 'cm');
export const snapStep = () => (isIn() ? 0.0508 : 0.05);
