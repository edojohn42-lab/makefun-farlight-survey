// discoveries.js — the nine finds of the Farlight Reach. No find is just
// "+points": each one changes the next decision (fuel extends the route,
// an upgrade rewrites the economy, a choice rewrites the rest of the run),
// and every find lands in the Survey Log with its numbers.

import { SIGNAL_SPRITES, drawSprite } from './assets.js';

export const DISCOVERY_TYPES = {
  ice: {
    key: 'ice', name: 'ICE COMET', short: 'COMET', color: '#7dd3fc',
    answer: 'FUEL +40 HARVESTABLE',
    flavor: 'Water ice, clean as glass. The tanks drink it in.',
    data: 60, fuel: 40, verb: 'HARVEST ICE',
  },
  dataCore: {
    key: 'dataCore', name: 'DATA CORE', short: 'DATA CORE', color: '#5eead4',
    answer: 'DATA +180 — SURVEY ARCHIVE',
    flavor: 'A survey archive, intact. Somebody charted this before us.',
    data: 180, verb: 'DOWNLOAD CORE',
  },
  derelict: {
    key: 'derelict', name: 'DERELICT HAULER', short: 'WRECK', color: '#fbbf24',
    answer: 'SALVAGE: PARTS, HULL +25',
    flavor: 'Cold decks, warm salvage. Her plates patch our own.',
    data: 90, hull: 25, verb: 'SALVAGE WRECK',
  },
  ionLace: {
    key: 'ionLace', name: 'ION LACE', short: 'ENGINE PART', color: '#fb923c',
    answer: 'THRUST 25% MORE EFFICIENT',
    flavor: 'A lattice of ion threads. The engine sips instead of gulps.',
    data: 120, upgrade: 'ionLace', verb: 'FIT ION LACE',
  },
  longEye: {
    key: 'longEye', name: 'LONG EYE', short: 'SCANNER', color: '#a5b4fc',
    answer: 'SCAN RANGE +50%',
    flavor: 'A lens the size of a door. The dark gets smaller.',
    data: 120, upgrade: 'longEye', verb: 'FIT LONG EYE',
  },
  stormChart: {
    key: 'stormChart', name: 'STORM CHART', short: 'CHART', color: '#f0abfc',
    answer: 'STORM SPEED SHOWN, SAFE LANE MARKED',
    flavor: 'A dead captain\'s chart. The storm\'s path, drawn in ink.',
    data: 120, upgrade: 'stormChart', verb: 'READ CHART',
  },
  pod: {
    key: 'pod', name: 'ESCAPE POD', short: 'POD', color: '#fda4af',
    answer: 'SURVIVOR, 1 SOUL',
    flavor: 'A heartbeat in the dark. Somebody is still breathing in there.',
    choice: true, verb: 'OPEN POD',
  },
  artifact: {
    key: 'artifact', name: 'ALIEN ARTIFACT', short: 'ARTIFACT', color: '#fde047',
    answer: 'UNKNOWN — SIGNATURE UNSTABLE',
    flavor: 'It hums in a key the ship does not know. It wants to be taken.',
    choice: true, verb: 'APPROACH ARTIFACT',
  },
  mine: {
    key: 'mine', name: 'PIRATE MINE', short: 'MINE', color: '#f87171',
    answer: 'DANGER: EXPLODES IF UNSCANNED',
    flavor: 'A spiked eye, asleep. It wakes if you blunder into it.',
    data: 100, verb: 'DISARM MINE',
  },
};

// The nine icons, in the order the bottom bar shows them.
export const DISCOVERY_ORDER = ['ice', 'dataCore', 'derelict', 'ionLace', 'longEye', 'stormChart', 'pod', 'artifact', 'mine'];

// The two branched choices. Each option is a real trade, not a free pick,
// and carries its consequences as a numbered list the choice card shows.
export const CHOICES = {
  pod: {
    title: 'ESCAPE POD — SURVIVOR ABOARD',
    text: 'A survivor waits in the cold. Rescue costs a detour — fuel and time the storm will not give back — but a life is a life, and the grade remembers.',
    options: [
      {
        key: '1', label: 'RESCUE THE SURVIVOR', detail: 'DATA +150 · SURVIVOR SAVED · FUEL -12',
        effects: ['SURVEY DATA +150', 'FUEL -12 FOR THE DETOUR', 'SURVIVOR ABOARD — THE GRADE REMEMBERS'],
      },
      {
        key: '2', label: 'LEAVE THE POD', detail: 'DATA +20 · THE LOG REMEMBERS',
        effects: ['SURVEY DATA +20', 'NO FUEL SPENT — THE GATE STAYS REACHABLE', 'THE LOG REMEMBERS HER — NO SURVIVOR BONUS'],
      },
    ],
  },
  artifact: {
    title: 'ALIEN ARTIFACT — IT HUMS',
    text: 'The artifact offers a fortune in data. But its hum stirs the storm — take it, and the Flare Front comes faster for the rest of the run.',
    options: [
      {
        key: '1', label: 'TAKE THE ARTIFACT', detail: 'DATA +300 · STORM +25% FASTER',
        effects: ['SURVEY DATA +300 — A FORTUNE', 'FLARE FRONT +25% FASTER, FOR THE REST OF THE RUN', 'THE GATE CLOCK SHRINKS — NO MORE DETOURS'],
      },
      {
        key: '2', label: 'SEAL IT & LEAVE', detail: 'DATA +60 · THE STORM SLEEPS',
        effects: ['SURVEY DATA +60 — SAFE AND SMALL', 'THE STORM KEEPS ITS PACE', 'THE REACH KEEPS ITS SECRET'],
      },
    ],
  },
};

export function interactionRange(signal) {
  return signal.type === 'mine' ? 110 : 105;
}

// What the E prompt says when the ship is in range.
export function promptFor(signal, state) {
  const def = DISCOVERY_TYPES[signal.type];
  if (signal.type === 'mine' && !signal.identified) return null; // never prompt blind
  if (signal.type === 'mine' && !signal.closeScanned) return 'SCAN CLOSE FIRST — MINE ARMED';
  return 'E — ' + def.verb;
}

// Apply a find. Choice finds open the modal instead and return 'choice'.
export function applyDiscovery(state, signal) {
  const def = DISCOVERY_TYPES[signal.type];
  if (signal.done || signal.swallowed) return null;
  if (def.choice) {
    state.choice = { signal, def, options: CHOICES[signal.type].options };
    state.mode = 'choice';
    state.audio.choice();
    return 'choice';
  }
  if (signal.type === 'mine') {
    // A mine only pays if it was close-scanned first; otherwise it blows.
    if (!signal.closeScanned) {
      signal.done = true;
      state.hull -= 25;
      state.addLog('PIRATE MINE — DETONATED, HULL -25', 'bad');
      state.audio.explosion();
      state.shake = 14;
      return 'mine-blast';
    }
    signal.done = true;
    state.data += def.data;
    state.found.add('mine');
    state.addLog('PIRATE MINE — DISARMED, DATA +' + def.data, 'good');
    state.audio.discovery('mine');
    return 'mine-disarm';
  }
  signal.done = true;
  state.found.add(signal.type);
  if (def.fuel) state.fuel = Math.min(100, state.fuel + def.fuel);
  if (def.hull) state.hull = Math.min(100, state.hull + def.hull);
  if (def.data) state.data += def.data;
  if (def.upgrade) state.upgrades[def.upgrade] = true;
  const bits = [];
  if (def.data) bits.push('DATA +' + def.data);
  if (def.fuel) bits.push('FUEL +' + def.fuel);
  if (def.hull) bits.push('HULL +' + def.hull);
  state.addLog(def.name + ' — ' + bits.join(' · '), 'good');
  state.audio.discovery(signal.type);
  return signal.type;
}

// Resolve a branched choice (keys 1 / 2 in the modal).
export function resolveChoice(state, index) {
  const choice = state.choice;
  if (!choice) return;
  const signal = choice.signal;
  signal.done = true;
  state.found.add(signal.type);
  state.mode = 'playing';
  state.choice = null;
  if (signal.type === 'pod') {
    if (index === 0) {
      state.data += 150;
      state.fuel = Math.max(0, state.fuel - 12);
      state.survivor = true;
      state.addLog('ESCAPE POD — SURVIVOR RESCUED, DATA +150', 'good');
      state.audio.discovery('pod');
    } else {
      state.data += 20;
      state.addLog('ESCAPE POD — LEFT ADRIFT, DATA +20', 'warn');
      state.audio.discovery('pod-left');
    }
  } else if (signal.type === 'artifact') {
    if (index === 0) {
      state.data += 300;
      state.artifactTaken = true;
      state.storm.speedMult = 1.25; // the storm answers the hum
      state.addLog('ALIEN ARTIFACT — TAKEN, DATA +300 · STORM QUICKENS', 'warn');
      state.audio.discovery('artifact');
    } else {
      state.data += 60;
      state.addLog('ALIEN ARTIFACT — SEALED & LEFT, DATA +60', 'good');
      state.audio.discovery('artifact-sealed');
    }
  }
}

// A mine arms itself if the ship blunders in unscanned.
export function mineProximity(state, signal) {
  if (signal.type !== 'mine' || signal.done || signal.swallowed) return;
  const d = Math.hypot(signal.x - state.ship.x, signal.y - state.ship.y);
  if (d < 80 && !signal.identified) {
    applyDiscovery(state, signal); // detonates
  } else if (d < 210 && signal.identified) {
    signal.closeScanned = true;
  }
}

// ---- signal icons: the painted sprite per type, used in-world,
// in the log, on the chart and in the bottom discovery bar; the vector
// drawing below remains as the fallback while a painting loads. --------
export function drawSignalIcon(ctx, type, x, y, size, opts) {
  const def = DISCOVERY_TYPES[type];
  const s = size;
  const lit = !opts || opts.lit !== false;
  const painted = SIGNAL_SPRITES[type];
  if (painted) {
    ctx.save();
    ctx.globalAlpha = lit ? 1 : 0.42;
    // The derelict painting is a wide hull: give it a wider box.
    const wide = type === 'derelict' ? 1.7 : 1;
    if (drawSprite(ctx, painted, x, y, s * wide, s)) {
      ctx.restore();
      return;
    }
    ctx.restore();
  }
  const color = def ? def.color : '#94a3b8';
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = lit ? 1 : 0.45;
  ctx.lineWidth = Math.max(1.5, s * 0.09);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  switch (type) {
    case 'ice': // faceted crystal
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.55);
      ctx.lineTo(s * 0.32, -s * 0.1);
      ctx.lineTo(s * 0.2, s * 0.5);
      ctx.lineTo(-s * 0.2, s * 0.5);
      ctx.lineTo(-s * 0.32, -s * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.55);
      ctx.lineTo(0, s * 0.5);
      ctx.moveTo(-s * 0.32, -s * 0.1);
      ctx.lineTo(s * 0.32, -s * 0.1);
      ctx.stroke();
      break;
    case 'dataCore': // glowing cube
      ctx.save();
      ctx.rotate(Math.PI / 4);
      ctx.strokeRect(-s * 0.32, -s * 0.32, s * 0.64, s * 0.64);
      ctx.fillStyle = color;
      ctx.globalAlpha = lit ? 0.85 : 0.4;
      ctx.fillRect(-s * 0.18, -s * 0.18, s * 0.36, s * 0.36);
      ctx.restore();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.07, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'derelict': // broken hull, two plates
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, -s * 0.1);
      ctx.lineTo(-s * 0.1, -s * 0.3);
      ctx.lineTo(s * 0.3, -s * 0.15);
      ctx.lineTo(s * 0.15, s * 0.15);
      ctx.lineTo(-s * 0.35, s * 0.25);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s * 0.35, s * 0.35);
      ctx.lineTo(s * 0.55, s * 0.15);
      ctx.lineTo(s * 0.5, s * 0.45);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'ionLace': // gear
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const a2 = ((i + 0.5) / 8) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55);
        ctx.lineTo(Math.cos(a2) * s * 0.32, Math.sin(a2) * s * 0.32);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.16, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'longEye': // eye / target
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.62, 0);
      ctx.lineTo(-s * 0.5, 0);
      ctx.moveTo(s * 0.5, 0);
      ctx.lineTo(s * 0.62, 0);
      ctx.moveTo(0, -s * 0.62);
      ctx.lineTo(0, -s * 0.5);
      ctx.moveTo(0, s * 0.5);
      ctx.lineTo(0, s * 0.62);
      ctx.stroke();
      break;
    case 'stormChart': // folded chart fragment
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, -s * 0.4);
      ctx.lineTo(s * 0.45, -s * 0.4);
      ctx.lineTo(s * 0.45, s * 0.4);
      ctx.lineTo(-s * 0.45, s * 0.4);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, -s * 0.05);
      ctx.lineTo(s * 0.1, -s * 0.05);
      ctx.lineTo(s * 0.45, -s * 0.4);
      ctx.moveTo(-s * 0.2, s * 0.2);
      ctx.lineTo(s * 0.3, s * 0.2);
      ctx.stroke();
      ctx.fillStyle = '#f87171';
      ctx.beginPath();
      ctx.arc(s * 0.28, s * 0.05, s * 0.07, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'pod': // life capsule
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.3, s * 0.5, 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.28, -s * 0.1);
      ctx.lineTo(s * 0.28, -s * 0.1);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(s * 0.05, -s * 0.3, s * 0.09, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'artifact': // golden relic, three lobes
      ctx.beginPath();
      ctx.arc(0, -s * 0.18, s * 0.22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-s * 0.24, s * 0.22, s * 0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(s * 0.24, s * 0.22, s * 0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'mine': // spiked orb
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.28, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s * 0.26, Math.sin(a) * s * 0.26);
        ctx.lineTo(Math.cos(a) * s * 0.55, Math.sin(a) * s * 0.55);
        ctx.stroke();
      }
      break;
    default:
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2);
      ctx.stroke();
  }
  ctx.restore();
}
