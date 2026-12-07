// render.js — everything the player sees, painted on one canvas.
// No images, no fonts from the network: every pixel is drawn here, so
// the game looks the same offline and in a screenshot.
import { W, H, GROUND_Y, INV_Y, PALETTE as P } from './config.js';
import { ITEMS } from './state.js';
import { visibleHotspots } from './world.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, font, color, align) {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function wrapText(ctx, s, maxW) {
  const words = s.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

// ---------- shared sky / sea ----------

function drawSky(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, P.skyTop); g.addColorStop(0.55, P.skyMid); g.addColorStop(1, P.skyLow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 302);
  // low sun with glow
  const sg = ctx.createRadialGradient(190, 130, 8, 190, 130, 130);
  sg.addColorStop(0, 'rgba(255,217,138,0.95)'); sg.addColorStop(0.35, 'rgba(255,190,110,0.45)'); sg.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = sg; ctx.fillRect(40, 0, 300, 260);
  ctx.fillStyle = P.sun; ctx.beginPath(); ctx.arc(190, 130, 34, 0, Math.PI * 2); ctx.fill();
  // warm haze hugging the horizon
  const hz = ctx.createLinearGradient(0, 240, 0, 302);
  hz.addColorStop(0, 'rgba(232,165,107,0)');
  hz.addColorStop(1, 'rgba(232,165,107,0.35)');
  ctx.fillStyle = hz; ctx.fillRect(0, 240, W, 62);
  // clouds, shaded underneath and lit on top so they read as volumes
  for (const [cx, cy, cw] of [[420, 70, 150], [700, 50, 190], [980, 88, 130], [1120, 46, 120]]) {
    ctx.fillStyle = 'rgba(214,164,130,0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 5, cw / 2, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30, cy - 4, cw / 3, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(244,230,194,0.85)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30, cy - 9, cw / 3, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // first stars, high up
  const rng = mulberry32(7);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 26; i += 1) {
    const x = rng() * W, y = rng() * 90;
    ctx.fillRect(x, y, 2, 2);
  }
}

function drawSea(ctx, state) {
  const g = ctx.createLinearGradient(0, 300, 0, 350);
  g.addColorStop(0, P.seaLight); g.addColorStop(1, P.sea);
  ctx.fillStyle = g; ctx.fillRect(0, 300, W, 50);
  // sun glitter on the water: broken dashes under the sun
  const grng = mulberry32(5);
  ctx.fillStyle = 'rgba(255,217,138,0.5)';
  for (let i = 0; i < 14; i += 1) {
    const gw = 20 + grng() * 60;
    ctx.fillRect(150 + (grng() - 0.5) * 40, 302 + i * 3.2, gw, 2);
  }
  // deeper water near the cliff foot
  const dg = ctx.createLinearGradient(0, 330, 0, 350);
  dg.addColorStop(0, 'rgba(16,42,58,0)'); dg.addColorStop(1, 'rgba(16,42,58,0.45)');
  ctx.fillStyle = dg; ctx.fillRect(0, 330, W, 20);
  // wave lines, gently moving with time
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 3; row += 1) {
    const y = 312 + row * 11;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const yy = y + Math.sin((x + state.time * 22 + row * 90) / 55) * 2.5;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
}

// ---------- bay life: tide-ship, gulls, rocks ----------

function drawBayLife(ctx, state) {
  // the tide-ship, small on the horizon, lamps lit — clear of the signpost
  const sx = 330, sy = 296;
  ctx.fillStyle = '#241a12';
  ctx.beginPath();
  ctx.moveTo(sx - 34, sy); ctx.lineTo(sx + 34, sy); ctx.lineTo(sx + 26, sy + 10); ctx.lineTo(sx - 26, sy + 10);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#241a12'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(sx - 12, sy); ctx.lineTo(sx - 12, sy - 26); ctx.moveTo(sx + 12, sy); ctx.lineTo(sx + 12, sy - 22); ctx.stroke();
  ctx.fillStyle = 'rgba(244,230,194,0.9)';
  ctx.beginPath(); ctx.moveTo(sx - 12, sy - 26); ctx.lineTo(sx - 12, sy - 4); ctx.lineTo(sx + 2, sy - 4); ctx.closePath(); ctx.fill();
  // a red pennant on the mainmast, so the ship reads as a ship at a glance
  ctx.fillStyle = '#b8442c';
  ctx.beginPath(); ctx.moveTo(sx - 12, sy - 26); ctx.lineTo(sx - 2, sy - 23); ctx.lineTo(sx - 12, sy - 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(sx - 16, sy + 2, 2.5, 0, Math.PI * 2); ctx.arc(sx + 14, sy + 2, 2.5, 0, Math.PI * 2); ctx.fill();
  // gulls wheeling over the water
  ctx.strokeStyle = 'rgba(244,246,242,0.9)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (const [gx, gy, ph] of [[330, 92, 0], [520, 64, 1.4], [760, 108, 2.6]]) {
    const flap = Math.sin(state.time * 2 + ph) * 3;
    const y = gy + Math.sin(state.time + ph) * 3;
    ctx.beginPath();
    ctx.moveTo(gx - 8, y); ctx.quadraticCurveTo(gx - 3, y - 5 - flap, gx, y);
    ctx.quadraticCurveTo(gx + 3, y - 5 - flap, gx + 8, y);
    ctx.stroke();
  }
  // rocks at the waterline with foam
  ctx.fillStyle = '#3a2c22';
  for (const [rx, rw] of [[120, 26], [250, 18], [1190, 30]]) {
    ctx.beginPath(); ctx.ellipse(rx, 348, rw, 9, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
  for (const rx of [120, 250, 1190]) {
    ctx.beginPath(); ctx.arc(rx, 350, 16, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  }
}

// ---------- scene A: the cliff ----------

function drawLighthouse(ctx, state) {
  const lit = state.flags.lampLit;
  // tower
  ctx.fillStyle = P.lighthouse;
  ctx.beginPath();
  ctx.moveTo(1012, 340); ctx.lineTo(1024, 96); ctx.lineTo(1108, 96); ctx.lineTo(1120, 340); ctx.closePath(); ctx.fill();
  // red stripes
  ctx.fillStyle = P.lighthouseRed;
  ctx.beginPath(); ctx.moveTo(1017, 250); ctx.lineTo(1115, 250); ctx.lineTo(1117, 292); ctx.lineTo(1015, 292); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1021, 150); ctx.lineTo(1111, 150); ctx.lineTo(1113, 186); ctx.lineTo(1019, 186); ctx.closePath(); ctx.fill();
  // gallery + lamp room
  ctx.fillStyle = P.woodDark; ctx.fillRect(1006, 88, 120, 10);
  ctx.fillStyle = lit ? P.lampGlass : '#2a2118';
  ctx.fillRect(1028, 52, 76, 38);
  ctx.strokeStyle = P.woodDark; ctx.lineWidth = 3; ctx.strokeRect(1028, 52, 76, 38);
  ctx.beginPath(); ctx.moveTo(1028, 52); ctx.lineTo(1066, 34); ctx.lineTo(1104, 52); ctx.closePath();
  ctx.fillStyle = P.lighthouseRed; ctx.fill();
  // lamp glow + beam when lit
  if (lit) {
    const g = ctx.createRadialGradient(1066, 71, 4, 1066, 71, 150);
    g.addColorStop(0, 'rgba(255,233,168,0.9)'); g.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.fillStyle = g; ctx.fillRect(916, -79, 300, 300);
    ctx.fillStyle = 'rgba(255,233,168,0.20)';
    ctx.beginPath(); ctx.moveTo(1066, 71); ctx.lineTo(330, 30); ctx.lineTo(330, 130); ctx.closePath(); ctx.fill();
  }
  // door at the base
  ctx.fillStyle = state.flags.doorOpen ? '#241a12' : P.woodDark;
  rr(ctx, 1044, 268, 46, 74, 6); ctx.fill();
  if (!state.flags.doorOpen) {
    ctx.strokeStyle = P.gold; ctx.lineWidth = 2; ctx.strokeRect(1044, 268, 46, 74);
    ctx.fillStyle = P.gold; ctx.beginPath(); ctx.arc(1082, 306, 3.5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#f4e6c2'; ctx.fillRect(1044, 268, 46, 74);
    ctx.fillStyle = P.woodDark; ctx.fillRect(1086, 268, 6, 74);
  }
  // tiny window
  ctx.fillStyle = '#ffd98a'; ctx.fillRect(1052, 200, 14, 20);
  ctx.fillStyle = '#ffd98a'; ctx.fillRect(1066, 200, 14, 20);
}

function drawCliffProps(ctx, state) {
  // wooden post with the key hook
  ctx.fillStyle = P.wood; ctx.fillRect(292, 250, 12, 96);
  ctx.fillStyle = P.woodDark; ctx.fillRect(284, 244, 28, 10);
  if (!state.taken.key) {
    // gold halo so the key reads as a pickup at a glance
    const kg = ctx.createRadialGradient(298, 282, 2, 298, 282, 30);
    kg.addColorStop(0, 'rgba(232,182,76,0.55)'); kg.addColorStop(1, 'rgba(232,182,76,0)');
    ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(298, 282, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = P.gold; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(298, 268, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(298, 277); ctx.lineTo(298, 296); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(298, 290); ctx.lineTo(306, 290); ctx.moveTo(298, 296); ctx.lineTo(305, 296); ctx.stroke();
    // glint star on the key ring
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath();
    ctx.moveTo(312, 254); ctx.lineTo(314, 259); ctx.lineTo(319, 261); ctx.lineTo(314, 263); ctx.lineTo(312, 268);
    ctx.lineTo(310, 263); ctx.lineTo(305, 261); ctx.lineTo(310, 259); ctx.closePath(); ctx.fill();
  } else {
    // the hook stands empty now, with a loop of rope left hanging on it
    ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(298, 288, 8, 0, Math.PI * 2); ctx.stroke();
  }
  // crate with the oil can
  ctx.fillStyle = P.wood; ctx.fillRect(496, 318, 78, 52); ctx.fillRect(506, 306, 58, 14);
  ctx.strokeStyle = P.woodDark; ctx.lineWidth = 2; ctx.strokeRect(496, 318, 78, 52);
  ctx.beginPath(); ctx.moveTo(496, 318); ctx.lineTo(574, 370); ctx.moveTo(574, 318); ctx.lineTo(496, 370); ctx.stroke();
  if (!state.taken.oil) {
    ctx.fillStyle = '#3a3f45'; rr(ctx, 520, 282, 34, 26, 5); ctx.fill();
    ctx.fillStyle = '#3a3f45'; ctx.fillRect(550, 286, 16, 7);
    ctx.fillStyle = P.gold; ctx.fillRect(528, 274, 10, 8);
  }
  // sardine bucket
  ctx.fillStyle = '#5a6b7a';
  ctx.beginPath(); ctx.moveTo(676, 306); ctx.lineTo(748, 306); ctx.lineTo(740, 366); ctx.lineTo(684, 366); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7d99ad'; ctx.fillRect(672, 302, 80, 8);
  if (!state.taken.sardine) {
    // one silver sardine draped over the bucket rim, tail up mid-flop,
    // and two fish heads peeking from inside the bucket
    const flop = Math.sin(state.time * 2) * 2;
    ctx.fillStyle = '#dce6ec';
    ctx.beginPath();
    ctx.moveTo(700, 298);
    ctx.quadraticCurveTo(694, 282 + flop, 684, 274 + flop);
    ctx.quadraticCurveTo(694, 274 + flop, 700, 282 + flop);
    ctx.quadraticCurveTo(708, 288 + flop, 714, 298);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#aeb9c2';
    ctx.beginPath(); ctx.moveTo(684, 274 + flop); ctx.lineTo(676, 266 + flop); ctx.lineTo(690, 270 + flop); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c8d4dc';
    ctx.beginPath(); ctx.ellipse(712, 298, 20, 5, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2e2118';
    ctx.beginPath(); ctx.arc(726, 296, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(700, 297, 2, 0, Math.PI * 2); ctx.fill();
  }
  // fence post where Pip perches
  ctx.fillStyle = P.wood; ctx.fillRect(852, 262, 12, 84);
  ctx.fillStyle = P.woodDark; ctx.fillRect(844, 256, 28, 10);
  // Pip the gull
  const bobY = Math.sin(state.time * 2) * 2;
  ctx.fillStyle = '#f4f6f2';
  ctx.beginPath(); ctx.ellipse(858, 244 + bobY, 20, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(874, 234 + bobY, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8a56b';
  ctx.beginPath(); ctx.moveTo(882, 232 + bobY); ctx.lineTo(894, 235 + bobY); ctx.lineTo(882, 238 + bobY); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2e2118'; ctx.beginPath(); ctx.arc(876, 232 + bobY, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c8ccd2'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(844, 240 + bobY); ctx.quadraticCurveTo(858, 226 + bobY, 872, 238 + bobY); ctx.stroke();
}

function drawCliff(ctx, state) {
  drawSky(ctx, state);
  drawSea(ctx, state);
  drawBayLife(ctx, state);
  // distant headland on the left horizon, for depth
  ctx.fillStyle = '#2c4258';
  ctx.beginPath();
  ctx.moveTo(0, 300); ctx.quadraticCurveTo(60, 268, 130, 292); ctx.quadraticCurveTo(180, 306, 210, 300);
  ctx.lineTo(210, 302); ctx.lineTo(0, 302); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3d5a74';
  ctx.beginPath();
  ctx.moveTo(0, 300); ctx.quadraticCurveTo(70, 282, 140, 298); ctx.lineTo(0, 302); ctx.closePath(); ctx.fill();
  // cliff ground
  const g = ctx.createLinearGradient(0, 330, 0, 424);
  g.addColorStop(0, P.cliffTop); g.addColorStop(1, P.cliff);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(0, 344); ctx.quadraticCurveTo(320, 330, 640, 340); ctx.quadraticCurveTo(980, 350, 1280, 338); ctx.lineTo(1280, 424); ctx.lineTo(0, 424); ctx.closePath(); ctx.fill();
  // grass tufts + pebbles (seeded, stable)
  const rng = mulberry32(42);
  ctx.strokeStyle = P.grass; ctx.lineWidth = 2;
  for (let i = 0; i < 40; i += 1) {
    const x = rng() * W, y = 348 + rng() * 62;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y - 7); ctx.moveTo(x, y); ctx.lineTo(x + 3, y - 8); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 18; i += 1) ctx.fillRect(rng() * W, 350 + rng() * 60, 4, 3);
  // dirt path winding to the lighthouse door
  ctx.fillStyle = 'rgba(214,178,130,0.45)';
  ctx.beginPath();
  ctx.moveTo(560, 424); ctx.quadraticCurveTo(700, 396, 860, 380); ctx.quadraticCurveTo(980, 368, 1060, 360);
  ctx.lineTo(1060, 372); ctx.quadraticCurveTo(960, 382, 850, 396); ctx.quadraticCurveTo(700, 412, 580, 424);
  ctx.closePath(); ctx.fill();
  // wildflowers
  const frng = mulberry32(99);
  const petals = ['#e8b64c', '#f4f6f2', '#c98ab8'];
  for (let i = 0; i < 14; i += 1) {
    ctx.fillStyle = petals[i % 3];
    ctx.beginPath(); ctx.arc(frng() * W, 352 + frng() * 60, 2.5, 0, Math.PI * 2); ctx.fill();
  }
  // foreground dune strip: darker grass at the very bottom, for depth
  ctx.fillStyle = 'rgba(46,33,24,0.55)';
  ctx.beginPath(); ctx.moveTo(0, 404); ctx.quadraticCurveTo(400, 394, 800, 402); ctx.quadraticCurveTo(1080, 408, 1280, 400); ctx.lineTo(1280, 424); ctx.lineTo(0, 424); ctx.closePath(); ctx.fill();
  const drng = mulberry32(7);
  ctx.strokeStyle = '#5d8a52'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i += 1) {
    const x = drng() * W, y = 402 + drng() * 18;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 3, y - 9); ctx.moveTo(x, y); ctx.lineTo(x + 3, y - 10); ctx.stroke();
  }
  // beached rowboat, left foreground, paint peeling, mast stepped
  ctx.save();
  ctx.translate(118, 374);
  ctx.scale(1.3, 1.3);
  ctx.fillStyle = '#7a4a30';
  ctx.beginPath(); ctx.moveTo(-58, 0); ctx.quadraticCurveTo(0, 16, 58, 0); ctx.lineTo(48, 12); ctx.quadraticCurveTo(0, 26, -48, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d3a24';
  ctx.beginPath(); ctx.moveTo(-58, 0); ctx.quadraticCurveTo(0, 16, 58, 0); ctx.lineTo(58, 4); ctx.quadraticCurveTo(0, 20, -58, 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 2;
  for (const bx of [-30, 0, 30]) { ctx.beginPath(); ctx.moveTo(bx - 8, 2); ctx.lineTo(bx + 8, 2); ctx.stroke(); }
  // stepped mast with the sail furled and lashed to it
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(6, -52); ctx.stroke();
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath(); ctx.moveTo(6, -50); ctx.lineTo(28, -46); ctx.lineTo(26, -37); ctx.lineTo(6, -40); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(8, -48); ctx.lineTo(26, -44); ctx.moveTo(8, -41); ctx.lineTo(25, -38); ctx.stroke();
  ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-14, 2); ctx.lineTo(-34, -22); ctx.moveTo(10, 4); ctx.lineTo(28, -18); ctx.stroke();
  ctx.restore();
  // wooden signpost by the path
  ctx.fillStyle = P.woodDark; ctx.fillRect(433, 330, 10, 62);
  ctx.fillStyle = P.wood; rr(ctx, 392, 312, 92, 20, 4); ctx.fill();
  ctx.strokeStyle = P.woodDark; ctx.lineWidth = 2; ctx.strokeRect(392, 312, 92, 20);
  text(ctx, 'LANTERN POINT', 438, 326, 'bold 9px Georgia, serif', '#2e2118', 'center');
  // rope fence along the cliff edge
  ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 2.5;
  ctx.fillStyle = P.woodDark;
  const posts = [150, 400, 960, 1230];
  for (const px of posts) { ctx.fillRect(px - 3, 348, 6, 26); }
  ctx.beginPath();
  for (let i = 0; i < posts.length - 1; i += 1) {
    const x0 = posts[i], x1 = posts[i + 1];
    ctx.moveTo(x0, 352); ctx.quadraticCurveTo((x0 + x1) / 2, 364, x1, 352);
  }
  ctx.stroke();
  drawLighthouse(ctx, state);
  drawCliffProps(ctx, state);
}

// ---------- scene B: the lamp room ----------

function drawLampRoom(ctx, state) {
  // stone walls, warmer than v2's flat brown
  const g = ctx.createLinearGradient(0, 0, 0, 424);
  g.addColorStop(0, '#5a4030'); g.addColorStop(1, '#33241a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, 424);
  // irregular ashlar blocks: varied widths and warm tones, with the
  // dark base showing through the gaps as mortar — hand-laid stone,
  // not a grid
  const srng = mulberry32(11);
  const tones = ['#5a4030', '#63482f', '#52402f', '#6b4f36', '#5d4432', '#6e5138'];
  let row = 0;
  for (let y = 8; y < 384; y += 54) {
    let x = row % 2 ? -64 : -24;
    while (x < W) {
      const bw = 96 + srng() * 96;
      ctx.fillStyle = tones[Math.floor(srng() * tones.length)];
      ctx.fillRect(x + 2, y + 2, bw - 4, 50);
      // a lit top edge on each block, so the courses catch the light
      ctx.fillStyle = 'rgba(255,220,160,0.07)';
      ctx.fillRect(x + 2, y + 2, bw - 4, 10);
      ctx.fillStyle = 'rgba(0,0,0,0.10)';
      ctx.fillRect(x + 2, y + 42, bw - 4, 10);
      x += bw;
    }
    row += 1;
  }
  // warm lamplight washing the wall, stronger once the lamp burns
  const wl = ctx.createRadialGradient(645, 210, 40, 645, 210, 540);
  wl.addColorStop(0, state.flags.lampLit ? 'rgba(255,210,130,0.22)' : 'rgba(255,210,130,0.09)');
  wl.addColorStop(1, 'rgba(255,210,130,0)');
  ctx.fillStyle = wl; ctx.fillRect(0, 0, W, 424);
  // vignette: the room's corners fall away into shadow
  const vg = ctx.createRadialGradient(640, 212, 200, 640, 212, 720);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,6,3,0.35)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, 424);
  // arched window: sunset sea and the tide-ship beyond
  ctx.fillStyle = '#16324f'; rr(ctx, 118, 84, 174, 158, 70); ctx.fill();
  const wg = ctx.createLinearGradient(0, 84, 0, 242);
  wg.addColorStop(0, '#f4c98a'); wg.addColorStop(0.45, '#e8a56b'); wg.addColorStop(0.7, '#3d6a8a'); wg.addColorStop(1, '#1f4d66');
  ctx.fillStyle = wg; rr(ctx, 126, 92, 158, 142, 64); ctx.fill();
  // sun low over the water
  ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(205, 148, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,217,138,0.4)'; ctx.fillRect(196, 168, 18, 60);
  // tide-ship silhouette with lamps lit, sailing in
  ctx.fillStyle = '#241a12';
  ctx.beginPath(); ctx.moveTo(150, 216); ctx.lineTo(262, 216); ctx.lineTo(252, 228); ctx.lineTo(160, 228); ctx.closePath(); ctx.fill();
  ctx.fillRect(196, 178, 4, 38); ctx.fillRect(224, 186, 4, 30);
  ctx.beginPath(); ctx.moveTo(200, 178); ctx.lineTo(200, 200); ctx.lineTo(222, 200); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath(); ctx.arc(158, 218, 2.5, 0, Math.PI * 2); ctx.arc(254, 218, 2.5, 0, Math.PI * 2); ctx.fill();
  // sea lines
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(130, 222); ctx.lineTo(280, 222); ctx.moveTo(140, 230); ctx.lineTo(272, 230); ctx.stroke();
  // window frame: stone arch + mullions
  ctx.strokeStyle = '#2e2118'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(205, 92); ctx.lineTo(205, 234); ctx.moveTo(126, 164); ctx.lineTo(284, 164); ctx.stroke();
  ctx.strokeStyle = '#4a3220'; ctx.lineWidth = 3;
  rr(ctx, 118, 84, 174, 158, 70); ctx.stroke();
  // floor
  ctx.fillStyle = '#5d4630'; ctx.fillRect(0, 380, W, 44);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  for (let x = 0; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 380); ctx.lineTo(x - 20, 424); ctx.stroke(); }
  // pipes along the ceiling
  ctx.fillStyle = '#241a12'; ctx.fillRect(0, 14, W, 8); ctx.fillRect(0, 30, W, 6);
  ctx.fillStyle = '#4a3527';
  for (let x = 90; x < W; x += 180) { ctx.fillRect(x, 14, 8, 8); ctx.fillRect(x, 30, 8, 6); }
  // hanging lantern, swaying gently, glow stronger than v2
  const sway = Math.sin(state.time * 0.8) * 3;
  ctx.strokeStyle = '#241a12'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(880 + sway, 0); ctx.lineTo(880 + sway, 44); ctx.stroke();
  const hg = ctx.createRadialGradient(880 + sway, 62, 2, 880 + sway, 62, 52);
  hg.addColorStop(0, 'rgba(255,220,140,0.85)'); hg.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(880 + sway, 62, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e2118'; rr(ctx, 870 + sway, 48, 20, 28, 4); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(874 + sway, 54, 12, 16);
  // framed chart of the bay on the wall
  ctx.fillStyle = P.woodDark; ctx.fillRect(1150, 108, 96, 74);
  ctx.fillStyle = P.parchment; ctx.fillRect(1156, 114, 84, 62);
  ctx.strokeStyle = '#3d6a8a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(1160, 168); ctx.quadraticCurveTo(1180, 140, 1200, 158); ctx.quadraticCurveTo(1220, 172, 1236, 150); ctx.stroke();
  ctx.fillStyle = '#b8442c'; ctx.beginPath(); ctx.arc(1214, 132, 3, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'X', 1210, 130, 'bold 12px Georgia, serif', '#7e281c');
  // coiled rope by the stairs
  ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(215, 398, 18, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(215, 398, 11, 0, Math.PI * 2); ctx.stroke();
  // barrel and crate, left of the lamp
  ctx.fillStyle = '#6b4a2f';
  ctx.beginPath(); ctx.ellipse(330, 352, 26, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#4a3220';
  ctx.beginPath(); ctx.ellipse(330, 322, 26, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2e2118'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(330, 340, 26, 6, 0, 0, Math.PI); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(330, 362, 26, 6, 0, 0, Math.PI); ctx.stroke();
  ctx.fillStyle = P.wood; ctx.fillRect(376, 344, 44, 40);
  ctx.strokeStyle = P.woodDark; ctx.lineWidth = 2; ctx.strokeRect(376, 344, 44, 40);
  ctx.beginPath(); ctx.moveTo(376, 344); ctx.lineTo(420, 384); ctx.moveTo(420, 344); ctx.lineTo(376, 384); ctx.stroke();
  // rug under the great lamp: woven rings and a diamond centre
  ctx.fillStyle = '#7e281c';
  ctx.beginPath(); ctx.ellipse(645, 402, 160, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = P.gold; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(645, 402, 140, 8, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(244,230,194,0.6)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.ellipse(645, 402, 100, 6, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = P.gold;
  ctx.beginPath(); ctx.moveTo(645, 394); ctx.lineTo(653, 402); ctx.lineTo(645, 410); ctx.lineTo(637, 402); ctx.closePath(); ctx.fill();
  // stairs down, bottom left, with step highlights and a rail
  ctx.fillStyle = '#3a2c1e';
  for (let i = 0; i < 4; i += 1) ctx.fillRect(56, 380 - i * 12, 110 - i * 8, 12);
  ctx.fillStyle = 'rgba(244,230,194,0.25)';
  for (let i = 0; i < 4; i += 1) ctx.fillRect(56, 380 - i * 12, 110 - i * 8, 2);
  ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(60, 340); ctx.lineTo(60, 296); ctx.lineTo(150, 296); ctx.stroke();
  ctx.fillStyle = '#241a12'; rr(ctx, 62, 268, 92, 66, 6); ctx.fill();
  // warm glow from the doorway at the foot of the stairs
  ctx.fillStyle = 'rgba(255,217,138,0.25)';
  rr(ctx, 66, 272, 84, 58, 5); ctx.fill();
  // table + open logbook, right (table lengthened for the polish tin)
  ctx.fillStyle = P.wood; ctx.fillRect(940, 340, 182, 14);
  ctx.fillStyle = P.woodDark; ctx.fillRect(952, 354, 10, 50); ctx.fillRect(1100, 354, 10, 50);
  // open logbook: two cream pages, text lines, red ribbon
  ctx.fillStyle = '#7a2e22'; rr(ctx, 1000, 314, 76, 28, 3); ctx.fill();
  ctx.fillStyle = '#f4e6c2';
  ctx.beginPath(); ctx.moveTo(1038, 316); ctx.lineTo(1004, 316); ctx.quadraticCurveTo(1038, 322, 1038, 340); ctx.lineTo(1038, 316); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(1038, 316); ctx.lineTo(1072, 316); ctx.quadraticCurveTo(1038, 322, 1038, 340); ctx.lineTo(1038, 316); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#8a7a5a'; ctx.lineWidth = 1;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath(); ctx.moveTo(1010, 322 + i * 5); ctx.lineTo(1032, 322 + i * 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(1044, 322 + i * 5); ctx.lineTo(1066, 322 + i * 5); ctx.stroke();
  }
  ctx.fillStyle = '#b8442c'; ctx.fillRect(1036, 336, 4, 10);
  // tin of brass polish on the table's near end
  if (!state.taken.polish) {
    ctx.fillStyle = '#8a6a2a'; rr(ctx, 950, 318, 26, 22, 4); ctx.fill();
    ctx.fillStyle = '#e8b64c'; ctx.fillRect(950, 318, 26, 6);
    ctx.fillStyle = '#f4e6c2'; ctx.fillRect(958, 328, 10, 4);
  }
  drawGreatLamp(ctx, state);
}

function drawGreatLamp(ctx, state) {
  const lit = state.flags.lampLit;
  const cx = 645;
  // glow + sweeping beam when lit — brighter and wider than v2, so the
  // payoff reads even in the small contact-sheet cells
  if (lit) {
    const g = ctx.createRadialGradient(cx, 210, 10, cx, 210, 300);
    g.addColorStop(0, 'rgba(255,233,168,0.9)'); g.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - 300, -90, 600, 520);
    const a = state.time * 0.35;
    const spread = state.flags.lensPolished ? 0.75 : 0.5;
    ctx.fillStyle = state.flags.lensPolished ? 'rgba(255,233,168,0.34)' : 'rgba(255,233,168,0.20)';
    ctx.beginPath(); ctx.moveTo(cx, 210);
    ctx.lineTo(cx + Math.cos(a) * 760, 210 + Math.sin(a) * 760);
    ctx.lineTo(cx + Math.cos(a + spread) * 760, 210 + Math.sin(a + spread) * 760);
    ctx.closePath(); ctx.fill();
    // second, fainter beam the other way, so the room glows both sides
    ctx.fillStyle = 'rgba(255,233,168,0.12)';
    ctx.beginPath(); ctx.moveTo(cx, 210);
    ctx.lineTo(cx + Math.cos(a + Math.PI) * 760, 210 + Math.sin(a + Math.PI) * 760);
    ctx.lineTo(cx + Math.cos(a + Math.PI + 0.4) * 760, 210 + Math.sin(a + Math.PI + 0.4) * 760);
    ctx.closePath(); ctx.fill();
  }
  // the lamp itself, drawn 12% bigger around its centre
  ctx.save();
  ctx.translate(cx, 240); ctx.scale(1.12, 1.12); ctx.translate(-cx, -240);
  // pedestal
  ctx.fillStyle = '#6b5a2e'; ctx.fillRect(cx - 58, 330, 116, 18);
  ctx.fillStyle = '#8a743a'; ctx.fillRect(cx - 44, 300, 88, 32);
  // brass body with an arched top, like a real lighthouse lens housing
  const bg = ctx.createLinearGradient(cx - 70, 0, cx + 70, 0);
  bg.addColorStop(0, '#8a6a2a'); bg.addColorStop(0.5, '#e8b64c'); bg.addColorStop(1, '#8a6a2a');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(cx - 66, 300);
  ctx.lineTo(cx - 66, 192);
  ctx.quadraticCurveTo(cx - 66, 148, cx, 148);
  ctx.quadraticCurveTo(cx + 66, 148, cx + 66, 192);
  ctx.lineTo(cx + 66, 300);
  ctx.closePath(); ctx.fill();
  // glass: a tall arched lens
  ctx.fillStyle = lit ? P.lampGlass : '#3a3f45';
  ctx.beginPath();
  ctx.moveTo(cx - 52, 296);
  ctx.lineTo(cx - 52, 200);
  ctx.quadraticCurveTo(cx - 52, 166, cx, 166);
  ctx.quadraticCurveTo(cx + 52, 166, cx + 52, 200);
  ctx.lineTo(cx + 52, 296);
  ctx.closePath(); ctx.fill();
  // Fresnel rings: concentric arcs catching the light
  ctx.strokeStyle = lit ? 'rgba(255,246,200,0.85)' : 'rgba(255,233,168,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath(); ctx.arc(cx, 240, 18 + i * 14, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, 240, 18 + i * 14, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  }
  // vertical mullions and brass rivets on the frame
  ctx.strokeStyle = '#5d4a1e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx - 18, 168); ctx.lineTo(cx - 18, 296); ctx.moveTo(cx + 18, 168); ctx.lineTo(cx + 18, 296); ctx.stroke();
  ctx.fillStyle = '#5d4a1e';
  for (const [rx, ry] of [[cx - 60, 172], [cx + 60, 172], [cx - 60, 290], [cx + 60, 290]]) {
    ctx.beginPath(); ctx.arc(rx, ry, 3, 0, Math.PI * 2); ctx.fill();
  }
  // flame: a teardrop with a bright core, flickering gently
  if (lit) {
    const fl = Math.sin(state.time * 6) * 2;
    const fg = ctx.createRadialGradient(cx, 236, 2, cx, 236, 44);
    fg.addColorStop(0, '#fff6c8'); fg.addColorStop(0.5, '#ffb84c'); fg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(cx, 196 + fl);
    ctx.quadraticCurveTo(cx + 20, 226, cx + 14, 252);
    ctx.quadraticCurveTo(cx, 266, cx - 14, 252);
    ctx.quadraticCurveTo(cx - 20, 226, cx, 196 + fl);
    ctx.fill();
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath(); ctx.ellipse(cx, 244, 7, 12, 0, 0, Math.PI * 2); ctx.fill();
    // a thin smoke wisp curling from the chimney
    ctx.strokeStyle = 'rgba(220,220,220,0.35)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    const sw = Math.sin(state.time * 1.2) * 6;
    ctx.beginPath(); ctx.moveTo(cx, 100); ctx.quadraticCurveTo(cx + 10 + sw, 80, cx + 2 + sw, 60); ctx.stroke();
  } else if (state.flags.oilFilled) {
    ctx.fillStyle = '#c8a24a';
    ctx.beginPath(); ctx.ellipse(cx, 252, 10, 18, 0, 0, Math.PI * 2); ctx.fill();
    text(ctx, 'full of oil', cx, 292, 'italic 13px Georgia, serif', '#d9c48f', 'center');
  } else {
    text(ctx, 'dry', cx, 292, 'italic 13px Georgia, serif', '#d9c48f', 'center');
  }
  // cap + chimney
  ctx.fillStyle = '#5d4a1e'; ctx.fillRect(cx - 40, 132, 80, 20);
  ctx.fillStyle = '#3a3f45'; ctx.fillRect(cx - 12, 108, 24, 26);
  // brass plaque on the pedestal
  ctx.fillStyle = '#8a6a2a'; rr(ctx, cx - 34, 306, 68, 16, 4); ctx.fill();
  ctx.strokeStyle = '#5d4a1e'; ctx.lineWidth = 1.5; rr(ctx, cx - 34, 306, 68, 16, 4); ctx.stroke();
  text(ctx, 'EST. 1898', cx, 318, 'bold 10px Georgia, serif', '#2e2118', 'center');
  ctx.restore();
}

// ---------- Mara ----------

function drawMara(ctx, state) {
  const m = state.mara;
  const feetY = state.scene === 'cliff' ? 408 : 396;
  const bob = m.walking ? Math.abs(Math.sin(m.bob)) * 3 : Math.sin(state.time * 1.5) * 1.2;
  const x = m.x;
  const y = feetY - bob;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(m.facing * 1.7, 1.7);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 2, 26, 6, 0, 0, Math.PI * 2); ctx.fill();
  // legs / boots
  const step = m.walking ? Math.sin(m.bob) * 7 : 0;
  ctx.fillStyle = '#3a2c22';
  ctx.fillRect(-10 + step, -26, 8, 26); ctx.fillRect(3 - step, -26, 8, 26);
  // cloak
  ctx.fillStyle = P.cloak;
  ctx.beginPath();
  ctx.moveTo(-22, -2); ctx.quadraticCurveTo(-26, -52, -12, -66);
  ctx.lineTo(12, -66); ctx.quadraticCurveTo(26, -52, 22, -2);
  ctx.closePath(); ctx.fill();
  // warm rim light on the cloak's sun side
  ctx.strokeStyle = 'rgba(255,217,138,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-22, -4); ctx.quadraticCurveTo(-26, -52, -12, -66); ctx.stroke();
  ctx.fillStyle = P.cloakDark;
  ctx.beginPath(); ctx.moveTo(-22, -2); ctx.lineTo(-12, -66); ctx.lineTo(-4, -66); ctx.lineTo(-12, -2); ctx.closePath(); ctx.fill();
  // belt with a brass buckle
  ctx.fillStyle = '#4a3220'; ctx.fillRect(-21, -30, 42, 6);
  ctx.strokeStyle = P.gold; ctx.lineWidth = 2; ctx.strokeRect(-4, -31, 8, 8);
  // teal scarf, tail fluttering behind
  ctx.fillStyle = '#2e7a6e';
  ctx.beginPath(); ctx.moveTo(-12, -64); ctx.quadraticCurveTo(-26, -58, -30, -46); ctx.lineTo(-22, -44); ctx.quadraticCurveTo(-16, -54, -8, -58); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2e7a6e'; ctx.fillRect(-13, -66, 26, 6);
  // hood + face
  ctx.fillStyle = P.cloakDark;
  ctx.beginPath(); ctx.arc(0, -72, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = P.skin; ctx.beginPath(); ctx.arc(3, -71, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = P.cloak; ctx.beginPath(); ctx.arc(0, -76, 15, Math.PI, Math.PI * 2); ctx.fill();
  // a dark braid escaping the hood
  ctx.strokeStyle = '#3a2c22'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-11, -68); ctx.quadraticCurveTo(-16, -58, -13, -48); ctx.stroke();
  // eyes, looking the way she faces
  ctx.fillStyle = '#2e2118';
  ctx.beginPath(); ctx.arc(5, -72, 1.6, 0, Math.PI * 2); ctx.arc(10, -72, 1.6, 0, Math.PI * 2); ctx.fill();
  // blush + a determined little mouth
  ctx.fillStyle = 'rgba(232,120,90,0.7)';
  ctx.beginPath(); ctx.arc(11, -68, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7e281c'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(6, -66); ctx.lineTo(10, -66); ctx.stroke();
  // cloak clasp + satchel at her hip
  ctx.fillStyle = P.gold; ctx.beginPath(); ctx.arc(0, -58, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4a2f'; rr(ctx, -27, -34, 12, 14, 3); ctx.fill();
  ctx.strokeStyle = P.gold; ctx.lineWidth = 1.5; ctx.strokeRect(-27, -34, 12, 14);
  // arm + little lantern
  ctx.strokeStyle = P.cloak; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(8, -52); ctx.lineTo(22, -38); ctx.stroke();
  const lg = ctx.createRadialGradient(26, -34, 1, 26, -34, 14);
  lg.addColorStop(0, 'rgba(255,220,140,0.95)'); lg.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(26, -34, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e2118'; rr(ctx, 21, -40, 10, 12, 2); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.fillRect(23, -38, 6, 8);
  ctx.restore();
}

// ---------- hotspots, inventory, dialogue ----------

function drawHotspots(ctx, state) {
  if (state.won) return; // victory screen: no hotspot affordances needed
  const pulse = 0.6 + 0.4 * Math.sin(state.time * 3);
  for (const h of visibleHotspots(state)) {
    const cx = h.x + h.w / 2;
    const top = h.y - 6;
    const hovered = state.hover === h.id;
    // soft gold halo behind the marker: the hotspot must read as usable
    // even in the small contact-sheet cells
    const halo = ctx.createRadialGradient(cx, top, 1, cx, top, 30);
    halo.addColorStop(0, `rgba(232,182,76,${0.5 + 0.3 * pulse})`);
    halo.addColorStop(1, 'rgba(232,182,76,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, top, 30, 0, Math.PI * 2); ctx.fill();
    // four-point star sparkle
    const r = hovered ? 11 : 9;
    ctx.fillStyle = `rgba(255,233,168,${0.7 + 0.3 * pulse})`;
    ctx.beginPath();
    ctx.moveTo(cx, top - r); ctx.quadraticCurveTo(cx + 1.5, top - 1.5, cx + r, top);
    ctx.quadraticCurveTo(cx + 1.5, top + 1.5, cx, top + r);
    ctx.quadraticCurveTo(cx - 1.5, top + 1.5, cx - r, top);
    ctx.quadraticCurveTo(cx - 1.5, top - 1.5, cx, top - r);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(232,182,76,${0.55 + 0.45 * pulse})`;
    ctx.beginPath(); ctx.arc(cx, top, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = `rgba(232,182,76,${0.5 + 0.5 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, top, 12 + pulse * 3, 0, Math.PI * 2); ctx.stroke();
    if (hovered) {
      ctx.strokeStyle = 'rgba(232,182,76,0.95)'; ctx.lineWidth = 2.5;
      rr(ctx, h.x, h.y, h.w, h.h, 8); ctx.stroke();
    }
    if (hovered || (state.showLabels && !h.quiet)) {
      ctx.font = 'bold 14px Georgia, serif';
      const tw = ctx.measureText(h.label).width;
      const bx = Math.max(6, Math.min(W - tw - 22, cx - tw / 2 - 10));
      // When a dialogue panel is open it covers the top of the scene:
      // put the label under the hotspot instead of behind the panel.
      let chipY = top - 30;
      if (state.dialogue && chipY < 118) chipY = h.y + h.h + 6;
      ctx.fillStyle = 'rgba(30,25,18,0.88)'; rr(ctx, bx, chipY, tw + 20, 22, 6); ctx.fill();
      text(ctx, h.label, bx + 10, chipY + 16, 'bold 14px Georgia, serif', '#f4e6c2');
    }
  }
  // hover verb line
  if (state.hover) {
    const h = visibleHotspots(state).find((v) => v.id === state.hover);
    if (h) text(ctx, h.verb, W / 2, INV_Y - 12, 'italic 16px Georgia, serif', '#f4e6c2', 'center');
  }
}

export function drawItemIcon(ctx, id, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 48, s / 48);
  if (id === 'key') {
    ctx.strokeStyle = P.gold; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(14, 14, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(20, 20); ctx.lineTo(38, 38); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(32, 32); ctx.lineTo(38, 26); ctx.moveTo(36, 36); ctx.lineTo(42, 30); ctx.stroke();
  } else if (id === 'oil') {
    ctx.fillStyle = '#3a3f45'; rr(ctx, 8, 16, 26, 22, 4); ctx.fill();
    ctx.fillStyle = '#3a3f45'; ctx.beginPath(); ctx.moveTo(34, 20); ctx.lineTo(44, 14); ctx.lineTo(44, 22); ctx.lineTo(34, 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.gold; ctx.fillRect(16, 10, 8, 6);
    ctx.fillStyle = '#c8ccd2'; ctx.fillRect(14, 26, 14, 6);
  } else if (id === 'sardine') {
    ctx.fillStyle = '#c8d4dc';
    ctx.beginPath(); ctx.ellipse(22, 24, 16, 7, -0.1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(8, 22); ctx.lineTo(0, 15); ctx.lineTo(0, 29); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2e2118'; ctx.beginPath(); ctx.arc(34, 22, 2, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'polish') {
    ctx.fillStyle = '#8a6a2a'; rr(ctx, 10, 18, 28, 22, 4); ctx.fill();
    ctx.fillStyle = '#e8b64c'; ctx.fillRect(10, 18, 28, 7);
    ctx.fillStyle = '#f4e6c2'; ctx.fillRect(18, 30, 12, 4);
  } else if (id === 'flint') {
    ctx.fillStyle = '#8a8f96';
    ctx.beginPath(); ctx.moveTo(10, 34); ctx.lineTo(16, 12); ctx.lineTo(32, 10); ctx.lineTo(40, 28); ctx.lineTo(28, 40); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath(); ctx.moveTo(38, 6); ctx.lineTo(40, 12); ctx.lineTo(46, 12); ctx.lineTo(41, 16); ctx.lineTo(43, 22); ctx.lineTo(38, 18); ctx.lineTo(33, 22); ctx.lineTo(35, 16); ctx.lineTo(30, 12); ctx.lineTo(36, 12); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawInventory(ctx, state) {
  ctx.fillStyle = '#241a12'; ctx.fillRect(0, INV_Y, W, H - INV_Y);
  ctx.fillStyle = '#3a2c1e'; ctx.fillRect(0, INV_Y, W, 3);
  text(ctx, 'PACK', 16, INV_Y + 34, 'bold 15px Georgia, serif', '#d9c48f');
  for (let i = 0; i < 6; i += 1) {
    const sx = 84 + i * 62;
    const sy = INV_Y + 6;
    const item = state.inventory[i];
    ctx.fillStyle = state.selected === item ? 'rgba(232,182,76,0.35)' : 'rgba(244,230,194,0.10)';
    rr(ctx, sx, sy, 52, 42, 6); ctx.fill();
    ctx.strokeStyle = state.selected === item ? P.gold : 'rgba(244,230,194,0.4)';
    ctx.lineWidth = state.selected === item ? 2.5 : 1.5;
    rr(ctx, sx, sy, 52, 42, 6); ctx.stroke();
    if (item) drawItemIcon(ctx, item, sx + 2, sy - 3, 48);
  }
  // selected item name / hint
  const hint = state.selected
    ? `${ITEMS[state.selected].name} — click something to use it (Esc to put away)`
    : state.inventory.length === 0
      ? 'Click the world to walk. Click glowing things to use them.'
      : 'Click an item, then click the world to use it.';
  text(ctx, hint, 480, INV_Y + 34, '15px Georgia, serif', '#d9c48f');
  // selected item follows the mouse
  if (state.selected && state.mouse) {
    drawItemIcon(ctx, state.selected, state.mouse.x - 20, state.mouse.y - 40, 40);
  }
}

function drawDialogue(ctx, state) {
  const d = state.dialogue;
  if (!d) return;
  // Compact panel, no full-width dark overlay: the old overlay ate the
  // top quarter of the scene and hid the lighthouse top and the sky.
  const x = 280, y = 10, w = 720, h = 60;
  ctx.fillStyle = 'rgba(20,16,12,0.35)';
  rr(ctx, x + 4, y + 5, w, h, 10); ctx.fill();
  ctx.fillStyle = P.parchment; rr(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = P.parchmentDark; ctx.lineWidth = 3; rr(ctx, x, y, w, h, 10); ctx.stroke();
  const speakerColor = d.speaker === 'Mara' ? '#7e281c' : d.speaker === 'Pip the Gull' ? '#2e5a7a' : '#5d4a1e';
  text(ctx, d.speaker, x + 18, y + 22, 'bold 16px Georgia, serif', speakerColor);
  ctx.font = '15px Georgia, serif';
  const lines = wrapText(ctx, d.text, w - 36);
  lines.slice(0, 2).forEach((ln, i) => text(ctx, ln, x + 18, y + 44 + i * 17, '15px Georgia, serif', P.ink));
  if (d.choices) {
    d.choices.forEach((c, i) => {
      const bx = x + 18 + i * 300, by = y + h + 6;
      ctx.font = 'bold 14px Georgia, serif';
      const tw = ctx.measureText(c.label).width;
      ctx.fillStyle = 'rgba(20,16,12,0.35)'; rr(ctx, bx + 2, by + 3, tw + 20, 24, 8); ctx.fill();
      ctx.fillStyle = '#7e281c'; rr(ctx, bx, by, tw + 20, 24, 8); ctx.fill();
      text(ctx, c.label, bx + 10, by + 17, 'bold 14px Georgia, serif', '#f4e6c2');
      // record clickable rect for input.js
      c._rect = { x: bx, y: by, w: tw + 20, h: 24 };
    });
  }
}

function drawMessage(ctx, state) {
  if (state.message && state.time < state.messageUntil) {
    ctx.font = 'italic 16px Georgia, serif';
    const tw = ctx.measureText(state.message).width;
    ctx.fillStyle = 'rgba(30,25,18,0.85)';
    rr(ctx, W / 2 - tw / 2 - 12, INV_Y - 40, tw + 24, 26, 8); ctx.fill();
    text(ctx, state.message, W / 2, INV_Y - 21, 'italic 16px Georgia, serif', '#f4e6c2', 'center');
  }
}

function drawVictory(ctx, state) {
  if (!state.won) return;
  // Compact card, high up: v2's big card covered the lit lamp, the very
  // payoff the end shot has to show. The lamp and its beam stay visible.
  ctx.fillStyle = 'rgba(20,14,6,0.18)'; ctx.fillRect(0, 0, W, H);
  const x = 390, y = 14, w = 500, h = 112;
  ctx.fillStyle = 'rgba(20,16,12,0.35)';
  rr(ctx, x + 4, y + 5, w, h, 12); ctx.fill();
  ctx.fillStyle = P.parchment; rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = P.gold; ctx.lineWidth = 4; rr(ctx, x, y, w, h, 12); ctx.stroke();
  text(ctx, 'THE LIGHT IS BACK!', 640, y + 38, 'bold 26px Georgia, serif', '#7e281c', 'center');
  text(ctx, 'The great lamp sweeps the bay again — the Gullwing sees the reef.', 640, y + 66, '15px Georgia, serif', P.ink, 'center');
  ctx.fillStyle = '#7e281c'; rr(ctx, 565, y + 76, 150, 26, 8); ctx.fill();
  text(ctx, 'Play again', 640, y + 94, 'bold 15px Georgia, serif', '#f4e6c2', 'center');
}

export function render(ctx, state) {
  ctx.clearRect(0, 0, W, H);
  if (state.scene === 'cliff') drawCliff(ctx, state);
  else drawLampRoom(ctx, state);
  drawMara(ctx, state);
  drawHotspots(ctx, state);
  drawMessage(ctx, state);
  drawInventory(ctx, state);
  drawDialogue(ctx, state);
  drawVictory(ctx, state);
}
