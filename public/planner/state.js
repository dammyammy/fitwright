// Planner state: the single Fitwright room, undo history, units and mutable UI state.
import { normalizeRoom, defaultRoom } from '../../src/geometry.js';
import { fromFit, toFit as toFitRoom } from './bridge.js';
import { formatLength } from '../../src/plan-core.js';
import { $ } from './dom.js';

// Callbacks wired by planner3d.js after every module has loaded, so lower layers never import higher ones.
export const hooks = {};

function loadFitRoom() {
  try {
    const raw = JSON.parse(localStorage.getItem('fitwright.room.v1'));
    return normalizeRoom(raw);
  } catch (e) {
    return defaultRoom();
  }
}
export const store = { unit: 'cm', current: 0, rooms: [fromFit(loadFitRoom())] };
export const toFit = () => toFitRoom(room());
let onRoomChange = null;
export function setRoomChange(fn) {
  onRoomChange = fn;
}
export function save() {
  let fit;
  try {
    fit = toFit();
    localStorage.setItem('fitwright.room.v1', JSON.stringify(fit));
  } catch (e) {}
  if (typeof onRoomChange === 'function') onRoomChange(fit || toFit());
  if (typeof hooks.saved === 'function') hooks.saved();
}
export const room = () => store.rooms[store.current];
export const getItem = (id) => room().items.find((i) => i.id === id);
// Mutable UI state shared across modules. One object so each field has a single owner and modules can read or set it.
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
  snapshot = () => JSON.stringify({ rooms: store.rooms, current: store.current });
export function checkpoint() {
  undoStack.push(snapshot());
  if (undoStack.length > 80) undoStack.shift();
  redoStack.length = 0;
  updateUndo();
}
function restore(s) {
  S.groupPick = null;
  const o = JSON.parse(s);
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
/* ---------- units ---------- */
export const isIn = () => store.unit === 'in';
export function fmt(m) {
  return formatLength(m, store.unit);
}
export const toUnit = (m) => (isIn() ? Math.round(m / 0.0254) : Math.round(m * 100));
export const fromUnit = (v) => (isIn() ? v * 0.0254 : v / 100);
export const unitLabel = () => (isIn() ? 'in' : 'cm');
export const snapStep = () => (isIn() ? 0.0508 : 0.05);
