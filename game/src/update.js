// update.js — one simulation step: advance the clock, walk Mara toward
// her target, and fire the arrival callback when she gets there.
import { WALK_SPEED } from './config.js';

export function step(state, dt) {
  state.time += dt;
  const m = state.mara;
  if (m.targetX !== null) {
    const dx = m.targetX - m.x;
    const dist = Math.abs(dx);
    const move = WALK_SPEED * dt;
    if (dist <= move) {
      m.x = m.targetX;
      m.targetX = null;
      m.walking = false;
      const arrive = state._arrive;
      state._arrive = null;
      if (arrive) arrive(state);
    } else {
      m.facing = dx > 0 ? 1 : -1;
      m.x += Math.sign(dx) * move;
      m.walking = true;
      m.bob += dt * 9;
    }
  } else {
    m.walking = false;
  }
  if (state.message && state.time >= state.messageUntil) state.message = null;
}
