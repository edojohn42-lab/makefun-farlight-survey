// surface.js — the drivable surface of a world. Landing used to be a
// panel and a held key; now setting down puts the Moth on the ground
// and her ROVER out on it: a survey ship is no vehicle for dirt, so
// the ground work is done by the treaded rover she carries — coral-
// white panels, teal canopy, her scanner ring shrunk to a hub and a
// mast — while the Moth herself waits at the touchdown beacon, the
// home the rover must drive back to. The surface starts VEILED and
// opens as she drives, and the planet's material stock — the same
// names, stocks and score a unit the chart has quoted all along
// (PLANET_MATERIALS in map.js) — lies scattered on the ground as
// nodes to drive to and take, each in the form its world makes of it.
// Lift-off is only hers back at the touchdown beacon: the way out is
// the way in, driven in reverse, while the storm keeps coming exactly
// as it does in flight.
//
// Every world drives differently because every world IS different: its
// own terrain profile, palette, sky and dressing, all derived from its
// painted family in map.js. Terrain and dressing are properties of the
// world type (seeded by its key); the node layout is seeded by the
// run's seed and the planet, so a seed replays the same ground.

import { mulberry32, hashSeed, range } from './rng.js';
import { LANDING, takeOff } from './landing.js';
import { remember } from './memory.js';

export const SURFACE = {
  extent: 2500,       // metres of ground each way from the beacon
  homeRadius: 64,     // this close to the beacon, she can lift off
  collectRadius: 52,  // this close to a node, E takes it
  accel: 300,         // rover drive push, units / s^2
  maxSpeed: 235,      // her rover's speed over the ground
};

// One entry per world type: the ground's name, its truth line (the bar
// quotes it verbatim), the palette the surface is painted in, the
// terrain's sine recipe, and the dressing family scattered over it.
// `ground` runs lit-to-dark; the locked light is warm from above, as
// everywhere in the Reach.
export const SURFACES = {
  gas: {
    name: 'CLOUD DECK', dress: 'clouds',
    truth: 'THE DECK GIVES SOFT UNDER HER KEEL — DEW SEEPS UP THROUGH THE WEAVE',
    sky: ['#160f2c', '#3d1e33', '#7a3c1e'], ridge: '#2c1830',
    ground: ['#f2c184', '#cf7a44', '#4a2412'], node: '#ffd27a',
    amp: [20, 8, 3], len: [980, 360, 130],
  },
  ringed: {
    name: 'RINGSHARD PLAINS', dress: 'shards',
    truth: 'SHARDS OF THE FALLEN RING LIE WHERE THEY STRUCK — THE GLASS SINGS UNDER HER',
    sky: ['#0a1230', '#1d3358', '#3d5a7a'], ridge: '#14263f',
    ground: ['#bcd6e8', '#6f93ad', '#22384c'], node: '#ffe9a8',
    amp: [16, 7, 3], len: [860, 320, 120],
  },
  desert: {
    name: 'DUNE SEA', dress: 'dunes',
    truth: 'THE WIND REWRITES THIS GROUND EVERY NIGHT — HER TRACKS WILL NOT OUTLAST IT',
    sky: ['#1c0f24', '#57261c', '#a35a30'], ridge: '#3c1c14',
    ground: ['#e89a6a', '#b44a2c', '#471a0d'], node: '#ffd9a0',
    amp: [30, 11, 3], len: [1150, 430, 150],
  },
  ice: {
    name: 'GLACIER SHELF', dress: 'spires',
    truth: 'OLD WATER, HOLDING — THE SHELF CREAKS UNDER HER WEIGHT',
    sky: ['#081226', '#14304e', '#2c5a74'], ridge: '#10283e',
    ground: ['#cfeef7', '#5fb3d4', '#173a4d'], node: '#a8ecff',
    amp: [18, 8, 3], len: [900, 330, 125],
  },
  lava: {
    name: 'BASALT FIELDS', dress: 'basalt',
    truth: 'THE GROUND IS NEW HERE — IT HAS NOT FINISHED COOLING',
    sky: ['#170608', '#380f0c', '#6e2410'], ridge: '#240b09',
    ground: ['#571b12', '#2b1210', '#0d0505'], node: '#ffc23d',
    amp: [14, 6, 3], len: [820, 300, 115],
  },
  toxic: {
    name: 'PEARL SWAMPS', dress: 'blooms',
    truth: 'THE AIR WOULD STING BARE SKIN — HER SEALS HOLD, THE PEARLS GROW',
    sky: ['#0c1a0c', '#1e3a16', '#3d5c22'], ridge: '#16280f',
    ground: ['#a8d97a', '#4e7d2e', '#16260c'], node: '#e8ffb0',
    amp: [13, 6, 2], len: [840, 310, 120],
  },
  ash: {
    name: 'CINDER FIELDS', dress: 'cinders',
    truth: 'EVERYTHING HERE HAS ALREADY BURNED ONCE — THE OPALS WAIT IN THE ASH',
    sky: ['#141216', '#33291f', '#5c4632'], ridge: '#241c15',
    ground: ['#c4bcb0', '#6e675f', '#241f1a'], node: '#ffd9b0',
    amp: [15, 6, 3], len: [850, 315, 120],
  },
  ocean: {
    name: 'TIDELINE FLATS', dress: 'waves',
    truth: 'THE TIDE IS OUT AND THE PEARLS LIE IN ITS WAKE — MIND THE RETURNING WATER',
    sky: ['#0a1830', '#1d4e6e', '#2e7dc4'], ridge: '#123a5c',
    ground: ['#7ad0f7', '#2e7dc4', '#0d3054'], node: '#9ae6ff',
    amp: [12, 5, 2], len: [900, 340, 120],
  },
  verdant: {
    name: 'FERN WILDERNESS', dress: 'ferns',
    truth: 'EVERYTHING HERE GROWS TOWARD HER LIGHT — THE SPORES DRIFT LIKE SLOW SNOW',
    sky: ['#0c2412', '#1d5c33', '#3f9e57'], ridge: '#123d22',
    ground: ['#8fe3a0', '#3f9e57', '#123d22'], node: '#ffe98a',
    amp: [17, 7, 3], len: [880, 330, 125],
  },
  crystal: {
    name: 'PRISM FIELDS', dress: 'crystals',
    truth: 'THE GROUND RINGS WHEN SHE DRIVES — EVERY STONE HERE IS A BELL',
    sky: ['#160b2e', '#2a1850', '#4c2a86'], ridge: '#241243',
    ground: ['#d9b8ff', '#8b5fd6', '#2a1850'], node: '#d0a8ff',
    amp: [15, 6, 3], len: [840, 310, 120],
  },
  iron: {
    name: 'SLAG WASTES', dress: 'slag',
    truth: 'THE FORGE-WORLDS COOLED WITH THEIR WEALTH STILL IN THEM — IT ONLY WANTS DIGGING',
    sky: ['#1c0f08', '#38200e', '#5e3418'], ridge: '#2a180a',
    ground: ['#e0a878', '#9e5f36', '#38200e'], node: '#ffc9a0',
    amp: [14, 6, 2], len: [860, 320, 120],
  },
  umbral: {
    name: 'THORN DARK', dress: 'thorns',
    truth: 'NO SUN REACHES THIS GROUND — THE THORNS DRINK WHAT LIGHT SHE BRINGS',
    sky: ['#08081a', '#14142a', '#23233f'], ridge: '#101024',
    ground: ['#8f8fc4', '#4c4c86', '#14142a'], node: '#b0a8ff',
    amp: [13, 5, 2], len: [870, 325, 120],
  },
};

// Terrain phases are a property of the world itself, not of the run:
// the same world has the same shape of ground in every survey — and
// with eighty worlds, each seeded by its own key, no two grounds share
// a profile. The variant a world rolled in map.js scales its relief.
const PHASES = {};
function phasesFor(planet) {
  if (PHASES[planet.key]) return PHASES[planet.key];
  const rng = mulberry32(hashSeed('terrain:' + planet.key));
  const ph = [rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2];
  PHASES[planet.key] = ph;
  return ph;
}
const VARIANT_AMP = [0.85, 1.0, 1.15];

// The ground's height (in screen px at zoom 1) at surface distance x.
export function terrainHeight(planet, x) {
  const d = SURFACES[planet.fam];
  const ph = phasesFor(planet);
  const af = VARIANT_AMP[planet.variant || 0];
  return af * (d.amp[0] * Math.sin((x / d.len[0]) * Math.PI * 2 + ph[0])
    + d.amp[1] * Math.sin((x / d.len[1]) * Math.PI * 2 + ph[1])
    + d.amp[2] * Math.sin((x / d.len[2]) * Math.PI * 2 + ph[2]));
}

function slopeAt(planet, x) {
  return (terrainHeight(planet, x + 7) - terrainHeight(planet, x - 7)) / 14;
}

// The dressing scattered over a world: positions and scales seeded by
// the world itself, cached — the same field of shards in every run.
const DRESSING = {};
function dressingFor(planet) {
  if (DRESSING[planet.key]) return DRESSING[planet.key];
  const rng = mulberry32(hashSeed('dress:' + planet.key));
  const items = [];
  let x = -SURFACE.extent + range(rng, 40, 160);
  while (x < SURFACE.extent - 40) {
    items.push({ x: Math.round(x), s: range(rng, 0.6, 1.5), v: rng() });
    x += range(rng, 130, 300);
  }
  DRESSING[planet.key] = items;
  return items;
}

// A speckle tile in the family's ground colours, painted once per
// family: the painterly noise the terrain is textured with, clipped to
// the ground's silhouette as it scrolls.
const TILES = {};
function speckleTile(fam) {
  if (TILES[fam]) return TILES[fam];
  const d = SURFACES[fam];
  const cv = document.createElement('canvas');
  cv.width = 160;
  cv.height = 160;
  const ctx = cv.getContext('2d');
  const rng = mulberry32(hashSeed('speck:' + fam));
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = rng() < 0.5 ? d.ground[0] : d.ground[2];
    ctx.globalAlpha = 0.05 + rng() * 0.13;
    ctx.fillRect(rng() * 160, rng() * 160, 1 + rng() * 2.5, 1 + rng() * 2.5);
  }
  ctx.globalAlpha = 1;
  TILES[fam] = cv;
  return cv;
}

// Fresh surface state for a touchdown: the vehicle at the beacon, the
// veil drawn in close around her, and the planet's material stock laid
// out as nodes — one node per unit of every material the world holds,
// each node carrying its own material's name, value, colour and form
// from the one catalogue in map.js. Seeded by the run seed and the
// planet, spaced so no two ever crowd one another.
export function createSurface(state, planet) {
  const rng = mulberry32(hashSeed(state.system.seedString + ':surface:' + planet.key));
  const queue = [];
  for (const m of planet.mats) for (let i = 0; i < m.stock; i++) queue.push(m);
  const nodes = [];
  let dist = 0;
  let side = rng() < 0.5 ? 1 : -1;
  for (let i = 0; i < queue.length; i++) {
    dist += i === 0 ? range(rng, 250, 330) : range(rng, 235, 330);
    if (rng() < 0.45) side = -side;
    const x = Math.max(-SURFACE.extent + 140, Math.min(SURFACE.extent - 140, side * dist));
    const m = queue[i];
    nodes.push({
      x: Math.round(x), taken: false,
      matKey: m.key, name: m.name, value: m.value, color: m.color, form: m.form,
    });
  }
  nodes.sort((a, b) => a.x - b.x);
  for (let i = 1; i < nodes.length; i++) {
    if (nodes[i].x - nodes[i - 1].x < 230) nodes[i].x = nodes[i - 1].x + 230;
  }
  return {
    x: 0, vx: 0, face: 1, camX: 0, zoom: 1,
    revL: 0, revR: 0, nodes, near: null, dust: [], dustAcc: 0,
  };
}

// A fingerprint of one world's surface scene — family recipe, terrain
// phases, dressing field and node materials — so the eighty scenes can
// be proven distinct, world by world.
export function surfaceSignature(state, planet) {
  const ph = phasesFor(planet);
  const dress = dressingFor(planet);
  const sf = createSurface(state, planet);
  return [
    planet.fam, SURFACES[planet.fam].name, planet.variant || 0,
    ph.map((v) => v.toFixed(3)).join(','),
    dress.slice(0, 5).map((d) => d.x + ':' + d.s.toFixed(2)).join(','),
    sf.nodes.map((n) => n.matKey).join('+'),
  ].join('|');
}

// Take one node into the hold: that material's stock, the cargo and
// the score move by exactly the numbers the catalogue quotes.
function collectNode(state, node) {
  const landed = state.landed;
  const p = landed.planet;
  node.taken = true;
  const entry = p.mats.find((m) => m.key === node.matKey);
  if (entry && entry.left > 0) entry.left -= 1;
  p.matLeft -= 1;
  landed.dug += 1;
  landed.haulValue = (landed.haulValue || 0) + node.value;
  landed.haul = landed.haul || [];
  landed.haul.push(node.color);
  state.cargoUnits += 1;
  state.cargoValue += node.value;
  state.audio.discovery('cargo');
  if (p.matLeft <= 0) remember(state, 'STRIPPED — ' + p.name);
}

// One frame on the surface: drive with A/D, gather at a node with E,
// lift off with W — but only back at the beacon, and only with the
// fuel the table states. Driving costs time, not fuel; the storm
// charging for that time is main.js's business, as it is in flight.
export function updateSurface(state, dt) {
  const landed = state.landed;
  if (!landed || !landed.surface) return;
  const sf = landed.surface;
  const p = landed.planet;

  let drive = 0;
  if (state.input.left) drive -= 1;
  if (state.input.right) drive += 1;
  if (drive !== 0) {
    sf.vx += drive * SURFACE.accel * dt;
    sf.face = drive;
  } else {
    sf.vx -= sf.vx * Math.min(1, dt * 2.4);
    if (Math.abs(sf.vx) < 1) sf.vx = 0;
  }
  sf.vx = Math.max(-SURFACE.maxSpeed, Math.min(SURFACE.maxSpeed, sf.vx));
  sf.x += sf.vx * dt;
  if (sf.x > SURFACE.extent) { sf.x = SURFACE.extent; sf.vx = 0; }
  if (sf.x < -SURFACE.extent) { sf.x = -SURFACE.extent; sf.vx = 0; }
  if (sf.x < sf.revL) sf.revL = sf.x;
  if (sf.x > sf.revR) sf.revR = sf.x;
  sf.camX += (sf.x - sf.camX) * Math.min(1, dt * 3.5);

  // Dust off the ground where she runs fast.
  if (Math.abs(sf.vx) > 55) {
    sf.dustAcc += dt * Math.abs(sf.vx) * 0.055;
    while (sf.dustAcc >= 1 && sf.dust.length < 70) {
      sf.dustAcc -= 1;
      sf.dust.push({
        x: sf.x - sf.face * (26 + state.visualRng() * 14),
        h: state.visualRng() * 5,
        vx: -sf.vx * 0.25 + (state.visualRng() - 0.5) * 22,
        vy: 12 + state.visualRng() * 26,
        life: 0.7 + state.visualRng() * 0.6,
        size: 2.5 + state.visualRng() * 4,
      });
    }
  }
  for (const d of sf.dust) {
    d.x += d.vx * dt;
    d.h += d.vy * dt;
    d.life -= dt;
  }
  sf.dust = sf.dust.filter((d) => d.life > 0);

  // The nearest untaken node in reach of her keel.
  sf.near = null;
  for (const n of sf.nodes) {
    if (!n.taken && Math.abs(n.x - sf.x) <= SURFACE.collectRadius) { sf.near = n; break; }
  }
  if (state.input.interact && sf.near) collectNode(state, sf.near);

  const home = Math.abs(sf.x) <= SURFACE.homeRadius;
  if (state.input.thrust && home && state.fuel >= LANDING.takeoffFuel) {
    takeOff(state);
    return;
  }
  state.prompt = sf.near
    ? 'E — TAKE ' + sf.near.name
    : home ? 'W — LIFT OFF · ' + LANDING.takeoffFuel + ' FUEL' : null;
}

// ---- the side view ---------------------------------------------------------

export function renderSurface(ctx, state, view) {
  const W = view.w;
  const H = view.h;
  const landed = state.landed;
  const p = landed.planet;
  const sf = landed.surface;
  const def = SURFACES[p.fam];
  const Z = sf.zoom;
  const camX = sf.camX;
  const baseY = H * 0.70;
  const time = state.time;
  const sx = (x) => W / 2 + (x - camX) * Z;
  const gy = (x) => baseY - terrainHeight(p, x) * Z;
  const labelRects = [];

  // Sky: the world's own dusk, stars showing through the top of it.
  const sky = ctx.createLinearGradient(0, 0, 0, baseY + 40);
  sky.addColorStop(0, def.sky[0]);
  sky.addColorStop(0.62, def.sky[1]);
  sky.addColorStop(1, def.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  for (let i = 0; i < 110; i++) {
    const starX = ((i * 613.7 - camX * 0.10) % (W + 40) + W + 40) % (W + 40) - 20;
    const starY = (i * 271.3) % (baseY * 0.72);
    const tw = 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(time * 1.3 + i * 1.7));
    ctx.fillStyle = `rgba(226,232,240,${tw * (1 - starY / baseY)})`;
    ctx.fillRect(starX, starY, i % 5 === 0 ? 2 : 1.2, i % 5 === 0 ? 2 : 1.2);
  }
  ctx.restore();
  // The locked light: a warm sun low at the upper right.
  const sun = ctx.createRadialGradient(W * 0.84, H * 0.13, 6, W * 0.84, H * 0.13, 340);
  sun.addColorStop(0, 'rgba(255,214,150,0.5)');
  sun.addColorStop(0.35, 'rgba(255,170,90,0.16)');
  sun.addColorStop(1, 'rgba(255,150,70,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, W, H);

  drawSkyFeature(ctx, p.fam, def, W, H, baseY, camX, time);

  // Far ridge: the same ground, slower and darker, behind this one.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-24, H);
  for (let px = -24; px <= W + 24; px += 8) {
    const wx = camX * 0.45 + (px - W / 2) / Z;
    const ry = baseY + 30 - (terrainHeight(p, wx * 1.6 + 900) * 1.5 + 26) * Z;
    ctx.lineTo(px, ry);
  }
  ctx.lineTo(W + 24, H);
  ctx.closePath();
  ctx.fillStyle = def.ridge;
  ctx.fill();
  ctx.restore();

  // The ground itself: silhouette first, then its lit rim, then the
  // painterly speckle clipped inside it.
  const groundPath = new Path2D();
  groundPath.moveTo(-24, H + 4);
  for (let px = -24; px <= W + 24; px += 5) {
    const wx = camX + (px - W / 2) / Z;
    groundPath.lineTo(px, gy(wx));
  }
  groundPath.lineTo(W + 24, H + 4);
  groundPath.closePath();
  const gg = ctx.createLinearGradient(0, baseY - 70, 0, H);
  gg.addColorStop(0, def.ground[0]);
  gg.addColorStop(0.25, def.ground[1]);
  gg.addColorStop(1, def.ground[2]);
  ctx.fillStyle = gg;
  ctx.fill(groundPath);
  ctx.save();
  ctx.clip(groundPath);
  const tile = speckleTile(p.fam);
  ctx.globalAlpha = 0.20;
  const offX = -(((camX * Z) % 160) + 160) % 160;
  for (let tx = offX - 160; tx < W + 160; tx += 160) {
    for (let ty = baseY - 130; ty < H; ty += 160) ctx.drawImage(tile, tx, ty);
  }
  ctx.restore();
  // Lit rim along the crest, and a shade groove just under it.
  ctx.save();
  ctx.beginPath();
  for (let px = -24; px <= W + 24; px += 5) {
    const wx = camX + (px - W / 2) / Z;
    if (px === -24) ctx.moveTo(px, gy(wx));
    else ctx.lineTo(px, gy(wx));
  }
  ctx.strokeStyle = 'rgba(255,224,170,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  for (let px = -24; px <= W + 24; px += 5) {
    const wx = camX + (px - W / 2) / Z;
    if (px === -24) ctx.moveTo(px, gy(wx) + 7);
    else ctx.lineTo(px, gy(wx) + 7);
  }
  ctx.strokeStyle = 'rgba(2,6,14,0.30)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Dressing: the world's own scatter, standing on its ground.
  for (const item of dressingFor(p)) {
    const ix = sx(item.x);
    if (ix < -90 || ix > W + 90) continue;
    drawDressing(ctx, def.dress, item, ix, gy(item.x), Z, time);
  }

  // Material nodes: a taken node leaves its husk; a live one glows in
  // the material's colour — but only once the veil has opened over it.
  for (const n of sf.nodes) {
    const nx = sx(n.x);
    if (nx < -70 || nx > W + 70) continue;
    const ny = gy(n.x);
    if (n.taken) {
      ctx.save();
      ctx.strokeStyle = 'rgba(10,16,26,0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(nx - 9, ny);
      ctx.lineTo(nx - 3, ny - 11);
      ctx.lineTo(nx + 4, ny - 6);
      ctx.lineTo(nx + 9, ny);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(230,238,248,0.22)';
      ctx.beginPath();
      ctx.ellipse(nx, ny + 2, 13, 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      continue;
    }
    const beyond = n.x > sf.revR ? n.x - sf.revR : (n.x < sf.revL ? sf.revL - n.x : 0);
    const alpha = Math.max(0, Math.min(1, 1 - beyond / 150));
    if (alpha <= 0.02) continue;
    ctx.save();
    ctx.globalAlpha = alpha;
    const glow = ctx.createRadialGradient(nx, ny - 16, 2, nx, ny - 16, 44);
    glow.addColorStop(0, n.color + 'aa');
    glow.addColorStop(1, n.color + '00');
    ctx.fillStyle = glow;
    ctx.fillRect(nx - 44, ny - 60, 88, 88);
    // The material itself, in the form the catalogue gives it.
    const bob = drawNodeForm(ctx, n, def, nx, ny, time, n.x);
    ctx.restore();
    // Its name, when she is close enough to read the ground.
    if (Math.abs(nx - sx(sf.x)) < 430) {
      ctx.save();
      ctx.font = '700 13px system-ui, sans-serif';
      const label = n.name + ' · ' + n.value + ' SCORE';
      const lw = ctx.measureText(label).width + 22;
      const lx = Math.max(8, Math.min(W - lw - 8, nx - lw / 2));
      const ly = ny - 92 + bob;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(5,12,24,0.85)';
      ctx.strokeStyle = n.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(lx, ly, lw, 30, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fdf6e0';
      ctx.textAlign = 'center';
      ctx.fillText(label, lx + lw / 2, ly + 20);
      ctx.restore();
      labelRects.push({ title: n.name, rect: [lx, ly, lw, 30] });
    }
  }

  // The touchdown beacon: where she set down is where she leaves from.
  // The Moth herself waits here, belly to the world — the rover drove
  // out of her shadow, and home is a ship, not just a marker.
  {
    const bx = sx(0);
    if (bx > -70 && bx < W + 70) {
      const by = gy(0);
      ctx.save();
      if (state.ship.sprite) {
        ctx.fillStyle = 'rgba(2,6,14,0.4)';
        ctx.beginPath();
        ctx.ellipse(bx, by + 3, 64, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(state.ship.sprite, bx - 66, by - 56, 132, 72);
      }
      // Her beacon antenna rises off the parked hull.
      ctx.strokeStyle = 'rgba(245,185,66,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by - 38);
      ctx.lineTo(bx, by - 48);
      ctx.lineTo(bx + 9, by - 38);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx, by - 48);
      ctx.lineTo(bx, by - 54);
      ctx.stroke();
      const blink = 0.55 + 0.45 * Math.sin(time * 4);
      ctx.fillStyle = `rgba(255,214,110,${blink})`;
      ctx.beginPath();
      ctx.arc(bx, by - 58, 3.4, 0, Math.PI * 2);
      ctx.fill();
      if (Math.abs(sf.x) <= SURFACE.homeRadius) {
        ctx.strokeStyle = `rgba(245,185,66,${0.35 + 0.25 * Math.sin(time * 3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(bx, by + 3, 52, 9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.font = '700 11px system-ui, sans-serif';
      const label = 'TOUCHDOWN';
      const lw = ctx.measureText(label).width + 18;
      const lx = Math.max(8, Math.min(W - lw - 8, bx - lw / 2));
      const ly = by - 90;
      ctx.fillStyle = 'rgba(5,12,24,0.8)';
      ctx.strokeStyle = 'rgba(245,185,66,0.75)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(lx, ly, lw, 26, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.textAlign = 'center';
      ctx.fillText(label, lx + lw / 2, ly + 17);
      ctx.restore();
      labelRects.push({ title: 'TOUCHDOWN', rect: [lx, ly, lw, 26] });
    }
  }

  // Dust she has kicked up, in the ground's own dark.
  ctx.save();
  ctx.fillStyle = def.ground[2];
  for (const d of sf.dust) {
    ctx.globalAlpha = Math.max(0, d.life) * 0.4;
    ctx.beginPath();
    ctx.arc(sx(d.x), gy(d.x) - d.h, d.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // The rover, out on the ground: treaded wheels rolling with the
  // distance she has covered, the material she has gathered riding in
  // her bed, her headlight warm on the ground ahead.
  {
    const mx = sx(sf.x);
    const my = gy(sf.x);
    const tilt = Math.max(-0.30, Math.min(0.30, Math.atan(slopeAt(p, sf.x)) * 0.8));
    ctx.save();
    ctx.fillStyle = 'rgba(2,6,14,0.4)';
    ctx.beginPath();
    ctx.ellipse(mx, my + 4, 60, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(mx, my);
    ctx.rotate(tilt * sf.face);
    ctx.scale(sf.face, 1);
    drawRover(ctx, state, def, time);
    ctx.restore();
  }

  // The veil: the surface she has not driven stays shrouded — the
  // shroud is weather, not a wall (see drawVeil).
  drawVeil(ctx, sx(sf.revL), -1, W, H, Z, time, def);
  drawVeil(ctx, sx(sf.revR), 1, W, H, Z, time, def);

  // Verification hook: where every surface label landed this frame.
  window.__calloutRects = labelRects;
}

// ---- material nodes: every material in its own form ----------------
// The stock the catalogue quotes, lying on the ground in the shape the
// material takes — magma glass sweating light through its cracks, a
// glacier heart, a fallen shard of a ring, dew beaded on a deck, glass
// nodules in sand, a pearl on its stalk, an opal with an ember heart,
// a tide shell, a spore cluster, a void prism, an iron bloom ingot, an
// umbral thorn. Returns the bob offset the form rides at, so its label
// floats with it; grounded forms return 0 and only their glow breathes.
// `mat` is the node itself: { form, color } straight from the catalogue.
function drawNodeForm(ctx, mat, def, nx, ny, time, seedX) {
  const bobF = Math.sin(time * 2.2 + seedX * 0.7) * 3;
  const shard = (cx, base, h, w) => {
    ctx.beginPath();
    ctx.moveTo(cx, base - h);
    ctx.lineTo(cx + w, base - h * 0.42);
    ctx.lineTo(cx + w * 0.55, base);
    ctx.lineTo(cx - w * 0.55, base);
    ctx.lineTo(cx - w, base - h * 0.42);
    ctx.closePath();
  };
  if (mat.form === 'cluster') {
    // MAGMA GLASS / EMBER JADE — a cracked crystal cluster, hot at the core.
    const pulse = 0.7 + 0.3 * Math.sin(time * 3 + seedX);
    const g = ctx.createLinearGradient(nx - 9, ny - 36, nx + 9, ny);
    g.addColorStop(0, '#fff6d8');
    g.addColorStop(0.4, mat.color);
    g.addColorStop(1, def.ground[1]);
    ctx.fillStyle = g;
    shard(nx - 10, ny, 17, 5.5); ctx.fill();
    shard(nx + 10, ny, 13, 4.5); ctx.fill();
    shard(nx, ny, 35, 9); ctx.fill();
    ctx.fillStyle = `rgba(255,94,31,${0.5 * pulse})`;
    shard(nx, ny - 2, 22, 4.6); ctx.fill();
    ctx.strokeStyle = 'rgba(24,6,2,0.85)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(nx - 1, ny - 33);
    ctx.lineTo(nx + 2, ny - 22);
    ctx.lineTo(nx - 2, ny - 13);
    ctx.moveTo(nx + 2, ny - 22);
    ctx.lineTo(nx + 6, ny - 16);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,220,0.8)';
    shard(nx, ny, 35, 9); ctx.stroke();
    return bobF * 0.3;
  }
  if (mat.form === 'heart') {
    // GLACIER HEART / FROST OPAL — a pale heart of old ice, hovering a breath.
    const cy = ny - 19 + bobF;
    const g = ctx.createLinearGradient(nx, cy - 17, nx, cy + 15);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, mat.color);
    g.addColorStop(1, def.ground[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(nx, cy + 14);
    ctx.bezierCurveTo(nx - 17, cy - 3, nx - 12, cy - 19, nx, cy - 10);
    ctx.bezierCurveTo(nx + 12, cy - 19, nx + 17, cy - 3, nx, cy + 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,252,255,0.9)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(23,58,77,0.45)';
    ctx.beginPath();
    ctx.moveTo(nx, cy - 9);
    ctx.lineTo(nx, cy + 12);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(nx - 6, cy - 8, 3.4, 1.8, -0.5, 0, Math.PI * 2);
    ctx.fill();
    return bobF;
  }
  if (mat.form === 'shard') {
    // RINGSHARD GLASS / HALO QUARTZ — a curved shard of a fallen ring,
    // and a fallen chip of it at its foot.
    ctx.save();
    ctx.translate(nx, ny - 14 + bobF);
    ctx.rotate(-0.45 + Math.sin(time * 1.4 + seedX) * 0.05);
    const g = ctx.createLinearGradient(-20, -14, 20, 10);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, mat.color);
    g.addColorStop(1, def.ground[1]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 12, 27, -2.25, -0.85);
    ctx.arc(0, 12, 17.5, -0.85, -2.25, true);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,246,220,0.85)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = mat.color;
    ctx.beginPath();
    ctx.moveTo(nx + 8, ny);
    ctx.lineTo(nx + 12, ny - 6);
    ctx.lineTo(nx + 15, ny);
    ctx.closePath();
    ctx.fill();
    return bobF;
  }
  if (mat.form === 'drops') {
    // AMBER DEW / SOLAR HONEY / FERN AMBER — beads, glossy in the sun.
    const drop = (dx, h, w) => {
      const g = ctx.createLinearGradient(dx - w, ny - h, dx + w, ny);
      g.addColorStop(0, '#fff3c4');
      g.addColorStop(0.45, mat.color);
      g.addColorStop(1, def.ground[2]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(dx, ny - h);
      ctx.bezierCurveTo(dx + w, ny - h * 0.5, dx + w * 0.82, ny, dx, ny);
      ctx.bezierCurveTo(dx - w * 0.82, ny, dx - w, ny - h * 0.5, dx, ny - h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.ellipse(dx + w * 0.3, ny - h * 0.62, w * 0.22, h * 0.13, -0.4, 0, Math.PI * 2);
      ctx.fill();
    };
    drop(nx + 1, 25, 11);
    drop(nx - 13, 15.5, 7.6);
    drop(nx + 14, 13, 6.6);
    return 0;
  }
  if (mat.form === 'domes') {
    // DUNE GLASS / STAR SAND — glass nodules half-buried in the ground.
    const dome = (cx, r) => {
      const g = ctx.createLinearGradient(cx - r, ny - r, cx + r, ny);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, mat.color);
      g.addColorStop(1, def.ground[2]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, ny, r, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,246,220,0.7)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    };
    dome(nx + 12, 7);
    dome(nx - 1, 12.5);
    ctx.fillStyle = def.ground[1];
    ctx.beginPath();
    ctx.ellipse(nx, ny + 1.5, 17, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.ellipse(nx - 4, ny - 8, 3.2, 1.7, -0.5, 0, Math.PI * 2);
    ctx.fill();
    return 0;
  }
  if (mat.form === 'pearl') {
    // VENOM PEARL / SPORE PEARL — a pearl grown on its stalk.
    const sway = Math.sin(time * 1.6 + seedX) * 1.6;
    ctx.strokeStyle = def.ground[2];
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(nx, ny);
    ctx.quadraticCurveTo(nx + sway * 0.4 - 3, ny - 13, nx + sway, ny - 25);
    ctx.stroke();
    ctx.strokeStyle = mat.color;
    ctx.globalAlpha *= 0.8;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(nx, ny - 8);
    ctx.quadraticCurveTo(nx - 7, ny - 12, nx - 9, ny - 17);
    ctx.stroke();
    ctx.globalAlpha /= 0.8;
    const px = nx + sway;
    const py = ny - 31;
    const g = ctx.createRadialGradient(px - 3, py - 3.5, 1, px, py, 10);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, mat.color);
    g.addColorStop(1, def.ground[1]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, 8.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,255,210,0.75)';
    ctx.lineWidth = 1;
    ctx.stroke();
    return bobF * 0.5;
  }
  if (mat.form === 'shell') {
    // TIDE PEARL / CORAL GLASS — a ridged shell, pearled inside.
    ctx.save();
    ctx.translate(nx, ny - 2);
    const g = ctx.createLinearGradient(-16, -26, 16, 0);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, mat.color);
    g.addColorStop(1, def.ground[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-17, -4, -15, -24, 0, -27);
    ctx.bezierCurveTo(15, -24, 17, -4, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.1;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(i * 5.5, -14, i * 7.6, -25 + Math.abs(i) * 2.4);
      ctx.stroke();
    }
    ctx.strokeStyle = mat.color;
    ctx.beginPath();
    ctx.arc(0, -2, 4.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return 0;
  }
  if (mat.form === 'spore') {
    // SUNSPORE — glowing puffballs on short stems, breathing light.
    const pulse = 0.75 + 0.25 * Math.sin(time * 2.4 + seedX);
    const puff = (dx, h, r) => {
      ctx.strokeStyle = def.ground[2];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dx, ny);
      ctx.lineTo(dx, ny - h + r);
      ctx.stroke();
      const g = ctx.createRadialGradient(dx - r * 0.3, ny - h - r * 0.3, 1, dx, ny - h, r * 1.5);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, mat.color);
      g.addColorStop(1, def.ground[1]);
      ctx.fillStyle = g;
      ctx.globalAlpha *= pulse;
      ctx.beginPath();
      ctx.arc(dx, ny - h, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha /= pulse;
    };
    puff(nx - 10, 13, 6);
    puff(nx + 2, 21, 8.4);
    puff(nx + 12, 11, 5);
    return 0;
  }
  if (mat.form === 'prism') {
    // VOID PRISM / CHOIR QUARTZ — a tall prism, faceted, lit inside.
    const cy = ny - 20 + bobF * 0.6;
    const g = ctx.createLinearGradient(nx - 10, cy - 20, nx + 10, cy + 20);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, mat.color);
    g.addColorStop(1, def.ground[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(nx, cy - 21);
    ctx.lineTo(nx + 10, cy - 6);
    ctx.lineTo(nx + 7, cy + 19);
    ctx.lineTo(nx - 7, cy + 19);
    ctx.lineTo(nx - 10, cy - 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(20,10,40,0.4)';
    ctx.beginPath();
    ctx.moveTo(nx, cy - 21);
    ctx.lineTo(nx, cy + 19);
    ctx.moveTo(nx - 10, cy - 6);
    ctx.lineTo(nx + 10, cy - 6);
    ctx.stroke();
    ctx.fillStyle = mat.color;
    ctx.beginPath();
    ctx.moveTo(nx + 13, ny);
    ctx.lineTo(nx + 16, ny - 7);
    ctx.lineTo(nx + 18, ny);
    ctx.closePath();
    ctx.fill();
    return bobF * 0.6;
  }
  if (mat.form === 'ingot') {
    // IRON BLOOM — cast bars, stacked where the forge-world left them.
    const bar = (cx, base, w, h) => {
      const g = ctx.createLinearGradient(cx - w / 2, base - h, cx + w / 2, base);
      g.addColorStop(0, '#fff0dc');
      g.addColorStop(0.45, mat.color);
      g.addColorStop(1, def.ground[2]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, base);
      ctx.lineTo(cx - w / 2 + 4, base - h);
      ctx.lineTo(cx + w / 2 - 4, base - h);
      ctx.lineTo(cx + w / 2, base);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,220,0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
    };
    bar(nx, ny, 30, 9);
    bar(nx + 1, ny - 9, 24, 8);
    return 0;
  }
  if (mat.form === 'thorn') {
    // UMBRAL THORN — dark curved thorns, tipped with cold light.
    const thorn = (dx, h, lean) => {
      ctx.strokeStyle = def.ground[2];
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(dx, ny);
      ctx.quadraticCurveTo(dx + lean * 0.3, ny - h * 0.6, dx + lean, ny - h);
      ctx.stroke();
      ctx.fillStyle = mat.color;
      ctx.beginPath();
      ctx.arc(dx + lean, ny - h, 2.4, 0, Math.PI * 2);
      ctx.fill();
    };
    thorn(nx - 11, 17, -5);
    thorn(nx, 26, 2);
    thorn(nx + 11, 15, 6);
    return 0;
  }
  // opal — CINDER OPAL / GRAVE GLASS: dark stones with ember hearts.
  const pulse = 0.65 + 0.35 * Math.sin(time * 2.6 + seedX);
  const cab = (cx, cy, rx, ry, rot) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const g = ctx.createLinearGradient(-rx, -ry, rx, ry);
    g.addColorStop(0, '#5a5049');
    g.addColorStop(0.55, '#2b2320');
    g.addColorStop(1, '#120d0b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    const heart = ctx.createRadialGradient(0, 0, 0.5, 0, 0, rx * 0.7);
    heart.addColorStop(0, `rgba(255,185,80,${0.95 * pulse})`);
    heart.addColorStop(0.55, `rgba(255,94,31,${0.55 * pulse})`);
    heart.addColorStop(1, 'rgba(255,94,31,0)');
    ctx.fillStyle = heart;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mat.color + '73';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx - 1, ry - 1, 0, Math.PI * 0.9, Math.PI * 1.5);
    ctx.stroke();
    ctx.restore();
  };
  cab(nx - 7, ny - 6, 11.5, 8.2, -0.18);
  cab(nx + 9, ny - 4.5, 8.5, 6, 0.22);
  return 0;
}

// ---- the rover ------------------------------------------------------
// Painted once, like the Moth, in the family's own colours: warm-white
// panels over a coral hull, teal glass, her scanner ring shrunk to a
// masthead — and to the mid wheel's hub, where it turns with the
// ground. Canvas origin: the ground-contact centre sits at (88, 100);
// the wheels, the bed's contents and the near rail are drawn live.
let ROVER_BODY = null;
function paintRoverBody() {
  if (ROVER_BODY) return ROVER_BODY;
  const cv = document.createElement('canvas');
  cv.width = 176;
  cv.height = 118;
  const ctx = cv.getContext('2d');
  const rng = mulberry32(hashSeed('rover-body'));
  ctx.translate(88, 100);

  // Cargo bed at the stern: dark floor, the far rail and its posts
  // (the near rail is drawn live, over whatever she has gathered).
  ctx.fillStyle = '#33241a';
  ctx.fillRect(-59, -48, 36, 5);
  ctx.fillStyle = '#241a16';
  ctx.fillRect(-60, -62, 3.4, 16);
  ctx.fillRect(-26, -62, 3.4, 16);
  ctx.fillRect(-60, -63.5, 37, 3);
  ctx.fillStyle = '#f5b942';
  ctx.fillRect(-60, -65.2, 3.4, 2.2);
  ctx.fillRect(-26, -65.2, 3.4, 2.2);

  // Hull silhouette: long deck, sloped nose, coral under the light.
  const hull = new Path2D();
  hull.moveTo(-62, -18);
  hull.lineTo(-62, -50);
  hull.quadraticCurveTo(-62, -55, -56, -55);
  hull.lineTo(2, -58);
  hull.quadraticCurveTo(30, -59, 44, -48);
  hull.lineTo(56, -34);
  hull.quadraticCurveTo(60, -29, 56, -23);
  hull.lineTo(50, -18);
  hull.closePath();
  const body = ctx.createLinearGradient(0, -59, 0, -16);
  body.addColorStop(0, '#ffb08a');
  body.addColorStop(0.4, '#ff7a59');
  body.addColorStop(0.75, '#e8543a');
  body.addColorStop(1, '#8f2a1c');
  ctx.fillStyle = body;
  ctx.fill(hull);
  ctx.save();
  ctx.clip(hull);
  const shade = ctx.createLinearGradient(0, -34, 0, -16);
  shade.addColorStop(0, 'rgba(60,10,5,0)');
  shade.addColorStop(1, 'rgba(60,10,5,0.5)');
  ctx.fillStyle = shade;
  ctx.fillRect(-64, -60, 126, 46);
  // Warm-white side panel, coral pinstripe, her name in small caps.
  ctx.fillStyle = '#f7ead9';
  ctx.beginPath();
  ctx.roundRect(-52, -46, 44, 17, 3);
  ctx.fill();
  ctx.fillStyle = '#ff7a59';
  ctx.fillRect(-52, -33.5, 44, 2.6);
  ctx.fillStyle = 'rgba(120,30,15,0.6)';
  ctx.font = '800 6px system-ui, sans-serif';
  ctx.fillText('SURVEY ROVER', -50, -37);
  // Panel seams and speckle wear (seeded: the painting never changes).
  ctx.strokeStyle = 'rgba(120,30,15,0.45)';
  ctx.lineWidth = 1;
  for (const x of [-20, -2, 22]) {
    ctx.beginPath();
    ctx.moveTo(x, -52);
    ctx.lineTo(x + 2, -22);
    ctx.stroke();
  }
  for (let i = 0; i < 46; i++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,240,210,0.22)' : 'rgba(80,15,5,0.26)';
    ctx.fillRect(-60 + rng() * 112, -54 + rng() * 34, 1.5, 1.5);
  }
  ctx.restore();
  // Rim light on the hull's edge (v4): a soft warm halo pass under the
  // bright core stroke, and a specular streak along the deck where the
  // locked light rakes her.
  ctx.strokeStyle = 'rgba(255,190,110,0.28)';
  ctx.lineWidth = 3.6;
  ctx.stroke(hull);
  ctx.strokeStyle = 'rgba(255,226,180,0.85)';
  ctx.lineWidth = 1.4;
  ctx.stroke(hull);
  const deck = ctx.createLinearGradient(-56, 0, 46, 0);
  deck.addColorStop(0, 'rgba(255,240,205,0)');
  deck.addColorStop(0.55, 'rgba(255,240,205,0.55)');
  deck.addColorStop(1, 'rgba(255,240,205,0)');
  ctx.strokeStyle = deck;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-54, -54.4);
  ctx.quadraticCurveTo(0, -58.6, 43, -48.6);
  ctx.stroke();

  // Sensor mast, rising behind the cabin: dark strut, a brace, her
  // scanner ring shrunk to its head, a small dish beside it.
  ctx.fillStyle = '#232830';
  ctx.fillRect(-18, -86, 4.5, 34);
  ctx.strokeStyle = '#3a4150';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-16, -66);
  ctx.lineTo(-26, -55);
  ctx.stroke();
  const ringG = ctx.createLinearGradient(-24, -90, -8, -78);
  ringG.addColorStop(0, '#ffe9a8');
  ringG.addColorStop(0.5, '#f5b942');
  ringG.addColorStop(1, '#9a6a14');
  ctx.strokeStyle = ringG;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(-16, -83, 7.5, 3.4, -0.25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#dfe9f2';
  ctx.beginPath();
  ctx.arc(-5, -86, 4.6, -0.4, Math.PI * 1.15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5b942';
  ctx.beginPath();
  ctx.arc(-16, -83, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Teal glass canopy over the bow.
  const glass = new Path2D();
  glass.moveTo(6, -52);
  glass.quadraticCurveTo(10, -68, 26, -68);
  glass.quadraticCurveTo(42, -68, 46, -52);
  glass.closePath();
  const gg = ctx.createLinearGradient(8, -68, 40, -50);
  gg.addColorStop(0, '#bff5ec');
  gg.addColorStop(0.45, '#2dd4bf');
  gg.addColorStop(1, '#0e7490');
  ctx.fillStyle = gg;
  ctx.fill(glass);
  ctx.strokeStyle = 'rgba(220,255,245,0.8)';
  ctx.lineWidth = 1.1;
  ctx.stroke(glass);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(28, -62, 7, 2, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Chassis skirt with its gold trim, and the dark wells the wheels
  // turn in; mint running lights along the skirt.
  ctx.fillStyle = '#241a16';
  ctx.fillRect(-58, -20, 110, 6);
  ctx.fillStyle = '#f5b942';
  ctx.fillRect(-58, -20.8, 110, 1.6);
  ctx.fillStyle = '#120c0a';
  for (const wx of [-40, 0, 40]) {
    ctx.beginPath();
    ctx.arc(wx, -13, 17.5, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#a7f3d0';
  ctx.beginPath();
  ctx.arc(-6, -17, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(3, -17, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Headlight at the nose: dark housing, amber eye.
  ctx.fillStyle = '#3a1c10';
  ctx.beginPath();
  ctx.arc(55, -36, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffc23d';
  ctx.beginPath();
  ctx.arc(55.8, -36, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ROVER_BODY = cv;
  return cv;
}

// One treaded wheel: tyre, tread blocks and spokes turning with the
// roll angle; the mid wheel wears the gold scanner ring for a hub.
function drawWheel(ctx, x, y, r, angle, goldHub) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#191411';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b211b';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.rotate(angle);
  ctx.fillStyle = '#453829';
  for (let i = 0; i < 9; i++) {
    ctx.save();
    ctx.rotate((i / 9) * Math.PI * 2);
    ctx.fillRect(-2.6, -r + 0.5, 5.2, 5);
    ctx.restore();
  }
  ctx.strokeStyle = '#6e6156';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72);
    ctx.stroke();
  }
  ctx.restore();
  if (goldHub) {
    const hg = ctx.createLinearGradient(-5, -5, 5, 5);
    hg.addColorStop(0, '#ffe9a8');
    hg.addColorStop(0.5, '#f5b942');
    hg.addColorStop(1, '#9a6a14');
    ctx.strokeStyle = hg;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 5.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#8a7f72';
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2b211b';
    ctx.beginPath();
    ctx.arc(0, 0, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // The locked light catching the tyre's shoulder.
  ctx.strokeStyle = 'rgba(255,220,170,0.30)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, r - 1, -0.9, 0.15);
  ctx.stroke();
  ctx.restore();
}

// The rover in the surface frame, local space: facing +x, ground at
// y=0, the caller having placed, tilted and mirrored her.
function drawRover(ctx, state, def, time) {
  const sf = state.landed.surface;
  // Headlight: a warm beam and pool thrown ahead on the ground.
  const beam = ctx.createLinearGradient(52, -34, 118, -20);
  beam.addColorStop(0, 'rgba(255,200,110,0.20)');
  beam.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(54, -39);
  ctx.lineTo(118, -26);
  ctx.lineTo(118, -6);
  ctx.lineTo(54, -31);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,190,100,0.10)';
  ctx.beginPath();
  ctx.ellipse(88, -2, 32, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wheels first: the body sits over their tops. They roll with the
  // ground she has covered — the angle is distance over radius, a
  // pure function of where she stands, mirrored with her facing.
  const roll = sf.face * (sf.x / 14);
  drawWheel(ctx, 40, -14, 14, roll, false);
  drawWheel(ctx, 0, -14, 14, roll, true);
  drawWheel(ctx, -40, -14, 14, roll, false);

  // The painted body, breathing a little on her suspension at speed.
  const bobY = Math.abs(sf.vx) > 12 ? Math.sin(time * 30) * 0.7 : 0;
  ctx.drawImage(paintRoverBody(), -88, -100 + bobY);

  // What she has gathered rides in the bed: one crystal per unit in
  // the hold, in the colour of the material it actually is.
  const haul = state.landed.haul || [];
  const dug = Math.min(haul.length, 8);
  for (let i = 0; i < dug; i++) {
    const row = i >= 4 ? 1 : 0;
    const cx = -53 + (i % 4) * 8.4 + row * 4;
    const base = -48 + bobY;
    const h = row ? 8 : 10.5;
    const g = ctx.createLinearGradient(cx - 3, base - h, cx + 3, base);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, haul[i] || def.node);
    g.addColorStop(1, def.ground[2]);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, base - h);
    ctx.lineTo(cx + 3.4, base - h * 0.4);
    ctx.lineTo(cx + 2, base);
    ctx.lineTo(cx - 2, base);
    ctx.lineTo(cx - 3.4, base - h * 0.4);
    ctx.closePath();
    ctx.fill();
  }
  // The bed's near rail, over the load.
  ctx.strokeStyle = '#241a16';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-58, -46 + bobY);
  ctx.lineTo(-58, -60 + bobY);
  ctx.lineTo(-25, -60 + bobY);
  ctx.lineTo(-25, -46 + bobY);
  ctx.stroke();
  ctx.fillStyle = '#f5b942';
  ctx.beginPath();
  ctx.arc(-58, -61 + bobY, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-25, -61 + bobY, 1.9, 0, Math.PI * 2);
  ctx.fill();

  // The masthead ring's glint, sweeping as her scanner turns.
  const ga = time * 1.7;
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(-16 + Math.cos(ga) * 7.5, -83 + bobY + Math.sin(ga) * 3.4, 1.7, 0, Math.PI * 2);
  ctx.fill();
}

// The veil's boundary, as an offset from the reveal edge at screen
// height y: a slow sum of sines — mist breathing, never a ruler line.
// A pure function of (y, time, dir): no randomness, so replays and
// captures stay deterministic. Amplitude ≈ ±39 px before zoom.
function veilWobble(y, time, dir) {
  return Math.sin(y * 0.011 + time * 0.33 + dir * 1.7) * 13
    + Math.sin(y * 0.0047 - time * 0.21 + dir * 0.6) * 21
    + Math.sin(y * 0.023 + time * 0.52) * 5;
}

function drawVeil(ctx, edgeX, dir, W, H, Z, time, def) {
  const amp = 42 * Z;
  if ((dir > 0 && edgeX - amp > W) || (dir < 0 && edgeX + amp < 0)) return;
  const xEdge = dir > 0 ? W + 6 : -6;
  const bx = (y) => edgeX + dir * veilWobble(y, time, dir) * Z;
  // The whole undriven side stays under the shroud (the old veil was
  // a 214 px band that stopped dead mid-frame — a flat black slab
  // with a hard cut, its gold edge a ruler-straight line). The deep
  // field is a plain rect at full depth — the cheapest fill there
  // is — and all the craft lives in the 300 px boundary zone, where
  // the dark deepens gradually and never reaches void: at its deepest
  // the world beneath still whispers through, the ground's silhouette
  // and the sky's own forms dimmed to a breath. (An earlier cut of
  // this veil graded the whole shroud with billows throughout and
  // cost ~15 ms a frame on a weak machine; the storm-clock playtest
  // caught it. The craft stays, the fill bill goes.)
  const deepX = edgeX + dir * 300 * Z;
  ctx.fillStyle = 'rgba(3,6,14,0.92)';
  const rw = Math.abs(xEdge - deepX);
  if (rw > 0) ctx.fillRect(Math.min(deepX, xEdge), 0, rw, H);
  const region = new Path2D();
  region.moveTo(bx(-10), -10);
  for (let y = 4; y <= H + 10; y += 14) region.lineTo(bx(y), y);
  region.lineTo(deepX, H + 10);
  region.lineTo(deepX, -10);
  region.closePath();
  const g = ctx.createLinearGradient(edgeX, 0, deepX, 0);
  g.addColorStop(0, 'rgba(3,6,14,0.50)');
  g.addColorStop(0.45, 'rgba(3,6,14,0.76)');
  g.addColorStop(1, 'rgba(3,6,14,0.92)');
  ctx.fillStyle = g;
  ctx.fill(region);
  ctx.save();
  ctx.clip(region);
  // Soft billows inside the boundary zone, at deterministic anchors,
  // drifting slowly — the dark has weather in it, not just depth.
  for (let i = 0; i < 4; i++) {
    const hx = edgeX + dir * (50 + ((i * 347.3) % 240)) * Z + Math.sin(time * 0.11 + i * 2.3) * 12;
    const hy = ((i * 289.7) % (H * 0.9)) + Math.cos(time * 0.09 + i * 1.4) * 10;
    const hr = (120 + (i % 3) * 70) * Z;
    const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
    hg.addColorStop(0, 'rgba(38,52,84,0.10)');
    hg.addColorStop(1, 'rgba(38,52,84,0)');
    ctx.fillStyle = hg;
    ctx.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
  }
  ctx.restore();
  // Motes adrift across the whole shroud — ash, spores, embers, dust
  // of the world's own colour among pale star-motes. Modular hashes
  // place them (the starfield's own trick), time drifts them; no
  // randomness. They are placed by construction inside the shroud,
  // so they need no clip.
  for (let i = 0; i < 54; i++) {
    const h1 = ((i * 613.7 + (dir > 0 ? 131.3 : 717.7)) % 401) / 401;
    const h2 = ((i * 271.3 + (dir > 0 ? 57.9 : 313.1)) % 389) / 389;
    const mx = edgeX + dir * (16 + h1 * (Math.abs(xEdge - edgeX) + 60))
      + Math.sin(time * (0.14 + h2 * 0.2) + i * 1.93) * 9;
    const my = h2 * H + Math.sin(time * 0.1 + i * 2.7) * 7;
    ctx.fillStyle = i % 3 === 0 ? def.node : 'rgb(208,220,240)';
    ctx.globalAlpha = 0.05 + h1 * 0.08;
    ctx.beginPath();
    ctx.arc(mx, my, 1 + (i % 4) * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Mist breathing along the boundary itself, and the gold shimmer
  // riding the curve — her light catching the shroud's edge, soft,
  // following the same undulation. Never a straight line again.
  const edge = new Path2D();
  edge.moveTo(bx(-10), -10);
  for (let y = 4; y <= H + 10; y += 14) edge.lineTo(bx(y), y);
  ctx.strokeStyle = 'rgba(165,185,220,0.05)';
  ctx.lineWidth = 34 * Z;
  ctx.stroke(edge);
  ctx.strokeStyle = 'rgba(245,185,66,0.12)';
  ctx.lineWidth = 1.6;
  ctx.stroke(edge);
}

// What hangs in each world's sky: the ringed world wears its ring, the
// gas giant its banded weather, the lava world its rising embers...
function drawSkyFeature(ctx, key, def, W, H, baseY, camX, time) {
  ctx.save();
  if (key === 'ringed') {
    ctx.translate(W * 0.46, H * 0.30);
    ctx.rotate(-0.30);
    const g = ctx.createLinearGradient(-W * 0.62, 0, W * 0.62, 0);
    g.addColorStop(0, 'rgba(210,225,240,0)');
    g.addColorStop(0.3, 'rgba(230,240,250,0.34)');
    g.addColorStop(0.55, 'rgba(170,190,210,0.20)');
    g.addColorStop(1, 'rgba(210,225,240,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 64;
    ctx.beginPath();
    ctx.ellipse(0, 0, W * 0.62, W * 0.13, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245,248,255,0.4)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, W * 0.62, W * 0.13, 0, 0.15, Math.PI - 0.4);
    ctx.stroke();
  } else if (key === 'gas') {
    for (let i = 0; i < 4; i++) {
      const by = baseY * (0.24 + i * 0.17);
      ctx.fillStyle = `rgba(247,201,139,${0.05 + (i % 2) * 0.03})`;
      ctx.beginPath();
      ctx.moveTo(0, by);
      for (let px = 0; px <= W; px += 16) {
        ctx.lineTo(px, by + Math.sin(px * 0.008 + i * 1.9 + camX * 0.01) * 9);
      }
      ctx.lineTo(W, by + 26);
      ctx.lineTo(0, by + 26);
      ctx.closePath();
      ctx.fill();
    }
    // Weather banks adrift between the bands: soft lit cloud masses
    // sliding on their own parallax, so the deck's sky has depth the
    // flat bands alone do not give it.
    for (let i = 0; i < 3; i++) {
      const bx = (((i * 0.41 + 0.13) * (W + 340) + Math.sin(time * 0.05 + i * 2.1) * 34 - camX * (0.03 + i * 0.012)) % (W + 340) + W + 340) % (W + 340) - 170;
      const by = baseY * (0.20 + i * 0.19);
      ctx.fillStyle = `rgba(255,228,185,${0.055 + (i % 2) * 0.02})`;
      ctx.beginPath();
      ctx.ellipse(bx, by, 165, 15 + i * 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(122,60,30,0.10)';
      ctx.beginPath();
      ctx.ellipse(bx + 12, by + 11, 140, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (key === 'ice') {
    for (let i = 0; i < 2; i++) {
      ctx.strokeStyle = i === 0 ? 'rgba(94,234,212,0.20)' : 'rgba(120,200,255,0.14)';
      ctx.lineWidth = 15 - i * 5;
      ctx.beginPath();
      for (let px = 0; px <= W; px += 14) {
        const y = H * (0.13 + i * 0.09) + Math.sin(px * 0.006 + time * 0.24 + i * 2.2) * 17;
        if (px === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.stroke();
    }
  } else if (key === 'lava') {
    const glow = ctx.createRadialGradient(W * 0.3, baseY, 10, W * 0.3, baseY, 420);
    glow.addColorStop(0, 'rgba(255,110,30,0.30)');
    glow.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      const ex = ((i * 389.3 - camX * 0.2) % (W + 30) + W + 30) % (W + 30) - 15;
      const ey = baseY - ((time * (14 + (i % 5) * 6) + i * 97) % (baseY * 0.9));
      ctx.fillStyle = `rgba(255,${140 + (i % 4) * 25},60,${0.25 + (i % 3) * 0.16})`;
      ctx.fillRect(ex, ey, 2, 2);
    }
  } else if (key === 'toxic') {
    // Layered mist banks at four depths, each drifting on its own
    // parallax and breath — a swamp sky with weather in it, not a
    // tint — over the low ground mist, with spores rising through it.
    for (let i = 0; i < 4; i++) {
      const my = baseY * (0.26 + i * 0.155);
      const drift = Math.sin(time * (0.05 + i * 0.017) + i * 1.7) * 26 - camX * (0.02 + i * 0.014);
      ctx.fillStyle = `rgba(190,230,160,${0.045 + i * 0.014})`;
      for (let b = 0; b < 3; b++) {
        const bx = (((b * 0.41 + i * 0.23) * (W + 240) + drift) % (W + 240) + W + 240) % (W + 240) - 120;
        ctx.beginPath();
        ctx.ellipse(bx, my + Math.sin(time * 0.11 + b * 2.4 + i) * 4, W * 0.30, 12 + i * 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = `rgba(168,217,122,${0.05 + i * 0.02})`;
      ctx.beginPath();
      ctx.ellipse(W * (0.25 + i * 0.26), baseY - 16 - i * 9, W * 0.30, 15, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 18; i++) {
      const ex = ((i * 347.3 - camX * 0.15) % (W + 30) + W + 30) % (W + 30) - 15;
      const ey = baseY - ((time * (6 + (i % 4) * 3) + i * 83) % (baseY * 0.75));
      ctx.fillStyle = `rgba(232,255,176,${0.16 + (i % 3) * 0.08})`;
      ctx.fillRect(ex, ey, 1.8, 1.8);
    }
  } else if (key === 'ash') {
    // The sun is still up there — smothered: an ember disc behind the
    // murk at the locked light's place, cut by a bank of ash cloud,
    // and the fall itself at two depths.
    const sg = ctx.createRadialGradient(W * 0.84, H * 0.13, 4, W * 0.84, H * 0.13, 200);
    sg.addColorStop(0, 'rgba(255,130,60,0.26)');
    sg.addColorStop(0.3, 'rgba(205,84,40,0.12)');
    sg.addColorStop(1, 'rgba(120,50,30,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,150,80,0.20)';
    ctx.beginPath();
    ctx.arc(W * 0.84, H * 0.13, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(12,9,9,0.38)';
    ctx.beginPath();
    ctx.ellipse(W * 0.84, H * 0.13 + 16, 150, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 34; i++) {
      const ex = ((i * 293.7 - camX * 0.3 + time * (7 + (i % 4) * 3)) % (W + 30) + W + 30) % (W + 30) - 15;
      const ey = (i * 157.9 + time * (10 + (i % 5) * 4)) % (H * 0.8);
      ctx.fillStyle = 'rgba(196,188,176,0.35)';
      ctx.fillRect(ex, ey, 1.8, 1.8);
    }
    for (let i = 0; i < 10; i++) {
      const ex = ((i * 431.7 - camX * 0.55 + time * (4 + (i % 3) * 2)) % (W + 40) + W + 40) % (W + 40) - 20;
      const ey = (i * 211.3 + time * (6 + (i % 4) * 2.5)) % (H * 0.85);
      ctx.fillStyle = 'rgba(216,206,192,0.5)';
      ctx.fillRect(ex, ey, 2.8, 2.8);
    }
  } else if (key === 'desert') {
    // A real low sun, not a wash: a bright disc with its halo rings
    // standing over the dunes, heat streaks shimmering off the horizon.
    const sunX = W * 0.20;
    const sunY = baseY - 34;
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
    halo.addColorStop(0, 'rgba(255,180,100,0.28)');
    halo.addColorStop(1, 'rgba(255,150,70,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, W, H);
    const disc = ctx.createRadialGradient(sunX - 8, sunY - 8, 2, sunX, sunY, 42);
    disc.addColorStop(0, '#fff0c8');
    disc.addColorStop(0.7, '#ffcf8a');
    disc.addColorStop(1, '#ff9e50');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,205,130,0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,190,110,0.10)';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,220,170,0.05)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(W * (0.06 + i * 0.2), baseY - 8 - i * 5, W * 0.24, 2);
    }
  } else if (key === 'ocean') {
    // Two pale moons, and the tide's glint crawling on the horizon.
    for (const [mx, my, mr] of [[0.16, 0.16, 21], [0.26, 0.10, 12]]) {
      const mg = ctx.createRadialGradient(W * mx - 5, H * my - 5, 2, W * mx, H * my, mr);
      mg.addColorStop(0, 'rgba(240,250,255,0.75)');
      mg.addColorStop(0.8, 'rgba(180,220,245,0.5)');
      mg.addColorStop(1, 'rgba(140,190,230,0.25)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(W * mx, H * my, mr, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      const gx = ((i * 0.23 + 0.06) * W + Math.sin(time * 0.6 + i * 1.9) * 14 - camX * 0.05) % W;
      ctx.fillStyle = `rgba(200,235,255,${0.05 + (i % 3) * 0.02})`;
      ctx.fillRect(gx, baseY - 12 - (i % 3) * 6, 90 - (i % 3) * 18, 2);
    }
  } else if (key === 'verdant') {
    // A dark canopy line on the horizon and spores drifting up through
    // the green dusk like slow snow.
    ctx.fillStyle = 'rgba(10,36,16,0.55)';
    for (let i = 0; i < 7; i++) {
      const bx = ((i * 0.17 + 0.03) * (W + 160) - camX * 0.06) % (W + 160);
      ctx.beginPath();
      ctx.arc(bx - 80, baseY - 6, 44 + (i % 3) * 13, Math.PI, 0);
      ctx.fill();
    }
    for (let i = 0; i < 22; i++) {
      const ex = ((i * 331.7 - camX * 0.18) % (W + 30) + W + 30) % (W + 30) - 15;
      const ey = baseY - ((time * (9 + (i % 4) * 3) + i * 71) % (baseY * 0.8));
      ctx.fillStyle = `rgba(255,233,138,${0.14 + (i % 3) * 0.07})`;
      ctx.fillRect(ex, ey, 2, 2);
    }
  } else if (key === 'crystal') {
    // Giant prism silhouettes standing in the violet distance, and a
    // thin aurora combing the top of the sky.
    ctx.fillStyle = 'rgba(42,24,80,0.6)';
    for (const [fx, fh, fw] of [[0.12, 150, 26], [0.68, 210, 34], [0.86, 120, 20]]) {
      const bx = W * fx - camX * 0.04 % 60;
      ctx.beginPath();
      ctx.moveTo(bx, baseY);
      ctx.lineTo(bx + fw * 0.5, baseY - fh);
      ctx.lineTo(bx + fw, baseY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(208,168,255,0.16)';
    ctx.lineWidth = 13;
    ctx.beginPath();
    for (let px = 0; px <= W; px += 14) {
      const y = H * 0.10 + Math.sin(px * 0.007 + time * 0.2) * 14;
      if (px === 0) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.stroke();
  } else if (key === 'iron') {
    // The forge's afterglow on the horizon, smoke smudged across it,
    // and sparks still rising off ground that remembers the fire.
    const glow = ctx.createRadialGradient(W * 0.62, baseY, 10, W * 0.62, baseY, 380);
    glow.addColorStop(0, 'rgba(255,140,60,0.26)');
    glow.addColorStop(1, 'rgba(255,100,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(20,10,6,0.30)';
    ctx.beginPath();
    ctx.ellipse(W * 0.62, baseY - 90, 210, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 16; i++) {
      const ex = ((i * 359.3 - camX * 0.2) % (W + 30) + W + 30) % (W + 30) - 15;
      const ey = baseY - ((time * (11 + (i % 4) * 4) + i * 89) % (baseY * 0.7));
      ctx.fillStyle = `rgba(255,${160 + (i % 3) * 30},80,${0.2 + (i % 3) * 0.1})`;
      ctx.fillRect(ex, ey, 1.8, 1.8);
    }
  } else if (key === 'umbral') {
    // An eclipse where the sun should be: a black disc with a thin
    // cold corona — the locked light, swallowed.
    const ex = W * 0.84;
    const ey = H * 0.13;
    const corona = ctx.createRadialGradient(ex, ey, 20, ex, ey, 90);
    corona.addColorStop(0, 'rgba(176,168,255,0.20)');
    corona.addColorStop(0.4, 'rgba(120,120,220,0.07)');
    corona.addColorStop(1, 'rgba(100,100,200,0)');
    ctx.fillStyle = corona;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#05050f';
    ctx.beginPath();
    ctx.arc(ex, ey, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,200,255,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ex, ey, 25.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// The dressing families, one painterly gesture each, standing on the
// ground line at (x, y) with the item's own scale.
function drawDressing(ctx, kind, item, x, y, Z, time) {
  const s = item.s * Z;
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'shards') {
    ctx.rotate((item.v - 0.5) * 0.5);
    ctx.beginPath();
    ctx.moveTo(-13 * s, 0);
    ctx.lineTo(-3 * s, -46 * s);
    ctx.lineTo(6 * s, -20 * s);
    ctx.lineTo(12 * s, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(-13 * s, 0, 12 * s, -46 * s);
    g.addColorStop(0, 'rgba(70,100,128,0.9)');
    g.addColorStop(0.6, 'rgba(188,214,232,0.9)');
    g.addColorStop(1, 'rgba(240,248,255,0.95)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,244,214,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (kind === 'spires') {
    ctx.beginPath();
    ctx.moveTo(-14 * s, 0);
    ctx.lineTo(0, -58 * s);
    ctx.lineTo(13 * s, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -58 * s, 0, 0);
    g.addColorStop(0, 'rgba(240,252,255,0.95)');
    g.addColorStop(1, 'rgba(95,179,212,0.85)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,90,130,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-4 * s, -8 * s);
    ctx.lineTo(1 * s, -34 * s);
    ctx.lineTo(5 * s, -12 * s);
    ctx.stroke();
  } else if (kind === 'basalt') {
    if (item.v > 0.62) {
      // A magma pool in a low place: black rim, living heart.
      const pulse = 0.75 + 0.25 * Math.sin(time * 2.4 + item.x);
      ctx.beginPath();
      ctx.ellipse(0, 1, 30 * s, 6.5 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(8,4,4,0.9)';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 1, 23 * s, 4.4 * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,${Math.floor(90 + 50 * pulse)},30,${0.75 + 0.2 * pulse})`;
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(16,8,7,0.92)';
      ctx.fillRect(-7 * s, -44 * s, 14 * s, 44 * s);
      ctx.fillStyle = 'rgba(255,120,50,0.28)';
      ctx.fillRect(-7 * s, -44 * s, 3 * s, 44 * s);
    }
  } else if (kind === 'blooms') {
    ctx.strokeStyle = 'rgba(38,66,22,0.9)';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(4 * s, -16 * s, 1 * s, -27 * s);
    ctx.stroke();
    const g = ctx.createRadialGradient(-3 * s, -33 * s, 1, 0, -29 * s, 10 * s);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.5, '#e8ffb0');
    g.addColorStop(1, 'rgba(120,160,70,0.9)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -29 * s, 8.5 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'cinders') {
    ctx.beginPath();
    ctx.moveTo(-20 * s, 0);
    ctx.lineTo(-4 * s, -19 * s);
    ctx.lineTo(16 * s, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -19 * s, 0, 0);
    g.addColorStop(0, 'rgba(90,80,70,0.95)');
    g.addColorStop(1, 'rgba(30,25,20,0.95)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.fillStyle = 'rgba(255,150,60,0.65)';
    ctx.beginPath();
    ctx.arc(-4 * s, -17 * s, 1.8 * s, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'clouds') {
    ctx.fillStyle = 'rgba(255,232,200,0.16)';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse((i - 1) * 17 * s, -4 * s - i * 2, 20 * s, 6.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'dunes') {
    ctx.strokeStyle = 'rgba(70,24,10,0.4)';
    ctx.lineWidth = 2;
    for (let r = 0; r < 2; r++) {
      ctx.beginPath();
      for (let px = -34 * s; px <= 34 * s; px += 6) {
        const yy = 9 + r * 11 + Math.sin(px * 0.05 + item.v * 6) * 2.4;
        if (px === -34 * s) ctx.moveTo(px, yy);
        else ctx.lineTo(px, yy);
      }
      ctx.stroke();
    }
  } else if (kind === 'waves') {
    // Tide foam: pale arcs combed along the flats.
    ctx.strokeStyle = 'rgba(230,248,255,0.5)';
    ctx.lineWidth = 1.8;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      ctx.arc((item.v - 0.5) * 10 * s, 6 + r * 6, (16 + r * 9) * s, Math.PI * 1.08, Math.PI * 1.72);
      ctx.stroke();
    }
  } else if (kind === 'ferns') {
    // Fern fronds: curved stems with fine leaflets, in deep green.
    ctx.strokeStyle = 'rgba(18,50,26,0.9)';
    ctx.lineWidth = 2 * s;
    for (let f = -1; f <= 1; f++) {
      const lean = f * 9 * s;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(lean * 0.4, -22 * s, lean, -34 * s);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(64,160,90,0.75)';
      ctx.lineWidth = 1.1 * s;
      for (let t = 0.25; t < 0.95; t += 0.16) {
        const bx = lean * 0.4 * 2 * t * (1 - t) + lean * t * t;
        const by = -22 * s * 2 * t * (1 - t) - 34 * s * t * t;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx - 6 * s * (1 - t * 0.5), by - 2.4 * s);
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + 6 * s * (1 - t * 0.5), by - 2.4 * s);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(18,50,26,0.9)';
      ctx.lineWidth = 2 * s;
    }
  } else if (kind === 'crystals') {
    // Prism clusters standing in the violet ground.
    const cl = (dx, h, w) => {
      ctx.beginPath();
      ctx.moveTo(dx, -h);
      ctx.lineTo(dx + w, -h * 0.35);
      ctx.lineTo(dx + w * 0.5, 0);
      ctx.lineTo(dx - w * 0.5, 0);
      ctx.lineTo(dx - w, -h * 0.35);
      ctx.closePath();
      const g = ctx.createLinearGradient(dx - w, -h, dx + w, 0);
      g.addColorStop(0, 'rgba(242,230,255,0.9)');
      g.addColorStop(0.5, 'rgba(160,110,230,0.85)');
      g.addColorStop(1, 'rgba(60,35,110,0.9)');
      ctx.fillStyle = g;
      ctx.fill();
    };
    cl(-8 * s, 30 * s, 6 * s);
    cl(7 * s, 20 * s, 5 * s);
    cl(0, 44 * s, 8 * s);
  } else if (kind === 'slag') {
    // Slag mounds: black glass lumps with cooling cracks.
    ctx.beginPath();
    ctx.ellipse(0, 1, 24 * s, 8 * s, 0, Math.PI, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -10 * s, 0, 2);
    g.addColorStop(0, 'rgba(90,55,30,0.95)');
    g.addColorStop(1, 'rgba(16,9,5,0.95)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = `rgba(255,120,40,${0.35 + 0.2 * Math.sin(time * 2 + item.x)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-14 * s, -2);
    ctx.lineTo(-4 * s, -6 * s);
    ctx.lineTo(6 * s, -3 * s);
    ctx.stroke();
  } else if (kind === 'thorns') {
    // Umbral thorns: black curved spikes tipped with cold light.
    ctx.strokeStyle = 'rgba(8,8,20,0.95)';
    ctx.lineWidth = 3.4 * s;
    for (const [dx, h, lean] of [[-11, 26, -7], [0, 38, 3], [11, 22, 8]]) {
      ctx.beginPath();
      ctx.moveTo(dx * s, 0);
      ctx.quadraticCurveTo(dx * s + lean * s * 0.3, -h * s * 0.6, dx * s + lean * s, -h * s);
      ctx.stroke();
      ctx.fillStyle = 'rgba(196,196,255,0.8)';
      ctx.beginPath();
      ctx.arc(dx * s + lean * s, -h * s, 1.7 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}
