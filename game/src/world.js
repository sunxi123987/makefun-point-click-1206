// world.js — the two scenes and every hotspot in them.
// A hotspot is a clickable rectangle with a label, a draw position and a
// verb the game shows when you hover it. Hotspots that are picked up
// disappear (state.taken) and the door changes once it is unlocked.
export const HOTSPOTS = {
  cliff: [
    { id: 'key',     label: 'Brass Key',   verb: 'Take the key',  x: 268, y: 246, w: 74, h: 96 },
    { id: 'oil',     label: 'Oil Can',     verb: 'Take the oil',  x: 492, y: 292, w: 86, h: 74 },
    { id: 'sardine', label: 'Sardine Bucket', verb: 'Take a sardine', x: 668, y: 300, w: 84, h: 66 },
    { id: 'pip',     label: 'Pip the Gull', verb: 'Talk to Pip',  x: 812, y: 208, w: 92, h: 96 },
    { id: 'door',    label: 'Lamp-Room Door', verb: 'Open the door', x: 1008, y: 246, w: 96, h: 140 },
    { id: 'lighthouse', label: 'The Lighthouse', verb: 'Look at the lighthouse', x: 1000, y: 40, w: 120, h: 210, quiet: true },
    { id: 'sea',     label: 'The Sea',     verb: 'Look at the sea', x: 40, y: 250, w: 200, h: 80, quiet: true },
  ],
  lamp: [
    { id: 'lamp',    label: 'The Great Lamp', verb: 'Light the lamp', x: 560, y: 120, w: 170, h: 240 },
    { id: 'window',  label: 'Window',      verb: 'Look out the window', x: 130, y: 96, w: 150, h: 140, quiet: true },
    { id: 'polish',  label: 'Brass Polish', verb: 'Take the polish', x: 936, y: 300, w: 64, h: 50 },
    { id: 'logbook', label: "Keeper's Logbook", verb: 'Read the logbook', x: 980, y: 300, w: 130, h: 66 },
    { id: 'stairs',  label: 'Stairs Down', verb: 'Go back outside', x: 60, y: 300, w: 110, h: 90 },
  ],
};

// Where Mara stands to use each hotspot (walk target).
export const STAND = {
  key: 300, oil: 530, sardine: 705, pip: 845, door: 1010,
  lighthouse: 1000, sea: 200, lamp: 640, window: 220, polish: 980,
  logbook: 1030, stairs: 120,
};

export function visibleHotspots(state) {
  return HOTSPOTS[state.scene].filter((h) => {
    if (state.taken[h.id]) return false;
    if (h.id === 'lighthouse' && state.scene === 'cliff') return true;
    return true;
  });
}

export function hotspotAt(state, x, y) {
  const list = visibleHotspots(state);
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const h = list[i];
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
  }
  return null;
}
