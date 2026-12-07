// input.js — mouse and keyboard. Click the world to walk; click a
// glowing hotspot to use it; click an inventory item, then the world,
// to use the item there. Hovering shows the verb and a pointer cursor.
import { hotspotAt, STAND } from './world.js';
import { hasItem, ITEMS } from './state.js';
import { interact, useItemOn } from './puzzles.js';
import { INV_Y } from './config.js';

function canvasPos(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return { x: (event.clientX - rect.left) * scaleX, y: (event.clientY - rect.top) * scaleY };
}

function inventorySlotAt(x, y) {
  if (y < INV_Y + 6 || y > INV_Y + 48) return -1;
  const i = Math.floor((x - 84) / 62);
  return i >= 0 && i < 6 ? i : -1;
}

export function attachInput(canvas, state) {
  canvas.addEventListener('mousemove', (event) => {
    const pos = canvasPos(canvas, event);
    state.mouse = pos;
    const slot = inventorySlotAt(pos.x, pos.y);
    if (slot >= 0 && state.inventory[slot]) {
      state.hover = null;
      canvas.style.cursor = 'pointer';
      return;
    }
    if (state.dialogue && state.dialogue.choices) {
      for (const c of state.dialogue.choices) {
        const r = c._rect;
        if (r && pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h) {
          state.hover = null; canvas.style.cursor = 'pointer'; return;
        }
      }
    }
    const h = hotspotAt(state, pos.x, pos.y);
    state.hover = h ? h.id : null;
    canvas.style.cursor = h ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (event) => {
    const pos = canvasPos(canvas, event);
    if (state.won) {
      // Play again button (victory card: x 565-715, y 90-116)
      if (pos.x >= 565 && pos.x <= 715 && pos.y >= 90 && pos.y <= 116) {
        window.__gameRestart();
      }
      return;
    }
    // dialogue choice?
    if (state.dialogue && state.dialogue.choices) {
      for (const c of state.dialogue.choices) {
        const r = c._rect;
        if (r && pos.x >= r.x && pos.x <= r.x + r.w && pos.y >= r.y && pos.y <= r.y + r.h) {
          c.run(state);
          return;
        }
      }
      return; // dialogue open: world waits
    }
    // inventory?
    const slot = inventorySlotAt(pos.x, pos.y);
    if (slot >= 0) {
      const item = state.inventory[slot];
      if (item) state.selected = state.selected === item ? null : item;
      return;
    }
    // hotspot?
    const h = hotspotAt(state, pos.x, pos.y);
    if (h) {
      if (state.selected) {
        const used = useItemOn(state, state.selected, h.id);
        if (!used) {
          const name = ITEMS[state.selected].name;
          state.dialogue = { speaker: 'Mara', text: `The ${name.toLowerCase()} doesn't belong on the ${h.label.toLowerCase()}.`, choices: null };
          setTimeout(() => { if (state.dialogue && state.dialogue.speaker === 'Mara') state.dialogue = null; }, 2200);
        }
        state.selected = null;
      } else {
        walkThen(state, STAND[h.id] ?? h.x + h.w / 2, () => interact(state, h.id));
      }
      return;
    }
    // empty ground: just walk there
    if (pos.y < INV_Y && !state.dialogue) {
      state.mara.targetX = Math.max(40, Math.min(1240, pos.x));
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { state.selected = null; state.dialogue = null; }
    const n = Number.parseInt(event.key, 10);
    if (n >= 1 && n <= state.inventory.length) {
      const item = state.inventory[n - 1];
      state.selected = state.selected === item ? null : item;
    }
  });
}

// Walk to x, then run `after` once Mara arrives.
export function walkThen(state, x, after) {
  state.mara.targetX = Math.max(40, Math.min(1240, x));
  state._arrive = after;
}
