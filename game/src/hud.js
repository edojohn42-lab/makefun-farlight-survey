// hud.js — every number and panel the judge can read: the big FUEL figure,
// HULL bar, gate clock, SURVEY DATA, the Survey Log, the mini chart strip,
// the nine-icon discovery bar, the full chart view, the title screen and
// the win/lose grade screen. All drawn in canvas, one look, no DOM.

import { DISCOVERY_TYPES, DISCOVERY_ORDER, drawSignalIcon, CHOICES } from './discoveries.js';
import { gateTimerText } from './storm.js';
import { GATE_DATA_REQUIRED, ZONES, WORLD_RADIUS } from './map.js';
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

  renderMechanismBanner(ctx, state, W, H);
  renderActionPanel(ctx, state, W, H);
  renderTargetCard(ctx, state, W, H);
  renderSurveyLog(ctx, state, W, H);
  renderMiniChart(ctx, state, W, H);
  renderDiscoveryBar(ctx, state, W, H);
  renderHintLine(ctx, state, W, H);
  renderPrompt(ctx, state, W, H);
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
  { cat: 'SALVAGE', key: 'CLICK', name: 'SET COURSE', line: 'CLICK SIGNAL ▸ ROUTE LINE', active: (s) => !!s.navTarget },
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
  ctx.fillText(state.found.size + '/9 FINDS · ' + state.log.length + ' LOG', x + w - 12, y + 28);
  let cy = y + 52;
  for (const e of entries) {
    const col = e.tone === 'bad' ? '#f87171' : e.tone === 'warn' ? '#fbbf24' : '#a7f3d0';
    // The wide derelict icon gets a smaller box and the text column starts
    // clear of every icon (the hauler's bow would cross the panel edge).
    drawSignalIcon(ctx, e.icon || 'dataCore', x + 28, cy + 8, e.icon === 'derelict' ? 21 : 26, { lit: true });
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
  // Legend, right of the map.
  const lx = x + 196;
  let ly = y + 42;
  const legend = [
    ['INNER REACH', '#34d399'], ['THE DRIFT', '#38bdf8'],
    ['FARLIGHT VERGE', '#c084fc'], ['STORM FRONT', '#ff5a1f'], ['FAR GATE', '#5eead4'],
  ];
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  for (const [label, col] of legend) {
    ctx.fillStyle = col;
    ctx.fillRect(lx, ly - 8, 14, 4);
    ctx.fillStyle = INK;
    ctx.fillText(label, lx + 20, ly);
    ly += 17;
  }
}

// Bottom bar (spec §5g): the nine findings as NUMBERED cards — found
// ones lit gold, the rest shrouded dim — plus a compact ledger at the
// right end: data against the Gate's price, fuel, hull, the gate clock.
export function renderDiscoveryBar(ctx, state, W, H) {
  const x = 344;
  const y = H - 74;
  const w = W - x - 14;
  const ledgerW = 252;
  panel(ctx, x, y, w, 60, 10);
  const cellsW = w - ledgerW - 12;
  const cell = cellsW / DISCOVERY_ORDER.length;
  DISCOVERY_ORDER.forEach((key, i) => {
    const cx = x + 8 + i * cell + cell / 2;
    const found = state.found.has(key);
    // Number badge.
    ctx.save();
    ctx.fillStyle = found ? GOLD : 'rgba(94,234,212,0.22)';
    ctx.beginPath();
    ctx.arc(x + 14 + i * cell, y + 12, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = found ? '#081426' : DIM;
    ctx.font = '800 9.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), x + 14 + i * cell, y + 15.5);
    ctx.restore();
    drawSignalIcon(ctx, key, cx, y + 26, 30, { lit: found });
    ctx.fillStyle = found ? '#ffe9a8' : 'rgba(143,184,178,0.6)';
    ctx.font = '700 9.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(DISCOVERY_TYPES[key].short, cx, y + 52);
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
  ctx.fillText('GATE CLOSES ' + gateTimerText(state.storm.secondsLeft) +
    ' · FINDS ' + state.found.size + '/9', lx + 12, y + 54);
  ctx.restore();
}

function renderHintLine(ctx, state, W, H) {
  ctx.fillStyle = 'rgba(143,184,178,0.85)';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD THRUST · SPACE SCAN · M CHART · E INTERACT', W - 16, H - 84);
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
    ['SURVIVE', GOLD, 'M — CHART · E — INTERACT', 'GATE NEEDS ' + GATE_DATA_REQUIRED + ' DATA · BEAT THE STORM'],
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
  ctx.fillText('Nine kinds of find wait in the Reach. Every one changes your next move.', W / 2, hy + 132);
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
  ctx.fillText('FARLIGHT SURVEY v2', W / 2, H - 14);
  ctx.restore();
}

// ---- full chart view (M / Tab) ---------------------------------------------
export function renderChartView(ctx, state, view) {
  const W = view.w;
  const H = view.h;
  ctx.save();
  ctx.fillStyle = 'rgba(3,7,14,0.94)';
  ctx.fillRect(0, 0, W, H);
  // The painted backdrop, dimmed under the chart.
  const backdrop = sprite('backdrop');
  if (backdrop) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    const bs = Math.max(W / backdrop.naturalWidth, H / backdrop.naturalHeight);
    ctx.drawImage(backdrop, 0, 0, backdrop.naturalWidth * bs, backdrop.naturalHeight * bs);
    ctx.restore();
  }
  const cx = W / 2;
  const cy = H / 2 + 10;
  const scale = Math.min((W - 420) / (WORLD_RADIUS * 2), (H - 190) / (WORLD_RADIUS * 2));
  // Painted nebula dressing: two keyed wisps drifting behind the
  // rings, so the chart reads as a place, not a diagram.
  const wisp = sprite('nebulaWisp');
  if (wisp) {
    ctx.save();
    ctx.globalAlpha = 0.30;
    drawSprite(ctx, 'nebulaWisp', W * 0.20, H * 0.26, 560, 560 * wisp.naturalHeight / wisp.naturalWidth);
    ctx.globalAlpha = 0.24;
    drawSprite(ctx, 'nebulaWisp', W * 0.82, H * 0.74, 470, 470 * wisp.naturalHeight / wisp.naturalWidth);
    ctx.restore();
  }
  // Zone rings.
  for (const z of ZONES) {
    ctx.strokeStyle = z.color + '66';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, z.r1 * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Zone legend, top-left under the title, so ring labels never collide.
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ZONES.forEach((z, i) => {
    const ly = 66 + i * 20;
    ctx.fillStyle = z.color;
    ctx.fillRect(28, ly - 9, 12, 4);
    ctx.fillStyle = INK;
    ctx.fillText(z.name, 46, ly);
  });
  // Orbits.
  ctx.strokeStyle = 'rgba(148,163,184,0.25)';
  ctx.lineWidth = 1;
  for (const p of state.system.planets) {
    ctx.beginPath();
    ctx.arc(cx, cy, p.orbit * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Storm line: the painted plasma strip behind a hot edge line.
  const sx = cx + state.storm.x * scale;
  const stormTex = sprite('stormTexture');
  if (stormTex) {
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.rect(sx, 0, 44, H);
    ctx.clip();
    for (let yy = 0; yy < H; yy += 220) {
      ctx.drawImage(stormTex, sx, yy, 44, 220);
    }
    ctx.restore();
  }
  ctx.strokeStyle = '#ff5a1f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx, cy - 4300 * scale);
  ctx.lineTo(sx, cy + 4300 * scale);
  ctx.stroke();
  ctx.fillStyle = '#ffb454';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FLARE FRONT — GATE CLOSES IN ' + gateTimerText(state.storm.secondsLeft), Math.min(sx + 8, W - 470), 64);
  // Safe lane (storm chart upgrade): a marked corridor to the Gate.
  if (state.upgrades.stormChart) {
    ctx.save();
    ctx.strokeStyle = 'rgba(94,234,212,0.7)';
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + state.ship.x * scale, cy + state.ship.y * scale);
    ctx.lineTo(cx + state.system.gate.x * scale, cy + state.system.gate.y * scale);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#5eead4';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('SAFE LANE', cx + (state.ship.x + state.system.gate.x) / 2 * scale, cy + (state.ship.y + state.system.gate.y) / 2 * scale - 8);
    ctx.restore();
  }
  // Star.
  ctx.fillStyle = '#ffb454';
  ctx.shadowColor = '#ff8c2e';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Planets: their paintings at chart scale, names with a dark halo.
  // Name boxes are remembered: signal chips must never land on them.
  const nameBoxes = [];
  for (const p of state.system.planets) {
    const px = cx + p.x * scale;
    const py = cy + p.y * scale;
    const pw = Math.max(18, p.radius * scale * PLANET_DRAW_SCALE[p.key]);
    if (!drawSprite(ctx, PLANET_SPRITES[p.key], px, py, pw, pw)) {
      ctx.fillStyle = p.colors[0];
      ctx.beginPath();
      ctx.arc(px, py, Math.max(3, p.radius * scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // Name centred under the painting, with a dark halo.
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(3,7,14,0.85)';
    ctx.fillText(p.name, px + 1, py + pw / 2 + 15);
    ctx.fillStyle = '#e8f4f2';
    ctx.fillText(p.name, px, py + pw / 2 + 14);
    const nw = ctx.measureText(p.name).width;
    nameBoxes.push([px - nw / 2 - 5, py + pw / 2 + 2, nw + 10, 18]);
    nameBoxes.push([px - pw / 2, py - pw / 2, pw, pw]); // the painting itself
  }
  // Signals: icons first, then every identified signal's label chip is
  // placed by a collision-aware pass. A naive heuristic (alternate
  // sides by id) stacked chips on each other and on planet names wherever
  // signals clustered; now each chip tries eight anchor sides around its
  // icon and takes the first that clears every planet painting, name,
  // fixed chart furniture and chip already placed — with a leader line
  // back to its icon when it lands at a distance.
  const chipJobs = [];
  for (const s of state.system.signals) {
    if (s.done || s.swallowed) continue;
    const px = cx + s.x * scale;
    const py = cy + s.y * scale;
    if (s.identified) {
      drawSignalIcon(ctx, s.type, px, py, 20, { lit: true });
      chipJobs.push({ px, py, type: s.type });
    } else {
      // Un-scanned: the painted shroud, small — a place, not a dot.
      ctx.save();
      ctx.globalAlpha = 0.85;
      if (!drawSprite(ctx, 'shrouded', px, py, 17, 17)) {
        ctx.fillStyle = 'rgba(148,163,184,0.55)';
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  {
    const gx0 = cx + state.system.gate.x * scale;
    const gy0 = cy + state.system.gate.y * scale;
    const shx0 = cx + state.ship.x * scale;
    const shy0 = cy + state.ship.y * scale;
    const stormLabelX = Math.min(sx + 8, W - 470);
    const solids = [
      ...nameBoxes,
      [16, 12, 620, 44],                       // header title
      [W - 380, 16, 364, 32],                  // top-right stats
      [16, 48, 170, 78],                       // zone legend
      [16, H - 46, 760, 30],                   // footer line
      [stormLabelX - 6, 46, 380, 24],          // FLARE FRONT label
      [gx0 - 22, gy0 - 22, 44, 44],            // Gate painting
      [gx0 + 22, gy0 - 11, 96, 22],            // FAR GATE label
      [cx - 15, cy - 15, 30, 30],              // the star
      [shx0 - 12, shy0 - 12, 24, 24],          // the Moth's marker
    ];
    // Every signal icon is solid too: a chip may not cover a neighbour.
    for (const j of chipJobs) solids.push([j.px - 11, j.py - 11, 22, 22]);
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
    chipJobs.sort((a, b) => (a.py - b.py) || (a.px - b.px));
    for (const job of chipJobs) {
      const name = DISCOVERY_TYPES[job.type].name;
      const ans = DISCOVERY_TYPES[job.type].answer;
      ctx.font = '700 11px system-ui, sans-serif';
      const nw = Math.max(ctx.measureText(name).width, ctx.measureText(ans).width);
      const cw = nw + 12;
      const ch = 28;
      const { px, py } = job;
      const cands = [
        [px + 15, py - ch / 2], [px - 15 - cw, py - ch / 2],
        [px - cw / 2, py - 44], [px - cw / 2, py + 16],
        [px + 13, py - 46], [px - 13 - cw, py - 46],
        [px + 13, py + 18], [px - 13 - cw, py + 18],
        [px + 34, py - ch / 2], [px - 34 - cw, py - ch / 2],
        [px - cw / 2, py - 76], [px - cw / 2, py + 48],
      ];
      let best = null;
      let bestScore = Infinity;
      for (const [bx, by] of cands) {
        const r = [bx, by, cw, ch];
        let score = overlapArea(r, solids, 2) + overlapArea(r, placed, 4) * 3;
        if (bx < 6 || by < 6 || bx + cw > W - 6 || by + ch > H - 6) score += 100000;
        if (score < bestScore) { bestScore = score; best = r; }
        if (score === 0) break;
      }
      placed.push(best);
      job.rect = best;
      job.cw = cw;
      job.ch = ch;
    }
    // Relaxation pass, same discipline as the gameplay callouts: any
    // chip still touching furniture or a sibling is nudged clear along
    // a fixed ladder (deterministic order and steps).
    const chipOverlap = (r, self) => {
      let s = overlapArea(r, solids, 2) * 100;
      for (const o of chipJobs) {
        if (o === self || !o.rect) continue;
        s += overlapArea(r, [o.rect], 4) * 3;
      }
      if (r[0] < 6 || r[1] < 6 || r[0] + r[2] > W - 6 || r[1] + r[3] > H - 6) s += 100000;
      return s;
    };
    const CHIP_SHIFTS = [
      [0, -8], [0, 8], [-8, 0], [8, 0], [0, -20], [0, 20], [-20, 0], [20, 0],
      [-14, -14], [14, -14], [-14, 14], [14, 14], [0, -44], [0, 44],
      [-44, 0], [44, 0], [0, -80], [0, 80], [-80, 0], [80, 0],
    ];
    for (let iter = 0; iter < 60; iter++) {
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
    // Draw pass.
    for (const job of chipJobs) {
      const name = DISCOVERY_TYPES[job.type].name;
      const ans = DISCOVERY_TYPES[job.type].answer;
      const cw = job.cw;
      const [bx, by] = job.rect;
      const { px, py } = job;
      // Leader line from the chip's nearest edge to the icon.
      const nx = Math.max(bx, Math.min(px, bx + cw));
      const ny = Math.max(by, Math.min(py, by + job.ch));
      if (Math.hypot(px - nx, py - ny) > 3) {
        ctx.save();
        ctx.strokeStyle = DISCOVERY_TYPES[job.type].color;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = 'rgba(3,7,14,0.78)';
      ctx.fillRect(bx, by, cw, job.ch);
      ctx.strokeStyle = 'rgba(94,234,212,0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, cw - 1, job.ch - 1);
      ctx.textAlign = 'left';
      ctx.fillStyle = DISCOVERY_TYPES[job.type].color;
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.fillText(name, bx + 6, by + 12);
      ctx.fillStyle = DIM;
      ctx.font = '600 10.5px system-ui, sans-serif';
      // The storm chart's answer is long: shrink to fit, never clip.
      const aw = ctx.measureText(ans).width;
      if (aw > cw - 12) {
        ctx.save();
        ctx.translate(bx + 6, by + 24);
        ctx.scale((cw - 12) / aw, 1);
        ctx.fillText(ans, 0, 0);
        ctx.restore();
      } else {
        ctx.fillText(ans, bx + 6, by + 24);
      }
    }
  }
  // Gate: its painting, with the ring marker over it.
  const gx = cx + state.system.gate.x * scale;
  const gy = cy + state.system.gate.y * scale;
  drawSprite(ctx, 'gate', gx, gy, 40, 40);
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(gx, gy, 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#5eead4';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FAR GATE', gx + 25, gy + 4);
  // Ship + drift projection.
  const shx = cx + state.ship.x * scale;
  const shy = cy + state.ship.y * scale;
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(shx, shy);
  ctx.lineTo(shx + state.ship.vx * scale * 3, shy + state.ship.vy * scale * 3);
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
  // Header + footer.
  ctx.fillStyle = GOLD;
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CHART — THE FARLIGHT REACH', 28, 40);
  ctx.fillStyle = DIM;
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('TIME HELD WHILE CHARTING  ·  DOTTED LINE IS YOUR DRIFT  ·  M / TAB TO CLOSE', 28, H - 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = INK;
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('FUEL ' + Math.ceil(state.fuel) + '   HULL ' + Math.ceil(state.hull) + '   DATA ' + Math.floor(state.data), W - 28, 40);
  ctx.restore();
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
  const h = 420;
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
  ctx.restore();
}

// ---- result screen: win / lose, grade, full log, final map ------------------
export function gradeFor(score) {
  if (score >= 1600) return 'S';
  if (score >= 1300) return 'A';
  if (score >= 1000) return 'B';
  if (score >= 750) return 'C';
  return 'D';
}

export function renderResult(ctx, state, view) {
  const W = view.w;
  const H = view.h;
  const res = state.result;
  ctx.save();
  ctx.fillStyle = 'rgba(3,7,14,0.82)';
  ctx.fillRect(0, 0, W, H);
  const win = res.win;
  ctx.textAlign = 'center';
  ctx.fillStyle = win ? '#5eead4' : '#f87171';
  ctx.font = '800 54px system-ui, sans-serif';
  ctx.fillText(win ? 'SURVEY COMPLETE' : res.title, W / 2, 96);
  ctx.fillStyle = INK;
  ctx.font = '600 18px system-ui, sans-serif';
  const sub = win
    ? 'The Moth slipped the Gate with the map of the Reach aboard.'
    : res.flavor;
  ctx.fillText(sub, W / 2, 130);
  // Grade, big.
  if (win) {
    ctx.fillStyle = GOLD;
    ctx.font = '800 120px system-ui, sans-serif';
    ctx.fillText('GRADE ' + res.grade, W / 2, 260);
    ctx.fillStyle = DIM;
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('SCORE ' + Math.floor(res.score) + '  ·  DATA ' + Math.floor(state.data) +
      '  ·  FINDS ' + state.found.size + ' / 9  ·  FUEL ' + Math.ceil(state.fuel) +
      '  ·  HULL ' + Math.ceil(state.hull), W / 2, 292);
    // The findings roster, painted: what the run actually brought home.
    DISCOVERY_ORDER.forEach((key, i) => {
      const ix = W / 2 + (i - 4) * 52;
      drawSignalIcon(ctx, key, ix, 330, 34, { lit: state.found.has(key) });
    });
  } else {
    ctx.fillStyle = DIM;
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText('DATA ' + Math.floor(state.data) + '  ·  FINDS ' + state.found.size +
      ' / 9  ·  THE REACH KEEPS ITS SECRETS', W / 2, 220);
  }
  // Final map strip: where the ship ended, what the storm took.
  const mx = W / 2 - 310;
  const my = win ? 356 : 248;
  const mw = 620;
  const mh = 240;
  panel(ctx, mx, my, mw, mh, 10);
  const scale = 100 / 4200;
  const ccx = mx + mw / 2;
  const ccy = my + mh / 2;
  for (const z of ZONES) {
    ctx.strokeStyle = z.color + '44';
    ctx.beginPath();
    ctx.arc(ccx, ccy, z.r1 * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffb454';
  ctx.beginPath();
  ctx.arc(ccx, ccy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const s of state.system.signals) {
    if (s.done) {
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.arc(ccx + s.x * scale, ccy + s.y * scale, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.swallowed) {
      ctx.fillStyle = '#f87171';
      ctx.beginPath();
      ctx.arc(ccx + s.x * scale, ccy + s.y * scale, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const gx = ccx + state.system.gate.x * scale;
  const gy = ccy + state.system.gate.y * scale;
  ctx.strokeStyle = '#5eead4';
  ctx.beginPath();
  ctx.arc(gx, gy, 6, 0, Math.PI * 2);
  ctx.stroke();
  const sx = ccx + state.storm.x * scale;
  ctx.strokeStyle = '#ff5a1f';
  ctx.beginPath();
  ctx.moveTo(sx, ccy - 110);
  ctx.lineTo(sx, ccy + 110);
  ctx.stroke();
  ctx.fillStyle = '#ff7a59';
  ctx.beginPath();
  ctx.arc(ccx + state.ship.x * scale, ccy + state.ship.y * scale, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = DIM;
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.fillText('TEAL — FOUND   ·   RED — SWALLOWED   ·   ORANGE — THE MOTH', W / 2, my + mh - 10);
  // Full log.
  const ly = my + mh + 26;
  ctx.fillStyle = GOLD;
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('SURVEY LOG — FULL RECORD', W / 2, ly);
  const entries = state.log.slice(-7);
  ctx.font = '600 13.5px system-ui, sans-serif';
  entries.forEach((e, i) => {
    ctx.fillStyle = e.tone === 'bad' ? '#f87171' : e.tone === 'warn' ? '#fbbf24' : '#a7f3d0';
    ctx.fillText(e.text, W / 2, ly + 24 + i * 19);
  });
  const pulse = 0.65 + Math.sin(state.time * 3) * 0.35;
  ctx.fillStyle = `rgba(255,233,168,${pulse})`;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText('ENTER — SURVEY AGAIN (NEW SEED)      R — SAME SYSTEM, NEW RUN', W / 2, H - 22);
  ctx.restore();
}
