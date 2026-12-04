// map.js — procedural generation of one Farlight Reach system per run,
// plus the painterly planet/star sprites: vector silhouette first, then
// directional light, noise clipped to the silhouette, rim light and detail
// strokes, each pre-rendered once to an offscreen canvas.

import { mulberry32, hashSeed, range, pick, shuffle } from './rng.js';

export const WORLD_RADIUS = 4200;
export const GATE_DATA_REQUIRED = 600;

export const ZONES = [
  { name: 'INNER REACH', r0: 0, r1: 1400, color: '#34d399', rich: 1 },
  { name: 'THE DRIFT', r0: 1400, r1: 2600, color: '#38bdf8', rich: 2 },
  { name: 'FARLIGHT VERGE', r0: 2600, r1: 4200, color: '#c084fc', rich: 3 },
];

export function zoneOf(x, y) {
  const r = Math.hypot(x, y);
  for (const z of ZONES) if (r < z.r1) return z;
  return ZONES[ZONES.length - 1];
}

// The fixed planet palette: each world reads as a place in one frame.
export const PLANET_TYPES = {
  gas: { name: 'GAS GIANT', radius: 215, colors: ['#f7c98b', '#e08a4e', '#c96a3a', '#f2e2c4', '#a34d2c'] },
  ringed: { name: 'RINGED WORLD', radius: 132, colors: ['#bcd6e8', '#8fb4cc', '#6f93ad', '#dfeef7'] },
  desert: { name: 'RED DESERT', radius: 112, colors: ['#d96a3f', '#b44a2c', '#e89a6a', '#8f3520'] },
  ice: { name: 'ICE WORLD', radius: 96, colors: ['#cfeef7', '#8fd4e8', '#5fb3d4', '#ffffff'] },
  lava: { name: 'LAVA WORLD', radius: 122, colors: ['#2b1210', '#571b12', '#ff5a1f', '#ffc23d'] },
  toxic: { name: 'TOXIC GIANT', radius: 108, colors: ['#7fae4e', '#4e7d2e', '#a8d97a', '#2f4d1c'] },
  ash: { name: 'ASH WORLD', radius: 74, colors: ['#9a938a', '#6e675f', '#c4bcb0', '#4c463f'] },
};

const ORBIT_RADII = [760, 1150, 1540, 1960, 2420, 2900, 3400];

// How many of each discovery the system holds, by zone richness.
const SIGNAL_PLAN = [
  { type: 'ice', count: 3 },
  { type: 'dataCore', count: 3 },
  { type: 'derelict', count: 2 },
  { type: 'ionLace', count: 1 },
  { type: 'longEye', count: 1 },
  { type: 'stormChart', count: 1 },
  { type: 'pod', count: 2 },
  { type: 'artifact', count: 1 },
  { type: 'mine', count: 2 },
];

export function generateSystem(seedString) {
  const rng = mulberry32(hashSeed(seedString));
  const visualRng = mulberry32(hashSeed(seedString + ':paint'));

  // --- star: amber giant low in the system, light source for every sprite.
  const star = { x: 0, y: 0, radius: 260, sprite: null };

  // --- planets: one of each type, orbit radii fixed, angles seeded.
  const typeKeys = shuffle(rng, Object.keys(PLANET_TYPES));
  const planets = typeKeys.map((key, i) => {
    const def = PLANET_TYPES[key];
    const orbit = ORBIT_RADII[i];
    const angle = rng() * Math.PI * 2;
    const x = Math.cos(angle) * orbit;
    const y = Math.sin(angle) * orbit;
    // Light falls from the star: the lit side faces the system centre.
    const lightAngle = Math.atan2(-y, -x);
    return {
      key, name: def.name, orbit, angle, x, y,
      radius: def.radius, colors: def.colors, lightAngle,
      sprite: paintPlanetSprite(key, def, lightAngle, visualRng),
    };
  });
  star.sprite = paintStarSprite(star.radius, visualRng);

  // --- Far Gate: far edge, opposite the storm's approach.
  const gateAngle = -0.42 + range(rng, -0.08, 0.08);
  const gate = {
    x: Math.cos(gateAngle) * 3950,
    y: Math.sin(gateAngle) * 3950,
    radius: 150,
    angle: gateAngle,
  };

  // --- signals: scattered by zone, kept clear of planets and each other.
  const signals = [];
  let id = 0;
  for (const plan of SIGNAL_PLAN) {
    for (let n = 0; n < plan.count; n++) {
      const pos = placeSignal(rng, planets, signals, plan.type);
      signals.push({
        id: id++, type: plan.type, x: pos.x, y: pos.y,
        zone: zoneOf(pos.x, pos.y),
        identified: false, done: false, swallowed: false,
        revealedAt: 0,
      });
    }
  }

  // --- asteroid belt: drifting rocks across the Drift zone.
  const asteroids = [];
  for (let i = 0; i < 64; i++) {
    const a = rng() * Math.PI * 2;
    const r = range(rng, 1450, 2580);
    asteroids.push({
      x: Math.cos(a) * r, y: Math.sin(a) * r,
      radius: range(rng, 8, 26),
      vx: range(rng, -6, 6), vy: range(rng, -6, 6),
      rot: rng() * Math.PI * 2, spin: range(rng, -0.3, 0.3),
      shade: range(rng, 0.5, 1),
    });
  }

  // --- starfield: three parallax layers, fixed to the system.
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 150 - layer * 35; i++) {
      stars.push({
        x: range(rng, -WORLD_RADIUS, WORLD_RADIUS),
        y: range(rng, -WORLD_RADIUS, WORLD_RADIUS),
        r: range(rng, 0.6, 1.4 + layer * 0.5),
        tw: rng() * Math.PI * 2,
        layer,
      });
    }
  }

  // --- nebulae: soft colour clouds that fill the dark between stars.
  const nebulae = [];
  const nebCols = ['45,212,191', '99,102,241', '192,132,252', '255,122,89', '56,189,248', '245,185,66'];
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2;
    const r = range(rng, 600, 3800);
    nebulae.push({
      x: Math.cos(a) * r, y: Math.sin(a) * r,
      radius: range(rng, 900, 1900),
      color: pick(rng, nebCols),
      alpha: range(rng, 0.10, 0.17),
    });
  }

  return { seedString, rng, star, planets, gate, signals, asteroids, stars, nebulae };
}

function placeSignal(rng, planets, signals, type) {
  for (let tries = 0; tries < 400; tries++) {
    // Richer finds live further out: ice and data cores skew outward too.
    const zoneRoll = rng();
    const r = zoneRoll < 0.22 ? range(rng, 520, 1350)
      : zoneRoll < 0.62 ? range(rng, 1450, 2550)
      : range(rng, 2650, 3950);
    const a = rng() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (Math.hypot(x, y) < 480) continue; // keep clear of the star
    let ok = true;
    for (const p of planets) {
      if (Math.hypot(x - p.x, y - p.y) < p.radius + 150) { ok = false; break; }
    }
    if (!ok) continue;
    for (const s of signals) {
      if (Math.hypot(x - s.x, y - s.y) < 280) { ok = false; break; }
    }
    if (!ok) continue;
    return { x, y };
  }
  return { x: range(rng, -3000, 3000), y: range(rng, -3000, 3000) };
}

// ---- painterly sprites ----------------------------------------------------

// Clip helper: run the painter with the circle as the clip region.
function withClip(ctx, r, pad, fn) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(pad + r, pad + r, r, 0, Math.PI * 2);
  ctx.clip();
  fn();
  ctx.restore();
}

function speckle(ctx, rng, cx, cy, r, count, alpha, light, dark) {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * r;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d;
    ctx.fillStyle = rng() < 0.5 ? light : dark;
    ctx.globalAlpha = alpha * (0.4 + rng() * 0.6);
    ctx.fillRect(x, y, 1 + rng() * 2, 1 + rng() * 2);
  }
  ctx.globalAlpha = 1;
}

// Directional light: bright toward the star, deep shade away from it.
function lightShade(ctx, cx, cy, r, lightAngle, strong) {
  const lx = cx + Math.cos(lightAngle) * r;
  const ly = cy + Math.sin(lightAngle) * r;
  const g = ctx.createRadialGradient(lx, ly, r * 0.1, cx, cy, r * 1.15);
  g.addColorStop(0, 'rgba(255,236,190,0.28)');
  g.addColorStop(0.45, 'rgba(255,236,190,0.05)');
  g.addColorStop(0.75, 'rgba(4,8,20,0.18)');
  g.addColorStop(1, strong ? 'rgba(2,4,12,0.72)' : 'rgba(2,4,12,0.5)');
  ctx.fillStyle = g;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

// Warm rim on the lit edge, cool rim on the dark edge.
function rimLight(ctx, cx, cy, r, lightAngle) {
  ctx.save();
  ctx.lineWidth = Math.max(2, r * 0.045);
  ctx.strokeStyle = 'rgba(255,214,140,0.85)';
  ctx.beginPath();
  ctx.arc(cx, cy, r - ctx.lineWidth / 2, lightAngle - 1.1, lightAngle + 1.1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,200,255,0.28)';
  ctx.lineWidth = Math.max(1.5, r * 0.03);
  ctx.beginPath();
  ctx.arc(cx, cy, r - ctx.lineWidth / 2, lightAngle + Math.PI - 0.9, lightAngle + Math.PI + 0.9);
  ctx.stroke();
  ctx.restore();
}

function paintPlanetSprite(key, def, lightAngle, rng) {
  const r = def.radius;
  const pad = Math.ceil(r * 0.35) + 8;
  const size = (r + pad) * 2;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  const cx = pad + r;
  const cy = pad + r;
  const c = def.colors;

  if (key === 'ringed') {
    // Back half of the ring, behind the sphere.
    drawRing(ctx, cx, cy, r, rng, true);
  }

  withClip(ctx, r, pad, () => {
    if (key === 'gas') {
      // Horizontal bands with wavy edges.
      const bands = [c[0], c[1], c[3], c[2], c[0], c[4], c[1], c[3]];
      const bh = (r * 2) / bands.length;
      bands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        const y0 = cy - r + i * bh;
        ctx.moveTo(cx - r, y0);
        for (let x = -r; x <= r; x += 8) {
          ctx.lineTo(cx + x, y0 + Math.sin(x * 0.02 + i * 1.7) * 4);
        }
        ctx.lineTo(cx + r, y0 + bh);
        ctx.lineTo(cx - r, y0 + bh);
        ctx.closePath();
        ctx.fill();
      });
      // Great storm spot.
      ctx.fillStyle = c[4];
      ctx.beginPath();
      ctx.ellipse(cx + r * 0.3, cy + r * 0.28, r * 0.3, r * 0.16, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,180,0.5)';
      ctx.lineWidth = 3;
      ctx.stroke();
      speckle(ctx, rng, cx, cy, r, 500, 0.10, '#fff2d8', '#5a2c14');
    } else if (key === 'desert') {
      const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
      g.addColorStop(0, c[2]); g.addColorStop(0.5, c[0]); g.addColorStop(1, c[1]);
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      // Dune bands.
      ctx.strokeStyle = 'rgba(90,30,12,0.35)';
      for (let i = 0; i < 7; i++) {
        ctx.lineWidth = 3 + rng() * 6;
        ctx.beginPath();
        const y0 = cy - r + (i + 0.5) * (r * 2 / 7);
        ctx.moveTo(cx - r, y0);
        for (let x = -r; x <= r; x += 10) {
          ctx.lineTo(cx + x, y0 + Math.sin(x * 0.015 + i * 2.1) * 6);
        }
        ctx.stroke();
      }
      // Craters.
      for (let i = 0; i < 14; i++) {
        const a = rng() * Math.PI * 2;
        const d = Math.sqrt(rng()) * r * 0.8;
        ctx.fillStyle = 'rgba(60,18,8,0.35)';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 3 + rng() * 7, 0, Math.PI * 2);
        ctx.fill();
      }
      speckle(ctx, rng, cx, cy, r, 350, 0.12, '#ffd9b0', '#4a1c0c');
    } else if (key === 'ice') {
      const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
      g.addColorStop(0, c[3]); g.addColorStop(0.55, c[0]); g.addColorStop(1, c[2]);
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      // Blue pressure cracks.
      ctx.strokeStyle = 'rgba(40,110,160,0.65)';
      for (let i = 0; i < 9; i++) {
        ctx.lineWidth = 1 + rng() * 2;
        ctx.beginPath();
        let x = cx + range(rng, -r, r) * 0.7;
        let y = cy - r;
        ctx.moveTo(x, y);
        while (y < cy + r) {
          x += range(rng, -14, 14);
          y += range(rng, 12, 30);
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      speckle(ctx, rng, cx, cy, r, 220, 0.14, '#ffffff', '#3d7ea6');
    } else if (key === 'lava') {
      ctx.fillStyle = c[0];
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      // Molten plates.
      ctx.fillStyle = c[1];
      for (let i = 0; i < 12; i++) {
        const a = rng() * Math.PI * 2;
        const d = Math.sqrt(rng()) * r * 0.75;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, range(rng, 12, 34), range(rng, 8, 22), rng() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Glowing cracks.
      ctx.save();
      ctx.shadowColor = '#ff7a1f';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = '#ffc23d';
      for (let i = 0; i < 10; i++) {
        ctx.lineWidth = 1.5 + rng() * 2.5;
        ctx.beginPath();
        let x = cx + range(rng, -r, r) * 0.8;
        let y = cy + range(rng, -r, r) * 0.8;
        ctx.moveTo(x, y);
        for (let s = 0; s < 5; s++) {
          x += range(rng, -26, 26);
          y += range(rng, -26, 26);
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
      speckle(ctx, rng, cx, cy, r, 200, 0.2, '#ff8c3d', '#120605');
    } else if (key === 'toxic') {
      const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r);
      g.addColorStop(0, c[2]); g.addColorStop(0.55, c[0]); g.addColorStop(1, c[3]);
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      // Mottled poison blooms.
      for (let i = 0; i < 16; i++) {
        const a = rng() * Math.PI * 2;
        const d = Math.sqrt(rng()) * r * 0.8;
        ctx.fillStyle = rng() < 0.5 ? 'rgba(30,60,10,0.4)' : 'rgba(190,230,120,0.3)';
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, range(rng, 8, 30), range(rng, 6, 18), rng() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Swirl arcs.
      ctx.strokeStyle = 'rgba(220,250,160,0.35)';
      for (let i = 0; i < 5; i++) {
        ctx.lineWidth = 2 + rng() * 3;
        ctx.beginPath();
        ctx.arc(cx, cy, r * (0.3 + i * 0.13), rng() * 3, rng() * 3 + 2.2);
        ctx.stroke();
      }
      speckle(ctx, rng, cx, cy, r, 260, 0.12, '#d8f7a0', '#1c3308');
    } else if (key === 'ash') {
      const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      g.addColorStop(0, c[2]); g.addColorStop(0.6, c[0]); g.addColorStop(1, c[3]);
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      for (let i = 0; i < 22; i++) {
        const a = rng() * Math.PI * 2;
        const d = Math.sqrt(rng()) * r * 0.85;
        ctx.fillStyle = 'rgba(40,34,28,0.4)';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2 + rng() * 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(230,220,200,0.3)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      speckle(ctx, rng, cx, cy, r, 300, 0.12, '#e8e0d0', '#2e2822');
    } else {
      // ringed: pale banded sphere.
      const bands = [c[0], c[1], c[3], c[2], c[0]];
      const bh = (r * 2) / bands.length;
      bands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(cx - r, cy - r + i * bh, r * 2, bh + 1);
      });
      speckle(ctx, rng, cx, cy, r, 260, 0.08, '#ffffff', '#33475c');
    }
    lightShade(ctx, cx, cy, r, lightAngle, key === 'lava' ? false : true);
  });

  if (key === 'ringed') {
    // Front half of the ring, over the sphere.
    drawRing(ctx, cx, cy, r, rng, false);
  }
  rimLight(ctx, cx, cy, r, lightAngle);
  return { canvas: cv, pad };
}

function drawRing(ctx, cx, cy, r, rng, back) {
  const tilt = -0.42;
  const rx = r * 1.9;
  const ry = r * 0.42;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  const g = ctx.createLinearGradient(-rx, 0, rx, 0);
  g.addColorStop(0, 'rgba(210,225,240,0.12)');
  g.addColorStop(0.35, 'rgba(230,240,250,0.75)');
  g.addColorStop(0.6, 'rgba(160,180,200,0.55)');
  g.addColorStop(1, 'rgba(210,225,240,0.15)');
  ctx.strokeStyle = g;
  ctx.lineWidth = r * 0.30;
  ctx.beginPath();
  if (back) ctx.arc(0, 0, (rx + ry) / 2 + r * 0.08, Math.PI, Math.PI * 2);
  else ctx.arc(0, 0, (rx + ry) / 2 + r * 0.08, 0, Math.PI);
  ctx.stroke();
  // Thin bright edge line.
  ctx.strokeStyle = 'rgba(240,248,255,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (back) ctx.arc(0, 0, (rx + ry) / 2 + r * 0.24, Math.PI, Math.PI * 2);
  else ctx.arc(0, 0, (rx + ry) / 2 + r * 0.24, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}

function paintStarSprite(radius, rng) {
  const r = radius;
  const pad = r * 0.9;
  const size = (r + pad) * 2;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  const cx = pad + r;
  const cy = pad + r;
  // Corona.
  const corona = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r * 1.85);
  corona.addColorStop(0, 'rgba(255,190,90,0.55)');
  corona.addColorStop(0.4, 'rgba(255,120,40,0.22)');
  corona.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = corona;
  ctx.fillRect(0, 0, size, size);
  // Body.
  const body = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r);
  body.addColorStop(0, '#fff8e0');
  body.addColorStop(0.45, '#ffd27a');
  body.addColorStop(0.8, '#ff8c2e');
  body.addColorStop(1, '#e85d10');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // Granulation: bright cells on the surface.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 260; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * r * 0.95;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,240,190,0.5)' : 'rgba(200,80,10,0.45)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 3 + rng() * 12, 0, Math.PI * 2);
    ctx.fill();
  }
  // Dark limb on the far edge.
  const limb = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
  limb.addColorStop(0, 'rgba(0,0,0,0)');
  limb.addColorStop(1, 'rgba(120,30,0,0.4)');
  ctx.fillStyle = limb;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
  return { canvas: cv, pad };
}
