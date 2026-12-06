// audio.js — tiny synthesized blips (Web Audio, no files). Created lazily
// on the first user gesture so headless runs never trip on it.
let ctx = null;

export function ensureAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* no audio available: the game is silent, not broken */ }
}

export function blip(freq, dur) {
  try {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  } catch { /* ignore */ }
}

export const sfx = {
  click: () => blip(660, 0.08),
  pickup: () => { blip(520, 0.09); setTimeout(() => blip(780, 0.12), 70); },
  talk: () => blip(440, 0.06),
  win: () => { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.25), i * 120)); },
};
