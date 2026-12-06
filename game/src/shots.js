// shots.js — the screenshot director: `?shot=cover|chart|scan|grade` stages a
// real scene of the game (the game's own state, renderer and HUD, never a
// mock), lets it settle for a second, then sets window.__shotReady so the
// shooter can capture it. Each shot also fills window.__shotState.

import { ready as assetsReady } from './assets.js';
import { createSurface } from './surface.js';
import { matSummary } from './map.js';
import { remember } from './memory.js';

// Mark staged surface nodes as already gathered, truthfully: each
// node's own material stock falls, the cargo and the haul record the
// node's own value and colour — the same accounting collectNode runs.
function takeBehind(state, planet, behind) {
  state.landed.haulValue = 0;
  state.landed.haul = [];
  for (const n of behind) {
    n.taken = true;
    const entry = planet.mats.find((m) => m.key === n.matKey);
    if (entry && entry.left > 0) entry.left -= 1;
    planet.matLeft -= 1;
    state.landed.haulValue += n.value;
    state.landed.haul.push(n.color);
    state.cargoUnits += 1;
    state.cargoValue += n.value;
  }
  state.landed.dug = behind.length;
  if (state.worldsLanded) state.worldsLanded.add(planet.key);
}

// Rich staging rule (spec §6): every signal in the system is identified
// except exactly ONE, left shrouded to hint at the scan mechanic — and
// that one is the signal farthest from the camera, so it never crowds a
// frame it was not staged for.
function leaveOneShrouded(state, avoidX, avoidY) {
  let far = null;
  let farD = -1;
  for (const s of state.system.signals) {
    if (s.done || s.swallowed) continue;
    const d = Math.hypot(s.x - avoidX, s.y - avoidY);
    if (d > farD) { farD = d; far = s; }
  }
  for (const s of state.system.signals) {
    if (s.done || s.swallowed) continue;
    s.identified = s !== far;
  }
}

function findPlanet(state, key) {
  return state.system.planets.find((p) => p.key === key);
}

function nearestSignalOfType(state, type, nearX, nearY) {
  let best = null;
  let bestD = Infinity;
  for (const s of state.system.signals) {
    if (s.type !== type || s.done || s.swallowed) continue;
    const d = Math.hypot(s.x - nearX, s.y - nearY);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

function identifyNear(state, x, y, radius) {
  for (const s of state.system.signals) {
    if (s.done || s.swallowed) continue;
    if (Math.hypot(s.x - x, s.y - y) < radius) s.identified = true;
  }
}

function logFinds(state, entries) {
  for (const [text, tone, icon] of entries) state.addLog(text, tone, icon);
}

function finish(name, state) {
  // Let the camera ease and the pulse grow before the capture — and wait
  // until the painted sprites have actually loaded.
  let frames = 0;
  let assetsDone = false;
  Promise.race([assetsReady, new Promise((r) => setTimeout(r, 6000))])
    .then(() => { assetsDone = true; });
  function tick() {
    frames += 1;
    if (frames < 60 || !assetsDone) {
      requestAnimationFrame(tick);
      return;
    }
    window.__shotState = {
      shot: name,
      mode: state.mode,
      seed: state.system.seedString,
      fuel: Math.ceil(state.fuel),
      hull: Math.ceil(state.hull),
      data: Math.floor(state.data),
      cargo: state.cargoUnits,
      gateTimer: Math.ceil(state.storm.secondsLeft),
      logEntries: state.log.length,
      finds: state.found.size,
      grade: state.result ? state.result.grade : null,
    };
    window.__shotReady = true;
  }
  requestAnimationFrame(tick);
}

export function setupShot(name, state) {
  const gas = findPlanet(state, 'gas');
  if (name === 'cover') {
    // The cinematic map hero (Cio's reference frame, 18:29 WIB): the
    // Moth in FLIGHT among great worlds at the far end of the Reach —
    // the FAR GATE ahead of her with LOUD WILD at its shoulder,
    // BURNING WORLD looming at the frame's foot, SMOKE FORGE off her
    // port side, her course plotted for the Gate in gold, her plume
    // lit — and the Flare Front's curved limb already burning at the
    // frame's right edge, fifteen seconds out from the Gate. A real
    // flight scene of the game's own world (this seed deals those
    // worlds exactly there), staged at a closer camera than cruise
    // (zoom 0.58, the surface shots' own precedent) — every body, the
    // storm and the HUD are the game's own. Rich late-run state:
    // FUEL 80 / HULL 90 / SURVEY DATA 860 (the station-keeping burn
    // spends a few units of the fuel before the shutter).
    state.mode = 'playing';
    state.fuel = 80;
    state.hull = 90;
    state.data = 860;
    state.storm.secondsLeft = 15;
    state.storm.x = state.system.gate.x + 15 * state.storm.speed;
    const gate = state.system.gate;
    // Her course is plotted for the Gate, as a player plots it from
    // the chart — the gold route line and its card are real furniture.
    state.navBody = { x: gate.x, y: gate.y, name: 'FAR GATE', spriteName: 'gate' };
    // She holds position west of the Gate cluster, on the one lane
    // that threads it: south of LOUD WILD with 150+ units of clearance
    // at closest approach, BURNING WORLD below her, SMOKE FORGE off
    // her port quarter, the Gate up ahead. Her engine lights only in
    // the last beats before the shutter (the ignition timer below):
    // the director's asset wait runs seconds of game time, and a burn
    // held from staging would carry her clean across the cluster and
    // into the wild's flank — the first staging of this shot ended as
    // a hull breach on LOUD WILD, which is exactly what the log of
    // that capture confessed.
    state.ship.x = 3180;
    state.ship.y = -1000;
    const heading = Math.atan2(-901 - state.ship.y, 3900 - state.ship.x);
    state.ship.angle = heading;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.plume = 0;
    state.camera.x = 3180;
    state.camera.y = -1000;
    state.camera.zoom = 0.58;
    let igniteFrames = 0;
    let igniteAssets = false;
    let burning = false;
    Promise.race([assetsReady, new Promise((r) => setTimeout(r, 6000))])
      .then(() => { igniteAssets = true; });
    (function ignite() {
      if (state.mode !== 'playing' || state.landed) return;
      const wild = findPlanet(state, 'verdant-7');
      const speed = Math.hypot(state.ship.vx, state.ship.vy);
      if (!burning) {
        igniteFrames += 1;
        if ((igniteAssets && igniteFrames >= 25) || state.storm.secondsLeft <= 13.2) {
          // Thrust and brake together — a station-keeping burn: her
          // drive stays lit and her trail streams, while the brake
          // eats all but a creep of the acceleration, so neither the
          // asset wait nor a longer watch on the scene can carry her
          // across the cluster.
          state.input.thrust = true;
          state.input.brake = true;
          burning = true;
        }
      } else if (state.storm.secondsLeft <= 11.4
        || (wild && Math.hypot(state.ship.x - wild.x, state.ship.y - wild.y) < 280)
        || state.ship.x > 3650) {
        // The director's cut: engine off, brake her to a standstill,
        // and hold her there for whoever keeps watching the scene.
        state.input.thrust = false;
        if (speed < 12) { state.input.brake = false; return; }
      }
      requestAnimationFrame(ignite);
    })();
    // The finds nearest her run are answered; the rest of the Reach
    // stays shrouded, as a real late run leaves it.
    identifyNear(state, 3400, -1150, 900);
    state.found.add('ice');
    state.found.add('derelict');
    state.found.add('dataCore');
    state.found.add('deepCore');
    // Her past, honestly carried: a pod rescue earlier in this run.
    // Its log line sits above the visible window (the panel shows the
    // last four, unchanged), the survivor is aboard for the record,
    // and the memory rides the THE MOTH REMEMBERS panel in frame.
    state.survivor = true;
    state.found.add('pod');
    state.addLog('ESCAPE POD — SURVIVOR RESCUED, DATA +150', 'good', 'pod');
    remember(state, 'THE POD — SHE CAME ABOARD');
    logFinds(state, [
      ['ICE COMET — FUEL +40', 'good', 'ice'],
      ['DERELICT HAULER — SALVAGE', 'good', 'derelict'],
      ['ANOMALY — DATA CORE', 'good', 'dataCore'],
      ['DEEP CORE — DATA +240', 'good', 'deepCore'],
    ]);
    finish('cover', state);
  } else if (name === 'chart') {
    // Full chart view: the whole Reach, ten zones, storm line, Gate,
    // drift line. Data 1300 clears the Gate's 1200, so the panel and
    // the Gate chip read OPEN, as staged.
    state.mode = 'chart';
    state.fuel = 64;
    state.hull = 82;
    state.data = 1300;
    // A tense mid-game chart: the Flare Front is on the chart's right
    // edge, the Gate already affordable, the detail panel on the Gate.
    state.storm.secondsLeft = 95;
    state.storm.x = state.system.gate.x + 95 * state.storm.speed;
    state.ship.x = 600;
    state.ship.y = 400;
    state.ship.vx = 140;
    state.ship.vy = -60;
    identifyNear(state, 0, 0, 4200);
    leaveOneShrouded(state, state.ship.x, state.ship.y);
    // De-cluster the chart's chips: signals staged closer than a chip's
    // width get nudged apart so every label stays readable.
    for (let i = 0; i < state.system.signals.length; i++) {
      for (let j = i + 1; j < state.system.signals.length; j++) {
        const a = state.system.signals[i];
        const b = state.system.signals[j];
        if (a.done || b.done || a.swallowed || b.swallowed) continue;
        if (Math.hypot(a.x - b.x, a.y - b.y) < 520) { b.x += 430; b.y += 170; }
      }
    }
    state.found.add('ice');
    state.found.add('derelict');
    state.found.add('dataCore');
    // A discovery that changed the next move, drawn on the map itself:
    // this run holds the STORM CHART, so the chart marks the SAFE LANE
    // corridor to the Gate (hud.js draws it only while the upgrade is
    // held) — the route decision the find bought, visible in frame.
    state.upgrades.stormChart = true;
    state.found.add('stormChart');
    logFinds(state, [
      ['ICE COMET — FUEL +40', 'good', 'ice'],
      ['DERELICT HAULER — SALVAGE', 'good', 'derelict'],
      ['ANOMALY — DATA CORE', 'good', 'dataCore'],
      ['STORM CHART — SAFE LANE MARKED', 'good', 'stormChart'],
    ]);
    finish('chart', state);
  } else if (name === 'scan') {
    // THE SURFACE (Cio's clarification, 17:11 WIB: slot 3 shows the
    // mechanic WHEN ALREADY LANDED — the surface mode in play, not
    // the approach): the Moth down on the LAVA WORLD's BASALT FIELDS
    // mid-run, the same world whose touchdown the grade screen's
    // Survey Log records. She is out on the new ground driving right
    // when the shutter opens, one MAGMA GLASS already in her hold
    // (its husk behind her), live glass ahead at the veil's edge,
    // and the SURFACE bar reading her real state: out from the
    // beacon, the way home still to drive. Rich mid-game state:
    // FUEL 71 / HULL 88 / SURVEY DATA 520.
    state.mode = 'playing';
    state.fuel = 71;
    state.hull = 88;
    state.data = 520;
    state.storm.secondsLeft = 150; // the wall is far off-frame this time
    state.storm.x = state.system.gate.x + 150 * state.storm.speed;
    const lava = findPlanet(state, 'lava');
    // Her orbital body rests where landOn put her: on the limb, belly
    // to the world. The scene itself is the surface she set down on.
    const na = -2.16; // planet -> ship: she sits on the upper-left limb
    const nx = Math.cos(na);
    const ny = Math.sin(na);
    state.ship.x = lava.x + nx * (lava.radius + 14);
    state.ship.y = lava.y + ny * (lava.radius + 14);
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.plume = 0;
    state.ship.angle = Math.atan2(nx, -ny);
    const surf = createSurface(state, lava);
    state.landed = { planet: lava, dug: 0, surface: surf };
    // Out on the fields, driving right: the node she has passed is
    // in the hold (its husk on the ground behind her), the ground
    // she has covered is exactly the ground unveiled, and the next
    // live node waits ahead where the veil still closes over it.
    const anchor = surf.nodes.find((n) => n.x > 900) || surf.nodes[surf.nodes.length - 1];
    surf.x = anchor.x - 560;
    surf.camX = surf.x;
    surf.vx = 150;
    surf.zoom = 0.9;
    const behind = surf.nodes.filter((n) => n.x < surf.x - 60).sort((a, b) => b.x - a.x).slice(0, 2);
    surf.revL = behind.length ? Math.min(0, ...behind.map((n) => n.x)) - 10 : -60;
    surf.revR = surf.x - 30;
    takeBehind(state, lava, behind);
    // This run's first ground is the lava world under her wheels —
    // the memory panel rides the flight furniture in this frame too.
    remember(state, 'FIRST GROUND — LAVA WORLD');
    state.input.right = true; // she is driving when the shutter opens
    state.found.add('ice');
    state.found.add('dataCore');
    logFinds(state, [
      ['ICE COMET — FUEL +40', 'good', 'ice'],
      ['ANOMALY — DATA CORE', 'good', 'dataCore'],
      ['LAVA WORLD — TOUCHDOWN · ' + (matSummary(lava) ? matSummary(lava).text : '') + ' IN THE GROUND', 'good', null],
    ]);
    finish('scan', state);
  } else if (name === 'grade') {
    // The win screen: grade, score breakdown, final map, full log.
    // Built by playing the game's own win path with a real run state.
    // Score, by endRun's own formula: 1900 data + 150 survivor + 60
    // cargo + 44 hull + 35.5 fuel = 2189.5 → grade A at the new scale.
    state.mode = 'playing';
    state.fuel = 71;
    state.hull = 88;
    state.data = 1900;
    state.survivor = true;
    // The run's memories, in the order its own record tells them:
    // first ground on the lava world, then the pod she brought home.
    remember(state, 'FIRST GROUND — LAVA WORLD');
    remember(state, 'THE POD — SHE CAME ABOARD');
    // A landing happened on this run: 3 MAGMA GLASS dug out of the
    // lava world (its ground truthfully shows the rest of its stock
    // left), worth 60 of the final score — the record below tells it
    // in order.
    state.cargoUnits = 3;
    state.cargoValue = 60;
    const lava = findPlanet(state, 'lava');
    if (lava) {
      const magma = lava.mats.find((m) => m.key === 'magmaGlass:raw');
      if (magma) magma.left -= 3;
      lava.matLeft = lava.matStock - 3;
    }
    if (state.worldsLanded) state.worldsLanded.add('lava');
    state.storm.secondsLeft = 96;
    state.storm.x = state.system.gate.x + 96 * state.storm.speed;
    for (const k of ['ice', 'dataCore', 'derelict', 'ionLace', 'longEye', 'stormChart', 'pod', 'fuelDepot', 'deepCore', 'voidWhale', 'naniteCache', 'temple']) state.found.add(k);
    state.upgrades.ionLace = true;
    state.upgrades.longEye = true;
    state.upgrades.stormChart = true;
    logFinds(state, [
      ['ICE COMET — FUEL +40', 'good', 'ice'],
      ['DERELICT HAULER — SALVAGE', 'good', 'derelict'],
      ['ANOMALY — DATA CORE', 'good', 'dataCore'],
      ['ION LACE — THRUST 25% THRIFTIER', 'good', 'ionLace'],
      ['LONG EYE — SCAN RANGE +50%', 'good', 'longEye'],
      ['STORM CHART — SAFE LANE MARKED', 'good', 'stormChart'],
      ['LAVA WORLD — TOUCHDOWN · MAGMA GLASS IN THE GROUND', 'good', null],
      ['LAVA WORLD — HAULED 3 UNITS · +60 SCORE', 'good', null],
      ['ESCAPE POD — SURVIVOR RESCUED, DATA +150', 'good', 'pod'],
      ['DEEP CORE — DATA +240', 'good', 'deepCore'],
      ['VOID WHALE — DATA +200', 'good', 'voidWhale'],
      ['DATA CORE — DATA +180', 'good', 'dataCore'],
    ]);
    // Mark the found signals done so the final map shows them.
    let done = 0;
    for (const s of state.system.signals) {
      if (done >= 12) break;
      if (state.found.has(s.type)) { s.done = true; done++; }
    }
    state.ship.x = state.system.gate.x - 40;
    state.ship.y = state.system.gate.y + 20;
    window.__farlight.endRun(true, 'win');
    finish('grade', state);
  } else {
    finish(name, state);
  }
}
