import { $ } from './dom.js';
import { wrightBusy } from './wright.js';

const BUSY = { jobs: new Map(), timer: null, shown: false, words: [], i: 0 },
  BOOT_WORDS = [
    'Loading the planner…',
    'Rendering…',
    'Vectorizing…',
    'Positioning…',
    'Lighting the room…',
    'Wright is planning…',
  ];
BUSY.jobs.set('boot', BOOT_WORDS);
BUSY.words = BOOT_WORDS;
BUSY.shown = true;
BUSY.timer = setInterval(nextBusyWord, 1100);
export function nextBusyWord() {
  const el = $('#busyWord');
  if (!el || !BUSY.words.length) return;
  BUSY.i = (BUSY.i + 1) % BUSY.words.length;
  el.textContent = BUSY.words[BUSY.i];
  el.classList.remove('swap');
  void el.offsetWidth;
  el.classList.add('swap');
}
export function busyStart(key, words, delay) {
  BUSY.jobs.set(key, words);
  BUSY.words = words;
  BUSY.i = -1;
  wrightBusy(key, true);
  const show = () => {
    if (!BUSY.jobs.size) return;
    BUSY.shown = true;
    $('#busy').classList.add('on');
    nextBusyWord();
    clearInterval(BUSY.timer);
    BUSY.timer = setInterval(nextBusyWord, 1100);
  };
  if (BUSY.shown) show();
  else setTimeout(show, delay == null ? 150 : delay);
}
export function busyEnd(key) {
  BUSY.jobs.delete(key);
  wrightBusy(key, false);
  if (BUSY.jobs.size) {
    BUSY.words = [...BUSY.jobs.values()].pop();
    return;
  }
  clearInterval(BUSY.timer);
  BUSY.timer = null;
  BUSY.shown = false;
  const b = $('#busy');
  b.classList.remove('on');
  setTimeout(() => {
    if (!BUSY.shown) b.classList.remove('boot');
  }, 250);
}

