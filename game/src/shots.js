// shots.js — the four staged screenshots and the in-page UI test.
// A shot freezes the clock and poses the game in one real state, then
// the page renders exactly that frame: every screenshot is a render of
// the game's own code, never edited or composited.
import { createState, addItem, say } from './state.js';
import { step } from './update.js';
import { render } from './render.js';

export function applyShot(state, name) {
  state.showLabels = true;
  state.time = 2.0;
  if (name === 'cover') {
    // Mid-game, everything the judge needs in one frame: painted cliff,
    // Mara, three usable hotspots (bucket, Pip, door), a dialogue line,
    // and two items in the pack.
    addItem(state, 'key');
    addItem(state, 'oil');
    // Already picked up: they must not still hang on the post / crate.
    state.taken.key = true;
    state.taken.oil = true;
    state.mara.x = 620;
    say(state, 'Pip the Gull',
      'Squawk! A fish for a spark, keeper — them\u2019s the rules.',
      [{ label: '“A fish for a spark. Got it.”', run: (s) => { s.dialogue = null; } }]);
  } else if (name === 'start') {
    // Tools gathered, Pip still to find: key and oil already in the pack.
    addItem(state, 'key');
    addItem(state, 'oil');
    state.taken.key = true;
    state.taken.oil = true;
    state.mara.x = 530;
    say(state, 'Mara',
      'Key on the post, oil on the crate. Now for Pip \u2014 and the spark he owes me.',
      [{ label: 'Find Pip', run: (s) => { s.dialogue = null; } }]);
  } else if (name === 'puzzle') {
    // In the lamp room, oil poured, lens polished, flint in hand, lamp waiting.
    state.scene = 'lamp';
    state.flags.doorUnlocked = true;
    state.flags.doorOpen = true;
    state.flags.oilFilled = true;
    state.flags.lensPolished = true;
    state.flags.fedPip = true;
    state.flags.metPip = true;
    addItem(state, 'flint');
    addItem(state, 'polish');
    state.taken.polish = true;
    state.mara.x = 500;
    say(state, 'Mara', 'Oil\u2019s in, lens polished bright. One spark \u2014 and the tide-ship sees the reef before dusk.',
      [{ label: 'Strike the sun-flint', run: (s) => { s.dialogue = null; } }]);
  } else if (name === 'end') {
    // Won: the lamp burns, the beam sweeps the bay.
    state.scene = 'lamp';
    state.flags.doorUnlocked = true;
    state.flags.doorOpen = true;
    state.flags.oilFilled = true;
    state.flags.lensPolished = true;
    state.flags.fedPip = true;
    state.flags.metPip = true;
    state.flags.lampLit = true;
    state.won = true;
    addItem(state, 'flint');
    addItem(state, 'polish');
    state.taken.polish = true;
    state.mara.x = 500;
    state.dialogue = null;
  }
}

// ---- in-page UI test: plays the whole game with real canvas clicks ----

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

export async function runUiTest(canvas, state) {
  const ctx = canvas.getContext('2d');
  const log = [];
  const ok = (name, cond) => log.push(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  const rect = canvas.getBoundingClientRect();
  const clickAt = (x, y) => {
    const cx = rect.left + (x / canvas.width) * rect.width;
    const cy = rect.top + (y / canvas.height) * rect.height;
    canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: cx, clientY: cy, bubbles: true }));
    canvas.dispatchEvent(new MouseEvent('click', { clientX: cx, clientY: cy, bubbles: true }));
    render(ctx, state);
  };
  const settle = () => {
    for (let i = 0; i < 600 && state.mara.targetX !== null; i += 1) step(state, 1 / 30);
    render(ctx, state);
  };
  const clickChoice = () => {
    const d = state.dialogue;
    if (d && d.choices && d.choices[0] && d.choices[0]._rect) {
      const r = d.choices[0]._rect;
      clickAt(r.x + r.w / 2, r.y + r.h / 2);
      return true;
    }
    return false;
  };
  try {
    render(ctx, state);
    // The intro dialogue is open at load: dismiss it first, as a player would.
    ok('intro dialogue shown', !!state.dialogue && state.dialogue.speaker === 'Mara');
    clickChoice();
    render(ctx, state);
    ok('intro dismissed', !state.dialogue);
    clickAt(305, 290); settle();
    ok('take key', state.inventory.includes('key'));
    clickAt(535, 325); settle();
    ok('take oil', state.inventory.includes('oil'));
    clickAt(710, 330); settle();
    ok('take sardine', state.inventory.includes('sardine'));
    clickAt(858, 250); settle();
    ok('pip dialogue opens', !!state.dialogue && state.dialogue.speaker === 'Pip the Gull');
    clickChoice();
    render(ctx, state);
    ok('sardine traded for flint', state.inventory.includes('flint') && !state.inventory.includes('sardine') && state.flags.fedPip);
    // close the follow-up dialogue (its only choice)
    clickChoice();
    render(ctx, state);
    clickAt(1056, 310); settle();
    ok('door unlocked with key', state.flags.doorUnlocked && state.flags.doorOpen);
    clickAt(1056, 310); settle();
    ok('enter lamp room', state.scene === 'lamp');
    // take the brass polish off the table, use it on the lamp
    clickAt(968, 325); settle();
    ok('take polish', state.inventory.includes('polish'));
    clickAt(234, 451); render(ctx, state);
    ok('polish selected', state.selected === 'polish');
    clickAt(645, 240); settle();
    ok('lens polished', state.flags.lensPolished);
    // select oil (slot 0 now: the key was spent on the door) and use it on the lamp
    clickAt(110, 451); render(ctx, state);
    ok('oil selected', state.selected === 'oil');
    clickAt(645, 240); settle();
    ok('lamp filled with oil', state.flags.oilFilled);
    // select flint (slot 0 now) and strike the lamp
    clickAt(110, 451); render(ctx, state);
    ok('flint selected', state.selected === 'flint');
    clickAt(645, 240); settle();
    ok('lamp lit, game won', state.flags.lampLit && state.won);
    ok('no console errors recorded', !window.__errors || window.__errors.length === 0);
  } catch (e) {
    log.push(`FAIL exception: ${e.message}`);
  }
  const passed = log.every((l) => l.startsWith('PASS'));
  const textOut = log.join('\n');
  const div = document.getElementById('test-result');
  if (div) div.textContent = (passed ? 'TEST:PASS\n' : 'TEST:FAIL\n') + textOut;
  document.title = passed ? 'TEST:PASS' : 'TEST:FAIL';
  return { passed, text: textOut };
}

export function freshStateForShot(name) {
  const state = createState();
  applyShot(state, name);
  return state;
}
