// storm.js — the Flare Front: a plasma storm wall sweeping the system from
// the far edge toward the Far Gate. Its position IS the gate timer: when the
// wall passes the Gate, the way home is gone. It swallows signals it passes
// and burns any hull caught inside it.

import { mulberry32 } from './rng.js';
import { sprite } from './assets.js';
import { GATE_DATA_REQUIRED } from './map.js';

// The painted plasma texture, pre-masked once with a horizontal fade
// (opaque at the wall's leading edge, dissolving into the deep band).
let stormBand = null;
function stormBandCanvas() {
  if (stormBand) return stormBand;
  const img = sprite('stormTexture');
  if (!img) return null;
  const cv = document.createElement('canvas');
  cv.width = 460;
  cv.height = 460;
  const c = cv.getContext('2d');
  c.drawImage(img, 0, 0, cv.width, cv.height);
  const fade = c.createLinearGradient(0, 0, cv.width, 0);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.35, 'rgba(0,0,0,0.85)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalCompositeOperation = 'destination-in';
  c.fillStyle = fade;
  c.fillRect(0, 0, cv.width, cv.height);
  stormBand = cv;
  return cv;
}

export const STORM = {
  baseSpeed: 16,        // world units / second, toward -x
  startSeconds: 330,    // 05:30 on the gate clock at launch — the Reach
                        // is bigger now; the clock grew with it (the run
                        // is a route, not a census: ~9-11 sites of 150)
  damagePerSec: 26,     // hull lost inside the wall
  wallDepth: 420,       // how deep the burning band runs
};

export function createStorm(gate) {
  return {
    // The wall starts one full gate-clock beyond the Gate, so the clock and
    // the wall agree exactly: wallX = gate.x + secondsLeft * speed.
    x: gate.x + STORM.startSeconds * STORM.baseSpeed,
    speed: STORM.baseSpeed,
    speedMult: 1,
    secondsLeft: STORM.startSeconds,
    rumble: 0,
    flames: null,
  };
}

export function initStormFlames(storm, seed) {
  // Seeded flame blobs that crawl along the wall face.
  const rng = mulberry32(seed);
  storm.flames = [];
  for (let i = 0; i < 90; i++) {
    storm.flames.push({
      y: (rng() - 0.5) * 9000,
      depth: rng() * STORM.wallDepth,
      size: 40 + rng() * 130,
      speed: 20 + rng() * 60,
      phase: rng() * Math.PI * 2,
      hot: rng(),
    });
  }
}

// Flame tongues that lick ahead of the wall's face into the dark: a
// static seeded table (render-only, like the flame blobs) — lengths,
// thicknesses and flicker rates fixed at load, animated by time.
const TONGUES = (() => {
  const rng = mulberry32(0x5eed ^ 0x7096);
  const out = [];
  for (let i = 0; i < 16; i++) {
    out.push({
      y: (rng() - 0.5) * 9000,
      len: 70 + rng() * 170,
      thick: 13 + rng() * 22,
      speed: 14 + rng() * 30,
      phase: rng() * Math.PI * 2,
      flick: 1.4 + rng() * 2.2,
    });
  }
  return out;
})();

export function updateStorm(storm, dt, state) {
  storm.secondsLeft = Math.max(0, storm.secondsLeft - dt);
  storm.x = state.system.gate.x + storm.secondsLeft * storm.speed * storm.speedMult;
  // The storm swallows signals it passes: they are gone for good.
  for (const s of state.system.signals) {
    if (!s.swallowed && !s.done && s.x > storm.x) {
      s.swallowed = true;
      if (s.identified) state.addLog(s.type.toUpperCase() + ' — SWALLOWED BY THE STORM', 'bad', s.type);
    }
  }
  // Hull burn inside the wall.
  const ship = state.ship;
  if (ship.x > storm.x - 30) {
    state.hull -= STORM.damagePerSec * dt;
    state.stormWarning = true;
    if (state.hull <= 0) state.hull = 0;
  } else {
    state.stormWarning = false;
  }
  // Rumble grows as the wall nears the ship.
  const dist = Math.max(0, storm.x - ship.x);
  storm.rumble = Math.max(0, 1 - dist / 2600);
  state.audio.stormLevel(storm.rumble);
}

// The front's face, in world space: how far the burning face trails behind
// storm.x at world height wy. The face is a great arc — it leads at the
// system's heart line (wy = 0) and falls back toward the poles, like the
// limb of a sun sweeping in — with a slow, flowing undulation running
// along it. A pure function of (wy, time): no randomness anywhere, so
// replays stay byte-identical. The offset is never negative and never
// zero-small: the face never crosses ahead of the wall's true x, and the
// bright rim seam is drawn exactly on this curve in both the flight view
// and the chart — the seam IS the danger line a player judges by.
export function stormFaceOffset(wy, time) {
  const q = Math.max(-1, Math.min(1, wy / 1500));
  const bow = 330 * q * q;
  const flow = Math.sin(wy * 0.0016 - time * 1.35) * 26
    + Math.sin(wy * 0.0045 + time * 2.3) * 14;
  return 46 + bow + flow;
}

export function gateTimerText(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

// The wall is drawn in screen space: a burning band from the front's
// curved face to the right edge, with crawling flame blobs and a bright
// rim seam. The face is the stormFaceOffset curve — a great arc that
// leads at the view's heart line and trails toward the poles, flowing as
// it comes. Everything (band, painted plasma, tongues, blobs, seam) is
// anchored to that one curve, and the seam sits exactly on it: the seam
// is the wall's true position, the line the player judges the danger by.
export function renderStorm(ctx, storm, view, time) {
  const toScreenX = (wx) => (wx - view.x) * view.zoom + view.w / 2;
  const wallScreenX = toScreenX(storm.x);
  // Off-screen right: a hot glow creeps in from the edge as the wall nears,
  // so the threat is felt before it is seen.
  if (wallScreenX > view.w) {
    const prox = Math.max(0, 1 - (wallScreenX - view.w) / 3200);
    if (prox > 0.02) {
      const eg = ctx.createLinearGradient(view.w, 0, view.w - 260, 0);
      eg.addColorStop(0, `rgba(255,90,20,${0.34 * prox})`);
      eg.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = eg;
      ctx.fillRect(view.w - 260, 0, 260, view.h);
    }
  }
  if (wallScreenX < -STORM.wallDepth) return;
  ctx.save();
  const right = view.w + 40;
  // The face curve, sampled down the screen: screen x of the burning
  // face at screen row sy, through the world-space arc.
  const faceXAt = (sy) => {
    const wy = view.y + (sy - view.h / 2) / view.zoom;
    return toScreenX(storm.x + stormFaceOffset(wy, time));
  };
  const facePts = [];
  for (let sy = -30; sy <= view.h + 30; sy += 22) facePts.push([faceXAt(sy), sy]);
  const traceFace = (shift) => {
    ctx.beginPath();
    facePts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x + shift, y); else ctx.lineTo(x + shift, y);
    });
  };
  const bandPath = () => {
    traceFace(0);
    ctx.lineTo(right, view.h + 30);
    ctx.lineTo(right, -30);
    ctx.closePath();
  };
  const grad = ctx.createLinearGradient(wallScreenX, 0, right, 0);
  grad.addColorStop(0, 'rgba(255,90,20,0.85)');
  grad.addColorStop(0.25, 'rgba(255,60,10,0.45)');
  grad.addColorStop(0.6, 'rgba(180,30,5,0.22)');
  grad.addColorStop(1, 'rgba(120,15,0,0.05)');
  ctx.fillStyle = grad;
  bandPath();
  ctx.fill();
  // The painted plasma wall itself, tiled down the face of the front —
  // clipped to the band, so the painting follows the arc and never pokes
  // ahead of the face where the arc trails back.
  const band = stormBandCanvas();
  if (band) {
    ctx.save();
    bandPath();
    ctx.clip();
    // A deeper, slower second pass behind the face: bigger tiles,
    // dimmer, crawling the other way — the wall gains a body, not just
    // a skin.
    ctx.save();
    ctx.globalAlpha = 0.34;
    const deepH = band.height * 1.7;
    const deepW = band.width * 1.7;
    for (let y = -deepH; y < view.h + deepH; y += deepH) {
      const yy = y + ((time * 8) % deepH);
      ctx.drawImage(band, wallScreenX + 26, yy - deepH, deepW, deepH);
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.94;
    const tileH = band.height;
    for (let y = -tileH; y < view.h + tileH; y += tileH) {
      const yy = y + ((time * 14) % tileH);
      ctx.drawImage(band, wallScreenX - 6, yy - tileH);
    }
    ctx.restore();
    ctx.restore();
    // Storm light thrown ahead of the face: nearby dark and hulls catch
    // a warm rim long before the wall arrives. The glow region hugs the
    // curve: the face traced twice, once shifted into the dark.
    const pre = ctx.createLinearGradient(wallScreenX - 170, 0, wallScreenX + 4, 0);
    pre.addColorStop(0, 'rgba(255,120,30,0)');
    pre.addColorStop(1, 'rgba(255,140,40,0.27)');
    ctx.fillStyle = pre;
    ctx.beginPath();
    facePts.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x - 170, y); else ctx.lineTo(x - 170, y);
    });
    for (let i = facePts.length - 1; i >= 0; i--) ctx.lineTo(facePts[i][0], facePts[i][1]);
    ctx.closePath();
    ctx.fill();
  }
  // Flame tongues streaming off the face: seeded ellipses of plasma
  // reaching into the dark from wherever the curve passes, flickering —
  // the edge is alive, never a straight line. They are plasma licking
  // ahead, not the wall itself; the seam below is the true edge.
  for (const t of TONGUES) {
    const ty = view.h / 2 + (((t.y + time * t.speed) % 9000) - 4500) * 0.09;
    if (ty < -60 || ty > view.h + 60) continue;
    const fl = 0.72 + 0.28 * Math.sin(time * t.flick + t.phase);
    const len = t.len * fl;
    ctx.save();
    ctx.translate(faceXAt(ty) - len * 0.32, ty);
    ctx.scale(1, t.thick / len);
    const tg = ctx.createRadialGradient(0, 0, 1, 0, 0, len);
    tg.addColorStop(0, `rgba(255,206,105,${0.34 * fl})`);
    tg.addColorStop(0.45, `rgba(255,95,25,${0.22 * fl})`);
    tg.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(0, 0, len, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // The rim seam: a hot white-orange line stroked exactly along the
  // face curve — broad and soft underneath, bright and thin on top.
  // This seam is the readable danger line; it never leaves the curve.
  for (const [width, style] of [
    [26, 'rgba(255,150,50,0.15)'],
    [11, 'rgba(255,120,30,0.35)'],
    [4, 'rgba(255,226,150,0.95)'],
  ]) {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    traceFace(0);
    ctx.stroke();
  }
  // Flame blobs crawling along the face, inside the band.
  if (storm.flames) {
    ctx.save();
    bandPath();
    ctx.clip();
    for (const f of storm.flames) {
      const fy = ((f.y + time * f.speed) % 9000) - 4500;
      const sy = view.h / 2 + fy * 0.09;
      const fx = faceXAt(sy) + f.depth * 0.55 + Math.sin(time * 1.3 + f.phase) * 18;
      const fg = ctx.createRadialGradient(fx, sy, 2, fx, sy, f.size);
      const hot = f.hot > 0.5;
      fg.addColorStop(0, hot ? 'rgba(255,210,110,0.5)' : 'rgba(255,90,25,0.4)');
      fg.addColorStop(1, 'rgba(255,60,10,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(fx, sy, f.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

// The Far Gate: the painted gate (ring, pylons, lamps and runes) when
// loaded, else the vector ring below. Sealed (not enough data) it
// burns amber; open, it burns cyan.
export function renderGate(ctx, gate, state, time) {
  const open = state.data >= GATE_DATA_REQUIRED;
  const col = open ? '#5eead4' : '#fbbf24';
  ctx.save();
  ctx.translate(gate.x, gate.y);
  // Halo.
  const halo = ctx.createRadialGradient(0, 0, 10, 0, 0, gate.radius * 1.5);
  halo.addColorStop(0, open ? 'rgba(94,234,212,0.4)' : 'rgba(251,191,36,0.28)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(-gate.radius * 1.5, -gate.radius * 1.5, gate.radius * 3, gate.radius * 3);
  const gateImg = sprite('gate');
  if (gateImg) {
    const gw = gate.radius * 2.45;
    const gh = gw * gateImg.naturalHeight / gateImg.naturalWidth;
    const pulse = 1 + Math.sin(time * 1.6) * 0.012;
    ctx.drawImage(gateImg, -gw * pulse / 2, -gh * pulse / 2, gw * pulse, gh * pulse);
    if (!open) {
      // Sealed: a warm amber wash over the vortex says "not yet".
      const wash = ctx.createRadialGradient(0, 0, 4, 0, 0, gate.radius * 0.62);
      wash.addColorStop(0, 'rgba(251,191,36,0.34)');
      wash.addColorStop(1, 'rgba(251,191,36,0)');
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.arc(0, 0, gate.radius * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = open ? '#99f6e4' : '#fde68a';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(open ? 'FAR GATE — OPEN' : 'FAR GATE — NEEDS ' + GATE_DATA_REQUIRED + ' DATA', 0, gate.radius + 34);
    ctx.restore();
    return;
  }
  // Pylons.
  ctx.fillStyle = '#3f3a4d';
  ctx.strokeStyle = 'rgba(180,200,255,0.6)';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * gate.radius * 0.72, -gate.radius * 0.9);
    ctx.lineTo(side * gate.radius * 1.05, -gate.radius * 0.55);
    ctx.lineTo(side * gate.radius * 1.05, gate.radius * 0.55);
    ctx.lineTo(side * gate.radius * 0.72, gate.radius * 0.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // The ring.
  ctx.strokeStyle = col;
  ctx.lineWidth = 10;
  ctx.shadowColor = col;
  ctx.shadowBlur = 26;
  ctx.beginPath();
  ctx.arc(0, 0, gate.radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(0, 0, gate.radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  // Rotating tick dial.
  ctx.save();
  ctx.rotate(time * 0.25);
  ctx.strokeStyle = col;
  ctx.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * gate.radius * 0.72, Math.sin(a) * gate.radius * 0.72);
    ctx.lineTo(Math.cos(a) * gate.radius * 0.8, Math.sin(a) * gate.radius * 0.8);
    ctx.stroke();
  }
  ctx.restore();
  // Inner swirl.
  const swirl = ctx.createRadialGradient(0, 0, 4, 0, 0, gate.radius * 0.5);
  swirl.addColorStop(0, 'rgba(255,255,255,0.9)');
  swirl.addColorStop(0.5, open ? 'rgba(45,212,191,0.5)' : 'rgba(251,191,36,0.35)');
  swirl.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = swirl;
  ctx.beginPath();
  ctx.arc(0, 0, gate.radius * 0.5, 0, Math.PI * 2);
  ctx.fill();
  // Label.
  ctx.fillStyle = open ? '#99f6e4' : '#fde68a';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(open ? 'FAR GATE — OPEN' : 'FAR GATE — NEEDS ' + GATE_DATA_REQUIRED + ' DATA', 0, gate.radius + 34);
  ctx.restore();
}
