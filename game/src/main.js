// main.js — FARLIGHT SURVEY entry point: game state, the loop, input,
// camera, world rendering and the win/lose rules. Wires map, ship, scan,
// discoveries, storm, HUD and audio together; nothing else runs the game.

import { generateSystem, GATE_DATA_REQUIRED, zoneOf, ZONES, matSummary } from './map.js';
import { createShip, updateShip, collidePlanet, collideAsteroid, renderShip, paintMothSprite } from './ship.js';
import { createScan, updateScan, renderScan } from './scan.js';
import { applyDiscovery, resolveChoice, mineProximity, promptFor, interactionRange, drawSignalIcon, DISCOVERY_TYPES } from './discoveries.js';
import { landingCandidate, landPrompt, landOn } from './landing.js';
import { updateSurface, renderSurface } from './surface.js';
import { createStorm, initStormFlames, updateStorm, renderStorm, renderGate } from './storm.js';
import { renderHUD, renderTitle, renderChartView, renderChoice, renderResult, gradeFor, chartPick, chartSetCourseRect, chartTransform, chartToWorld, chartCourseBody, chartDefaultSelection, CHART_TILT } from './hud.js';
import { createAudio } from './audio.js';
import { mulberry32, randomSeedString } from './rng.js';
import { sprite, drawSprite, PLANET_SPRITES, PLANET_DRAW_SCALE } from './assets.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seedParam = params.get('seed') || null;
const shotParam = params.get('shot') || null;

let W = 1280;
let H = 800;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.floor(W * dpr);
  canvas.height = Math.floor(H * dpr);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// ---- state ------------------------------------------------------------------
function newRun(seedString) {
  const system = generateSystem(seedString);
  const ship = createShip(system);
  ship.sprite = paintMothSprite();
  const storm = createStorm(system.gate);
  initStormFlames(storm, 1234);
  const state = {
    mode: 'title',
    time: 0,
    system,
    ship,
    storm,
    scan: createScan(),
    audio: createAudio(),
    fuel: 100,
    hull: 100,
    data: 0,
    cargoUnits: 0,
    cargoValue: 0,
    landed: null,
    found: new Set(),
    worldsLanded: new Set(),
    upgrades: { ionLace: false, longEye: false, stormChart: false },
    survivor: false,
    artifactTaken: false,
    memory: [],
    log: [],
    choice: null,
    result: null,
    lastGrade: null,
    prompt: null,
    navTarget: null,
    navBody: null,
    chartView: { fx: 0, fy: 0, zoom: 1 },
    chartSel: { kind: 'gate', ref: system.gate },
    stormWarning: false,
    shake: 0,
    particles: [],
    camera: { x: ship.x, y: ship.y, zoom: 0.5 },
    input: { left: false, right: false, thrust: false, brake: false, scan: false, interact: false },
    visualRng: mulberry32(987654321),
    addLog(text, tone, icon) {
      this.log.push({ text, tone: tone || 'good', icon: icon || null, t: this.time });
      if (this.log.length > 40) this.log.shift();
    },
    setStatus(text) { statusEl.textContent = text; },
  };
  state.addLog('LAUNCH — THE MOTH CLEARS THE INNER REACH', 'good', 'longEye');
  return state;
}

let state = newRun(seedParam || randomSeedString(mulberry32((Math.random() * 1e9) | 0)));

// ---- input ------------------------------------------------------------------
const KEYMAP = {
  KeyW: 'thrust', ArrowUp: 'thrust',
  KeyS: 'brake', ArrowDown: 'brake',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'scan',
  KeyE: 'interact',
};
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  state.audio.unlock();
  const mapped = KEYMAP[e.code];
  if (mapped) {
    state.input[mapped] = true;
    if (e.code === 'Space') e.preventDefault();
  }
  if (e.code === 'KeyM' || e.code === 'Tab') {
    e.preventDefault();
    if (state.mode === 'playing') { state.mode = 'chart'; validateChartSel(); }
    else if (state.mode === 'chart') state.mode = 'playing';
  }
  if (e.code === 'KeyE') tryInteract();
  if (e.code === 'Enter') {
    if (state.mode === 'title') startRun();
    else if (state.mode === 'result') restartRun(true);
    else if (state.mode === 'chart') applyChartCourse();
  }
  if (e.code === 'KeyR' && state.mode === 'result') restartRun(false);
  if (state.mode === 'choice' && (e.code === 'Digit1' || e.code === 'Numpad1')) resolveChoice(state, 0);
  if (state.mode === 'choice' && (e.code === 'Digit2' || e.code === 'Numpad2')) resolveChoice(state, 1);
  if (e.code === 'Escape' && state.mode === 'chart') state.mode = 'playing';
});
window.addEventListener('keyup', (e) => {
  const mapped = KEYMAP[e.code];
  if (mapped) state.input[mapped] = false;
});
canvas.addEventListener('mousedown', (e) => {
  state.audio.unlock();
  if (state.mode === 'title') { startRun(); return; }
  if (state.mode === 'result') { restartRun(true); return; }
  if (state.mode === 'choice') {
    // Click a choice card (matches renderChoice's 660x420 modal).
    const w = 660;
    const h = 420;
    const x = (W - w) / 2;
    const y = (H - h) / 2;
    if (e.clientX >= x + 30 && e.clientX <= x + w - 30) {
      if (e.clientY >= y + 196 && e.clientY <= y + 292) resolveChoice(state, 0);
      else if (e.clientY >= y + 304 && e.clientY <= y + 400) resolveChoice(state, 1);
    }
    return;
  }
  if (state.mode === 'chart') {
    // The SET COURSE button first; anywhere else starts a potential
    // drag-pan, resolved on mouseup (a still press is a selection).
    const [bx, by, bw, bh] = chartSetCourseRect(viewTransform());
    if (e.clientX >= bx && e.clientX <= bx + bw && e.clientY >= by && e.clientY <= by + bh) {
      applyChartCourse();
      return;
    }
    chartDrag = {
      x: e.clientX, y: e.clientY,
      fx: state.chartView.fx, fy: state.chartView.fy, moved: false,
    };
    return;
  }
  if (state.mode !== 'playing') return;
  // Click a signal to set course: nearest signal near the click.
  const view = viewTransform();
  const wx = (e.clientX - W / 2) / view.zoom + view.x;
  const wy = (e.clientY - H / 2) / view.zoom + view.y;
  let best = null;
  let bestD = 130;
  for (const s of state.system.signals) {
    if (s.done || s.swallowed) continue;
    const d = Math.hypot(s.x - wx, s.y - wy);
    if (d < bestD) { bestD = d; best = s; }
  }
  state.navTarget = best;
  if (best) state.navBody = null;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- chart interaction: drag to pan, wheel to zoom, click to select -------
let chartDrag = null;
window.addEventListener('mousemove', (e) => {
  if (!chartDrag || state.mode !== 'chart') return;
  const dx = e.clientX - chartDrag.x;
  const dy = e.clientY - chartDrag.y;
  if (Math.hypot(dx, dy) > 4) chartDrag.moved = true;
  if (!chartDrag.moved) return;
  const t = chartTransform(state, viewTransform());
  state.chartView.fx = clampChartFocus(chartDrag.fx - dx / t.scale);
  state.chartView.fy = clampChartFocus(chartDrag.fy - dy / (t.scale * t.tilt));
});
window.addEventListener('mouseup', (e) => {
  if (chartDrag && state.mode === 'chart' && !chartDrag.moved) {
    const pick = chartPick(state, viewTransform(), e.clientX, e.clientY);
    if (pick) state.chartSel = pick;
  }
  chartDrag = null;
});
canvas.addEventListener('wheel', (e) => {
  if (state.mode !== 'chart') return;
  e.preventDefault();
  const view = viewTransform();
  const [wx, wy] = chartToWorld(state, view, e.clientX, e.clientY);
  const cv = state.chartView;
  cv.zoom = Math.max(0.75, Math.min(3.2, cv.zoom * Math.exp(-e.deltaY * 0.0012)));
  // Keep the world point under the cursor pinned while zooming.
  const t = chartTransform(state, view);
  cv.fx = clampChartFocus(wx - (e.clientX - t.cx) / t.scale);
  cv.fy = clampChartFocus(wy - (e.clientY - t.cy) / (t.scale * t.tilt));
}, { passive: false });

function clampChartFocus(v) {
  return Math.max(-4600, Math.min(4600, v));
}

function validateChartSel() {
  const sel = state.chartSel;
  if (!sel || (sel.kind === 'signal' && (sel.ref.done || sel.ref.swallowed))) {
    state.chartSel = chartDefaultSelection(state);
  }
}

// The detail panel's SET COURSE button (and Enter in chart mode): plot
// the course for the selected object and return to flight. Signals use
// the flight-proven navTarget; bodies (planet, star, Gate) use navBody,
// which the world renderer draws as the same gold route. Pressing it on
// the object already plotted clears the course instead.
function applyChartCourse() {
  const sel = state.chartSel;
  if (!sel) return;
  if (sel.kind === 'signal') {
    if (state.navTarget === sel.ref) state.navTarget = null;
    else { state.navTarget = sel.ref; state.navBody = null; }
  } else {
    const body = chartCourseBody(state, sel);
    if (!body) return;
    if (state.navBody && state.navBody.name === body.name &&
      Math.hypot(state.navBody.x - body.x, state.navBody.y - body.y) < 1) {
      state.navBody = null;
    } else {
      state.navBody = body;
      state.navTarget = null;
    }
  }
  state.mode = 'playing';
}

function startRun() {
  state.mode = 'playing';
  state.setStatus('Surveying the Farlight Reach.');
}
function restartRun(newSeed) {
  const seed = newSeed ? randomSeedString(mulberry32((Math.random() * 1e9) | 0)) : state.system.seedString;
  const grade = state.result && state.result.grade;
  state = newRun(seed);
  state.lastGrade = grade;
  state.mode = 'playing';
}

function tryInteract() {
  if (state.mode !== 'playing') return;
  if (state.landed) return; // on the surface, E gathers at a node (updateSurface)
  // A slow approach to a world offers the landing first: setting down
  // is the deliberate act the E key means here.
  const cand = landingCandidate(state);
  if (cand) { landOn(state, cand.planet); return; }
  const near = nearestSignal();
  if (!near) return;
  if (DISCOVERY_TYPES[near.signal.type].mine && !near.signal.closeScanned) {
    state.addLog(DISCOVERY_TYPES[near.signal.type].name + ' — SCAN IT CLOSE FIRST', 'warn', near.signal.type);
    return;
  }
  applyDiscovery(state, near.signal);
}

function nearestSignal() {
  let best = null;
  let bestD = Infinity;
  for (const s of state.system.signals) {
    if (s.done || s.swallowed) continue;
    const d = Math.hypot(s.x - state.ship.x, s.y - state.ship.y);
    const range = interactionRange(s);
    if (d < range && d < bestD) { bestD = d; best = s; }
  }
  return best ? { signal: best, dist: bestD } : null;
}

// ---- win / lose ---------------------------------------------------------------
function checkEnd() {
  const ship = state.ship;
  // Win: through the Gate with enough data.
  const gd = Math.hypot(ship.x - state.system.gate.x, ship.y - state.system.gate.y);
  if (gd < state.system.gate.radius * 0.85) {
    if (state.data >= GATE_DATA_REQUIRED) return endRun(true, 'win');
    state.gateLockedMsg = 'GATE SEALED — NEED ' + GATE_DATA_REQUIRED + ' DATA (HAVE ' + Math.floor(state.data) + ')';
    state.gateLockedAt = state.time;
    // Push the ship gently back out so it does not sit inside the ring.
    // (gd can be 0 if the ship lands dead-centre: guard the division.)
    const nx = gd > 0.01 ? (ship.x - state.system.gate.x) / gd : 1;
    const ny = gd > 0.01 ? (ship.y - state.system.gate.y) / gd : 0;
    ship.x = state.system.gate.x + nx * state.system.gate.radius;
    ship.y = state.system.gate.y + ny * state.system.gate.radius;
    ship.vx = nx * 60;
    ship.vy = ny * 60;
    return;
  }
  if (state.hull <= 0) return endRun(false, 'hull');
  if (state.storm.secondsLeft <= 0) return endRun(false, 'storm');
  const speed = Math.hypot(ship.vx, ship.vy);
  if (state.fuel <= 0 && speed < 8) return endRun(false, 'adrift');
}

function endRun(win, reason) {
  const score = state.data
    + (state.survivor ? 150 : 0)
    + (state.artifactTaken ? 150 : 0)
    + state.cargoValue
    + state.hull * 0.5 + state.fuel * 0.5;
  const titles = {
    hull: 'HULL BREACH',
    storm: 'SWALLOWED BY THE STORM',
    adrift: 'ADRIFT IN THE DARK',
  };
  const flavors = {
    hull: 'The Moth came apart where she flew. The log ends at her last position.',
    storm: 'The Flare Front closed the Gate first. No way home, and the map never made it back.',
    adrift: 'Fuel gone, drift endless. The emergency beacon blinks into nothing.',
  };
  state.result = {
    win,
    reason,
    title: win ? 'SURVEY COMPLETE' : titles[reason],
    flavor: win ? '' : flavors[reason],
    grade: win ? gradeFor(score) : null,
    score,
  };
  state.mode = 'result';
  state.lastGrade = state.result.grade;
  if (win) {
    state.addLog('FAR GATE — SURVEY COMPLETE, GRADE ' + state.result.grade, 'good', 'artifact');
    state.audio.win();
  } else {
    state.addLog(state.result.title + ' — RUN OVER', 'bad', 'mine');
    state.audio.lose();
  }
  state.setStatus(win ? 'Survey complete. Grade ' + state.result.grade + '.' : state.result.title + '.');
}

// ---- update -------------------------------------------------------------------
function update(dt) {
  state.time += dt;
  if (state.mode === 'title' || state.mode === 'chart' || state.mode === 'result' || state.mode === 'choice') {
    // The world idles behind title/chart/result: planets drift on, the
    // storm does not advance while charting.
    if (state.mode === 'title') {
      // Slow cinematic drift across the system on the title screen.
      state.camera.x = Math.cos(state.time * 0.02) * 900;
      state.camera.y = Math.sin(state.time * 0.017) * 700;
    }
    if (state.mode === 'chart') {
      // WASD / arrows pan the chart's focus (the same keys that fly
      // the ship — the chart is a held-time view, so nothing burns).
      const sp = (1500 / state.chartView.zoom) * dt;
      const spy = sp / CHART_TILT;
      if (state.input.left) state.chartView.fx -= sp;
      if (state.input.right) state.chartView.fx += sp;
      if (state.input.thrust) state.chartView.fy -= spy;
      if (state.input.brake) state.chartView.fy += spy;
      state.chartView.fx = clampChartFocus(state.chartView.fx);
      state.chartView.fy = clampChartFocus(state.chartView.fy);
    }
    return;
  }
  if (state.landed) {
    // On a world's surface: she drives its ground and gathers at its
    // nodes, but the storm does not wait for her — it advances,
    // swallows and burns exactly as it does in flight. That is the
    // price of ground.
    updateSurface(state, dt);
    state.audio.setThrottle(0);
    updateStorm(state.storm, dt, state);
  } else {
    // Ship.
    updateShip(state.ship, state.input, dt, state);
    state.audio.setThrottle(state.ship.throttle);
    // Scan.
    const newly = updateScan(state.scan, state.input, dt, state, state.time);
    for (const s of newly) {
      const def = DISCOVERY_TYPES[s.type];
      state.addLog(def.name + ' — ' + def.answer, 'good', s.type);
    }
    // Storm.
    updateStorm(state.storm, dt, state);
    // Mines.
    for (const s of state.system.signals) mineProximity(state, s);
    // Collisions.
    for (const p of state.system.planets) collidePlanet(state.ship, p, state);
    for (const rock of state.system.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      collideAsteroid(state.ship, rock, state);
    }
    // Prompt: a landing on offer outranks a signal's claim — the two
    // are never in reach at once (signals keep clear of worlds), but
    // the deliberate act wins the key either way.
    const cand = landingCandidate(state);
    if (cand) {
      state.prompt = landPrompt(cand.planet);
    } else {
      const near = nearestSignal();
      state.prompt = near ? promptFor(near.signal, state) : null;
    }
  }
  // Gate lock message fades.
  if (state.gateLockedAt && state.time - state.gateLockedAt > 4) state.gateLockedMsg = null;
  // Particles: engine sparkle + storm embers near the wall.
  spawnParticles(dt);
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  // Camera follows the ship, eased.
  const cam = state.camera;
  cam.x += (state.ship.x - cam.x) * Math.min(1, dt * 3.2);
  cam.y += (state.ship.y - cam.y) * Math.min(1, dt * 3.2);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
  checkEnd();
}

function spawnParticles(dt) {
  const rng = state.visualRng;
  if (state.ship.throttle > 0 && rng() < dt * 40) {
    const a = state.ship.angle + Math.PI + (rng() - 0.5) * 0.5;
    state.particles.push({
      x: state.ship.x + Math.cos(state.ship.angle) * -52,
      y: state.ship.y + Math.sin(state.ship.angle) * -52,
      vx: Math.cos(a) * 120 + state.ship.vx * 0.3,
      vy: Math.sin(a) * 120 + state.ship.vy * 0.3,
      life: 0.5 + rng() * 0.4, size: 1.5 + rng() * 2.5,
      color: rng() < 0.5 ? '255,180,80' : '255,120,40',
    });
  }
  if (state.stormWarning && rng() < dt * 60) {
    state.particles.push({
      x: state.ship.x + (rng() - 0.5) * 200,
      y: state.ship.y + (rng() - 0.5) * 200,
      vx: -60 - rng() * 80, vy: (rng() - 0.5) * 60,
      life: 0.4 + rng() * 0.5, size: 1 + rng() * 2,
      color: '255,90,20',
    });
  }
}

// ---- render -------------------------------------------------------------------
function viewTransform() {
  const cam = state.camera;
  let sx = 0;
  let sy = 0;
  if (state.shake > 0) {
    sx = (state.visualRng() - 0.5) * state.shake;
    sy = (state.visualRng() - 0.5) * state.shake;
  }
  return { x: cam.x + sx, y: cam.y + sy, zoom: cam.zoom, w: W, h: H };
}

// Callout cards (spec §5c): name, then the answer — what an object is
// worth, its condition, its cost — on painted glass. Cards are QUEUED in
// world space during the world pass and PLACED in screen space after it:
// stamping each card at a fixed offset above its object made the course
// card and the target's own card stack into one colliding pile (Cio's
// "kotak banner yang tabrakan"). The placer tries eight
// anchor sides per card, in priority order (course > signal > planet),
// and takes the first that clears every HUD panel and every card already
// placed; a leader line ties the card back to its object.
let calloutQueue = [];

function queueCallout(wx, wy, title, line, color, prio) {
  calloutQueue.push({ wx, wy, title, line, color, prio });
}

function hudObstacles() {
  // The fixed HUD furniture a callout may never cover (gameplay layout).
  const list = [
    [8, 6, 230, 128],                    // FUEL / HULL panel
    [W / 2 - 350, 4, 700, 92],           // gate clock + mechanism banner
    [W - 240, 6, 226, 88],               // SURVEY DATA panel
    [W - 276, 96, 262, 318],             // SURVEY LOG panel + THE MOTH REMEMBERS below it
    [8, 132, 230, 316],                  // SHIP ACTIONS panel
    [8, 444, 230, 164],                  // SELECTED TARGET card
    [8, H - 156, 328, 148],              // mini chart
    [336, H - 82, W - 350, 74],          // findings bar + ledger
    [W - 480, H - 104, 466, 22],         // hint line
  ];
  // The surface bar joins the furniture while she is set down.
  if (state.landed) list.push([0, H - 66, W, 66]);
  return list;
}

function drawCallouts(view) {
  if (!calloutQueue.length) return;
  const items = [];
  for (const c of calloutQueue) {
    const ax = (c.wx - view.x) * view.zoom + W / 2;
    const ay = (c.wy - view.y) * view.zoom + H / 2;
    if (ax < -80 || ax > W + 80 || ay < -80 || ay > H + 80) continue;
    ctx.font = '700 15px system-ui, sans-serif';
    const tw = ctx.measureText(c.title).width;
    ctx.font = '600 12.5px system-ui, sans-serif';
    const lw = ctx.measureText(c.line).width;
    items.push({ ...c, ax, ay, w: Math.max(tw, lw) + 22, h: 42 });
  }
  items.sort((a, b) => a.prio - b.prio);
  const solids = hudObstacles();
  const placed = [];
  const overlapArea = (r, boxes, pad) => {
    let area = 0;
    for (const b of boxes) {
      const ox = Math.min(r[0] + r[2], b[0] + b[2] + pad) - Math.max(r[0], b[0] - pad);
      const oy = Math.min(r[1] + r[3], b[1] + b[3] + pad) - Math.max(r[1], b[1] - pad);
      if (ox > 0 && oy > 0) area += ox * oy;
    }
    return area;
  };
  // Placement pass: greedy per card, in priority order.
  for (const it of items) {
    const { ax, ay, w, h } = it;
    const g = 16;
    const cands = [
      [ax - w / 2, ay - g - h],            // above (the classic spot)
      [ax - w / 2, ay + g],                // below
      [ax + g, ay - h / 2],                // right
      [ax - g - w, ay - h / 2],            // left
      [ax + g * 0.7, ay - g - h],          // above-right
      [ax - g * 0.7 - w, ay - g - h],      // above-left
      [ax + g * 0.7, ay + g],              // below-right
      [ax - g * 0.7 - w, ay + g],          // below-left
      [ax - w / 2, ay - g - h - 58],       // far above (stacking escape)
      [ax - w / 2, ay + g + 58],           // far below
      [ax + g + 58, ay - h / 2],           // far right
      [ax - g - 58 - w, ay - h / 2],       // far left
      [ax + g * 0.7, ay - g - h - 58],     // far above-right
      [ax - g * 0.7 - w, ay - g - h - 58], // far above-left
    ];
    let best = null;
    let bestScore = Infinity;
    for (const [bx, by] of cands) {
      const r = [bx, by, w, h];
      // HUD furniture is a hard wall: any touch of a panel costs
      // two orders of magnitude more than touching another card, so a
      // card only ever lands on a panel when every side is walled in.
      let score = overlapArea(r, solids, 2) * 100 + overlapArea(r, placed, 6) * 3;
      if (bx < 6 || by < 6 || bx + w > W - 6 || by + h > H - 6) score += 1000000;
      if (score < bestScore) { bestScore = score; best = r; }
      if (score === 0) break;
    }
    placed.push(best);
    it.rect = best;
  }
  // Relaxation pass: the greedy pass alone can still corner a
  // card when anchors converge mid-flight (the cover's course + target
  // cards met this way). Any card still touching a panel or a sibling is
  // nudged — lowest priority first — along a fixed ladder of shifts
  // until it is clear or nothing improves. Deterministic: fixed order,
  // fixed ladder, first improvement wins.
  const totalOverlap = (r, self) => {
    let s = overlapArea(r, solids, 2) * 100;
    for (const o of items) {
      if (o === self || !o.rect) continue;
      s += overlapArea(r, [o.rect], 6) * 3;
    }
    if (r[0] < 6 || r[1] < 6 || r[0] + r[2] > W - 6 || r[1] + r[3] > H - 6) s += 1000000;
    return s;
  };
  const SHIFTS = [
    [0, -8], [0, 8], [-8, 0], [8, 0], [0, -20], [0, 20], [-20, 0], [20, 0],
    [-14, -14], [14, -14], [-14, 14], [14, 14], [0, -44], [0, 44],
    [-44, 0], [44, 0], [0, -80], [0, 80], [-80, 0], [80, 0],
    [-60, -44], [60, -44], [-60, 44], [60, 44],
  ];
  for (let iter = 0; iter < 24; iter++) {
    let moved = false;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      let cur = totalOverlap(it.rect, it);
      if (cur === 0) continue;
      for (const [dx, dy] of SHIFTS) {
        const r = [it.rect[0] + dx, it.rect[1] + dy, it.rect[2], it.rect[3]];
        const s = totalOverlap(r, it);
        if (s < cur) { it.rect = r; cur = s; moved = true; break; }
      }
    }
    if (!moved) break;
  }
  // Draw pass.
  ctx.save();
  for (const it of items) {
    const { ax, ay, w } = it;
    const [x, y] = it.rect;
    const h = it.h;
    // Leader line from the card's nearest edge to the object's anchor.
    const nx = Math.max(x, Math.min(ax, x + w));
    const ny = Math.max(y, Math.min(ay, y + h));
    ctx.strokeStyle = it.color;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(nx, ny);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(ax, ay, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = it.color;
    ctx.fill();
    // The card itself, on painted glass.
    ctx.fillStyle = 'rgba(5,12,24,0.82)';
    ctx.strokeStyle = it.color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8f4f2';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(it.title, x + w / 2, y + 18);
    ctx.fillStyle = it.color;
    ctx.font = '600 12.5px system-ui, sans-serif';
    ctx.fillText(it.line, x + w / 2, y + 35);
  }
  ctx.restore();
  // Verification hook: where every card landed this frame.
  window.__calloutRects = items.map((i) => ({ title: i.title, rect: i.rect }));
}

function render() {
  const view = viewTransform();
  // Set down on a world, the surface is the scene: its own side view,
  // its own bar — the orbital world waits for the lift-off.
  if (state.mode === 'playing' && state.landed && state.landed.surface) {
    renderSurface(ctx, state, view);
    renderHUD(ctx, state, view);
    return;
  }
  calloutQueue = [];
  // Deep space background: the painted nebula backdrop, drifting slowly
  // against the camera, under a soft indigo wash.
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, W, H);
  const backdrop = sprite('backdrop');
  if (backdrop) {
    const scale = Math.max(W / backdrop.naturalWidth, H / backdrop.naturalHeight);
    const bw = backdrop.naturalWidth * scale;
    const bh = backdrop.naturalHeight * scale;
    const ox = -((view.x * 0.016) % bw + bw) % bw;
    const oy = -((view.y * 0.016) % bh + bh) % bh;
    for (let x = ox - bw; x < W; x += bw) {
      for (let y = oy - bh; y < H; y += bh) {
        ctx.drawImage(backdrop, x, y, bw, bh);
      }
    }
  }
  const bg = ctx.createRadialGradient(W * 0.7, H * 0.3, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
  bg.addColorStop(0, 'rgba(24,48,86,0.34)');
  bg.addColorStop(0.6, 'rgba(10,18,40,0.16)');
  bg.addColorStop(1, 'rgba(4,6,15,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // A nearer painted nebula layer: keyed wisps drifting at a faster
  // parallax than the backdrop, so the void has depth — near gas, far
  // stars. The wisp fades to transparency at its rim, so the tiles blend.
  const wisp = sprite('nebulaWisp');
  if (wisp) {
    const ww = 1150;
    const wh = ww * wisp.naturalHeight / wisp.naturalWidth;
    const ox = -((view.x * 0.045) % ww + ww) % ww;
    const oy = -((view.y * 0.045) % wh + wh) % wh;
    ctx.save();
    ctx.globalAlpha = 0.42;
    for (let x = ox - ww; x < W; x += ww) {
      for (let y = oy - wh; y < H; y += wh) {
        ctx.drawImage(wisp, x, y, ww, wh);
      }
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(view.zoom, view.zoom);
  ctx.translate(-view.x, -view.y);

  // Nebula clouds, soft colour in the dark between stars.
  for (const nb of state.system.nebulae) {
    const g = ctx.createRadialGradient(nb.x, nb.y, 0, nb.x, nb.y, nb.radius);
    g.addColorStop(0, `rgba(${nb.color},${nb.alpha})`);
    g.addColorStop(1, `rgba(${nb.color},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(nb.x - nb.radius, nb.y - nb.radius, nb.radius * 2, nb.radius * 2);
  }
  // Starfield (parallax by layer, twinkling).
  for (const s of state.system.stars) {
    const px = s.x + view.x * 0.04 * s.layer;
    const py = s.y + view.y * 0.04 * s.layer;
    const tw = 0.5 + 0.5 * Math.sin(state.time * 1.4 + s.tw);
    ctx.fillStyle = `rgba(226,232,240,${0.35 + tw * 0.5})`;
    ctx.fillRect(px, py, s.r, s.r);
  }
  // Zone rings, faint: all ten, each in its own colour.
  ctx.lineWidth = 3;
  for (const z of ZONES) {
    ctx.strokeStyle = z.color + '1a';
    ctx.beginPath(); ctx.arc(0, 0, z.r1, 0, Math.PI * 2); ctx.stroke();
  }

  // Star.
  const st = state.system.star;
  ctx.drawImage(st.sprite.canvas, st.x - st.radius - st.sprite.pad, st.y - st.radius - st.sprite.pad);

  // Viewport culling at the new scale: with 150 sites, only what the
  // camera can see is drawn or callout-queued each frame.
  const viewHW = (W / 2) / view.zoom + 320;
  const viewHH = (H / 2) / view.zoom + 320;
  const inView = (x, y, m) => Math.abs(x - view.x) < viewHW + m && Math.abs(y - view.y) < viewHH + m;

  // Orbit rings for every world (cheap arcs, always drawn), then the
  // planets themselves, culled to the camera.
  ctx.strokeStyle = 'rgba(148,163,184,0.14)';
  ctx.lineWidth = 1;
  for (const p of state.system.planets) {
    ctx.beginPath();
    ctx.arc(0, 0, p.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Planets: the painted worlds when loaded, else the procedural
  // sprites; a callout chip names each world.
  for (const p of state.system.planets) {
    if (!inView(p.x, p.y, p.radius * 3)) continue;
    const painted = PLANET_SPRITES[p.key] ? sprite(PLANET_SPRITES[p.key]) : null;
    if (painted) {
      const dw = p.radius * PLANET_DRAW_SCALE[p.key];
      const dh = dw * painted.naturalHeight / painted.naturalWidth;
      ctx.drawImage(painted, p.x - dw / 2, p.y - dh / 2, dw, dh);
    } else {
      ctx.drawImage(p.sprite.canvas, p.x - p.radius - p.sprite.pad, p.y - p.radius - p.sprite.pad);
    }
    const summary = matSummary(p);
    queueCallout(p.x, p.y - p.radius - 6, p.name,
      summary
        ? zoneOf(p.x, p.y).name + ' · ' + summary.text
        : zoneOf(p.x, p.y).name + ' · STRIPPED', p.colors[0], 2);
  }

  // Asteroids.
  for (const rock of state.system.asteroids) {
    if (!inView(rock.x, rock.y, 60)) continue;
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = `rgb(${Math.floor(96 * rock.shade)},${Math.floor(88 * rock.shade)},${Math.floor(80 * rock.shade)})`;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const rr = rock.radius * (0.75 + ((i * 37) % 10) / 28);
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,190,170,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // Gate.
  renderGate(ctx, state.system.gate, state, state.time);

  // Signals.
  for (const s of state.system.signals) {
    if (s.done || s.swallowed) continue;
    if (!inView(s.x, s.y, 160)) continue;
    const def = DISCOVERY_TYPES[s.type];
    const pulse = s.identified ? 0.75 + Math.sin(state.time * 2.4 + s.id) * 0.25 : 0.3;
    if (s.identified) {
      // Halo + painted sprite + callout card: the scan has answered.
      ctx.save();
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 40 + Math.sin(state.time * 2 + s.id) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      drawSignalIcon(ctx, s.type, s.x, s.y, s.type === 'derelict' ? 62 : 92, { lit: true });
      queueCallout(s.x, s.y - 55, def.name, def.answer, def.color, 1);
    } else {
      // Un-scanned: a painted shroud of nebula mist with a rim of light —
      // a place, not a placeholder — and no label to give it away.
      ctx.save();
      ctx.globalAlpha = 0.55 + pulse * 0.45;
      if (!drawSprite(ctx, 'shrouded', s.x, s.y, 96, 96)) {
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 9 + Math.sin(state.time * 2 + s.id) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      if (s.survivorWarned) {
        // REMEMBERED DANGER: a rescued soul named this mine before it
        // could wake — a red ward ring over its shroud (memory.js).
        ctx.save();
        ctx.strokeStyle = 'rgba(248,113,113,0.9)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 58 + Math.sin(state.time * 3 + s.id) * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#f87171';
        ctx.beginPath();
        ctx.moveTo(s.x, s.y - 80);
        ctx.lineTo(s.x + 11, s.y - 59);
        ctx.lineTo(s.x - 11, s.y - 59);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#1a0505';
        ctx.font = '800 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', s.x, s.y - 63);
        ctx.restore();
      }
    }
  }

  // Nav target route line.
  if (state.navTarget && !state.navTarget.done && !state.navTarget.swallowed) {
    const t = state.navTarget;
    ctx.save();
    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = 'rgba(245,185,66,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(state.ship.x, state.ship.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(245,185,66,0.9)';
    ctx.beginPath();
    ctx.arc(t.x, t.y, 30 + Math.sin(state.time * 3) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    // The course callout: distance and the fuel the burn will cost.
    // Highest placement priority — the placer gives it first pick of the
    // anchor sides, so it never stacks onto the target's own card again.
    const dist = Math.hypot(t.x - state.ship.x, t.y - state.ship.y);
    const fuelEst = Math.max(1, Math.round(dist * 0.016));
    queueCallout(t.x, t.y - 55, 'COURSE — ' + DISCOVERY_TYPES[t.type].name,
      'DIST ' + Math.round(dist) + ' · FUEL ≈ ' + fuelEst + ' TO BURN', '#f5b942', 0);
  }

  // A course plotted from the chart to a body (planet, star, Gate):
  // the same gold route furniture, drawn for state.navBody.
  if (state.navBody) {
    const b = state.navBody;
    ctx.save();
    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = 'rgba(245,185,66,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(state.ship.x, state.ship.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(245,185,66,0.9)';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 34 + Math.sin(state.time * 3) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    const dist = Math.hypot(b.x - state.ship.x, b.y - state.ship.y);
    const fuelEst = Math.max(1, Math.round(dist * 0.016));
    queueCallout(b.x, b.y - 55, 'COURSE — ' + b.name,
      'DIST ' + Math.round(dist) + ' · FUEL ≈ ' + fuelEst + ' TO BURN', '#f5b942', 0);
  }

  // Drift projection: where the ship will go if the engine stays off.
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  if (speed > 12 && state.mode === 'playing') {
    ctx.save();
    ctx.setLineDash([4, 12]);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(state.ship.x, state.ship.y);
    const px = state.ship.x + state.ship.vx * 2.6;
    const py = state.ship.y + state.ship.vy * 2.6;
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Scan pulse.
  renderScan(ctx, state.scan, state.ship, state.time);

  // Particles.
  for (const pt of state.particles) {
    ctx.fillStyle = `rgba(${pt.color},${Math.max(0, pt.life * 1.6)})`;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }

  // The Moth. On the title screen the painted hero presides instead —
  // the in-world ship would drift across the menu's text.
  if (state.mode !== 'title') renderShip(ctx, state.ship, state.time);

  ctx.restore();

  // Storm wall in screen space, over the world, under the HUD.
  renderStorm(ctx, state.storm, view, state.time);

  // Gate-locked message.
  if (state.gateLockedMsg) {
    ctx.save();
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.gateLockedMsg, W / 2, H - 190);
    ctx.restore();
  }

  // Callout cards, placed collision-free in screen space — gameplay and
  // choice frames only. (On the title and result screens the world is a
  // backdrop; a stray planet callout must never leak onto the grade screen.)
  if (state.mode === 'playing' || state.mode === 'choice') drawCallouts(view);

  // Screens.
  if (state.mode === 'title') renderTitle(ctx, state, view);
  else if (state.mode === 'chart') renderChartView(ctx, state, view);
  else if (state.mode === 'choice') { renderHUD(ctx, state, view); renderChoice(ctx, state, view); }
  else if (state.mode === 'result') renderResult(ctx, state, view);
  else renderHUD(ctx, state, view);
}

// ---- loop -------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---- debug / shot hooks ------------------------------------------------------
// Shots and scripted playtests drive the game through this handle; it is the
// game's own state, never a mock renderer.
window.__farlight = {
  get state() { return state; },
  set state(s) { state = s; },
  newRun,
  startRun,
  applyDiscovery,
  resolveChoice,
  endRun,
};

// The shot director (shots.js) stages each screenshot scene.
import('./shots.js').then((m) => {
  if (shotParam) m.setupShot(shotParam, state);
}).catch((e) => console.error('shots failed', e));
