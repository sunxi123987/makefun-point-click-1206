// state.js — the whole game state: where Mara is, what she carries,
// what she has done. One plain object, rebuilt fresh for every new game.
export function createState() {
  return {
    scene: 'cliff',          // 'cliff' | 'lamp'
    mara: { x: 170, y: 0, targetX: null, facing: 1, walking: false, bob: 0 },
    inventory: [],           // item ids, in pickup order
    selected: null,          // inventory item id currently in hand
    flags: {
      metPip: false,
      fedPip: false,
      hasFlint: false,
      doorUnlocked: false,
      doorOpen: false,
      oilFilled: false,
      lampLit: false,
      lensPolished: false,
      readLogbook: false,
    },
    taken: {},               // hotspot id -> true once picked up
    dialogue: null,          // { speaker, text, choices: [{label, run}] } | null
    message: null,           // one-line narration shown above the inventory
    messageUntil: 0,
    won: false,
    time: 0,                 // seconds since load (frozen in shot mode)
    hover: null,             // hotspot id under the mouse
    showLabels: false,       // shot mode: always draw hotspot labels
  };
}

export const ITEMS = {
  key:    { name: 'Brass Key',  blurb: 'Cold and heavy. It fits the lamp-room door.' },
  oil:    { name: 'Oil Can',    blurb: 'Sloshes, half full. Lamp oil, by the smell.' },
  sardine:{ name: 'Sardine',    blurb: 'One silver sardine, still wriggling in spirit.' },
  flint:  { name: 'Sun-Flint',  blurb: 'Warm as a coal. Pip swears it fell from a storm.' },
  polish: { name: 'Brass Polish', blurb: 'Smells of beeswax. Rubbed on the lens, it shines like a held sun.' },
};

export function hasItem(state, id) { return state.inventory.includes(id); }
export function addItem(state, id) {
  if (!hasItem(state, id)) state.inventory.push(id);
}
export function removeItem(state, id) {
  state.inventory = state.inventory.filter((i) => i !== id);
  if (state.selected === id) state.selected = null;
}
export function say(state, speaker, text, choices) {
  state.dialogue = { speaker, text, choices: choices || null };
}
export function narrate(state, text) {
  state.message = text;
  state.messageUntil = state.time + 4;
}
export function closeDialogue(state) { state.dialogue = null; }
