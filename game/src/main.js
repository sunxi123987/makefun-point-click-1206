// main.js — boot the game: fresh state, input, the frame loop.
// ?shot=cover|start|puzzle|end poses one frozen frame for screenshots.
// ?uitest=1 plays the whole game with real clicks and reports PASS/FAIL.
import { W, H } from './config.js';
import { createState } from './state.js';
import { render } from './render.js';
import { step } from './update.js';
import { attachInput } from './input.js';
import { ensureAudio, sfx } from './audio.js';
import { applyShot, runUiTest } from './shots.js';
import { introDialogue } from './dialogue.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

window.__errors = [];
window.addEventListener('error', (e) => window.__errors.push(String(e.message)));

let state = createState();
const shot = params.get('shot');
if (shot) {
  applyShot(state, shot);
  state.time = 2.0;
} else {
  introDialogue(state);
}

attachInput(canvas, state);
window.__game = { state, canvas };
// Restart by refilling the same state object: the input handlers hold
// a reference to it, so replacing it would leave them pointing nowhere.
window.__gameRestart = () => { Object.assign(state, createState()); introDialogue(state); };

canvas.addEventListener('pointerdown', () => { ensureAudio(); sfx.click(); }, { once: false });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) step(state, dt);
  render(ctx, state);
  requestAnimationFrame(frame);
}
render(ctx, state);
requestAnimationFrame(frame);

if (params.get('uitest') === '1') {
  // Let one frame render so dialogue choice rects exist, then play.
  requestAnimationFrame(() => setTimeout(() => { void runUiTest(canvas, state); }, 50));
}
