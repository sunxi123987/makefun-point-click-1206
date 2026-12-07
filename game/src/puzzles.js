// puzzles.js — what happens when Mara reaches a hotspot, with or
// without an inventory item in hand. This is the puzzle chain:
//   key -> unlock door -> lamp room -> oil in lamp -> flint lights it.
//   sardine -> Pip -> sun-flint (the spark).
import { hasItem, addItem, removeItem, say, narrate } from './state.js';
import { pipDialogue, logbookDialogue } from './dialogue.js';

function take(state, id, itemId, line) {
  state.taken[id] = true;
  addItem(state, itemId);
  narrate(state, line);
}

// Use an inventory item on a hotspot. Returns true when it did something.
export function useItemOn(state, itemId, hotspotId) {
  if (hotspotId === 'door' && itemId === 'key') {
    if (!state.flags.doorUnlocked) {
      state.flags.doorUnlocked = true;
      state.flags.doorOpen = true;
      removeItem(state, 'key');
      narrate(state, 'The brass key turns with a clunk. The lamp-room door swings open.');
      return true;
    }
  }
  if (hotspotId === 'lamp' && itemId === 'oil') {
    if (!state.flags.oilFilled) {
      state.flags.oilFilled = true;
      removeItem(state, 'oil');
      narrate(state, 'You pour the oil in. The lamp gurgles, full and ready.');
      return true;
    }
  }
  if (hotspotId === 'lamp' && itemId === 'flint') {
    if (state.flags.oilFilled && !state.flags.lampLit) {
      state.flags.lampLit = true;
      state.won = true;
      narrate(state, 'The flint strikes — and the great lamp catches!');
      return true;
    }
    if (!state.flags.oilFilled) {
      say(state, 'Mara', 'No oil in her yet — a spark would only singe the wick. Oil first, then the spark.');
      return true;
    }
  }
  if (hotspotId === 'lamp' && itemId === 'polish') {
    if (!state.flags.lensPolished) {
      state.flags.lensPolished = true;
      narrate(state, 'You rub the lens until it shines like a held sun. The beam will reach twice as far.');
      return true;
    }
    say(state, 'Mara', 'The lens already gleams. No need to polish it twice.');
    return true;
  }
  if (hotspotId === 'pip' && itemId === 'sardine') {
    pipDialogue(state);
    return true;
  }
  return false;
}

// Plain click on a hotspot (no item in hand).
export function interact(state, hotspotId) {
  switch (hotspotId) {
    case 'key':
      take(state, 'key', 'key', 'Brass key taken. It fits the lamp-room door.');
      break;
    case 'oil':
      take(state, 'oil', 'oil', 'Oil can taken. Half full — enough for one night.');
      break;
    case 'sardine':
      take(state, 'sardine', 'sardine', 'Sardine taken. Pip has been eyeing this bucket all day.');
      break;
    case 'polish':
      take(state, 'polish', 'polish', 'Brass polish taken. The lamp lens will shine like a held sun.');
      break;
    case 'pip':
      pipDialogue(state);
      break;
    case 'door':
      if (!state.flags.doorUnlocked) {
        if (hasItem(state, 'key')) {
          useItemOn(state, 'key', 'door');
        } else {
          say(state, 'Mara', 'Locked tight. The brass key hangs on the post by the crates — where did I leave it? Oh. On the post.');
        }
      } else {
        state.scene = 'lamp';
        state.mara.x = 130;
        state.mara.targetX = null;
        narrate(state, 'Up the winding stair, into the lamp room. It smells of oil and old storms.');
      }
      break;
    case 'lighthouse':
      say(state, 'Mara', 'Forty feet of whitewash and stubbornness. She\u2019s been guiding ships home since before I was born — and tonight she\u2019s dark.');
      break;
    case 'sea':
      say(state, 'Mara', 'The tide-ship comes at dusk, right through the rocks. If the lamp stays dark, she\u2019ll never see the reef.');
      break;
    case 'lamp':
      if (state.flags.lampLit) {
        say(state, 'Mara', 'She burns bright and steady. The wick burns clean gold inside the lens. The ships are safe tonight.');
      } else if (!state.flags.oilFilled) {
        say(state, 'Mara', 'Dry as a bone. She needs oil — there\u2019s a can by the crates outside. The wick is trimmed and waiting.');
      } else {
        say(state, 'Mara', 'Full of oil, cold as a stone. I need a spark — and Pip owes me one.');
      }
      break;
    case 'window':
      say(state, 'Mara', state.flags.lampLit
        ? 'From up here the beam sweeps the whole bay. The tide-ship will see us for miles.'
        : 'The bay, the rocks, the dark water. Somewhere out there the tide-ship is coming.');
      break;
    case 'logbook':
      logbookDialogue(state);
      break;
    case 'stairs':
      state.scene = 'cliff';
      state.mara.x = 1010;
      state.mara.targetX = null;
      narrate(state, 'Back down to the cliff. The gulls are watching.');
      break;
    default:
      break;
  }
}
