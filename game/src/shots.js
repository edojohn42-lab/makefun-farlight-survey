// shots.js — the screenshot director: `?shot=cover|chart|scan|grade` stages a
// real scene of the game (the game's own state, renderer and HUD, never a
// mock), lets it settle for a second, then sets window.__shotReady so the
// shooter can capture it. Each shot also fills window.__shotState.

import { ready as assetsReady } from './assets.js';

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
    // The concept's frame: the Moth LARGE and thrusting on
    // the final run-in — the painted Gate ahead of her, the plasma wall
    // already eating the right edge of the frame, log full, the concept's
    // own numbers: FUEL 64 / HULL 82 / SURVEY DATA 640.
    state.mode = 'playing';
    state.fuel = 64;
    state.hull = 82;
    state.data = 640;
    state.storm.secondsLeft = 48; // the wall is IN the frame this time
    state.storm.x = state.system.gate.x + 48 * state.storm.speed;
    const gate = state.system.gate;
    state.ship.x = gate.x - 660;
    state.ship.y = gate.y + 170;
    state.ship.vx = 70;
    state.ship.vy = -30;
    // Aim past the Gate's shoulder, not into it: she is flying the
    // run-in, and the staged scene must still be flying at capture.
    state.ship.angle = Math.atan2((gate.y - 330) - state.ship.y, gate.x - state.ship.x);
    state.input.thrust = true;
    state.camera.x = state.ship.x;
    state.camera.y = state.ship.y;
    state.camera.zoom = 0.5;
    identifyNear(state, state.ship.x, state.ship.y, 1600);
    state.found.add('ice');
    state.found.add('derelict');
    state.found.add('dataCore');
    logFinds(state, [
      ['ICE COMET — FUEL +40', 'good', 'ice'],
      ['DERELICT HAULER — SALVAGE', 'good', 'derelict'],
      ['ANOMALY — DATA CORE', 'good', 'dataCore'],
    ]);
    // A derelict and an ice comet in view, answering the scan; the
    // derelict is the plotted course.
    const der = nearestSignalOfType(state, 'derelict', state.ship.x, state.ship.y);
    if (der) {
      // Below the flight path, clear of the ship and the Gate.
      der.x = state.ship.x + 430; der.y = state.ship.y + 340; der.identified = true;
      state.navTarget = der;
    }
    const ice = nearestSignalOfType(state, 'ice', state.ship.x, state.ship.y);
    if (ice) { ice.x = state.ship.x + 560; ice.y = state.ship.y - 420; ice.identified = true; }
    leaveOneShrouded(state, state.ship.x, state.ship.y);
    finish('cover', state);
  } else if (name === 'chart') {
    // Full chart view: the whole Reach, zones, storm line, Gate, drift line.
    state.mode = 'chart';
    state.fuel = 64;
    state.hull = 82;
    state.data = 640;
    state.storm.secondsLeft = 252;
    state.storm.x = state.system.gate.x + 252 * state.storm.speed;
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
    logFinds(state, [
      ['ICE COMET — FUEL +40', 'good', 'ice'],
      ['DERELICT HAULER — SALVAGE', 'good', 'derelict'],
      ['ANOMALY — DATA CORE', 'good', 'dataCore'],
    ]);
    finish('chart', state);
  } else if (name === 'scan') {
    // The answering scan: pulse at full reach, three signals identified
    // with their kind and contents on screen.
    state.mode = 'playing';
    state.fuel = 78;
    state.hull = 91;
    state.data = 320;
    state.storm.secondsLeft = 198;
    state.storm.x = state.system.gate.x + 198 * state.storm.speed;
    const ice = nearestSignalOfType(state, 'ice', 0, 0);
    const sx = ice ? ice.x : 1200;
    const sy = ice ? ice.y : -400;
    state.ship.x = sx - 240;
    state.ship.y = sy + 120;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = Math.atan2(sy - state.ship.y, sx - state.ship.x);
    state.camera.x = state.ship.x;
    state.camera.y = state.ship.y;
    state.camera.zoom = 0.55;
    const core = nearestSignalOfType(state, 'dataCore', sx, sy);
    if (core) { core.x = sx + 300; core.y = sy + 180; state.navTarget = core; }
    const der = nearestSignalOfType(state, 'derelict', sx, sy);
    if (der) { der.x = sx + 120; der.y = sy - 260; }
    state.input.scan = true;
    state.scan.radius = state.scan.maxRadius;
    identifyNear(state, state.ship.x, state.ship.y, 900);
    leaveOneShrouded(state, state.ship.x, state.ship.y);
    state.found.add('ice');
    logFinds(state, [
      ['ICE COMET — FUEL +40', 'good', 'ice'],
      ['SCAN — 3 SIGNALS ANSWERED', 'good', 'longEye'],
    ]);
    finish('scan', state);
  } else if (name === 'grade') {
    // The win screen: grade, score breakdown, final map, full log.
    // Built by playing the game's own win path with a real run state.
    state.mode = 'playing';
    state.fuel = 71;
    state.hull = 88;
    state.data = 1240;
    state.survivor = true;
    state.storm.secondsLeft = 96;
    state.storm.x = state.system.gate.x + 96 * state.storm.speed;
    for (const k of ['ice', 'dataCore', 'derelict', 'ionLace', 'longEye', 'stormChart', 'pod']) state.found.add(k);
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
      ['ESCAPE POD — SURVIVOR RESCUED, DATA +150', 'good', 'pod'],
      ['DATA CORE — DATA +180', 'good', 'dataCore'],
    ]);
    // Mark the found signals done so the final map shows them.
    let done = 0;
    for (const s of state.system.signals) {
      if (done >= 7) break;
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
