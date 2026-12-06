// map.js — procedural generation of one Farlight Reach system per run,
// plus the painterly planet/star sprites: vector silhouette first, then
// directional light, noise clipped to the silhouette, rim light and detail
// strokes, each pre-rendered once to an offscreen canvas.
//
// THE EXPANDED REACH (v3 content pass): ten named zones, 150 sites —
// 80 worlds and 70 signals — 40 kinds of find, and a materials table of
// 132 entries (22 bases x 6 grades) dealt across the 80 surfaces. The
// seven painted hero worlds anchor the inner system exactly as before;
// the other 73 worlds are generated from twelve planet families, each
// painted per-object from its family's recipe with seeded variation —
// never a flat recolour: radius, palette shading, rings, moons, terrain
// of colour and detail all vary by the world's own seed.

import { mulberry32, hashSeed, range, pick, shuffle } from './rng.js';

export const WORLD_RADIUS = 4200;
export const GATE_DATA_REQUIRED = 1200;

// Ten zones, 420 units each, named on the chart's rings in order.
export const ZONES = [
  { name: 'INNER REACH', r0: 0, r1: 420, color: '#34d399', rich: 1 },
  { name: 'THE EMBER SHALLOWS', r0: 420, r1: 840, color: '#a3e635', rich: 2 },
  { name: 'THE DRIFT', r0: 840, r1: 1260, color: '#38bdf8', rich: 3 },
  { name: 'THE PALE ROAD', r0: 1260, r1: 1680, color: '#7dd3fc', rich: 4 },
  { name: 'THE CHOIR BELT', r0: 1680, r1: 2100, color: '#818cf8', rich: 5 },
  { name: 'THE GLASS DEEP', r0: 2100, r1: 2520, color: '#a78bfa', rich: 6 },
  { name: 'THE HUNGER', r0: 2520, r1: 2940, color: '#c084fc', rich: 7 },
  { name: 'FARLIGHT VERGE', r0: 2940, r1: 3360, color: '#e879f9', rich: 8 },
  { name: 'THE UNLIT STAIR', r0: 3360, r1: 3780, color: '#f472b6', rich: 9 },
  { name: 'THE LAST LIGHT', r0: 3780, r1: 4200, color: '#fb7185', rich: 10 },
];

export function zoneOf(x, y) {
  const r = Math.hypot(x, y);
  for (const z of ZONES) if (r < z.r1) return z;
  return ZONES[ZONES.length - 1];
}

export function zoneByOrbit(orbit) {
  for (const z of ZONES) if (orbit < z.r1) return z;
  return ZONES[ZONES.length - 1];
}

// ---- planet families -------------------------------------------------------
// The fixed planet palette: each family reads as a place in one frame.
// The seven original families carry a HERO world — the painted PNG the
// flight view and chart prefer — with its exact legacy radius/colours.
export const PLANET_TYPES = {
  gas: { name: 'GAS GIANT', radius: 215, colors: ['#f7c98b', '#e08a4e', '#c96a3a', '#f2e2c4', '#a34d2c'] },
  ringed: { name: 'RINGED WORLD', radius: 132, colors: ['#bcd6e8', '#8fb4cc', '#6f93ad', '#dfeef7'] },
  desert: { name: 'RED DESERT', radius: 112, colors: ['#d96a3f', '#b44a2c', '#e89a6a', '#8f3520'] },
  ice: { name: 'ICE WORLD', radius: 96, colors: ['#cfeef7', '#8fd4e8', '#5fb3d4', '#ffffff'] },
  lava: { name: 'LAVA WORLD', radius: 122, colors: ['#2b1210', '#571b12', '#ff5a1f', '#ffc23d'] },
  toxic: { name: 'TOXIC GIANT', radius: 108, colors: ['#7fae4e', '#4e7d2e', '#a8d97a', '#2f4d1c'] },
  ash: { name: 'ASH WORLD', radius: 74, colors: ['#9a938a', '#6e675f', '#c4bcb0', '#4c463f'] },
};

// Every family: its noun for generated names, its radius range, its base
// palette (variants shade from it), its painter style, and how many
// worlds of it a system holds in total (hero included where it has one).
export const WORLD_FAMILIES = {
  gas: { noun: 'GIANT', radius: [140, 205], colors: PLANET_TYPES.gas.colors, style: 'bands', worlds: 8, epithets: ['AMBER', 'SAFFRON', 'HONEY', 'BRASS', 'VELVET', 'COPPER', 'PALE', 'SLOW'] },
  ringed: { noun: 'WORLD', radius: [96, 136], colors: PLANET_TYPES.ringed.colors, style: 'bands', worlds: 7, epithets: ['HALOED', 'PALE', 'BRIGHT', 'SILENT', 'GILDED', 'DISTANT', 'PATIENT', 'TILTED'] },
  desert: { noun: 'DESERT', radius: [80, 115], colors: PLANET_TYPES.desert.colors, style: 'speckle', worlds: 8, epithets: ['RED', 'WHITE', 'BLACK', 'HOWLING', 'BURIED', 'ANCIENT', 'SALT', 'EMBER'] },
  ice: { noun: 'WORLD', radius: [66, 100], colors: PLANET_TYPES.ice.colors, style: 'frost', worlds: 7, epithets: ['WHITE', 'SLEEPING', 'CRACKED', 'MIRROR', 'DEEP', 'PALE', 'HOWLING'] },
  lava: { noun: 'WORLD', radius: [86, 126], colors: PLANET_TYPES.lava.colors, style: 'cracks', worlds: 7, epithets: ['YOUNG', 'WOUNDED', 'SMOKING', 'RESTLESS', 'BURNING', 'NEWBORN', 'GLASS'] },
  toxic: { noun: 'GIANT', radius: [82, 118], colors: PLANET_TYPES.toxic.colors, style: 'mottle', worlds: 7, epithets: ['GREEN', 'BITTER', 'DROWNED', 'SWEET', 'FERAL', 'BLOOMING', 'VENOM'] },
  ash: { noun: 'WORLD', radius: [52, 78], colors: PLANET_TYPES.ash.colors, style: 'speckle', worlds: 6, epithets: ['GREY', 'BURNT', 'QUIET', 'DUST', 'COLD'] },
  ocean: { noun: 'OCEAN', radius: [90, 132], colors: ['#7ad0f7', '#2e7dc4', '#174e86', '#bfeaff', '#0d3054'], style: 'swirl', worlds: 7, epithets: ['ENDLESS', 'DROWNED', 'BRIGHT', 'DEEP', 'TIDAL', 'SINGING', 'GLASS'] },
  verdant: { noun: 'WILD', radius: [84, 122], colors: ['#8fe3a0', '#3f9e57', '#1d5c33', '#d2f7c8', '#123d22'], style: 'mottle', worlds: 7, epithets: ['GREEN', 'TANGLED', 'BREATHING', 'FERAL', 'SUNLIT', 'OLD', 'LOUD'] },
  crystal: { noun: 'SPIRE', radius: [62, 100], colors: ['#d9b8ff', '#8b5fd6', '#4c2a86', '#f2e6ff', '#2a1850'], style: 'shards', worlds: 6, epithets: ['VIOLET', 'SINGING', 'SHARP', 'HOLLOW', 'BRIGHT', 'DEEP'] },
  iron: { noun: 'FORGE', radius: [74, 108], colors: ['#e0a878', '#9e5f36', '#5e3418', '#f2d4ae', '#38200e'], style: 'speckle', worlds: 5, epithets: ['RUST', 'HAMMER', 'OLD', 'SMOKE', 'RED'] },
  umbral: { noun: 'SHADE', radius: [55, 85], colors: ['#8f8fc4', '#4c4c86', '#23233f', '#c4c4ec', '#14142a'], style: 'mottle', worlds: 5, epithets: ['DARK', 'VEILED', 'SLEEPING', 'PALE', 'LAST'] },
};
export const FAMILY_KEYS = Object.keys(WORLD_FAMILIES);

// ---- materials: 22 bases x 6 grades = 132 ----------------------------------
// What a world's ground holds, for a captain willing to set down and
// gather: a named material, a finite stock, and the score one unit is
// worth as cargo. The seven hero materials keep their exact legacy
// names, stocks and values — they are the RAW grade of their base.
export const MATERIAL_BASES = [
  { key: 'amberDew', name: 'AMBER DEW', fam: 'gas', form: 'drops', color: '#ffd27a', stock: 6, value: 12 },
  { key: 'solarHoney', name: 'SOLAR HONEY', fam: 'gas', form: 'drops', color: '#ffdf8a', stock: 5, value: 14 },
  { key: 'ringshardGlass', name: 'RINGSHARD GLASS', fam: 'ringed', form: 'shard', color: '#ffe9a8', stock: 5, value: 14 },
  { key: 'haloQuartz', name: 'HALO QUARTZ', fam: 'ringed', form: 'shard', color: '#d9ecff', stock: 5, value: 13 },
  { key: 'duneGlass', name: 'DUNE GLASS', fam: 'desert', form: 'domes', color: '#ffd9a0', stock: 8, value: 8 },
  { key: 'starSand', name: 'STAR SAND', fam: 'desert', form: 'domes', color: '#ffe4b0', stock: 7, value: 9 },
  { key: 'glacierHeart', name: 'GLACIER HEART', fam: 'ice', form: 'heart', color: '#a8ecff', stock: 7, value: 10 },
  { key: 'frostOpal', name: 'FROST OPAL', fam: 'ice', form: 'heart', color: '#cfeaff', stock: 6, value: 11 },
  { key: 'magmaGlass', name: 'MAGMA GLASS', fam: 'lava', form: 'cluster', color: '#ffc23d', stock: 4, value: 20 },
  { key: 'emberJade', name: 'EMBER JADE', fam: 'lava', form: 'cluster', color: '#ffb03a', stock: 4, value: 18 },
  { key: 'venomPearl', name: 'VENOM PEARL', fam: 'toxic', form: 'pearl', color: '#e8ffb0', stock: 5, value: 16 },
  { key: 'sporePearl', name: 'SPORE PEARL', fam: 'toxic', form: 'pearl', color: '#d8ffb0', stock: 5, value: 13 },
  { key: 'cinderOpal', name: 'CINDER OPAL', fam: 'ash', form: 'opal', color: '#ffd9b0', stock: 6, value: 9 },
  { key: 'graveGlass', name: 'GRAVE GLASS', fam: 'ash', form: 'opal', color: '#e8dcc8', stock: 5, value: 10 },
  { key: 'tidePearl', name: 'TIDE PEARL', fam: 'ocean', form: 'shell', color: '#9ae6ff', stock: 6, value: 12 },
  { key: 'coralGlass', name: 'CORAL GLASS', fam: 'ocean', form: 'shell', color: '#ffb0a0', stock: 5, value: 13 },
  { key: 'sunspore', name: 'SUNSPORE', fam: 'verdant', form: 'spore', color: '#ffe98a', stock: 6, value: 11 },
  { key: 'fernAmber', name: 'FERN AMBER', fam: 'verdant', form: 'drops', color: '#a8e6a0', stock: 5, value: 12 },
  { key: 'voidPrism', name: 'VOID PRISM', fam: 'crystal', form: 'prism', color: '#d0a8ff', stock: 4, value: 18 },
  { key: 'choirQuartz', name: 'CHOIR QUARTZ', fam: 'crystal', form: 'prism', color: '#a8f0ff', stock: 5, value: 14 },
  { key: 'ironBloom', name: 'IRON BLOOM', fam: 'iron', form: 'ingot', color: '#ffc9a0', stock: 5, value: 13 },
  { key: 'umbralThorn', name: 'UMBRAL THORN', fam: 'umbral', form: 'thorn', color: '#b0a8ff', stock: 4, value: 17 },
];

// Grades: RAW carries the bare base name (the hero materials live
// there); higher grades are scarcer and worth more a unit.
export const MATERIAL_GRADES = [
  { key: 'raw', name: '', mult: 1, stockAdd: 0 },
  { key: 'cut', name: 'CUT', mult: 1.5, stockAdd: -1 },
  { key: 'polished', name: 'POLISHED', mult: 2, stockAdd: -2 },
  { key: 'pristine', name: 'PRISTINE', mult: 2.5, stockAdd: -2 },
  { key: 'hallowed', name: 'HALLOWED', mult: 3.5, stockAdd: -3 },
  { key: 'sanctified', name: 'SANCTIFIED', mult: 4.5, stockAdd: -3 },
];

// The full catalogue: 132 entries, fixed — every run deals all of them
// across its 80 worlds, so the table's totals are true of every system.
export const MATERIALS = (() => {
  const out = [];
  for (const b of MATERIAL_BASES) {
    for (const g of MATERIAL_GRADES) {
      out.push({
        key: b.key + ':' + g.key,
        baseKey: b.key, grade: g.key,
        name: g.name ? g.name + ' ' + b.name : b.name,
        fam: b.fam, form: b.form, color: b.color,
        stock: Math.max(1, b.stock + g.stockAdd),
        value: Math.round(b.value * g.mult),
      });
    }
  }
  return out;
})();
export const MATERIALS_BY_KEY = Object.fromEntries(MATERIALS.map((m) => [m.key, m]));
export function familyMaterials(fam) {
  return MATERIALS.filter((m) => m.fam === fam);
}

// The legacy per-family hero material view (name/stock/value of the RAW
// hero base), kept for any surface that quotes a family in one line.
export const PLANET_MATERIALS = Object.fromEntries(
  Object.keys(PLANET_TYPES).map((fam) => {
    const b = MATERIAL_BASES.find((x) => x.fam === fam);
    return [fam, { name: b.name, stock: b.stock, value: b.value }];
  }),
);

const HERO_ORBITS = { gas: 760, ringed: 1150, desert: 1540, ice: 1960, lava: 2420, toxic: 2900, ash: 3400 };
const HERO_PAINT = { gas: 'planetGas', ringed: 'planetRinged', desert: 'planetDesert', ice: 'planetIce', lava: 'planetLava', toxic: 'planetToxic', ash: 'planetAsh' };
const HERO_DRAW_SCALE = { gas: 2.08, ringed: 3.9, desert: 2.08, ice: 2.08, lava: 2.08, toxic: 2.08, ash: 2.08 };

// How many of each find kind the system holds — 70 signals, 44 kinds.
const SIGNAL_PLAN = [
  { type: 'ice', count: 4 }, { type: 'dataCore', count: 5 }, { type: 'derelict', count: 2 },
  { type: 'ionLace', count: 1 }, { type: 'longEye', count: 1 }, { type: 'stormChart', count: 1 },
  { type: 'pod', count: 2 }, { type: 'artifact', count: 1 }, { type: 'mine', count: 3 },
  { type: 'fuelDepot', count: 2 }, { type: 'naniteCache', count: 2 }, { type: 'aegisCell', count: 2 },
  { type: 'starChart', count: 2 }, { type: 'deepCore', count: 2 }, { type: 'probeRelic', count: 2 },
  { type: 'deadBeacon', count: 2 }, { type: 'seedVault', count: 2 }, { type: 'solarSail', count: 1 },
  { type: 'cryoPod', count: 2 }, { type: 'ghostSignal', count: 2 }, { type: 'fleetWreck', count: 2 },
  { type: 'temple', count: 1 }, { type: 'cometTail', count: 2 }, { type: 'glacierShard', count: 2 },
  { type: 'dataWreck', count: 1 }, { type: 'navBuoy', count: 1 }, { type: 'flareEcho', count: 1 },
  { type: 'heavyMine', count: 1 }, { type: 'ionBloom', count: 1 }, { type: 'laceFragment', count: 1 },
  { type: 'lensShard', count: 1 }, { type: 'tornChart', count: 1 }, { type: 'lifeboat', count: 1 },
  { type: 'idol', count: 1 }, { type: 'choirStone', count: 1 }, { type: 'voidWhale', count: 1 },
  { type: 'timeCapsule', count: 1 }, { type: 'mirrorSail', count: 1 }, { type: 'fuelBloom', count: 2 },
  { type: 'darkComet', count: 2 },
  { type: 'pilgrimShip', count: 1 }, { type: 'silentBell', count: 1 }, { type: 'sunkenCrown', count: 1 },
  { type: 'glassGarden', count: 1 },
];

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * f)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * f)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * f)));
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

export function generateSystem(seedString) {
  const rng = mulberry32(hashSeed(seedString));
  const visualRng = mulberry32(hashSeed(seedString + ':paint'));

  // --- star: amber giant low in the system, light source for every sprite.
  const star = { x: 0, y: 0, radius: 260, sprite: null };

  // --- Far Gate: far edge, opposite the storm's approach.
  const gateAngle = -0.42 + range(rng, -0.08, 0.08);
  const gate = {
    x: Math.cos(gateAngle) * 3950,
    y: Math.sin(gateAngle) * 3950,
    radius: 150,
    angle: gateAngle,
  };

  // --- worlds: the seven heroes first (they anchor their families and
  // hold their family's first material), then 73 generated worlds dealt
  // zone by zone — eight worlds in every zone.
  const planets = [];
  const heroFams = Object.keys(PLANET_TYPES);
  for (const fam of heroFams) {
    const def = PLANET_TYPES[fam];
    const orbit = HERO_ORBITS[fam];
    const angle = rng() * Math.PI * 2;
    const x = Math.cos(angle) * orbit;
    const y = Math.sin(angle) * orbit;
    const lightAngle = Math.atan2(-y, -x);
    planets.push({
      key: fam, fam, hero: true, name: def.name, orbit, angle, x, y,
      radius: def.radius, colors: def.colors, lightAngle,
      paint: HERO_PAINT[fam], drawScale: HERO_DRAW_SCALE[fam], variant: 0,
      sprite: paintPlanetSprite(fam, def, lightAngle, visualRng),
    });
  }
  // Generated-world quotas per family (family total minus its hero).
  const genQuota = {};
  for (const fam of FAMILY_KEYS) {
    genQuota[fam] = WORLD_FAMILIES[fam].worlds - (PLANET_TYPES[fam] ? 1 : 0);
  }
  // The deal: a shuffled list of family keys, one entry per generated
  // world, so family totals come out exact in every system.
  const deal = [];
  for (const fam of FAMILY_KEYS) for (let i = 0; i < genQuota[fam]; i++) deal.push(fam);
  const dealShuffled = shuffle(rng, deal);
  let dealIdx = 0;
  const heroZones = new Set(heroFams.map((f) => ZONES.indexOf(zoneByOrbit(HERO_ORBITS[f]))));
  const epithetUse = {};
  for (let zi = 0; zi < ZONES.length; zi++) {
    const zone = ZONES[zi];
    const slots = 8 - (heroZones.has(zi) ? 1 : 0);
    for (let s = 0; s < slots; s++) {
      // Zone 0 hugs the star: only small families fit there.
      let fam = null;
      for (let scan = dealIdx; scan < dealShuffled.length; scan++) {
        const cand = dealShuffled[scan];
        if (zi === 0 && !['ash', 'umbral', 'crystal', 'ice'].includes(cand)) continue;
        fam = cand;
        dealShuffled[scan] = dealShuffled[dealIdx];
        dealShuffled[dealIdx] = cand;
        break;
      }
      if (fam === null) fam = dealShuffled[dealIdx];
      dealIdx++;
      const fdef = WORLD_FAMILIES[fam];
      let radius = range(rng, fdef.radius[0], fdef.radius[1]);
      if (zi === 0) radius = Math.min(radius, 58);
      const orbitLo = Math.max(zone.r0 + radius + 42, 292 + radius);
      const orbitHi = Math.min(zone.r1 - radius - (zi === 0 ? 6 : 14), WORLD_RADIUS - radius - 26);
      let placed = null;
      for (let tries = 0; tries < 300 && !placed; tries++) {
        const relax = tries > 200 ? 30 : 80;
        const orbit = orbitLo >= orbitHi ? (orbitLo + orbitHi) / 2 : range(rng, orbitLo, orbitHi);
        const angle = rng() * Math.PI * 2;
        const x = Math.cos(angle) * orbit;
        const y = Math.sin(angle) * orbit;
        if (Math.hypot(x - gate.x, y - gate.y) < radius + gate.radius + 60) continue;
        let ok = true;
        for (const p of planets) {
          if (Math.hypot(x - p.x, y - p.y) < radius + p.radius + relax) { ok = false; break; }
        }
        if (ok) placed = { orbit, angle, x, y };
      }
      if (!placed) {
        const orbit = Math.max(orbitLo, Math.min(orbitHi, (zone.r0 + zone.r1) / 2));
        const angle = rng() * Math.PI * 2;
        placed = { orbit, angle, x: Math.cos(angle) * orbit, y: Math.sin(angle) * orbit };
      }
      const n = (epithetUse[fam] = (epithetUse[fam] || 0) + 1);
      const epithet = fdef.epithets[(n - 1) % fdef.epithets.length];
      const name = epithet + ' ' + fdef.noun;
      const lightAngle = Math.atan2(-placed.y, -placed.x);
      // Seeded variation: palette shading, an occasional ring, moons.
      const shadeF = range(rng, 0.84, 1.16);
      const colors = fdef.colors.map((c) => shade(c, shadeF));
      if (rng() < 0.3) colors.push(colors[1]);
      const variant = Math.floor(rng() * 3);
      const hasRing = fam === 'ringed' || rng() < 0.13;
      const moons = rng() < 0.4 ? (rng() < 0.3 ? 2 : 1) : 0;
      planets.push({
        key: fam + '-' + n, fam, hero: false, name, orbit: placed.orbit, angle: placed.angle,
        x: placed.x, y: placed.y, radius: Math.round(radius), colors, lightAngle,
        paint: null, drawScale: 2.7, variant,
        sprite: paintVariantSprite(fam, { colors, radius: Math.round(radius), ring: hasRing, moons }, lightAngle, visualRng),
      });
    }
  }

  // --- materials: every family's catalogue dealt across its worlds,
  // hero first — each of the 132 entries lands on exactly one world.
  const byFam = {};
  for (const p of planets) (byFam[p.fam] = byFam[p.fam] || []).push(p);
  for (const fam of FAMILY_KEYS) {
    const worlds = byFam[fam] || [];
    const mats = familyMaterials(fam);
    worlds.forEach((p, wi) => { p.mats = []; });
    mats.forEach((m, mi) => {
      const p = worlds[mi % worlds.length];
      if (p) p.mats.push({ ...m, left: m.stock });
    });
    for (const p of worlds) {
      p.matStock = p.mats.reduce((a, m) => a + m.stock, 0);
      p.matLeft = p.matStock;
      p.matName = p.mats.length ? p.mats[0].name : '—';
      p.matValue = p.mats.length ? p.mats[0].value : 0;
    }
  }
  star.sprite = paintStarSprite(star.radius, visualRng);

  // --- signals: 70, dealt seven to a zone from the shuffled plan.
  const planList = [];
  for (const plan of SIGNAL_PLAN) for (let i = 0; i < plan.count; i++) planList.push(plan.type);
  const planShuffled = shuffle(rng, planList);
  const signals = [];
  let id = 0;
  for (let zi = 0; zi < ZONES.length; zi++) {
    for (let s = 0; s < 7; s++) {
      const type = planShuffled[zi * 7 + s];
      const pos = placeSignal(rng, planets, signals, ZONES[zi]);
      signals.push({
        id: id++, type, x: pos.x, y: pos.y,
        zone: zoneOf(pos.x, pos.y),
        identified: false, done: false, swallowed: false,
        revealedAt: 0,
      });
    }
  }

  // --- asteroid belt: drifting rocks across the middle zones.
  const asteroids = [];
  for (let i = 0; i < 96; i++) {
    const a = rng() * Math.PI * 2;
    const r = range(rng, 900, 3900);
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
  for (let i = 0; i < 9; i++) {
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

function placeSignal(rng, planets, signals, zone) {
  for (let tries = 0; tries < 500; tries++) {
    const relax = tries > 350 ? 0.75 : 1;
    const r = range(rng, Math.max(zone.r0 + 60, 305), zone.r1 - 30);
    const a = rng() * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (Math.hypot(x, y) < 300) continue; // keep clear of the star
    let ok = true;
    for (const p of planets) {
      if (Math.hypot(x - p.x, y - p.y) < (p.radius + 130) * relax) { ok = false; break; }
    }
    if (!ok) continue;
    for (const s of signals) {
      if (Math.hypot(x - s.x, y - s.y) < 200 * relax) { ok = false; break; }
    }
    if (!ok) continue;
    return { x, y };
  }
  // Last resort: a sparse ring in the zone, checked only against worlds.
  for (let k = 0; k < 40; k++) {
    const a = (k / 40) * Math.PI * 2;
    const r = (zone.r0 + zone.r1) / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    let ok = true;
    for (const p of planets) {
      if (Math.hypot(x - p.x, y - p.y) < p.radius + 90) { ok = false; break; }
    }
    if (ok) return { x, y };
  }
  return { x: zone.r0 + 100, y: 0 };
}

// A short truthful summary of what a world's ground still holds, for
// one-line quotes (flight callouts, chips): the primary material and
// its count, plus how many more kinds lie there.
export function matSummary(p) {
  if (!p.mats || p.matLeft <= 0) return null;
  const live = p.mats.filter((m) => m.left > 0);
  if (!live.length) return null;
  const first = live[0];
  return {
    text: first.name + ' ×' + first.left + (live.length > 1 ? ' · +' + (live.length - 1) + ' MORE' : ''),
    first,
    kinds: live.length,
  };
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

// Warm rim on the lit edge, cool rim on the dark edge. v4 deepens the
// lit side: an atmosphere halo floating just off the limb, a soft
// underpass, then the bright core — one locked light, three passes.
function rimLight(ctx, cx, cy, r, lightAngle) {
  ctx.save();
  ctx.lineWidth = Math.max(4, r * 0.11);
  ctx.strokeStyle = 'rgba(255,196,110,0.13)';
  ctx.beginPath();
  ctx.arc(cx, cy, r + ctx.lineWidth / 2, lightAngle - 0.95, lightAngle + 0.95);
  ctx.stroke();
  ctx.lineWidth = Math.max(3.5, r * 0.075);
  ctx.strokeStyle = 'rgba(255,190,100,0.35)';
  ctx.beginPath();
  ctx.arc(cx, cy, r - ctx.lineWidth / 2, lightAngle - 1.1, lightAngle + 1.1);
  ctx.stroke();
  ctx.lineWidth = Math.max(2, r * 0.045);
  ctx.strokeStyle = 'rgba(255,222,150,0.95)';
  ctx.beginPath();
  ctx.arc(cx, cy, r - ctx.lineWidth / 2, lightAngle - 1.05, lightAngle + 1.05);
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

// Generated worlds: the family's painter recipe with this world's own
// seeded variation — palette already shaded by the caller, rings and
// moons already rolled. Seven generic painters, one per family style.
function paintVariantSprite(fam, def, lightAngle, rng) {
  const r = def.radius;
  const style = WORLD_FAMILIES[fam].style;
  const pad = Math.ceil(r * (def.ring ? 0.85 : 0.42)) + 10;
  const size = (r + pad) * 2;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  const cx = pad + r;
  const cy = pad + r;
  const c = def.colors;
  const col = (i) => c[i % c.length];

  if (def.ring) drawRingVariant(ctx, cx, cy, r, rng, true, c);
  withClip(ctx, r, pad, () => {
    if (style === 'bands') {
      const bands = [col(0), col(1), col(3), col(2), col(0), col(4), col(1), col(3)];
      const bh = (r * 2) / bands.length;
      bands.forEach((cc, i) => {
        ctx.fillStyle = cc;
        ctx.beginPath();
        const y0 = cy - r + i * bh;
        ctx.moveTo(cx - r, y0);
        for (let x = -r; x <= r; x += 8) ctx.lineTo(cx + x, y0 + Math.sin(x * 0.02 + i * 1.7 + rng() * 0.4) * 4);
        ctx.lineTo(cx + r, y0 + bh);
        ctx.lineTo(cx - r, y0 + bh);
        ctx.closePath();
        ctx.fill();
      });
      if (rng() < 0.7) {
        ctx.fillStyle = col(4);
        ctx.beginPath();
        ctx.ellipse(cx + r * range(rng, -0.4, 0.4), cy + r * range(rng, -0.3, 0.35), r * 0.26, r * 0.14, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,240,220,0.4)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      speckle(ctx, rng, cx, cy, r, 380, 0.10, '#ffffff', '#20242c');
    } else if (style === 'mottle') {
      const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r);
      g.addColorStop(0, col(2)); g.addColorStop(0.55, col(0)); g.addColorStop(1, col(3));
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      for (let i = 0; i < 16; i++) {
        const a = rng() * Math.PI * 2;
        const d = Math.sqrt(rng()) * r * 0.8;
        ctx.fillStyle = rng() < 0.5 ? 'rgba(8,10,20,0.35)' : 'rgba(235,240,255,0.22)';
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, range(rng, 8, 30), range(rng, 6, 18), rng() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      speckle(ctx, rng, cx, cy, r, 260, 0.12, '#ffffff', '#101018');
    } else if (style === 'cracks') {
      ctx.fillStyle = col(0);
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = col(1);
      for (let i = 0; i < 12; i++) {
        const a = rng() * Math.PI * 2;
        const d = Math.sqrt(rng()) * r * 0.75;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, range(rng, 12, 34), range(rng, 8, 22), rng() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.shadowColor = col(2);
      ctx.shadowBlur = 13;
      ctx.strokeStyle = col(3);
      for (let i = 0; i < 10; i++) {
        ctx.lineWidth = 1.5 + rng() * 2.5;
        ctx.beginPath();
        let x = cx + range(rng, -r, r) * 0.8;
        let y = cy + range(rng, -r, r) * 0.8;
        ctx.moveTo(x, y);
        for (let s = 0; s < 5; s++) { x += range(rng, -26, 26); y += range(rng, -26, 26); ctx.lineTo(x, y); }
        ctx.stroke();
      }
      ctx.restore();
      speckle(ctx, rng, cx, cy, r, 200, 0.18, col(2), '#0a0505');
    } else if (style === 'frost') {
      const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
      g.addColorStop(0, col(3)); g.addColorStop(0.55, col(0)); g.addColorStop(1, col(2));
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.strokeStyle = 'rgba(30,90,140,0.6)';
      for (let i = 0; i < 9; i++) {
        ctx.lineWidth = 1 + rng() * 2;
        ctx.beginPath();
        let x = cx + range(rng, -r, r) * 0.7;
        let y = cy - r;
        ctx.moveTo(x, y);
        while (y < cy + r) { x += range(rng, -14, 14); y += range(rng, 12, 30); ctx.lineTo(x, y); }
        ctx.stroke();
      }
      speckle(ctx, rng, cx, cy, r, 220, 0.14, '#ffffff', '#2c5a78');
    } else if (style === 'swirl') {
      const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r);
      g.addColorStop(0, col(3)); g.addColorStop(0.5, col(0)); g.addColorStop(1, col(4));
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.strokeStyle = 'rgba(230,248,255,0.4)';
      for (let i = 0; i < 6; i++) {
        ctx.lineWidth = 2.5 + rng() * 4;
        ctx.beginPath();
        ctx.arc(cx, cy, r * (0.25 + i * 0.12), rng() * 3, rng() * 3 + 2.4);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      for (let i = 0; i < 7; i++) {
        const a = rng() * Math.PI * 2;
        const d = Math.sqrt(rng()) * r * 0.7;
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, range(rng, 10, 26), range(rng, 4, 9), rng() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      speckle(ctx, rng, cx, cy, r, 240, 0.10, '#ffffff', '#0c2438');
    } else if (style === 'shards') {
      const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      g.addColorStop(0, col(3)); g.addColorStop(0.55, col(0)); g.addColorStop(1, col(4));
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      for (let i = 0; i < 12; i++) {
        const a = rng() * Math.PI * 2;
        const d = Math.sqrt(rng()) * r * 0.75;
        const x = cx + Math.cos(a) * d;
        const y = cy + Math.sin(a) * d;
        const s = range(rng, 8, 26);
        ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.30)' : 'rgba(20,8,44,0.35)';
        ctx.beginPath();
        ctx.moveTo(x, y - s);
        ctx.lineTo(x + s * 0.6, y + s * 0.5);
        ctx.lineTo(x - s * 0.6, y + s * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      speckle(ctx, rng, cx, cy, r, 200, 0.12, '#ffffff', '#180c30');
    } else {
      // speckle: gradient ground, craters, dune strokes, grain.
      const g = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
      g.addColorStop(0, col(2)); g.addColorStop(0.5, col(0)); g.addColorStop(1, col(1));
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.strokeStyle = 'rgba(20,12,8,0.3)';
      for (let i = 0; i < 6; i++) {
        ctx.lineWidth = 3 + rng() * 5;
        ctx.beginPath();
        const y0 = cy - r + (i + 0.5) * (r * 2 / 6);
        ctx.moveTo(cx - r, y0);
        for (let x = -r; x <= r; x += 10) ctx.lineTo(cx + x, y0 + Math.sin(x * 0.015 + i * 2.1) * 5);
        ctx.stroke();
      }
      for (let i = 0; i < 13; i++) {
        const a = rng() * Math.PI * 2;
        const d = Math.sqrt(rng()) * r * 0.82;
        ctx.fillStyle = 'rgba(16,10,8,0.35)';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2.5 + rng() * 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
      speckle(ctx, rng, cx, cy, r, 320, 0.12, '#ffffff', '#181008');
    }
    lightShade(ctx, cx, cy, r, lightAngle, style !== 'cracks');
  });
  if (def.ring) drawRingVariant(ctx, cx, cy, r, rng, false, c);
  // Moons: small grey companions riding outside the limb.
  for (let i = 0; i < def.moons; i++) {
    const ma = lightAngle + 2.2 + i * 1.1;
    const md = r * (1.45 + i * 0.3);
    const mx = cx + Math.cos(ma) * md;
    const my = cy + Math.sin(ma) * md * 0.8;
    const mr = r * (0.14 - i * 0.03);
    const mg = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    mg.addColorStop(0, '#d8d4cc');
    mg.addColorStop(1, '#55504a');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }
  rimLight(ctx, cx, cy, r, lightAngle);
  return { canvas: cv, pad };
}

function drawRingVariant(ctx, cx, cy, r, rng, back, colors) {
  const tilt = -0.42 + (rng() - 0.5) * 0.3;
  const rx = r * 1.62;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  const g = ctx.createLinearGradient(-rx, 0, rx, 0);
  g.addColorStop(0, 'rgba(215,225,235,0.10)');
  g.addColorStop(0.35, 'rgba(235,242,248,0.65)');
  g.addColorStop(0.6, 'rgba(165,180,195,0.45)');
  g.addColorStop(1, 'rgba(215,225,235,0.12)');
  ctx.strokeStyle = g;
  ctx.lineWidth = r * 0.24;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, rx * 0.24, 0, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(245,248,255,0.7)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx + r * 0.1, (rx + r * 0.1) * 0.24, 0, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI);
  ctx.stroke();
  ctx.restore();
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
