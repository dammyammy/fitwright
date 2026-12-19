// Wright — Fitwright's silent companion. An orb that shows what the planner is doing by glow and motion
// alone: it never speaks, and it never decides anything. The geometry engine stays the only judge.
import {$} from './dom.js';
import {S} from './state.js';

/* ---------- states ----------
   ready      default — the halo breathes; Wright is watching the room
   selected   a piece is picked — corner brackets snap in and stay while it's selected
   drafting   slow work is running (AI turn, room build, photo) — the room outline traces in a loop
   comparing  the camera moved to another view, or another room was opened — the rings cross and settle
   ask        the geometry engine found something to fix — the gold ? badge stays up until it's resolved
   saved      the room was just saved — the check flashes, then Wright returns to ready */
const HOST=()=>$('#wright'),TICKS={saved:900,comparing:440};
const busySet=new Set();let ask=false,timer=null,flash=null,selected=false;

function render(state){const h=HOST();if(h)h.dataset.wright=state}
function refresh(){clearTimeout(timer);timer=null;
  if(flash){render(flash.state);timer=setTimeout(()=>{flash=null;refresh()},TICKS[flash.state]);return}
  if(ask){render('ask');return}       // holds until the room has nothing left to fix
  render(busySet.size?'drafting':selected?'selected':'ready')}
function flap(state){if(ask||busySet.size)return;flash={state};render(state);refresh()}

/* ---------- the planner's signals ---------- */
export function wrightBusy(key,on){on?busySet.add(key):busySet.delete(key);refresh()}
export function wrightSaved(){flap('saved')}
export function wrightSelected(){selected=!!S.selectedId;refresh()}
export function wrightView(){flap('comparing')}
export function wrightRoom(){ask=!!(S.problems&&S.problems.length);refresh()}

/* A click on Wright looks where you should look: opens the checks list when something needs fixing, and
   otherwise brings the hint line back. The one gesture a silent guide gets. */
function init(){const h=HOST();if(!h)return;
  const go=()=>{const c=$('#checks'),b=$('#checksBtn');
    if(ask){if(b&&c&&c.hidden)b.click();else{const x=$('#checksClose');if(x)x.click()}}
    else{const hint=$('#hint');if(hint)hint.classList.remove('faded')}};
  h.addEventListener('click',go);
  h.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}});
  wrightRoom()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
