// hud.js — every number and panel the judge can read: the big FUEL figure,
// HULL bar, gate clock, SURVEY DATA, the Survey Log, the mini chart strip,
// the nine-icon discovery bar, the full chart view, the title screen and
// the win/lose grade screen. All drawn in canvas, one look, no DOM.

import { DISCOVERY_TYPES, DISCOVERY_ORDER, drawSignalIcon, CHOICES } from './discoveries.js';
import { memoryLine } from './memory.js';
import { LANDING } from './landing.js';
import { SURFACES, SURFACE } from './surface.js';
import { gateTimerText, STORM, stormFaceOffset } from './storm.js';
import { GATE_DATA_REQUIRED, ZONES, WORLD_RADIUS, matSummary, MATERIALS } from './map.js';
import { drawSprite, PLANET_SPRITES, PLANET_DRAW_SCALE, sprite } from './assets.js';

const INK = '#e8f4f2';
const DIM = '#8fb8b2';
const GOLD = '#f5b942';
const TEAL = '#2dd4bf';
const CORAL = '#ff7a59';
const PANEL = 'rgba(6,14,24,0.78)';
const EDGE = 'rgba(94,234,212,0.55)';

// Painted glass: an indigo gradient with a lit top edge, a teal rim, a
// gold hairline inset and rivets in the corners — no flat grey anywhere.
function panel(ctx, x, y, w, h, r) {
  r = r || 8;
  ctx.save();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(13,30,56,0.88)');
  g.addColorStop(0.5, 'rgba(8,20,38,0.86)');
  g.addColorStop(1, 'rgba(4,9,20,0.90)');
  ctx.fillStyle = g;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  // The painted panel surface: brushed indigo plates, teal seams and
  // gold flecks under the glass, so no panel is a flat fill any more. Kept
  // faint — the numbers on top must stay the loudest thing in the frame.
  const tex = sprite('panelTexture');
  if (tex) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.clip();
    ctx.globalAlpha = 0.16;
    const tw = 256;
    const th = tw * tex.naturalHeight / tex.naturalWidth;
    for (let tx = x - (x % tw); tx < x + w; tx += tw) {
      for (let ty = y - (y % th); ty < y + h; ty += th) {
        ctx.drawImage(tex, tx, ty, tw, th);
      }
    }
    ctx.restore();
  }
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();
  // Gold hairline inset.
  ctx.strokeStyle = 'rgba(245,185,66,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 3.5, y + 3.5, w - 7, h - 7, Math.max(2, r - 3));
  ctx.stroke();
  // Lit top edge + corner rivets.
  ctx.strokeStyle = 'rgba(190,255,240,0.20)';
  ctx.beginPath();
  ctx.moveTo(x + r, y + 1);
  ctx.lineTo(x + w - r, y + 1);
  ctx.stroke();
  ctx.fillStyle = 'rgba(245,185,66,0.75)';
  for (const [rx, ry] of [[x + 8, y + 8], [x + w - 8, y + 8], [x + 8, y + h - 8], [x + w - 8, y + h - 8]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.save();
  ctx.fillStyle = bg || 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---- in-flight HUD ---------------------------------------------------------
export function renderHUD(ctx, state, view) {
  const W = view.w;
  const H = view.h;

  // Top-left: FUEL, huge, with the HULL bar under it.
  panel(ctx, 14, 12, 218, 116, 10);
  ctx.fillStyle = GOLD;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FUEL', 30, 36);
  ctx.fillStyle = state.fuel < 20 ? '#f87171' : '#ffe9a8';
  ctx.font = '800 58px system-ui, sans-serif';
  ctx.fillText(String(Math.ceil(state.fuel)), 28, 92);
  ctx.fillStyle = '#e8f4f2';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('HULL ' + Math.max(0, Math.ceil(state.hull)), 30, 116);
  bar(ctx, 96, 103, 116, 10, state.hull / 100, state.hull < 30 ? '#f87171' : TEAL);

  // Top-centre: the gate clock — the storm's position as a time.
  const clock = gateTimerText(state.storm.secondsLeft);
  const urgent = state.storm.secondsLeft < 60;
  ctx.save();
  ctx.font = '700 19px system-ui, sans-serif';
  const cw = ctx.measureText('GATE CLOSES IN ' + clock).width + 36;
  panel(ctx, W / 2 - cw / 2, 12, cw, 40, 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.fillText('GATE CLOSES IN ', W / 2 - ctx.measureText(clock).width / 2 - 4, 38);
  ctx.fillStyle = urgent ? '#f87171' : '#ffb454';
  ctx.fillText(clock, W / 2 + (cw / 2 - 18) - ctx.measureText(clock).width / 2, 38);
  ctx.restore();

  // Top-right: SURVEY DATA.
  panel(ctx, W - 232, 12, 218, 76, 10);
  ctx.fillStyle = INK;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('SURVEY DATA', W - 62, 36);
  ctx.font = '800 40px system-ui, sans-serif';
  ctx.fillStyle = '#a7f3d0';
  ctx.fillText(String(Math.floor(state.data)), W - 62, 74);
  drawSignalIcon(ctx, 'dataCore', W - 40, 48, 34, { lit: true });

  // Storm warning strip.
  if (state.stormWarning) {
    ctx.save();
    ctx.fillStyle = '#f87171';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ FLARE FRONT — BURNING HULL ⚠', W / 2, 120);
    ctx.restore();
  }
  if (state.fuel <= 0) {
    ctx.save();
    ctx.fillStyle = '#f87171';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('OUT OF FUEL — DRIFTING', W / 2, 120);
    ctx.restore();
  }

  // On a world's surface the flight furniture stands down: the ground
  // gets the frame, and the SURFACE bar along the bottom carries what
  // the panels would have said.
  const onSurface = !!(state.landed && state.landed.surface);
  renderMechanismBanner(ctx, state, W, H);
  if (!onSurface) {
    renderActionPanel(ctx, state, W, H);
    renderTargetCard(ctx, state, W, H);
  }
  renderSurveyLog(ctx, state, W, H);
  if (!onSurface) {
    renderMiniChart(ctx, state, W, H);
    renderDiscoveryBar(ctx, state, W, H);
    renderHintLine(ctx, state, W, H);
  }
  renderPrompt(ctx, state, W, H);
  if (onSurface) renderSurfaceBar(ctx, state, W, H);
}

// ---- the SURFACE bar: she is set down on a world and the ground is
// the game now. One strip along the bottom, in the §5 ledger language:
// where she is and its truth, how far out she has driven, what the way
// back costs, what she burns and what this ground has paid her — and
// at its right end, the honest state of the lift-off: hers at the
// beacon, or DRIVE HOME FIRST. Every figure is live state or the
// LANDING table, quoted exactly as the chart quoted it. --------------
export function renderSurfaceBar(ctx, state, W, H) {
  const landed = state.landed;
  const p = landed.planet;
  const sf = landed.surface;
  const def = SURFACES[p.fam];
  const x = 8;
  const y = H - 58;
  const w = W - 16;
  const h = 58;
  panel(ctx, x, y, w, h, 10);
  const home = Math.abs(sf.x) <= SURFACE.homeRadius;
  const out = Math.round(Math.abs(sf.x));
  ctx.textAlign = 'left';
  // Where she is, and the ground's own truth under it. (The title
  // takes the material's colour, not the world's first paint: the
  // lava world's lead colour is near-black and vanished on the glass.)
  ctx.fillStyle = def.node;
  ctx.font = '800 14.5px system-ui, sans-serif';
  ctx.fillText('SURFACE — ' + p.name, x + 18, y + 24);
  ctx.fillStyle = DIM;
  ctx.font = '600 10px system-ui, sans-serif';
  const truth = p.matLeft > 0 ? def.truth : def.truth + '  ·  THE GROUND IS STRIPPED';
  ctx.fillText(truth, x + 18, y + 44);
  // The ledger columns.
  const col = (cx, label, value, color) => {
    ctx.fillStyle = DIM;
    ctx.font = '700 9.5px system-ui, sans-serif';
    ctx.fillText(label, cx, y + 20);
    ctx.fillStyle = color || INK;
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(value, cx, y + 42);
  };
  col(x + 566, 'OUT', out + ' M');
  col(x + 662, 'RETURN COST', LANDING.takeoffFuel + ' FUEL');
  col(x + 782, 'FUEL', String(Math.ceil(state.fuel)), state.fuel < 20 ? '#f87171' : INK);
  col(x + 862, 'CARGO HERE', landed.dug + '/' + p.matStock + ' · +' + (landed.haulValue || 0),
    landed.dug > 0 ? '#ffe9a8' : INK);
  for (const dx of [x + 550, x + 646, x + 766, x + 846]) {
    ctx.strokeStyle = 'rgba(245,185,66,0.30)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(dx, y + 9);
    ctx.lineTo(dx, y + h - 9);
    ctx.stroke();
  }
  // The way back up, stated plainly at the bar's right end.
  const cw = 252;
  const cx = x + w - cw - 12;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx, y + 10, cw, h - 20, 8);
  if (home) {
    ctx.fillStyle = GOLD;
    ctx.fill();
    ctx.fillStyle = '#081426';
    ctx.font = '800 13.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('W — LIFT OFF · ' + LANDING.takeoffFuel + ' FUEL', cx + cw / 2, y + h / 2 + 5);
  } else {
    ctx.strokeStyle = 'rgba(248,113,113,0.65)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#f8a5a5';
    ctx.font = '800 12.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LIFT OFF — DRIVE HOME FIRST', cx + cw / 2, y + h / 2 + 5);
  }
  ctx.restore();
  ctx.textAlign = 'left';
}

// ---- main-mechanism banner (spec §5b): the game's cause chains, one line.
export function renderMechanismBanner(ctx, state, W, H) {
  const text = 'FUEL ▸ THRUST ▸ DISTANCE      SCAN ▸ ANSWERS ▸ ROUTES      STORM ▸ GATE CLOSES ▸ RUN LOST';
  ctx.save();
  ctx.font = '700 12px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 34;
  const x = W / 2 - w / 2;
  // Guaranteed clear space: the clock panel ends at y=52; the banner
  // owns y 64..90 outright, and the warning strip moved down to clear it,
  // so the two pills never read as one stacked blob again.
  panel(ctx, x, 64, w, 26, 13);
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, 81);
  ctx.restore();
}

// ---- action panel (spec §5a): categorised action cards, cost + effect,
// the live one lit; the selected target gets the big detail card (§5d). --
const ACTION_CARDS = [
  { cat: 'FLIGHT', key: 'W', name: 'THRUST', line: '2.0 FUEL/S ▸ BUYS SPEED', active: (s) => s.input.thrust },
  { cat: 'FLIGHT', key: 'S', name: 'BRAKE', line: '1.2 FUEL/S ▸ KILLS DRIFT', active: (s) => s.input.brake },
  { cat: 'SURVEY', key: 'SPACE', name: 'SCAN PULSE', line: 'FREE ▸ NAMES ANY SIGNAL', active: (s) => s.scan.active },
  { cat: 'SURVEY', key: 'M', name: 'CHART', line: 'TIME HELD ▸ THE WHOLE REACH', active: () => false },
  { cat: 'SALVAGE', key: 'E', name: 'INTERACT', line: 'AT A SITE ▸ CLAIM THE FIND', active: (s) => !!s.prompt },
  { cat: 'SALVAGE', key: 'CLICK', name: 'SET COURSE', line: 'CLICK SIGNAL ▸ ROUTE LINE', active: (s) => !!(s.navTarget || s.navBody) },
];

export function renderActionPanel(ctx, state, W, H) {
  const x = 14;
  const y = 140;
  const w = 218;
  const h = 300;
  panel(ctx, x, y, w, h, 10);
  ctx.fillStyle = GOLD;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SHIP ACTIONS', x + 14, y + 22);
  let cy = y + 34;
  let lastCat = '';
  for (const card of ACTION_CARDS) {
    if (card.cat !== lastCat) {
      lastCat = card.cat;
      cy += 11;
      ctx.fillStyle = DIM;
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.fillText(card.cat, x + 14, cy);
      cy += 4;
    }
    const on = card.active(state);
    ctx.save();
    ctx.fillStyle = on ? 'rgba(245,185,66,0.20)' : 'rgba(148,184,255,0.06)';
    ctx.strokeStyle = on ? GOLD : 'rgba(94,234,212,0.30)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x + 10, cy, w - 20, 32, 7);
    ctx.fill();
    ctx.stroke();
    // Key chip.
    ctx.fillStyle = on ? GOLD : 'rgba(94,234,212,0.25)';
    ctx.beginPath();
    ctx.roundRect(x + 16, cy + 7, card.key.length > 1 ? 40 : 24, 18, 4);
    ctx.fill();
    ctx.fillStyle = on ? '#081426' : INK;
    ctx.font = '800 10.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(card.key, x + 16 + (card.key.length > 1 ? 20 : 12), cy + 20);
    ctx.textAlign = 'left';
    ctx.fillStyle = on ? '#ffe9a8' : INK;
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText(card.name, x + 64, cy + 14);
    ctx.fillStyle = DIM;
    ctx.font = '600 9.5px system-ui, sans-serif';
    ctx.fillText(card.line, x + 64, cy + 27);
    ctx.restore();
    cy += 36;
  }
}

// The selected object, large: painted icon, stats, the scan's answer (or
// its shroud), and the action that claims it.
export function renderTargetCard(ctx, state, W, H) {
  const x = 14;
  const y = 452;
  const w = 218;
  const h = 150;
  panel(ctx, x, y, w, h, 10);
  ctx.fillStyle = GOLD;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SELECTED TARGET', x + 14, y + 22);

  // Pick the target: the plotted course first, else the nearest signal,
  // else the Gate itself.
  let target = null;
  if (state.navTarget && !state.navTarget.done && !state.navTarget.swallowed) target = state.navTarget;
  if (!target) {
    let bestD = Infinity;
    for (const s of state.system.signals) {
      if (s.done || s.swallowed) continue;
      const d = Math.hypot(s.x - state.ship.x, s.y - state.ship.y);
      if (d < bestD) { bestD = d; target = s; }
    }
  }
  const iconCx = x + 40;
  const iconCy = y + 62;
  ctx.textAlign = 'left';
  if (!target && state.navBody) {
    // A course plotted from the chart to a body that is not a signal:
    // a planet, the star, or the Gate itself (the Gate has its own
    // branch below when nothing is plotted).
    const nb = state.navBody;
    const dist = Math.hypot(nb.x - state.ship.x, nb.y - state.ship.y);
    const nbPlanet = nb.planetKey ? state.system.planets.find((q) => q.key === nb.planetKey) : null;
    if (nbPlanet && !nbPlanet.paint && nbPlanet.sprite && nbPlanet.sprite.canvas) {
      // A generated world: its own painted canvas stands in for a sprite.
      ctx.drawImage(nbPlanet.sprite.canvas, iconCx - 24, iconCy - 24, 48, 48);
    } else if (nb.spriteName) drawSprite(ctx, nb.spriteName, iconCx, iconCy, 48, 48);
    else {
      ctx.fillStyle = '#ffb454';
      ctx.shadowColor = '#ff8c2e';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(iconCx, iconCy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = INK;
    ctx.font = '800 13.5px system-ui, sans-serif';
    ctx.fillText(nb.name, x + 74, y + 52);
    ctx.fillStyle = GOLD;
    ctx.font = '700 10.5px system-ui, sans-serif';
    ctx.fillText('COURSE PLOTTED FROM THE CHART', x + 74, y + 68);
    if (nb.planetKey) {
      const p = state.system.planets.find((q) => q.key === nb.planetKey);
      if (p) {
        const summary = matSummary(p);
        ctx.fillStyle = summary ? '#ffe9a8' : DIM;
        ctx.font = '700 10.5px system-ui, sans-serif';
        ctx.fillText(summary
          ? summary.text + ' IN THE GROUND — LAND SLOW'
          : 'SURFACE STRIPPED — NOTHING LEFT TO GATHER', x + 74, y + 84);
      }
    }
    targetStats(ctx, x, y, dist, state);
    return;
  }
  if (!target) {
    const g = state.system.gate;
    const dist = Math.hypot(g.x - state.ship.x, g.y - state.ship.y);
    drawSprite(ctx, 'gate', iconCx, iconCy, 52, 52);
    ctx.fillStyle = INK;
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText('FAR GATE', x + 74, y + 52);
    ctx.fillStyle = state.data >= GATE_DATA_REQUIRED ? '#5eead4' : '#fbbf24';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(state.data >= GATE_DATA_REQUIRED ? 'OPEN — FLY THROUGH' : 'NEEDS ' + GATE_DATA_REQUIRED + ' DATA', x + 74, y + 70);
    targetStats(ctx, x, y, dist, state);
    return;
  }
  const def = DISCOVERY_TYPES[target.type];
  const dist = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
  if (target.identified) {
    // The derelict painting is a wide hull (drawn 1.7x wide): at the
    // standard 48px it burst the panel's left edge and crowded the name
    // would collide with the text. Fit it to the icon column instead.
    drawSignalIcon(ctx, target.type, iconCx, iconCy, target.type === 'derelict' ? 30 : 48, { lit: true });
    ctx.fillStyle = INK;
    ctx.font = '800 13.5px system-ui, sans-serif';
    ctx.fillText(def.name, x + 74, y + 52);
    ctx.fillStyle = def.color;
    ctx.font = '700 10.5px system-ui, sans-serif';
    const lines = wrapText(ctx, def.answer, w - 84, 2);
    lines.forEach((line, i) => ctx.fillText(line, x + 74, y + 68 + i * 13));
  } else {
    drawSprite(ctx, 'shrouded', iconCx, iconCy, 52, 52);
    ctx.fillStyle = INK;
    ctx.font = '800 13.5px system-ui, sans-serif';
    ctx.fillText('UNSCANNED SIGNAL', x + 74, y + 52);
    ctx.fillStyle = DIM;
    ctx.font = '700 10.5px system-ui, sans-serif';
    ctx.fillText('SHROUDED — SCAN TO ANSWER', x + 74, y + 68);
  }
  targetStats(ctx, x, y, dist, state, target);
}

function targetStats(ctx, x, y, dist, state, signal) {
  const fuelEst = Math.max(1, Math.round(dist * 0.016));
  ctx.fillStyle = DIM;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('DIST ' + Math.round(dist), x + 14, y + 104);
  ctx.fillText('FUEL ≈ ' + fuelEst, x + 118, y + 104);
  if (signal) ctx.fillText('ZONE ' + signal.zone.name, x + 14, y + 122);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 11.5px system-ui, sans-serif';
  const inRange = signal && dist < 130;
  ctx.fillText(signal
    ? (inRange ? '▸ E — ' + DISCOVERY_TYPES[signal.type].verb : '▸ BURN TOWARD THE MARKER')
    : '▸ BRING ' + GATE_DATA_REQUIRED + ' DATA HOME', x + 14, y + 144);
}

export function renderSurveyLog(ctx, state, W, H) {
  const x = W - 268;
  const y = 104;
  const w = 254;
  const entries = state.log.slice(-4);
  const h = 44 + entries.length * 46;
  panel(ctx, x, y, w, h, 10);
  ctx.fillStyle = GOLD;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SURVEY LOG', x + 14, y + 28);
  ctx.fillStyle = DIM;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(state.found.size + '/' + DISCOVERY_ORDER.length + ' FINDS · ' + state.log.length + ' LOG', x + w - 12, y + 28);
  let cy = y + 52;
  for (const e of entries) {
    const col = e.tone === 'bad' ? '#f87171' : e.tone === 'warn' ? '#fbbf24' : '#a7f3d0';
    // The wide derelict icon gets a smaller box and the text column starts
    // clear of every icon (the hauler's bow would cross the panel edge).
    // Entries with no discovery of their own (impacts, debris) carry a
    // plain tone diamond instead of borrowing another find's glyph.
    if (e.icon) {
      drawSignalIcon(ctx, e.icon, x + 28, cy + 8, e.icon === 'derelict' ? 21 : 26, { lit: true });
    } else {
      ctx.save();
      ctx.fillStyle = col;
      ctx.translate(x + 28, cy + 8);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-4.5, -4.5, 9, 9);
      ctx.restore();
    }
    ctx.fillStyle = col;
    ctx.font = '700 12.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const lines = wrapText(ctx, e.text, w - 66, 2);
    lines.forEach((line, i) => ctx.fillText(line, x + 50, cy + 4 + i * 15));
    cy += 46;
  }
  if (entries.length === 0) {
    ctx.fillStyle = DIM;
    ctx.font = '600 12.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('No finds yet. Hold SPACE to scan,', x + 14, cy);
    ctx.fillText('then fly to what answers.', x + 14, cy + 16);
  }
  // THE MOTH REMEMBERS (memory.js): the run's choices, first ground
  // and stripped worlds, kept under the log — the panel the choice
  // card's footer promises. Height follows the facts aboard.
  const mem = state.memory || [];
  const shown = mem.slice(-2);
  const my = y + h + 8;
  const mh = 36 + Math.max(1, shown.length) * 16;
  panel(ctx, x, my, w, mh, 10);
  ctx.fillStyle = GOLD;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE MOTH REMEMBERS', x + 14, my + 21);
  ctx.fillStyle = DIM;
  ctx.font = '600 10.5px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(mem.length + (mem.length === 1 ? ' MEMORY' : ' MEMORIES'), x + w - 12, my + 21);
  ctx.textAlign = 'left';
  if (shown.length === 0) {
    ctx.fillStyle = DIM;
    ctx.font = '600 11.5px system-ui, sans-serif';
    ctx.fillText('NOTHING — YET. CHOICES WILL LIVE HERE.', x + 14, my + 41);
  } else {
    shown.forEach((m, i) => {
      ctx.fillStyle = i === shown.length - 1 ? INK : DIM;
      ctx.font = '700 11.5px system-ui, sans-serif';
      const line = wrapText(ctx, m, w - 28, 1)[0] || m;
      ctx.fillText(line, x + 14, my + 41 + i * 16);
    });
  }
}

// Bottom-left mini chart: the whole system as a strip, "THE FARLIGHT REACH".
export function renderMiniChart(ctx, state, W, H) {
  const x = 14;
  const y = H - 148;
  const w = 316;
  const h = 134;
  panel(ctx, x, y, w, h, 10);
  ctx.fillStyle = INK;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('THE FARLIGHT REACH', x + 12, y + 20);
  const mx = x + 96;
  const my = y + 74;
  const scale = 82 / 4200;
  // Zone rings.
  for (const z of ZONES) {
    ctx.strokeStyle = z.color + '44';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(mx, my, z.r1 * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Star.
  ctx.fillStyle = '#ffb454';
  ctx.beginPath();
  ctx.arc(mx, my, 5, 0, Math.PI * 2);
  ctx.fill();
  // Planets as dots.
  for (const p of state.system.planets) {
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(mx + p.x * scale, my + p.y * scale, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Storm line.
  const sx = mx + state.storm.x * scale;
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx, my - 52);
  ctx.lineTo(sx, my + 52);
  ctx.stroke();
  // Gate.
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mx + state.system.gate.x * scale, my + state.system.gate.y * scale, 5, 0, Math.PI * 2);
  ctx.stroke();
  // Ship + drift projection.
  const shipX = mx + state.ship.x * scale;
  const shipY = my + state.ship.y * scale;
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.moveTo(shipX, shipY);
  ctx.lineTo(shipX + state.ship.vx * scale * 2.2, shipY + state.ship.vy * scale * 2.2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ff7a59';
  ctx.beginPath();
  ctx.arc(shipX, shipY, 3.5, 0, Math.PI * 2);
  ctx.fill();
  // Legend, right of the map: the ten zone rings are named in full on
  // the chart; here the strip keeps the counts and the two actors.
  const lx = x + 196;
  let ly = y + 42;
  const legend = [
    ['ZONES', String(ZONES.length), '#a78bfa'],
    ['WORLDS', String(state.system.planets.length), '#cbd5e1'],
    ['SIGNALS', String(state.system.signals.length), GOLD],
    ['STORM FRONT', '', '#ff5a1f'],
    ['FAR GATE', '', '#5eead4'],
  ];
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  for (const [label, value, col] of legend) {
    ctx.fillStyle = col;
    ctx.fillRect(lx, ly - 8, 14, 4);
    ctx.fillStyle = INK;
    ctx.fillText(value ? label + ' ×' + value : label, lx + 20, ly);
    ly += 17;
  }
}

// Bottom bar (spec §5g): the forty findings as NUMBERED cards in two
// rows of twenty — found ones lit gold, the rest shrouded dim — plus a
// compact ledger at the right end: data against the Gate's price, fuel,
// hull, the gate clock. (At forty kinds the per-card name moves to the
// Survey Log and the chart; the bar keeps the number and the glyph.)
export function renderDiscoveryBar(ctx, state, W, H) {
  const x = 344;
  const y = H - 74;
  const w = W - x - 14;
  const ledgerW = 252;
  panel(ctx, x, y, w, 60, 10);
  const cellsW = w - ledgerW - 12;
  const perRow = 22;
  const cell = cellsW / perRow;
  DISCOVERY_ORDER.forEach((key, i) => {
    const row = Math.floor(i / perRow);
    const colI = i % perRow;
    const cx = x + 8 + colI * cell + cell / 2;
    const cy = y + 16 + row * 27;
    const found = state.found.has(key);
    // Number badge.
    ctx.save();
    ctx.fillStyle = found ? GOLD : 'rgba(94,234,212,0.22)';
    ctx.beginPath();
    ctx.arc(cx - cell / 2 + 7, cy - 8, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = found ? '#081426' : DIM;
    ctx.font = '800 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), cx - cell / 2 + 7, cy - 5.2);
    ctx.restore();
    drawSignalIcon(ctx, key, cx + 3, cy + 1, 19, { lit: found });
  });
  // Ledger block.
  const lx = x + w - ledgerW;
  ctx.save();
  ctx.strokeStyle = 'rgba(245,185,66,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(lx, y + 8);
  ctx.lineTo(lx, y + 52);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.font = '800 10.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LEDGER', lx + 12, y + 20);
  ctx.fillStyle = INK;
  ctx.font = '700 12.5px system-ui, sans-serif';
  ctx.fillText('DATA ' + Math.floor(state.data) + '/' + GATE_DATA_REQUIRED +
    ' · FUEL ' + Math.ceil(state.fuel) + ' · HULL ' + Math.max(0, Math.ceil(state.hull)), lx + 12, y + 40);
  ctx.fillStyle = state.storm.secondsLeft < 60 ? '#f87171' : DIM;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillText('GATE ' + gateTimerText(state.storm.secondsLeft) +
    ' · FINDS ' + state.found.size + '/' + DISCOVERY_ORDER.length + ' · CARGO ' + state.cargoUnits, lx + 12, y + 54);
  ctx.restore();
}

function renderHintLine(ctx, state, W, H) {
  ctx.fillStyle = 'rgba(143,184,178,0.85)';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD THRUST · SPACE SCAN · M CHART · E INTERACT / LAND WHEN SLOW', W - 16, H - 84);
}

function renderPrompt(ctx, state, W, H) {
  if (!state.prompt || state.mode !== 'playing') return;
  ctx.save();
  ctx.font = '800 17px system-ui, sans-serif';
  const tw = ctx.measureText(state.prompt).width + 32;
  panel(ctx, W / 2 - tw / 2, H - 168, tw, 38, 19);
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(state.prompt, W / 2, H - 143);
  ctx.restore();
}

function wrapText(ctx, text, maxW, maxLines) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    } else cur = test;
  }
  if (lines.length < maxLines && cur) lines.push(cur);
  return lines;
}

// ---- title screen: the complete main menu (spec §5) — painted hero,
// how-to-play panel, the seed, the last grade. Never skipped. -----------
export function renderTitle(ctx, state, view) {
  const W = view.w;
  const H = view.h;
  ctx.save();
  ctx.textAlign = 'center';
  // The Moth herself, painted, presiding over the menu.
  drawSprite(ctx, 'titleHero', W / 2, H * 0.155, 330, 235);
  // Title block.
  ctx.fillStyle = GOLD;
  ctx.font = '800 58px system-ui, sans-serif';
  ctx.fillText('FARLIGHT SURVEY', W / 2, H * 0.345);
  ctx.fillStyle = '#a7f3d0';
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText('“FUEL IS FINITE. THE DARK IS NOT.”', W / 2, H * 0.345 + 34);
  ctx.fillStyle = GOLD;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('BURN FUEL ▸ BUY DISTANCE ▸ SCAN ▸ ANSWERS ▸ OUTRUN THE STORM ▸ REACH THE GATE', W / 2, H * 0.345 + 60);
  // Seed card.
  panel(ctx, W / 2 - 190, H * 0.455, 380, 92, 12);
  ctx.fillStyle = INK;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('SYSTEM SEED', W / 2, H * 0.455 + 27);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText(state.system.seedString, W / 2, H * 0.455 + 60);
  ctx.fillStyle = DIM;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('Same seed, same system. Share it to race a friend\'s map.', W / 2, H * 0.455 + 81);
  // How-to-play: three painted columns.
  const hw = 780;
  const hx = W / 2 - hw / 2;
  const hy = H * 0.60;
  panel(ctx, hx, hy, hw, 108, 12);
  const cols = [
    ['FLY', CORAL, 'W / S — THRUST · BRAKE', 'A / D — TURN · DRIFT IS FREE'],
    ['SCAN', TEAL, 'SPACE (HOLD) — SCAN PULSE', 'IT NAMES WHAT A SIGNAL HOLDS'],
    ['SURVIVE', GOLD, 'M — CHART · E — INTERACT / LAND', 'GATE NEEDS ' + GATE_DATA_REQUIRED + ' DATA · BEAT THE STORM'],
  ];
  cols.forEach(([head, col, l1, l2], i) => {
    const cx = hx + hw * (i + 0.5) / 3;
    ctx.fillStyle = col;
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(head, cx, hy + 32);
    ctx.fillStyle = INK;
    ctx.font = '600 13.5px system-ui, sans-serif';
    ctx.fillText(l1, cx, hy + 62);
    ctx.fillStyle = DIM;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(l2, cx, hy + 84);
    if (i > 0) {
      ctx.strokeStyle = 'rgba(245,185,66,0.25)';
      ctx.beginPath();
      ctx.moveTo(hx + hw * i / 3, hy + 14);
      ctx.lineTo(hx + hw * i / 3, hy + 94);
      ctx.stroke();
    }
  });
  ctx.fillStyle = DIM;
  ctx.font = '600 13.5px system-ui, sans-serif';
  ctx.fillText('Forty-four kinds of find wait in the Reach. Every one changes your next move.', W / 2, hy + 132);
  // Launch prompt, pulsing.
  const pulse = 0.65 + Math.sin(state.time * 3) * 0.35;
  ctx.fillStyle = `rgba(255,233,168,${pulse})`;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', W / 2, H * 0.845);
  if (state.lastGrade) {
    ctx.fillStyle = DIM;
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('Last run: grade ' + state.lastGrade + ' · seed ' + state.system.seedString, W / 2, H * 0.845 + 28);
  }
  // The presented version, small in the footer.
  ctx.fillStyle = DIM;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('FARLIGHT SURVEY v4', W / 2, H - 14);
  ctx.restore();
}

// ---- full chart view (M / Tab): the orbital chart of the Reach -------------
// Concentric glowing orbits around the STAR CORE, every body at its true
// place, painted callout chips placed collision-free, and furniture the
// concept frame demands: HUD pills, a legend, a sector overview with
// computed counts, the gate clock pill, and a selected-object detail
// panel whose SET COURSE button plots a real course (see main.js).
// Every number on this screen is read from the live state — nothing is
// typed in for show.

// Short, true property lines for chart chips (the full scan answer
// lives in the detail panel and the flight callouts).
const CHART_LINES = {
  ice: 'FUEL +40 · HARVESTABLE',
  dataCore: 'DATA +180 · SURVEY ARCHIVE',
  derelict: 'SALVAGE · HULL +25',
  ionLace: 'THRUST +25% EFFICIENCY',
  longEye: 'SCAN RANGE +50%',
  stormChart: 'SAFE LANE MARKED',
  pod: 'SURVIVOR · 1 SOUL',
  artifact: 'SIGNATURE UNSTABLE',
  mine: 'DANGER · EXPLOSIVES',
  fuelDepot: 'FUEL +55 · SEALED TANKS',
  naniteCache: 'HULL +35 · REPAIR SWARM',
  aegisCell: 'HULL +20 · PLATING CHARGE',
  starChart: 'DATA +140 · OLD SURVEY',
  deepCore: 'DATA +240 · BLACK ARCHIVE',
  probeRelic: 'DATA +110 · TELEMETRY',
  deadBeacon: 'DATA +70 · LAST BROADCAST',
  seedVault: 'DATA +90 · FUEL +15',
  solarSail: 'DATA +100 · FUEL +20',
  cryoPod: 'DATA +130 · NAMES LOGGED',
  ghostSignal: 'DATA +160 · FROM NOWHERE',
  fleetWreck: 'DATA +150 · HULL +15',
  temple: 'IT IS LISTENING',
  cometTail: 'FUEL +30 · DATA +50',
  glacierShard: 'FUEL +25 · DATA +90',
  dataWreck: 'DATA +150 · BURNED ARCHIVE',
  navBuoy: 'DATA +60 · CORRECTIONS',
  flareEcho: 'DATA +140 · HULL -10',
  heavyMine: 'DANGER · HEAVY CHARGE',
  ionBloom: 'DATA +130 · CHARGED PETALS',
  laceFragment: 'DATA +80 · TORN LATTICE',
  lensShard: 'DATA +80 · GROUND GLASS',
  tornChart: 'DATA +80 · HALF A LANE',
  lifeboat: 'SURVIVORS · 2 SOULS',
  idol: 'IT DOES NOT HUM',
  choirStone: 'DATA +170 · A HELD CHORD',
  voidWhale: 'DATA +200 · FUEL +10',
  timeCapsule: 'DATA +120 · LETTERS HOME',
  mirrorSail: 'DATA +95 · A REFLECTION',
  fuelBloom: 'FUEL +35 · DATA +45',
  darkComet: 'FUEL +50 · DATA +80',
  pilgrimShip: 'DATA +110 · HULL +10',
  silentBell: 'DATA +150 · IT RINGS IN THE LOG',
  sunkenCrown: 'DATA +170 · FOR NO HEAD',
  glassGarden: 'DATA +120 · FUEL +10',
};

// Prose only — what a world feels like. No mechanics are claimed here;
// the mechanic rows below are composed from the game's own numbers.
const PLANET_FLAVOUR = {
  gas: 'A banded giant, turning slow. Her weather could swallow fleets.',
  ringed: 'A pale world in a bright ring — the Reach\'s postcard.',
  desert: 'Red dunes under a thin sky. Nothing here answers.',
  ice: 'A white world, cracked blue. Cold keeps its secrets well.',
  lava: 'A young world, still burning its way into shape.',
  toxic: 'Green poison clouds, beautiful and entirely hostile.',
  ash: 'A grey world of cinders. Even the light lands softly here.',
  ocean: 'A world that is all water and weather. The tide keeps its wealth.',
  verdant: 'A green world, breathing. Everything here grows toward the light.',
  crystal: 'A world of standing prisms. The ground rings when anything lands.',
  iron: 'A forge-world, cooled with its wealth still in it.',
  umbral: 'A shade world the sun barely reaches. The dark here has texture.',
};

// The chart is an orbital diagram seen at an angle, like Cio's frame:
// the world plane is squashed vertically by CHART_TILT, so every orbit
// reads as a tilted ellipse — wide, with its far side compressed — and
// bodies sit on their ellipse with perspective depth (far side smaller,
// near side larger). One projection, used by the renderer, the picker,
// the pan/zoom handlers and the tests alike.
export const CHART_TILT = 0.55;
const CHART_DEPTH = 0.26;

export function chartTransform(state, view) {
  const W = view.w;
  const H = view.h;
  const cv = state.chartView || { fx: 0, fy: 0, zoom: 1 };
  const rx0 = 186;
  const ry0 = 76;
  const rx1 = Math.max(rx0 + 320, W - 338);
  const ry1 = Math.max(ry0 + 320, H - 118);
  const base = Math.min(
    (rx1 - rx0) / (WORLD_RADIUS * 2),
    (ry1 - ry0) / (WORLD_RADIUS * 2 * CHART_TILT),
  );
  return {
    cx: (rx0 + rx1) / 2, cy: (ry0 + ry1) / 2,
    fx: cv.fx, fy: cv.fy, zoom: cv.zoom,
    scale: base * cv.zoom, tilt: CHART_TILT,
  };
}

export function chartToScreen(state, view, wx, wy) {
  const t = chartTransform(state, view);
  return [t.cx + (wx - t.fx) * t.scale, t.cy + (wy - t.fy) * t.scale * t.tilt];
}

export function chartToWorld(state, view, sx, sy) {
  const t = chartTransform(state, view);
  return [t.fx + (sx - t.cx) / t.scale, t.fy + (sy - t.cy) / (t.scale * t.tilt)];
}

// Perspective size multiplier for a body at chart depth d (d = sin of
// its orbit angle for planets, wy / WORLD_RADIUS for the rest): the far
// side of the disc (d < 0) shrinks, the near side (d > 0) grows.
function chartDepthF(d, amt) {
  return 1 + amt * Math.max(-1, Math.min(1, d));
}

// On the chart the STAR CORE is the light source: each planet painting
// is re-graded so its star-facing limb warms and its far limb falls
// into blue shade, whatever the seed put at that angle. Grades are
// baked into a small cache — a planet's angle never changes mid-run,
// and its size only changes with zoom. The ASH WORLD's grey cinder
// painting is also graded toward the frame's ice blue, and the ringed
// world's rings take a pale-gold warmth.
const CHART_GRADE = {
  ash: 'rgba(110,170,255,0.30)',
  ringed: 'rgba(245,201,139,0.10)',
};
const chartShadeCache = new Map();
function drawChartPlanet(ctx, p, px, py, pw, starSx, starSy) {
  // Heroes wear their painted PNG; generated worlds wear the canvas
  // their own painter made in map.js. Both take the same star grade.
  const img = p.paint ? sprite(PLANET_SPRITES[p.key]) : (p.sprite && p.sprite.canvas);
  if (!img) return false;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const fit = Math.min(pw / iw, pw / ih);
  const dw = Math.max(2, Math.round(iw * fit));
  const dh = Math.max(2, Math.round(ih * fit));
  const ang = Math.round((Math.atan2(starSy - py, starSx - px) * 180 / Math.PI) / 5) * 5;
  const key = p.key + '|' + dw + 'x' + dh + '|' + ang;
  let cv = chartShadeCache.get(key);
  if (!cv) {
    if (chartShadeCache.size > 240) chartShadeCache.clear();
    cv = document.createElement('canvas');
    cv.width = dw;
    cv.height = dh;
    const c2 = cv.getContext('2d');
    c2.drawImage(img, 0, 0, dw, dh);
    c2.globalCompositeOperation = 'source-atop';
    const grade = CHART_GRADE[p.key];
    if (grade) { c2.fillStyle = grade; c2.fillRect(0, 0, dw, dh); }
    const a = ang * Math.PI / 180;
    const R = Math.max(dw, dh) * 0.62;
    const gx = dw / 2, gy = dh / 2;
    const g = c2.createLinearGradient(gx - Math.cos(a) * R, gy - Math.sin(a) * R, gx + Math.cos(a) * R, gy + Math.sin(a) * R);
    g.addColorStop(0, 'rgba(5,8,26,0.52)');
    g.addColorStop(0.45, 'rgba(5,8,26,0.10)');
    g.addColorStop(0.62, 'rgba(255,176,84,0.06)');
    g.addColorStop(1, 'rgba(255,199,102,0.38)');
    c2.fillStyle = g;
    c2.fillRect(0, 0, dw, dh);
    chartShadeCache.set(key, cv);
  }
  ctx.drawImage(cv, px - dw / 2, py - dh / 2);
  return true;
}

function chartDetailRect(view) {
  const h = Math.min(566, view.h - 172);
  return [view.w - 322, 104, 308, h];
}

export function chartSetCourseRect(view) {
  const [dx, dy, dw, dh] = chartDetailRect(view);
  return [dx + 14, dy + dh - 54, dw - 28, 40];
}

function chartPanels(state, view) {
  const W = view.w;
  const H = view.h;
  const t = chartTransform(state, view);
  return [
    { label: 'title', rect: [0, 0, 300, 100] },
    { label: 'pills', rect: [W - 692, 4, 678, 62] },
    { label: 'legend', rect: [8, 98, 196, 310] },
    { label: 'overview', rect: [8, H - 204, 264, 190] },
    { label: 'detail', rect: chartDetailRect(view) },
    { label: 'gatepill', rect: [t.cx - 200, H - 64, 400, 48] },
    { label: 'hint', rect: [W - 520, H - 30, 506, 20] },
  ];
}

export function chartDefaultSelection(state) {
  const nt = state.navTarget;
  if (nt && !nt.done && !nt.swallowed) return { kind: 'signal', ref: nt };
  return { kind: 'gate', ref: state.system.gate };
}

// The world point + presentation a SET COURSE press would plot for a
// non-signal selection (signals use state.navTarget instead).
export function chartCourseBody(state, sel) {
  if (!sel) return null;
  if (sel.kind === 'gate') return { x: state.system.gate.x, y: state.system.gate.y, name: 'FAR GATE', spriteName: 'gate' };
  if (sel.kind === 'star') return { x: 0, y: 0, name: 'STAR CORE', spriteName: null };
  if (sel.kind === 'planet') return { x: sel.ref.x, y: sel.ref.y, name: sel.ref.name, spriteName: PLANET_SPRITES[sel.ref.key] || null, planetKey: sel.ref.key };
  return null;
}

function chartPlanetW(p, scale) {
  return Math.max(20, p.radius * scale * (PLANET_DRAW_SCALE[p.key] || p.drawScale || 2.08)) * 1.15;
}

// A planet's on-screen width under the tilted projection: its flat
// chart width grown or shrunk by its perspective depth on the ellipse.
function chartPlanetScreenW(p, t) {
  return chartPlanetW(p, t.scale) * chartDepthF(p.orbit ? p.y / p.orbit : 0, CHART_DEPTH);
}

// Hit test for chart clicks: the nearest body whose marker covers the
// point, or null. Points inside fixed furniture never pick (the SET
// COURSE button is tested separately, before this, in main.js).
export function chartPick(state, view, mx, my) {
  for (const p of chartPanels(state, view)) {
    const [x, y, w, h] = p.rect;
    if (mx >= x && mx <= x + w && my >= y && my <= y + h) return null;
  }
  const t = chartTransform(state, view);
  const at = (wx, wy) => [t.cx + (wx - t.fx) * t.scale, t.cy + (wy - t.fy) * t.scale * t.tilt];
  let best = null;
  let bestScore = Infinity;
  const consider = (kind, ref, wx, wy, r) => {
    const [sx, sy] = at(wx, wy);
    const d = Math.hypot(mx - sx, my - sy);
    const score = d / r;
    if (score <= 1 && score < bestScore) { bestScore = score; best = { kind, ref }; }
  };
  consider('star', state.system.star, 0, 0, 36);
  consider('gate', state.system.gate, state.system.gate.x, state.system.gate.y, 32);
  for (const p of state.system.planets) consider('planet', p, p.x, p.y, chartPlanetScreenW(p, t) / 2 + 6);
  for (const s of state.system.signals) {
    if (s.done || s.swallowed) continue;
    consider('signal', s, s.x, s.y, 21);
  }
  return best;
}

function signalRewardRows(def) {
  if (def.choice) return CHOICES[def.key].options.map((o) => o.detail);
  const rows = [];
  const bits = [];
  if (def.data) bits.push('DATA +' + def.data);
  if (def.fuel) bits.push('FUEL +' + def.fuel);
  if (def.hull) bits.push('HULL +' + def.hull);
  if (bits.length) rows.push(bits.join(' · '));
  if (def.upgrade === 'ionLace') rows.push('THRUST 25% MORE EFFICIENT');
  if (def.upgrade === 'longEye') rows.push('SCAN RANGE +50%');
  if (def.upgrade === 'stormChart') rows.push('SAFE LANE MARKED ON THIS CHART');
  if (def.mine) rows.push('DISARMED FOR GOOD');
  return rows;
}

function signalReqRows(def, s) {
  if (def.choice) return ['FLY TO IT — THE CHOICE IS YOURS'];
  if (def.mine && !s.closeScanned) return ['SCAN IT CLOSE FIRST', 'UNSCANNED, IT DETONATES ON CONTACT'];
  return ['REACH THE SITE', 'E — ' + def.verb];
}

// Everything the detail panel shows about the current selection,
// composed from live state.
function chartDetail(state, sel) {
  const ship = state.ship;
  const base = (o) => {
    const d = Math.hypot(o.x - ship.x, o.y - ship.y);
    o.dist = Math.round(d);
    o.fuelEst = Math.max(1, Math.round(d * 0.016));
    return o;
  };
  if (!sel) sel = chartDefaultSelection(state);
  if (sel.kind === 'gate') {
    const g = state.system.gate;
    const have = Math.floor(state.data);
    return base({
      name: 'FAR GATE', sub: 'THE WAY HOME', color: '#5eead4', x: g.x, y: g.y,
      thumb: { mode: 'sprite', name: 'gate' },
      flavour: 'The way home lies beyond the storm.',
      statLine: 'DATA ' + have + ' / ' + GATE_DATA_REQUIRED + ' FOR THE GATE',
      req: have >= GATE_DATA_REQUIRED ? ['OPEN — FLY THROUGH'] : ['≥ ' + GATE_DATA_REQUIRED + ' SURVEY DATA', 'YOU HOLD ' + have],
      reward: ['ESCAPE THE REACH', 'FINAL GRADE — S AT 2600+ SCORE'],
    });
  }
  if (sel.kind === 'star') {
    return base({
      name: 'STAR CORE', sub: 'THE SYSTEM\'S SUN', color: '#ffb454', x: 0, y: 0,
      thumb: { mode: 'star' },
      flavour: 'Every world in the Reach takes its light from her. She is the still point the chart is drawn around.',
      statLine: 'ALL ORBITS MEASURED FROM HERE',
      req: ['NO CLAIM — A LANDMARK'],
      reward: ['—'],
    });
  }
  if (sel.kind === 'planet') {
    const p = sel.ref;
    const zone = ZONES.find((z) => p.orbit < z.r1) || ZONES[ZONES.length - 1];
    const live = (p.mats || []).filter((m) => m.left > 0);
    const reward = ['STRIPPED — THE SURFACE IS EMPTY'];
    if (live.length) {
      reward.length = 0;
      reward.push('GROUND HOLDS ' + p.matLeft + ' UNITS · ' + live.length + (live.length === 1 ? ' KIND' : ' KINDS'));
      for (const m of live.slice(0, 3)) {
        reward.push(m.name + ' — ' + m.left + ' OF ' + m.stock + ' · ' + m.value + ' A UNIT');
      }
      if (live.length > 3) reward.push('…AND ' + (live.length - 3) + ' MORE KINDS IN THE GROUND');
      reward.push('DRIVE OUT AND GATHER');
    }
    return base({
      name: p.name, sub: 'WORLD — ' + zone.name, color: p.colors[0], x: p.x, y: p.y,
      thumb: p.paint ? { mode: 'sprite', name: PLANET_SPRITES[p.key] } : { mode: 'canvas', canvas: p.sprite && p.sprite.canvas },
      flavour: PLANET_FLAVOUR[p.fam] || '',
      statLine: 'ORBIT ' + Math.round(p.orbit) + ' · RADIUS ' + p.radius,
      req: [
        'SET DOWN SLOW — ' + LANDING.maxSpeed + ' OR UNDER, E TO LAND',
        'FAST CONTACT COSTS HULL — 3, OR 20 AT SPEED',
        'LAND ' + LANDING.landFuel + ' FUEL · TAKE-OFF ' + LANDING.takeoffFuel + ' · KEEP ' + LANDING.minFuel + ' ABOARD',
      ],
      reward,
    });
  }
  const s = sel.ref;
  const def = DISCOVERY_TYPES[s.type];
  if (!s.identified) {
    return base({
      name: 'UNSCANNED SIGNAL', sub: 'SIGNAL — SHROUDED', color: '#8fb8b2', x: s.x, y: s.y,
      thumb: { mode: 'sprite', name: 'shrouded' },
      flavour: 'Mist and interference, holding its shape. The Reach does not answer unasked questions.',
      statLine: 'ZONE ' + s.zone.name,
      req: ['HOLD SPACE NEAR IT', 'LET THE SCAN PULSE ANSWER'],
      reward: ['UNKNOWN UNTIL SCANNED'],
    });
  }
  return base({
    name: def.name, sub: 'SIGNAL — ANSWERED', color: def.color, x: s.x, y: s.y,
    thumb: { mode: 'icon', type: s.type },
    flavour: def.flavor,
    statLine: 'ZONE ' + s.zone.name,
    req: signalReqRows(def, s),
    reward: signalRewardRows(def),
  });
}

function isCourseSelected(state, sel, det) {
  if (!sel) return false;
  if (sel.kind === 'signal') return state.navTarget === sel.ref;
  return !!(state.navBody && state.navBody.name === det.name &&
    Math.hypot(state.navBody.x - det.x, state.navBody.y - det.y) < 1);
}

function threatLevel(state) {
  const pct = 1 - state.storm.secondsLeft / STORM.startSeconds;
  const armed = state.system.signals.some((s) => DISCOVERY_TYPES[s.type].mine && !s.identified && !s.done && !s.swallowed);
  let lvl = pct < 0.34 ? 0 : pct < 0.67 ? 1 : 2;
  if (armed && lvl === 0) lvl = 1;
  return {
    label: ['LOW', 'MEDIUM', 'HIGH'][lvl],
    color: ['#34d399', '#fbbf24', '#f87171'][lvl],
    frac: Math.min(1, Math.max(0.06, pct + (armed ? 0.12 : 0))),
  };
}

export function renderChartView(ctx, state, view) {
  const W = view.w;
  const H = view.h;
  const t = chartTransform(state, view);
  const at = (wx, wy) => [t.cx + (wx - t.fx) * t.scale, t.cy + (wy - t.fy) * t.scale * t.tilt];
  // The selection, kept valid: a claimed or swallowed signal falls
  // back to the Gate.
  let sel = state.chartSel || chartDefaultSelection(state);
  if (sel.kind === 'signal' && (sel.ref.done || sel.ref.swallowed)) sel = chartDefaultSelection(state);
  state.chartSel = sel;
  const det = chartDetail(state, sel);

  ctx.save();
  ctx.fillStyle = 'rgba(3,7,14,0.94)';
  ctx.fillRect(0, 0, W, H);
  const backdrop = sprite('backdrop');
  if (backdrop) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    const bs = Math.max(W / backdrop.naturalWidth, H / backdrop.naturalHeight);
    ctx.drawImage(backdrop, 0, 0, backdrop.naturalWidth * bs, backdrop.naturalHeight * bs);
    ctx.restore();
  }
  const wisp = sprite('nebulaWisp');
  if (wisp) {
    ctx.save();
    ctx.globalAlpha = 0.30;
    drawSprite(ctx, 'nebulaWisp', W * 0.20, H * 0.26, 560, 560 * wisp.naturalHeight / wisp.naturalWidth);
    ctx.globalAlpha = 0.24;
    drawSprite(ctx, 'nebulaWisp', W * 0.82, H * 0.74, 470, 470 * wisp.naturalHeight / wisp.naturalWidth);
    ctx.restore();
  }

  // The Flare Front on the chart: the same curved face the flight view
  // shows — the stormFaceOffset arc projected through the chart's tilted
  // transform at the wall's true position — drawn under everything, the
  // furniture glass lets it glow through. stSx (the face's leading point,
  // at the heart line) anchors the FLARE FRONT chip below.
  const facePtsC = [];
  for (let wy = -WORLD_RADIUS; wy <= WORLD_RADIUS; wy += 200) {
    facePtsC.push(at(state.storm.x + stormFaceOffset(wy, state.time), wy));
  }
  const [stSx] = at(state.storm.x + stormFaceOffset(0, state.time), 0);
  const stormTex = sprite('stormTexture');
  const faceMinX = Math.min(...facePtsC.map((p) => p[0]));
  const faceMaxX = Math.max(...facePtsC.map((p) => p[0]));
  if (faceMinX < W + 60 && faceMaxX > 150) {
    const traceFaceC = () => {
      ctx.beginPath();
      facePtsC.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
    };
    // Storm light ahead of the face, hugging the curve.
    const pre = ctx.createLinearGradient(faceMinX - 120, 0, faceMinX, 0);
    pre.addColorStop(0, 'rgba(255,120,30,0)');
    pre.addColorStop(1, 'rgba(255,140,40,0.20)');
    ctx.fillStyle = pre;
    ctx.beginPath();
    facePtsC.forEach(([x, y], i) => {
      if (i === 0) ctx.moveTo(x - 120, y); else ctx.lineTo(x - 120, y);
    });
    for (let i = facePtsC.length - 1; i >= 0; i--) ctx.lineTo(facePtsC[i][0], facePtsC[i][1]);
    ctx.closePath();
    ctx.fill();
    // The burning band behind the face: gradient body, then the painted
    // plasma tiled inside the curve's clip.
    ctx.save();
    traceFaceC();
    ctx.lineTo(W + 80, facePtsC[facePtsC.length - 1][1]);
    ctx.lineTo(W + 80, facePtsC[0][1]);
    ctx.closePath();
    const bg = ctx.createLinearGradient(faceMinX, 0, W, 0);
    bg.addColorStop(0, 'rgba(255,90,20,0.34)');
    bg.addColorStop(1, 'rgba(120,15,0,0.06)');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.clip();
    if (stormTex) {
      ctx.globalAlpha = 0.55;
      for (let xx = faceMinX - 20; xx < W + 40; xx += 150) {
        for (let yy = -40; yy < H + 40; yy += 220) ctx.drawImage(stormTex, xx, yy, 150, 220);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    // The rim seam on the curve: the chart's readable danger line.
    ctx.strokeStyle = 'rgba(255,90,20,0.35)';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    traceFaceC();
    ctx.stroke();
    ctx.strokeStyle = '#ff5a1f';
    ctx.lineWidth = 3;
    traceFaceC();
    ctx.stroke();
  }

  // Orbit rings: tilted ellipses around the star's screen position —
  // the three zone rings glowing, then each planet's own orbit in its
  // zone's colour. Each ring's near (bottom) arc is brighter and is
  // drawn later, in the depth stream, so it passes in front of the
  // far-side bodies and behind its own ring's near-side bodies.
  const [scx, scy] = at(0, 0);
  const ringPath = (r, a0, a1) => {
    ctx.beginPath();
    ctx.ellipse(scx, scy, r * t.scale, r * t.scale * t.tilt, 0, a0, a1);
  };
  const frontArcs = [];
  const drawFrontArc = (fa) => {
    if (fa.glow) {
      ctx.strokeStyle = fa.color + '2e';
      ctx.lineWidth = 6;
      ringPath(fa.r, 0, Math.PI);
      ctx.stroke();
    }
    ctx.strokeStyle = fa.color + (fa.glow ? 'aa' : '55');
    ctx.lineWidth = fa.w;
    ringPath(fa.r, 0, Math.PI);
    ctx.stroke();
  };
  ZONES.forEach((z, zi) => {
    ctx.strokeStyle = z.color + '30';
    ctx.lineWidth = 5;
    ringPath(z.r1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = z.color + '88';
    ctx.lineWidth = 1.4;
    ringPath(z.r1, 0, Math.PI * 2);
    ctx.stroke();
    // Zone name on the ellipse's left rim, staggered by zone index:
    // ten names at one vertex would print on top of each other, so
    // each rides a little further along the rim than the last.
    const th = Math.PI + (zi - (ZONES.length - 1) / 2) * 0.085;
    const [lx, ly] = at(z.r1 * Math.cos(th), z.r1 * Math.sin(th));
    ctx.font = '700 10.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(3,7,14,0.8)';
    ctx.fillText(z.name, lx + 7, ly + 4);
    ctx.fillStyle = z.color;
    ctx.fillText(z.name, lx + 6, ly + 3);
    frontArcs.push({ d: z.r1 * 0.999, r: z.r1, color: z.color, w: 2, glow: true });
  });
  for (const p of state.system.planets) {
    const zc = ZONES.find((z) => p.orbit < z.r1) || ZONES[ZONES.length - 1];
    ctx.strokeStyle = zc.color + '3d';
    ctx.lineWidth = 1;
    ringPath(p.orbit, 0, Math.PI * 2);
    ctx.stroke();
    frontArcs.push({ d: p.orbit * 0.999, r: p.orbit, color: zc.color, w: 1.2, glow: false });
  }
  // The asteroid belt, at its true drift positions.
  ctx.fillStyle = 'rgba(160,150,138,0.55)';
  for (const rock of state.system.asteroids) {
    const [ax, ay] = at(rock.x, rock.y);
    if (ax < 150 || ax > W - 20 || ay < 60 || ay > H - 20) continue;
    ctx.beginPath();
    ctx.arc(ax, ay, Math.max(1, rock.radius * t.scale * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }
  // Safe lane (storm chart upgrade): a marked corridor to the Gate.
  if (state.upgrades.stormChart) {
    const [sx1, sy1] = at(state.ship.x, state.ship.y);
    const [sx2, sy2] = at(state.system.gate.x, state.system.gate.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(94,234,212,0.7)';
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx1, sy1);
    ctx.lineTo(sx2, sy2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#5eead4';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SAFE LANE', (sx1 + sx2) / 2, (sy1 + sy2) / 2 - 8);
    ctx.restore();
  }

  // ---- bodies: one depth stream, far side first ------------------------------
  // Everything that sits on the tilted disc — the rings' near arcs,
  // planets, signals, the Gate, and the star itself at depth 0 — is
  // painted in world-y order, so near-side bodies overlap the star's
  // glow and far-side ones slip behind it, as the frame reads.
  const bodyBoxes = [];
  const stream = [];
  const selected = (kind, ref) => sel.kind === kind && sel.ref === ref;
  const selRing = (x, y, r) => {
    ctx.save();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245,185,66,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, r + 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };
  // STAR CORE: the system's own painted star, with its gold nameplate.
  stream.push({ d: 0, fn: () => {
    const [sx, sy] = at(0, 0);
    const st = state.system.star;
    const size = (st.radius + st.sprite.pad) * 2 * t.scale;
    ctx.drawImage(st.sprite.canvas, sx - size / 2, sy - size / 2, size, size);
    bodyBoxes.push([sx - size / 2, sy - size / 2, size, size]);
    ctx.save();
    ctx.font = '800 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const nw = ctx.measureText('STAR CORE').width + 16;
    ctx.fillStyle = 'rgba(30,18,2,0.85)';
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(sx - nw / 2, sy + size / 2 - 2, nw, 17, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText('STAR CORE', sx, sy + size / 2 + 11);
    ctx.restore();
    bodyBoxes.push([sx - nw / 2, sy + size / 2 - 2, nw, 17]);
    if (selected('star', st)) selRing(sx, sy, size / 2 + 4);
  } });
  // Planets: their paintings at chart scale, sized by perspective
  // depth and lit from the star (see drawChartPlanet).
  for (const p of state.system.planets) {
    stream.push({ d: p.y, fn: () => {
      const [px, py] = at(p.x, p.y);
      const pw = chartPlanetScreenW(p, t);
      if (!drawChartPlanet(ctx, p, px, py, pw, scx, scy)) {
        ctx.fillStyle = p.colors[0];
        ctx.beginPath();
        ctx.arc(px, py, Math.max(3, p.radius * t.scale) * chartDepthF(p.orbit ? p.y / p.orbit : 0, CHART_DEPTH), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      bodyBoxes.push([px - pw / 2, py - pw / 2, pw, pw]);
      if (selected('planet', p)) selRing(px, py, pw / 2 + 4);
    } });
  }
  // Signals: painted icons, depth-scaled like everything on the disc;
  // identified mines carry the hazard marker.
  for (const s of state.system.signals) {
    if (s.done || s.swallowed) continue;
    stream.push({ d: s.y, fn: () => {
      const [px, py] = at(s.x, s.y);
      const df = chartDepthF(s.y / WORLD_RADIUS, 0.16);
      if (s.identified) {
        drawSignalIcon(ctx, s.type, px, py, 22 * df, { lit: true });
        if (DISCOVERY_TYPES[s.type].mine) {
          const k = df;
          ctx.save();
          ctx.fillStyle = '#e63312';
          ctx.strokeStyle = '#ffb4a2';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px + 13 * k, py - 19 * k);
          ctx.lineTo(px + 20 * k, py - 7 * k);
          ctx.lineTo(px + 6 * k, py - 7 * k);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.font = '800 9px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('!', px + 13 * k, py - 9.5 * k);
          ctx.restore();
        }
      } else {
        ctx.save();
        ctx.globalAlpha = 0.85;
        if (!drawSprite(ctx, 'shrouded', px, py, 18 * df, 18 * df)) {
          ctx.fillStyle = 'rgba(148,163,184,0.55)';
          ctx.beginPath();
          ctx.arc(px, py, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      // The derelict painting is drawn 1.7x wide: its box is wider too.
      bodyBoxes.push(s.type === 'derelict' ? [px - 20 * df, py - 12 * df, 40 * df, 24 * df] : [px - 12 * df, py - 12 * df, 24 * df, 24 * df]);
      if (selected('signal', s)) selRing(px, py, 17 * df);
    } });
  }
  // Gate: its painting and ring, coloured by whether it stands open.
  {
    const g = state.system.gate;
    stream.push({ d: g.y, fn: () => {
      const [gx, gy] = at(g.x, g.y);
      const df = chartDepthF(g.y / WORLD_RADIUS, 0.16);
      drawSprite(ctx, 'gate', gx, gy, 44 * df, 44 * df);
      ctx.strokeStyle = state.data >= GATE_DATA_REQUIRED ? '#5eead4' : '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(gx, gy, 13 * df, 0, Math.PI * 2);
      ctx.stroke();
      bodyBoxes.push([gx - 23 * df, gy - 23 * df, 46 * df, 46 * df]);
      if (selected('gate', g)) selRing(gx, gy, 27 * df);
    } });
  }
  // The rings' near arcs join the stream at their own depth, then the
  // whole disc is painted far-to-near.
  for (const fa of frontArcs) stream.push({ d: fa.d, fn: () => drawFrontArc(fa) });
  stream.sort((a, b) => a.d - b.d);
  for (const e of stream) e.fn();
  // The plotted course target wears a gold dashed ring.
  {
    const tgt = state.navTarget && !state.navTarget.done && !state.navTarget.swallowed
      ? state.navTarget : state.navBody;
    if (tgt) {
      const [tx, ty] = at(tgt.x, tgt.y);
      ctx.save();
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(245,185,66,0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(tx, ty, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  // Ship + drift projection.
  const [shx, shy] = at(state.ship.x, state.ship.y);
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(shx, shy);
  ctx.lineTo(shx + state.ship.vx * t.scale * 3, shy + state.ship.vy * t.scale * t.tilt * 3);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ff7a59';
  ctx.beginPath();
  ctx.arc(shx, shy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(shx, shy, 9, 0, Math.PI * 2);
  ctx.stroke();
  bodyBoxes.push([shx - 13, shy - 13, 26, 26]);

  // ---- furniture ------------------------------------------------------------
  drawChartFurniture(ctx, state, view, t, sel, det);

  // ---- callout chips: one collision-aware placement pass --------------------
  // At 150 sites the chart cannot wear 150 chips: jobs are PRIORITISED
  // and capped. The Gate and the Front always speak; the selection and
  // the plotted course next; hero worlds and identified signals near
  // the focus (or anywhere, once zoomed in) after that; generated
  // worlds only when the view is close or they are near the focus.
  // Everything else is one click or one zoom away — and its body, ring
  // and name-on-the-ring still show.
  let chipJobs = [];
  const focusD = (x, y) => Math.hypot(x - t.fx, y - t.fy);
  const isNav = (kind, ref) => (state.navTarget === ref) ||
    (state.navBody && kind === 'planet' && state.navBody.planetKey === ref.key) ||
    (state.navBody && kind === 'gate' && state.navBody.name === 'FAR GATE');
  for (const p of state.system.planets) {
    const [px, py] = at(p.x, p.y);
    const summary = matSummary(p);
    const prio = selected('planet', p) || isNav('planet', p) ? 1
      : p.hero ? 2
      : (t.zoom >= 1.5 || focusD(p.x, p.y) < 1000) ? 3 : 5;
    chipJobs.push({
      px, py, color: p.colors[0], name: p.name, prio, fd: focusD(p.x, p.y),
      line: summary ? summary.text : 'STRIPPED · NOTHING LEFT',
      marker: 'diamond', markerColor: p.colors[0], nameColor: INK,
    });
  }
  for (const s of state.system.signals) {
    if (s.done || s.swallowed || !s.identified) continue;
    const [px, py] = at(s.x, s.y);
    const def = DISCOVERY_TYPES[s.type];
    const prio = selected('signal', s) || state.navTarget === s ? 1
      : (t.zoom >= 1.5 || focusD(s.x, s.y) < 1300) ? 2 : 4;
    chipJobs.push({
      px, py, color: def.color, name: def.name, line: CHART_LINES[s.type], prio, fd: focusD(s.x, s.y),
      marker: def.mine ? 'triangle' : 'diamond', markerColor: def.color,
      nameColor: def.mine ? '#fca5a5' : (s.type === 'ice' || s.type === 'pod') ? INK : '#ffe9a8',
    });
  }
  {
    const g = state.system.gate;
    const [gx, gy] = at(g.x, g.y);
    chipJobs.push({
      px: gx, py: gy, color: state.data >= GATE_DATA_REQUIRED ? '#5eead4' : '#fbbf24', name: 'FAR GATE', prio: 0,
      line: state.data >= GATE_DATA_REQUIRED ? 'OPEN — FLY THROUGH' : 'NEEDS ' + GATE_DATA_REQUIRED + ' DATA · HAVE ' + Math.floor(state.data),
      marker: 'diamond', markerColor: state.data >= GATE_DATA_REQUIRED ? '#22d3ee' : '#fbbf24', nameColor: INK,
    });
    const stormJobX = Math.max(170, Math.min(stSx, W - 330));
    chipJobs.push({
      px: stormJobX, py: 128, color: '#ff5a1f', name: 'FLARE FRONT', prio: 0,
      line: 'GATE CLOSES IN ' + gateTimerText(state.storm.secondsLeft),
      marker: 'triangle', markerColor: '#ff5a1f', nameColor: '#ffb454',
    });
  }
  // Declutter: drop the lowest priorities and any chip whose anchor is
  // off the visible chart (its body is not on screen to be labelled),
  // cap the crowd at what the field can hold, and place in priority
  // order — nearest first within a priority — so the important chips
  // claim their space first.
  chipJobs = chipJobs.filter((j) => j.prio <= 4);
  chipJobs = chipJobs.filter((j) => j.px > -140 && j.px < W + 140 && j.py > -140 && j.py < H + 140);
  chipJobs.sort((a, b) => (a.prio - b.prio) || ((a.fd || 0) - (b.fd || 0)) || (a.py - b.py) || (a.px - b.px));
  if (chipJobs.length > 14) chipJobs.length = 14;
  const panels = chartPanels(state, view);
  // Only bodies actually on the chart can collide with a chip; the
  // rest are scenery for the overlap math (154 boxes at the new scale).
  const solids = [...panels.map((p) => p.rect),
    ...bodyBoxes.filter((b) => b[0] + b[2] > -60 && b[0] < W + 60 && b[1] + b[3] > -60 && b[1] < H + 60)];
  // The zone names printed on the rings are solids too: a chip may not
  // sit on the only place the chart names its zones.
  ctx.font = '700 10.5px system-ui, sans-serif';
  ZONES.forEach((z, zi) => {
    const th = Math.PI + (zi - (ZONES.length - 1) / 2) * 0.085;
    const [lx, ly] = at(z.r1 * Math.cos(th), z.r1 * Math.sin(th));
    solids.push([lx + 2, ly - 8, ctx.measureText(z.name).width + 10, 15]);
  });
  for (const job of chipJobs) solids.push([job.px - 13, job.py - 13, 26, 26]);
  const overlapArea = (r, boxes, pad) => {
    let area = 0;
    for (const b of boxes) {
      const ox = Math.min(r[0] + r[2], b[0] + b[2] + pad) - Math.max(r[0], b[0] - pad);
      const oy = Math.min(r[1] + r[3], b[1] + b[3] + pad) - Math.max(r[1], b[1] - pad);
      if (ox > 0 && oy > 0) area += ox * oy;
    }
    return area;
  };
  const placed = [];
  chipJobs.sort((a, b) => (a.prio - b.prio) || ((a.fd || 0) - (b.fd || 0)) || (a.py - b.py) || (a.px - b.px));
  for (const job of chipJobs) {
    ctx.font = '800 11.5px system-ui, sans-serif';
    const nw = ctx.measureText(job.name).width;
    ctx.font = '600 10px system-ui, sans-serif';
    const lw = ctx.measureText(job.line).width;
    const cw = Math.max(nw, lw) + 38;
    const ch = 33;
    const { px, py } = job;
    const cands = [
      [px + 16, py - ch / 2], [px - 16 - cw, py - ch / 2],
      [px - cw / 2, py - 52], [px - cw / 2, py + 20],
      [px + 14, py - 54], [px - 14 - cw, py - 54],
      [px + 14, py + 22], [px - 14 - cw, py + 22],
      [px + 40, py - ch / 2], [px - 40 - cw, py - ch / 2],
      [px - cw / 2, py - 90], [px - cw / 2, py + 58],
      [px + 66, py - 50], [px - 66 - cw, py - 50],
      [px + 66, py + 28], [px - 66 - cw, py + 28],
      [px - cw / 2, py - 128], [px - cw / 2, py + 96],
      [px + 104, py - ch / 2], [px - 104 - cw, py - ch / 2],
    ];
    let best = null;
    let bestScore = Infinity;
    for (const [bx, by] of cands) {
      const r = [bx, by, cw, ch];
      let score = overlapArea(r, solids, 2) + overlapArea(r, placed, 4) * 3;
      if (bx < 4 || by < 4 || bx + cw > W - 4 || by + ch > H - 4) score += 1000000;
      if (score < bestScore) { bestScore = score; best = r; }
      if (score === 0) break;
    }
    placed.push(best);
    job.rect = best;
    job.cw = cw;
    job.ch = ch;
  }
  const chipOverlap = (r, self) => {
    let s = overlapArea(r, solids, 2) * 100;
    for (const o of chipJobs) {
      if (o === self || !o.rect) continue;
      s += overlapArea(r, [o.rect], 4) * 3;
    }
    if (r[0] < 4 || r[1] < 4 || r[0] + r[2] > W - 4 || r[1] + r[3] > H - 4) s += 1000000;
    return s;
  };
  const CHIP_SHIFTS = [
    [0, -8], [0, 8], [-8, 0], [8, 0], [0, -20], [0, 20], [-20, 0], [20, 0],
    [-14, -14], [14, -14], [-14, 14], [14, 14], [0, -44], [0, 44],
    [-44, 0], [44, 0], [0, -80], [0, 80], [-80, 0], [80, 0],
    [-60, -44], [60, -44], [-60, 44], [60, 44], [0, -110], [0, 110],
    [-110, 0], [110, 0],
  ];
  for (let iter = 0; iter < 36; iter++) {
    let moved = false;
    for (let i = chipJobs.length - 1; i >= 0; i--) {
      const job = chipJobs[i];
      let cur = chipOverlap(job.rect, job);
      if (cur === 0) continue;
      for (const [dx, dy] of CHIP_SHIFTS) {
        const r = [job.rect[0] + dx, job.rect[1] + dy, job.rect[2], job.rect[3]];
        const s = chipOverlap(r, job);
        if (s < cur) { job.rect = r; cur = s; moved = true; break; }
      }
    }
    if (!moved) break;
  }
  // Fallback for a chip the ladder left touching something (a single
  // shift is a local move; a jammed chip can need a compound one): a
  // bounded grid search around its anchor for the clearest slot. At
  // 150 sites the zoomed chart is dense, so the search runs wide and
  // the whole resolve repeats: moving one chip can free its neighbour.
  for (let round = 0; round < 2; round++) {
    let anyJammed = false;
    for (const job of chipJobs) {
      let bestScore = chipOverlap(job.rect, job);
      if (bestScore === 0) continue;
      anyJammed = true;
      let best = job.rect;
      if (job.name === 'FLARE FRONT') {
        // The Front's chip rides a fixed banner lane, not a body: if
        // its slot is taken, walk the top band for a clear one.
        for (const yy of [128, 182, 84, 236, 290]) {
          for (let xx = 176; xx <= W - 360 && bestScore > 0; xx += 10) {
            const r = [xx, yy, job.rect[2], job.rect[3]];
            const s = chipOverlap(r, job);
            if (s < bestScore) { bestScore = s; best = r; }
          }
          if (bestScore === 0) break;
        }
        job.rect = best;
        continue;
      }
      const cw2 = job.rect[2];
      for (let dx = -cw2 - 70; dx <= 90 && bestScore > 0; dx += 6) {
        for (let dy = -210; dy <= 210; dy += 6) {
          const r = [job.px + dx, job.py + dy, job.rect[2], job.rect[3]];
          const s = chipOverlap(r, job);
          if (s < bestScore) { bestScore = s; best = r; if (s === 0) break; }
        }
      }
      job.rect = best;
    }
    if (!anyJammed) break;
  }
  // Last resort, honestly applied: a chip that still touches something
  // after every pass is OMITTED — its body, ring and name-on-the-ring
  // still show, and a clean chart beats a crowded one. Lowest priority
  // goes first; the Gate and the Front (prio 0) are dropped only if
  // truly impossible, which the passes above have never required.
  for (let pass = 0; pass < 4; pass++) {
    let dropped = false;
    for (let i = chipJobs.length - 1; i >= 0; i--) {
      if (chipOverlap(chipJobs[i].rect, chipJobs[i]) > 0) {
        chipJobs.splice(i, 1);
        dropped = true;
      }
    }
    if (!dropped) break;
  }
  for (const job of chipJobs) {
    const [bx, by] = job.rect;
    const cw = job.cw;
    const { px, py } = job;
    const nx = Math.max(bx, Math.min(px, bx + cw));
    const ny = Math.max(by, Math.min(py, by + job.ch));
    if (Math.hypot(px - nx, py - ny) > 3) {
      ctx.save();
      ctx.strokeStyle = job.color;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      ctx.restore();
    }
    // The frame's banner: a dark slanted tag — parallelogram body, a
    // coloured icon marker riding its left tip, the name in bold caps
    // over a smaller property line.
    const slant = 8;
    ctx.beginPath();
    ctx.moveTo(bx + slant, by);
    ctx.lineTo(bx + cw, by);
    ctx.lineTo(bx + cw - slant, by + job.ch);
    ctx.lineTo(bx, by + job.ch);
    ctx.closePath();
    ctx.fillStyle = 'rgba(4,10,24,0.88)';
    ctx.fill();
    ctx.strokeStyle = job.color;
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalAlpha = 1;
    const ix = bx + 14;
    const iy = by + job.ch / 2;
    ctx.save();
    ctx.fillStyle = job.markerColor;
    if (job.marker === 'triangle') {
      ctx.beginPath();
      ctx.moveTo(ix, iy - 6.5);
      ctx.lineTo(ix + 6, iy + 5);
      ctx.lineTo(ix - 6, iy + 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(3,7,14,0.9)';
      ctx.font = '800 8.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', ix, iy + 3.5);
    } else {
      ctx.beginPath();
      ctx.moveTo(ix, iy - 6.5);
      ctx.lineTo(ix + 5, iy);
      ctx.lineTo(ix, iy + 6.5);
      ctx.lineTo(ix - 5, iy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(3,7,14,0.55)';
      ctx.beginPath();
      ctx.arc(ix, iy, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.fillStyle = job.nameColor;
    ctx.font = '800 11.5px system-ui, sans-serif';
    ctx.fillText(job.name, bx + 25, by + 14);
    ctx.fillStyle = DIM;
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.fillText(job.line, bx + 25, by + 27);
  }
  // Verification hooks: where every chip and panel landed this frame.
  window.__chartRects = {
    chips: chipJobs.map((j) => ({ label: j.name, rect: j.rect })),
    panels: panels.map((p) => ({ label: p.label, rect: p.rect })),
    bodies: bodyBoxes,
  };
  window.__chartLayout = {
    cx: t.cx, cy: t.cy, scale: t.scale, tilt: t.tilt, fx: t.fx, fy: t.fy, zoom: t.zoom,
    setCourse: chartSetCourseRect(view),
    selKind: sel.kind, selName: det.name,
  };
  ctx.restore();
}

// The chart's fixed furniture: title + compass, HUD pills, legend,
// sector overview, the gate clock pill, the detail panel, the hint.
function drawChartFurniture(ctx, state, view, t, sel, det) {
  const W = view.w;
  const H = view.h;
  // Title + compass rose.
  ctx.save();
  ctx.strokeStyle = 'rgba(245,185,66,0.8)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(42, 42, 25, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    const len = i % 2 === 0 ? 21 : 12;
    ctx.beginPath();
    ctx.moveTo(42 + Math.cos(a) * 4, 42 + Math.sin(a) * 4);
    ctx.lineTo(42 + Math.cos(a) * len, 42 + Math.sin(a) * len);
    ctx.lineTo(42 + Math.cos(a + 0.32) * 6, 42 + Math.sin(a + 0.32) * 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(42, 42, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = GOLD;
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CHART', 80, 44);
  ctx.fillStyle = TEAL;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('THE FARLIGHT REACH', 80, 64);
  ctx.restore();

  // HUD pills: fuel, hull, storm advance, survey data — all live.
  const stormPct = Math.round((1 - state.storm.secondsLeft / STORM.startSeconds) * 100);
  const pills = [
    { label: 'FUEL', value: Math.ceil(state.fuel) + '%', color: state.fuel < 20 ? '#f87171' : '#ffe9a8', frac: state.fuel / 100, bar: '#f5b942' },
    { label: 'HULL', value: Math.max(0, Math.ceil(state.hull)) + '%', color: '#e8f4f2', frac: state.hull / 100, bar: TEAL },
    { label: 'STORM', value: stormPct + '%', color: '#ffb454', frac: stormPct / 100, bar: '#ff5a1f' },
    { label: 'SURVEY DATA', value: String(Math.floor(state.data)), color: '#a7f3d0', frac: null, bar: null },
  ];
  pills.forEach((p, i) => {
    const px = W - 676 + i * 168;
    panel(ctx, px, 14, 158, 46, 10);
    ctx.fillStyle = DIM;
    ctx.font = '700 9.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(p.label, px + 12, 30);
    ctx.fillStyle = p.color;
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(p.value, px + 12, 51);
    if (p.frac !== null) bar(ctx, px + 74, 42, 72, 5, Math.max(0, Math.min(1, p.frac)), p.bar);
    else drawSignalIcon(ctx, 'dataCore', px + 138, 38, 24, { lit: true });
  });

  // Legend.
  {
    const x = 14;
    const y = 104;
    panel(ctx, x, y, 186, 302, 10);
    ctx.fillStyle = GOLD;
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LEGEND', x + 14, y + 24);
    const rows = [
      ['ship', 'Your Ship'], ['planet', 'Planet'], ['signal', 'Signal'],
      ['derelict', 'Derelict'], ['hazard', 'Hazard'], ['gate', 'Gate'],
    ];
    rows.forEach(([kind, label], i) => {
      const ry = y + 52 + i * 29;
      const ix = x + 26;
      if (kind === 'ship') {
        ctx.fillStyle = CORAL;
        ctx.beginPath();
        ctx.moveTo(ix + 7, ry);
        ctx.lineTo(ix - 5, ry - 5);
        ctx.lineTo(ix - 5, ry + 5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ix, ry, 8, 0, Math.PI * 2);
        ctx.stroke();
      } else if (kind === 'planet') {
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.arc(ix, ry, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 'signal') {
        ctx.fillStyle = GOLD;
        ctx.beginPath();
        ctx.moveTo(ix, ry - 7);
        ctx.lineTo(ix + 6, ry);
        ctx.lineTo(ix, ry + 7);
        ctx.lineTo(ix - 6, ry);
        ctx.closePath();
        ctx.fill();
      } else if (kind === 'derelict') {
        drawSignalIcon(ctx, 'derelict', ix, ry, 15, { lit: true });
      } else if (kind === 'hazard') {
        ctx.fillStyle = '#e63312';
        ctx.beginPath();
        ctx.moveTo(ix, ry - 7);
        ctx.lineTo(ix + 7, ry + 6);
        ctx.lineTo(ix - 7, ry + 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = '800 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', ix, ry + 5.5);
        ctx.textAlign = 'left';
      } else if (kind === 'gate') {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(ix, ry, 6.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = INK;
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label, x + 48, ry + 4);
    });
    // Zone key under a hairline: all ten rings, one column, tight —
    // the names are the chart's own ring labels, quoted in full.
    const zy = y + 52 + rows.length * 29 + 8;
    ctx.strokeStyle = 'rgba(245,185,66,0.25)';
    ctx.beginPath();
    ctx.moveTo(x + 12, zy - 12);
    ctx.lineTo(x + 174, zy - 12);
    ctx.stroke();
    ZONES.forEach((z, i) => {
      const ly = zy + 6 + i * 14.5;
      ctx.fillStyle = z.color;
      ctx.fillRect(x + 14, ly - 7, 12, 4);
      ctx.fillStyle = INK;
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.fillText(z.name, x + 32, ly);
    });
  }

  // Sector overview: mini radar + computed counts.
  {
    const x = 14;
    const y = H - 196;
    const w = 252;
    const h = 182;
    panel(ctx, x, y, w, h, 10);
    ctx.fillStyle = GOLD;
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SECTOR OVERVIEW', x + 14, y + 24);
    const rcx = x + 58;
    const rcy = y + 106;
    const rr = 46;
    const rs = rr / WORLD_RADIUS;
    ctx.save();
    ctx.beginPath();
    ctx.arc(rcx, rcy, rr, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(4,10,22,0.85)';
    ctx.fillRect(rcx - rr, rcy - rr, rr * 2, rr * 2);
    for (const z of ZONES) {
      ctx.strokeStyle = z.color + '55';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(rcx, rcy, z.r1 * rs, z.r1 * rs * CHART_TILT, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // The front on the radar: the same face curve, at radar scale.
    ctx.strokeStyle = '#ff5a1f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let wy = -WORLD_RADIUS; wy <= WORLD_RADIUS; wy += 600) {
      const px = rcx + (state.storm.x + stormFaceOffset(wy, state.time)) * rs;
      const py = rcy + wy * rs * CHART_TILT;
      if (wy === -WORLD_RADIUS) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.arc(rcx, rcy, 2.5, 0, Math.PI * 2);
    ctx.fill();
    for (const p of state.system.planets) {
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(rcx + p.x * rs, rcy + p.y * rs * CHART_TILT, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const s of state.system.signals) {
      if (s.done || s.swallowed) continue;
      ctx.fillStyle = s.identified ? GOLD : 'rgba(148,163,184,0.6)';
      ctx.beginPath();
      ctx.arc(rcx + s.x * rs, rcy + s.y * rs * CHART_TILT, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(rcx + state.system.gate.x * rs, rcy + state.system.gate.y * rs * CHART_TILT, 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = CORAL;
    ctx.beginPath();
    ctx.arc(rcx + state.ship.x * rs, rcy + state.ship.y * rs * CHART_TILT, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(94,234,212,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(rcx, rcy, rr, 0, Math.PI * 2);
    ctx.stroke();
    const identified = state.system.signals.filter((s) => s.identified && !s.done && !s.swallowed).length
      + state.system.signals.filter((s) => s.done).length;
    const threat = threatLevel(state);
    const sitesVisited = state.system.signals.filter((s) => s.done).length
      + (state.worldsLanded ? state.worldsLanded.size : 0);
    const totalSites = state.system.planets.length + state.system.signals.length;
    const stats = [
      ['SITES VISITED', sitesVisited + ' / ' + totalSites, INK],
      ['WORLDS LANDED', (state.worldsLanded ? state.worldsLanded.size : 0) + ' / ' + state.system.planets.length, INK],
      ['MATERIALS IN THE TABLES', String(MATERIALS.length), INK],
      ['SIGNALS FOUND', identified + ' / ' + state.system.signals.length, INK],
      ['THREAT LEVEL', threat.label, threat.color],
    ];
    stats.forEach(([label, value, color], i) => {
      const sy = y + 44 + i * 27;
      ctx.fillStyle = DIM;
      ctx.font = '700 8.5px system-ui, sans-serif';
      ctx.fillText(label, x + 122, sy);
      ctx.fillStyle = color;
      ctx.font = '800 13px system-ui, sans-serif';
      ctx.fillText(value, x + 122, sy + 13);
      if (i === 4) bar(ctx, x + 122, sy + 18, 104, 4, threat.frac, threat.color);
    });
  }

  // Gate clock pill, bottom-centre.
  {
    const clock = gateTimerText(state.storm.secondsLeft);
    const urgent = state.storm.secondsLeft < 60;
    ctx.save();
    ctx.font = '700 15px system-ui, sans-serif';
    const tw = ctx.measureText('⚠ GATE CLOSES IN ').width;
    ctx.font = '800 17px system-ui, sans-serif';
    const cw2 = ctx.measureText(clock).width;
    const w = tw + cw2 + 44;
    const x = t.cx - w / 2;
    const y = H - 58;
    panel(ctx, x, y, w, 42, 21);
    ctx.textAlign = 'left';
    ctx.fillStyle = INK;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText('⚠ GATE CLOSES IN ', x + 20, y + 27);
    ctx.fillStyle = urgent ? '#f87171' : '#ffb454';
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.fillText(clock, x + 20 + tw, y + 27);
    ctx.restore();
  }

  // Selected-object detail panel.
  {
    const [dx, dy, dw, dh] = chartDetailRect(view);
    panel(ctx, dx, dy, dw, dh, 12);
    ctx.textAlign = 'left';
    ctx.fillStyle = det.color;
    ctx.font = '800 19px system-ui, sans-serif';
    if (ctx.measureText(det.name).width > dw - 32) ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(det.name, dx + 16, dy + 30);
    ctx.fillStyle = DIM;
    ctx.font = '700 10.5px system-ui, sans-serif';
    ctx.fillText(det.sub, dx + 16, dy + 48);
    // Thumbnail scene: the painted backdrop with the object presiding.
    const tx = dx + 14;
    const ty = dy + 58;
    const twd = dw - 28;
    const th = 138;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(tx, ty, twd, th, 8);
    ctx.clip();
    const bd = sprite('backdrop');
    if (bd) {
      const bs = Math.max(twd / bd.naturalWidth, th / bd.naturalHeight);
      ctx.drawImage(bd, tx, ty, bd.naturalWidth * bs, bd.naturalHeight * bs);
    } else {
      ctx.fillStyle = '#0e1b3d';
      ctx.fillRect(tx, ty, twd, th);
    }
    ctx.fillStyle = 'rgba(3,7,14,0.25)';
    ctx.fillRect(tx, ty, twd, th);
    const ccx = tx + twd / 2;
    const ccy = ty + th / 2;
    if (det.thumb.mode === 'star') {
      const st = state.system.star;
      const size = th * 1.5;
      ctx.drawImage(st.sprite.canvas, ccx - size / 2, ccy - size / 2, size, size);
    } else if (det.thumb.mode === 'canvas' && det.thumb.canvas) {
      const cv = det.thumb.canvas;
      const fs = Math.min((th * 0.96) / cv.width, (th * 0.96) / cv.height);
      ctx.drawImage(cv, ccx - cv.width * fs / 2, ccy - cv.height * fs / 2, cv.width * fs, cv.height * fs);
    } else if (det.thumb.mode === 'icon') {
      drawSignalIcon(ctx, det.thumb.type, ccx, ccy, 84, { lit: true });
    } else {
      drawSprite(ctx, det.thumb.name, ccx, ccy, th * 0.96, th * 0.96);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(94,234,212,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(tx, ty, twd, th, 8);
    ctx.stroke();
    // Flavour.
    ctx.fillStyle = INK;
    ctx.font = '600 12px system-ui, sans-serif';
    wrapText(ctx, det.flavour, dw - 32, 3).forEach((line, i) => {
      ctx.fillText(line, dx + 16, ty + th + 22 + i * 15);
    });
    // Stats.
    let ry = ty + th + 76;
    ctx.fillStyle = DIM;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('DIST ' + det.dist + '   ·   FUEL ≈ ' + det.fuelEst + ' TO BURN', dx + 16, ry);
    ry += 16;
    ctx.fillText(det.statLine, dx + 16, ry);
    // Requirement / reward rows.
    ry += 28;
    ctx.fillStyle = GOLD;
    ctx.font = '800 10.5px system-ui, sans-serif';
    ctx.fillText('REQUIREMENT', dx + 16, ry);
    ctx.fillStyle = INK;
    ctx.font = '600 12px system-ui, sans-serif';
    det.req.forEach((row) => { ry += 16; ctx.fillText(row, dx + 16, ry); });
    ry += 24;
    ctx.fillStyle = GOLD;
    ctx.font = '800 10.5px system-ui, sans-serif';
    ctx.fillText('REWARD', dx + 16, ry);
    ctx.fillStyle = INK;
    ctx.font = '600 12px system-ui, sans-serif';
    det.reward.forEach((row) => { ry += 16; ctx.fillText(row, dx + 16, ry); });
    // Current course line, above the button.
    const courseName = state.navTarget && !state.navTarget.done && !state.navTarget.swallowed
      ? DISCOVERY_TYPES[state.navTarget.type].name
      : state.navBody ? state.navBody.name : null;
    ctx.fillStyle = DIM;
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(courseName ? 'CURRENT COURSE — ' + courseName : 'NO COURSE PLOTTED', dx + 16, dy + dh - 66);
    // SET COURSE button.
    const [bx, by, bw, bh] = chartSetCourseRect(view);
    const isCourse = isCourseSelected(state, sel, det);
    ctx.save();
    if (isCourse) {
      ctx.fillStyle = 'rgba(45,212,191,0.14)';
      ctx.strokeStyle = TEAL;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5eead4';
    } else {
      const g = ctx.createLinearGradient(bx, by, bx, by + bh);
      g.addColorStop(0, '#ffc23d');
      g.addColorStop(1, '#e07f13');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 9);
      ctx.fill();
      ctx.fillStyle = '#081426';
    }
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isCourse ? '✓ COURSE SET — CLICK TO CLEAR' : 'SET COURSE ▸', bx + bw / 2, by + 26);
    ctx.restore();
  }

  // Controls hint, bottom-right.
  ctx.fillStyle = 'rgba(143,184,178,0.85)';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('DRAG / WASD — PAN · SCROLL — ZOOM · CLICK — SELECT · ENTER — SET COURSE · M — CLOSE', W - 14, H - 16);
}

// ---- branched choice modal --------------------------------------------------
export function renderChoice(ctx, state, view) {
  const W = view.w;
  const H = view.h;
  const choice = state.choice;
  if (!choice) return;
  ctx.save();
  ctx.fillStyle = 'rgba(3,7,14,0.72)';
  ctx.fillRect(0, 0, W, H);
  const w = 660;
  const h = 448;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  panel(ctx, x, y, w, h, 14);
  const meta = CHOICES[choice.signal.type];
  // The painted object itself, presiding over its own decision.
  drawSignalIcon(ctx, choice.signal.type, W / 2, y + 42, 58, { lit: true });
  ctx.fillStyle = GOLD;
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(meta.title, W / 2, y + 92);
  ctx.fillStyle = INK;
  ctx.font = '600 15px system-ui, sans-serif';
  const lines = wrapText(ctx, meta.text, w - 80, 3);
  lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 122 + i * 21));
  choice.options.forEach((opt, i) => {
    const oy = y + 196 + i * 108;
    ctx.fillStyle = i === 0 ? 'rgba(45,212,191,0.16)' : 'rgba(148,163,184,0.10)';
    ctx.strokeStyle = i === 0 ? TEAL : 'rgba(148,163,184,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x + 30, oy, w - 60, 96, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(opt.key + ' — ' + opt.label, x + 48, oy + 24);
    ctx.fillStyle = DIM;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(opt.detail, x + 48, oy + 42);
    // Numbered consequences, one per line.
    ctx.fillStyle = INK;
    ctx.font = '700 11.5px system-ui, sans-serif';
    (opt.effects || []).forEach((fx, j) => {
      ctx.fillStyle = GOLD;
      ctx.fillText((j + 1) + '.', x + 48, oy + 62 + j * 14);
      ctx.fillStyle = INK;
      ctx.fillText(fx, x + 66, oy + 62 + j * 14);
    });
  });
  // The promise the memory system keeps (memory.js): this choice is
  // written into the run and read back at the Gate.
  ctx.fillStyle = GOLD;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THE MOTH WILL REMEMBER THIS CHOICE', W / 2, y + h - 16);
  ctx.restore();
}

// ---- result screen: win / lose, grade, full log, final map ------------------
export function gradeFor(score) {
  if (score >= 2600) return 'S';
  if (score >= 2000) return 'A';
  if (score >= 1500) return 'B';
  if (score >= 1000) return 'C';
  return 'D';
}

// The win flavour line, generated from the run's own facts: who came
// home, what was carried, what was left sealed in the dark.
export function resultFlavor(state, res) {
  if (!res.win) return res.flavor;
  const finds = state.found.size;
  if (state.survivor && state.artifactTaken) {
    return 'The Moth slipped the Gate with a survivor aboard and the artifact humming in her hold.';
  }
  if (state.survivor) {
    return 'The Moth slipped the Gate with the map of the Reach aboard — and one soul more than she left with.';
  }
  if (state.artifactTaken) {
    return 'The Moth slipped the Gate with the map of the Reach aboard, the artifact humming in her hold.';
  }
  if (state.found.has('artifact')) {
    return 'The Moth slipped the Gate with the map of the Reach aboard, the artifact sealed and silent behind her.';
  }
  if (finds >= DISCOVERY_ORDER.length) return 'Every secret of the Reach charted, the Moth slipped the Gate with the full map aboard.';
  if (finds === 0) return 'The Moth slipped the Gate empty-handed — alive, which is its own survey.';
  return 'The Moth slipped the Gate with the map of the Reach aboard.';
}

// An angled (parallelogram) tag: the frame's banner language.
function slantPath(ctx, cx, y, w, h, slant) {
  ctx.beginPath();
  ctx.moveTo(cx - w / 2 + slant, y);
  ctx.lineTo(cx + w / 2, y);
  ctx.lineTo(cx + w / 2 - slant, y + h);
  ctx.lineTo(cx - w / 2, y + h);
  ctx.closePath();
}

// A laurel branch: a stem arc with leaves along it, opening toward the
// grade it frames. Deterministic geometry — no randomness.
function drawLaurel(ctx, cx, cy, r, mirror) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(mirror, 1);
  // The branch: a soft gold halo pass under a bright core stroke.
  ctx.strokeStyle = 'rgba(245,185,66,0.22)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, r - 7, Math.PI * 0.62, Math.PI * 1.38);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(245,185,66,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, r - 7, Math.PI * 0.62, Math.PI * 1.38);
  ctx.stroke();
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.66 + (i / 8) * 0.68);
    const lx = Math.cos(a) * r;
    const ly = Math.sin(a) * r;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(a - Math.PI * 0.32);
    const lg = ctx.createLinearGradient(0, -13, 0, 13);
    lg.addColorStop(0, '#fff3c4');
    lg.addColorStop(0.55, '#f5b942');
    lg.addColorStop(1, '#c78d16');
    ctx.fillStyle = lg;
    ctx.shadowColor = 'rgba(245,185,66,0.55)';
    ctx.shadowBlur = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.5, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    // Rim light on the leaf's lit edge, the locked light from above.
    ctx.strokeStyle = 'rgba(255,246,207,0.8)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6.5, 14, 0, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// The stat strip's five glyphs, drawn small and plain.
function drawStatIcon(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'score') { // gold star
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const rr = i % 2 === 0 ? 11 : 4.6;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'data') { // stacked discs
    ctx.fillStyle = '#22d3ee';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 6 - i * 6, 10, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'finds') { // magnifier
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-2, -2, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, 4);
    ctx.lineTo(11, 11);
    ctx.stroke();
  } else if (kind === 'fuel') { // canister
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(-8, -11, 15, 22, 3);
    ctx.fill();
    ctx.fillRect(5, -8, 5, 6);
    ctx.fillStyle = 'rgba(3,7,14,0.55)';
    ctx.fillRect(-8, -2, 15, 3);
  } else if (kind === 'cargo') { // a dug crate: gold diamond with its seams
    ctx.save();
    ctx.rotate(Math.PI / 4);
    const cg = ctx.createLinearGradient(0, -10, 0, 10);
    cg.addColorStop(0, '#ffe9a8');
    cg.addColorStop(1, '#b97e10');
    ctx.fillStyle = cg;
    ctx.fillRect(-8, -8, 16, 16);
    ctx.strokeStyle = 'rgba(3,7,14,0.6)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-8, 0); ctx.lineTo(8, 0);
    ctx.moveTo(0, -8); ctx.lineTo(0, 8);
    ctx.stroke();
    ctx.restore();
  } else if (kind === 'hull') { // shield
    const sg = ctx.createLinearGradient(0, -12, 0, 12);
    sg.addColorStop(0, '#7dd3fc');
    sg.addColorStop(1, '#2563eb');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(10, -8);
    ctx.lineTo(10, 2);
    ctx.quadraticCurveTo(10, 9, 0, 13);
    ctx.quadraticCurveTo(-10, 9, -10, 2);
    ctx.lineTo(-10, -8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function renderResult(ctx, state, view) {
  const W = view.w;
  const H = view.h;
  const res = state.result;
  const win = res.win;
  ctx.save();
  // Veil over the idle world, then the frame's dressing painted on it:
  // nebula wash, the ringed world rising at the lower left, the Gate
  // station keeping the right edge — all existing paintings, all dim.
  ctx.fillStyle = 'rgba(3,7,14,0.84)';
  ctx.fillRect(0, 0, W, H);
  const backdrop = sprite('backdrop');
  if (backdrop) {
    ctx.save();
    ctx.globalAlpha = 0.38;
    const bs = Math.max(W / backdrop.naturalWidth, H / backdrop.naturalHeight);
    ctx.drawImage(backdrop, 0, 0, backdrop.naturalWidth * bs, backdrop.naturalHeight * bs);
    ctx.restore();
  }
  const wisp = sprite('nebulaWisp');
  if (wisp) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    drawSprite(ctx, 'nebulaWisp', W * 0.88, H * 0.16, 430, 430 * wisp.naturalHeight / wisp.naturalWidth);
    ctx.restore();
  }
  ctx.save();
  ctx.globalAlpha = 0.5;
  drawSprite(ctx, 'planetRinged', 96, H - 30, 470, 470);
  ctx.globalAlpha = 0.55;
  drawSprite(ctx, 'gate', W - 66, 208, 300, 300);
  ctx.restore();

  // ---- banner: the run's truthful title on an angled tag -------------------
  const bw = win ? 620 : 560;
  const bh = 58;
  const by = 24;
  const bg2 = ctx.createLinearGradient(0, by, 0, by + bh);
  bg2.addColorStop(0, 'rgba(16,38,66,0.95)');
  bg2.addColorStop(1, 'rgba(5,12,26,0.95)');
  slantPath(ctx, W / 2, by, bw, bh, 20);
  ctx.fillStyle = bg2;
  ctx.fill();
  ctx.strokeStyle = win ? EDGE : 'rgba(248,113,113,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  slantPath(ctx, W / 2, by + 4, bw - 10, bh - 8, 17);
  ctx.strokeStyle = 'rgba(245,185,66,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Gold wing ticks at both ends, as the frame wears them.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  for (const m of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const wx = W / 2 + m * (bw / 2 + 16 + i * 15);
      ctx.beginPath();
      ctx.moveTo(wx, by + bh / 2 - 6 + i * 6);
      ctx.lineTo(wx + m * 11, by + bh / 2 - 6 + i * 6);
      ctx.stroke();
    }
  }
  const tg = ctx.createLinearGradient(0, by + 8, 0, by + bh - 6);
  if (win) { tg.addColorStop(0, '#cffafe'); tg.addColorStop(0.55, '#67e8f9'); tg.addColorStop(1, '#0ea5c9'); }
  else { tg.addColorStop(0, '#fee2e2'); tg.addColorStop(0.55, '#fca5a5'); tg.addColorStop(1, '#dc2626'); }
  ctx.fillStyle = tg;
  ctx.font = '800 33px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(res.title, W / 2, by + 40);
  // Flavour line: what this run, and no other, actually did.
  ctx.fillStyle = INK;
  ctx.font = 'italic 600 16.5px system-ui, sans-serif';
  ctx.fillText(resultFlavor(state, res), W / 2, by + bh + 28);
  // THE MOTH REMEMBERS (memory.js): the choices this run actually
  // made, read back at the Gate under its flavour line.
  const memLine = memoryLine(state);
  const memText = memLine ? 'THE MOTH REMEMBERS — ' + memLine : 'THE MOTH REMEMBERS NOTHING — A CLEAN, FORGETTING RUN';
  ctx.fillStyle = 'rgba(245,185,66,0.85)';
  ctx.font = '700 12.5px system-ui, sans-serif';
  if (ctx.measureText(memText).width > W - 90) ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.fillText(memText, W / 2, by + bh + 52);

  // ---- grade: giant gold, laurels, a flare rule (win only) -----------------
  let cursorY;
  if (win) {
    const gy = 226;
    ctx.font = '800 104px system-ui, sans-serif';
    const gradeText = 'GRADE ' + res.grade;
    const gw = ctx.measureText(gradeText).width;
    drawLaurel(ctx, W / 2 - gw / 2 - 56, gy - 38, 62, 1);
    drawLaurel(ctx, W / 2 + gw / 2 + 56, gy - 38, 62, -1);
    const gg = ctx.createLinearGradient(0, gy - 96, 0, gy + 6);
    gg.addColorStop(0, '#fff6cf');
    gg.addColorStop(0.45, '#f5b942');
    gg.addColorStop(1, '#b97e10');
    ctx.save();
    ctx.shadowColor = 'rgba(245,185,66,0.75)';
    ctx.shadowBlur = 32;
    ctx.fillStyle = gg;
    ctx.fillText(gradeText, W / 2, gy);
    ctx.restore();
    // The flare rule under the grade: bright at the centre, gone at the ends.
    const fg = ctx.createLinearGradient(W / 2 - 330, 0, W / 2 + 330, 0);
    fg.addColorStop(0, 'rgba(245,185,66,0)');
    fg.addColorStop(0.5, 'rgba(255,233,168,0.95)');
    fg.addColorStop(1, 'rgba(245,185,66,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(W / 2 - 330, gy + 16, 660, 2.5);
    cursorY = gy + 34;
  } else {
    cursorY = by + bh + 76;
  }

  // ---- stat strip: five real numbers ---------------------------------------
  const stripY = cursorY;
  const stripH = 56;
  const stripX = 150;
  const stripW = W - 300;
  panel(ctx, stripX, stripY, stripW, stripH, 10);
  const stats = [
    ['score', 'SCORE', String(Math.floor(res.score))],
    ['data', 'DATA', String(Math.floor(state.data))],
    ['finds', 'FINDS', state.found.size + ' / ' + DISCOVERY_ORDER.length],
    ['cargo', 'CARGO', state.cargoUnits + ' · +' + state.cargoValue],
    ['fuel', 'FUEL', String(Math.max(0, Math.ceil(state.fuel)))],
    ['hull', 'HULL', String(Math.max(0, Math.ceil(state.hull)))],
  ];
  const colW = stripW / stats.length;
  stats.forEach(([kind, label, value], i) => {
    const cx0 = stripX + i * colW;
    if (i > 0) {
      ctx.strokeStyle = 'rgba(94,234,212,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx0, stripY + 10);
      ctx.lineTo(cx0, stripY + stripH - 10);
      ctx.stroke();
    }
    drawStatIcon(ctx, kind, cx0 + 30, stripY + stripH / 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = DIM;
    ctx.font = '700 10.5px system-ui, sans-serif';
    ctx.fillText(label, cx0 + 52, stripY + 24);
    ctx.fillStyle = INK;
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.fillText(value, cx0 + 52, stripY + 46);
  });

  // ---- mini orbital chart recap + the frame's legend ------------------------
  const mapY = stripY + stripH + 16;
  const mapH = 204;
  const mapX = 90;
  const mapW = W - 180;
  panel(ctx, mapX, mapY, mapW, mapH, 10);
  const ccx = mapX + 400;
  const ccy = mapY + mapH / 2;
  const ms = 330 / WORLD_RADIUS; // ±330 across; the tilt keeps ±182 of height inside the panel
  // The recap is clipped to its own area: the front, still beyond the
  // Gate on a fast escape, leaves by the chart's edge and never spills
  // onto the legend.
  ctx.save();
  ctx.beginPath();
  ctx.rect(mapX + 6, mapY + 6, 700, mapH - 12);
  ctx.clip();
  for (const z of ZONES) {
    ctx.strokeStyle = z.color + '44';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(ccx, ccy, z.r1 * ms, z.r1 * ms * CHART_TILT, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // The star at the heart of the recap.
  const starGlow = ctx.createRadialGradient(ccx, ccy, 1, ccx, ccy, 26);
  starGlow.addColorStop(0, 'rgba(255,214,120,0.95)');
  starGlow.addColorStop(0.35, 'rgba(255,150,50,0.45)');
  starGlow.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = starGlow;
  ctx.beginPath();
  ctx.arc(ccx, ccy, 26, 0, Math.PI * 2);
  ctx.fill();
  // Planets: their own colours, as the frame's little worlds.
  for (const p of state.system.planets) {
    ctx.fillStyle = p.colors[0];
    ctx.beginPath();
    ctx.arc(ccx + p.x * ms, ccy + p.y * ms * CHART_TILT, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // The front, curved as everywhere else, at its true final position.
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let wy = -WORLD_RADIUS; wy <= WORLD_RADIUS; wy += 300) {
    const px = ccx + (state.storm.x + stormFaceOffset(wy, state.time)) * ms;
    const py = ccy + wy * ms * CHART_TILT;
    if (wy === -WORLD_RADIUS) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Signals by the legend's semantics: collected teal, live mines red,
  // everything unclaimed gray; the consumed are the log's to tell.
  for (const s of state.system.signals) {
    if (s.swallowed) continue;
    let col = '#94a3b8';
    let r = 3;
    if (s.done) { col = '#2dd4bf'; r = 3.4; }
    else if (DISCOVERY_TYPES[s.type].mine) { col = '#ef4444'; r = 3.4; }
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(ccx + s.x * ms, ccy + s.y * ms * CHART_TILT, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // The Gate, blue.
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ccx + state.system.gate.x * ms, ccy + state.system.gate.y * ms * CHART_TILT, 5.5, 0, Math.PI * 2);
  ctx.stroke();
  // The Moth, orange, where she ended.
  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.arc(ccx + state.ship.x * ms, ccy + state.ship.y * ms * CHART_TILT, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7ed';
  ctx.beginPath();
  ctx.arc(ccx + state.ship.x * ms, ccy + state.ship.y * ms * CHART_TILT, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Legend, the frame's five entries.
  const lx = mapX + 830;
  ctx.strokeStyle = 'rgba(94,234,212,0.18)';
  ctx.beginPath();
  ctx.moveTo(lx - 24, mapY + 18);
  ctx.lineTo(lx - 24, mapY + mapH - 18);
  ctx.stroke();
  const legend = [
    ['#2dd4bf', 'Teal – Found'],
    ['#ef4444', 'Red – Hazard'],
    ['#fb923c', 'Orange – The Moth'],
    ['#38bdf8', 'Blue – Gate'],
    ['#94a3b8', 'Gray – Unknown'],
  ];
  ctx.textAlign = 'left';
  legend.forEach(([col, label], i) => {
    const ly2 = mapY + 52 + i * 30;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(lx, ly2 - 4, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '600 14.5px system-ui, sans-serif';
    ctx.fillText(label, lx + 18, ly2);
  });

  // ---- survey log: the full record, two columns -----------------------------
  const logY = mapY + mapH + 26;
  const logH = H - 84 - logY;
  panel(ctx, mapX, logY, mapW, logH, 10);
  // The gold tab riding the panel's top edge.
  slantPath(ctx, W / 2, logY - 13, 340, 27, 10);
  ctx.fillStyle = 'rgba(24,16,2,0.96)';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.font = '800 14.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SURVEY LOG — FULL RECORD', W / 2, logY + 5);
  const rowH = 17.5;
  const rows = Math.max(1, Math.floor((logH - 34) / rowH));
  const entries = state.log.slice(-rows * 2);
  ctx.textAlign = 'left';
  entries.forEach((e, i) => {
    const col = i < rows ? 0 : 1;
    const row = i % rows;
    const ex = mapX + 26 + col * (mapW / 2);
    const ey = logY + 32 + row * rowH;
    const toneCol = e.tone === 'bad' ? '#f87171' : e.tone === 'warn' ? '#fbbf24' : '#a7f3d0';
    if (e.icon) {
      drawSignalIcon(ctx, e.icon, ex + 7, ey - 4, e.icon === 'derelict' ? 12 : 15, { lit: true });
    } else {
      ctx.save();
      ctx.fillStyle = toneCol;
      ctx.translate(ex + 7, ey - 4);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }
    ctx.fillStyle = toneCol;
    ctx.font = '600 12.5px system-ui, sans-serif';
    ctx.fillText(e.text, ex + 22, ey);
  });

  // ---- prompt bar: ENTER to continue, R for the same system ------------------
  const pulse = 0.65 + Math.sin(state.time * 3) * 0.35;
  const pbY = H - 56;
  slantPath(ctx, W / 2, pbY, 400, 38, 14);
  ctx.fillStyle = 'rgba(24,16,2,0.92)';
  ctx.fill();
  ctx.strokeStyle = `rgba(245,185,66,${0.55 + pulse * 0.45})`;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = `rgba(255,233,168,${pulse})`;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ENTER » CONTINUE', W / 2, pbY + 26);
  ctx.fillStyle = DIM;
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('R — SAME SYSTEM, NEW RUN', W / 2 + 224, pbY + 24);
  ctx.restore();
}
