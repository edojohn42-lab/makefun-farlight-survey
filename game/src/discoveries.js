// discoveries.js — the forty-four finds of the Farlight Reach. No find is just
// "+points": each one changes the next decision (fuel extends the route,
// an upgrade rewrites the economy, a choice rewrites the rest of the run),
// and every find lands in the Survey Log with its numbers. The original
// nine keep their exact mechanics; the v3 expansion adds thirty-one more
// kinds in families — cores, caches, derelicts, survivors, artifacts,
// anomalies — with the same honest one-line outcomes, plus two new
// choice kinds (lifeboat, idol) and the Choir Temple's own bargain.
// v4 adds four more kinds (a pilgrim ship, a silent bell, a sunken
// crown, a glass garden) inside the same 70-signal deal.

import { SIGNAL_SPRITES, drawSprite } from './assets.js';
import { remember, survivorWarning } from './memory.js';

export const DISCOVERY_TYPES = {
  ice: {
    key: 'ice', name: 'ICE COMET', short: 'COMET', color: '#7dd3fc', icon: 'crystal',
    answer: 'FUEL +40 HARVESTABLE',
    flavor: 'Water ice, clean as glass. The tanks drink it in.',
    data: 60, fuel: 40, verb: 'HARVEST ICE',
  },
  dataCore: {
    key: 'dataCore', name: 'DATA CORE', short: 'DATA CORE', color: '#5eead4', icon: 'cube',
    answer: 'DATA +180 — SURVEY ARCHIVE',
    flavor: 'A survey archive, intact. Somebody charted this before us.',
    data: 180, verb: 'DOWNLOAD CORE',
  },
  derelict: {
    key: 'derelict', name: 'DERELICT HAULER', short: 'WRECK', color: '#fbbf24', icon: 'hull',
    answer: 'SALVAGE: PARTS, HULL +25',
    flavor: 'Cold decks, warm salvage. Her plates patch our own.',
    data: 90, hull: 25, verb: 'SALVAGE WRECK',
  },
  ionLace: {
    key: 'ionLace', name: 'ION LACE', short: 'ENGINE PART', color: '#fb923c', icon: 'gear',
    answer: 'THRUST 25% MORE EFFICIENT',
    flavor: 'A lattice of ion threads. The engine sips instead of gulps.',
    data: 120, upgrade: 'ionLace', verb: 'FIT ION LACE',
  },
  longEye: {
    key: 'longEye', name: 'LONG EYE', short: 'SCANNER', color: '#a5b4fc', icon: 'eye',
    answer: 'SCAN RANGE +50%',
    flavor: 'A lens the size of a door. The dark gets smaller.',
    data: 120, upgrade: 'longEye', verb: 'FIT LONG EYE',
  },
  stormChart: {
    key: 'stormChart', name: 'STORM CHART', short: 'CHART', color: '#f0abfc', icon: 'chart',
    answer: 'STORM SPEED SHOWN, SAFE LANE MARKED',
    flavor: 'A dead captain\'s chart. The storm\'s path, drawn in ink.',
    data: 120, upgrade: 'stormChart', verb: 'READ CHART',
  },
  pod: {
    key: 'pod', name: 'ESCAPE POD', short: 'POD', color: '#fda4af', icon: 'pod',
    answer: 'SURVIVOR, 1 SOUL',
    flavor: 'A heartbeat in the dark. Somebody is still breathing in there.',
    choice: true, verb: 'OPEN POD',
  },
  artifact: {
    key: 'artifact', name: 'ALIEN ARTIFACT', short: 'ARTIFACT', color: '#fde047', icon: 'relic',
    answer: 'UNKNOWN — SIGNATURE UNSTABLE',
    flavor: 'It hums in a key the ship does not know. It wants to be taken.',
    choice: true, verb: 'APPROACH ARTIFACT',
  },
  mine: {
    key: 'mine', name: 'PIRATE MINE', short: 'MINE', color: '#f87171', icon: 'mine', mine: true, blast: 25,
    answer: 'DANGER: EXPLODES IF UNSCANNED',
    flavor: 'A spiked eye, asleep. It wakes if you blunder into it.',
    data: 100, verb: 'DISARM MINE',
  },
  fuelDepot: {
    key: 'fuelDepot', name: 'FUEL DEPOT', short: 'DEPOT', color: '#fbbf24', icon: 'tank',
    answer: 'FUEL +55 — SEALED TANKS',
    flavor: 'Sealed tanks, still pressurised. Somebody meant to come back for these.',
    data: 30, fuel: 55, verb: 'CRACK DEPOT',
  },
  naniteCache: {
    key: 'naniteCache', name: 'NANITE CACHE', short: 'NANITES', color: '#34d399', icon: 'cross',
    answer: 'HULL +35 — REPAIR SWARM',
    flavor: 'A repair swarm in a can. Open it and stand back.',
    data: 50, hull: 35, verb: 'RELEASE NANITES',
  },
  aegisCell: {
    key: 'aegisCell', name: 'AEGIS CELL', short: 'AEGIS', color: '#7dd3fc', icon: 'shield',
    answer: 'HULL +20 — PLATING CHARGE',
    flavor: 'A shield cell, charged and patient. The hull drinks it in.',
    data: 80, hull: 20, verb: 'FIT AEGIS CELL',
  },
  starChart: {
    key: 'starChart', name: 'STAR CHART', short: 'STAR CHART', color: '#93c5fd', icon: 'chart',
    answer: 'DATA +140 — OLD SURVEY',
    flavor: 'An older survey than ours, in a steadier hand.',
    data: 140, verb: 'READ STAR CHART',
  },
  deepCore: {
    key: 'deepCore', name: 'DEEP CORE', short: 'DEEP CORE', color: '#2dd4bf', icon: 'cube',
    answer: 'DATA +240 — BLACK ARCHIVE',
    flavor: 'A black archive from the first survey. It was never meant to be found twice.',
    data: 240, verb: 'DOWNLOAD DEEP CORE',
  },
  probeRelic: {
    key: 'probeRelic', name: 'PROBE RELIC', short: 'PROBE', color: '#c4b5fd', icon: 'antenna',
    answer: 'DATA +110 — PROBE TELEMETRY',
    flavor: 'A probe older than the Reach, still whispering its numbers home.',
    data: 110, verb: 'READ PROBE',
  },
  deadBeacon: {
    key: 'deadBeacon', name: 'DEAD BEACON', short: 'BEACON', color: '#94a3b8', icon: 'antenna',
    answer: 'DATA +70 — LAST BROADCAST',
    flavor: 'Its light died years ago. Its last broadcast did not.',
    data: 70, verb: 'LOG BEACON',
  },
  seedVault: {
    key: 'seedVault', name: 'SEED VAULT', short: 'SEEDS', color: '#86efac', icon: 'seed',
    answer: 'DATA +90 · FUEL +15',
    flavor: 'Seeds for a world nobody has planted yet. The Hall pays for futures.',
    data: 90, fuel: 15, verb: 'OPEN VAULT',
  },
  solarSail: {
    key: 'solarSail', name: 'SOLAR SAIL', short: 'SAIL', color: '#fde68a', icon: 'sail',
    answer: 'DATA +100 · FUEL +20',
    flavor: 'A sail still drinking sunlight, long after its ship went dark.',
    data: 100, fuel: 20, verb: 'HARVEST SAIL',
  },
  cryoPod: {
    key: 'cryoPod', name: 'CRYO POD', short: 'CRYO POD', color: '#a5f3fc', icon: 'pod',
    answer: 'SLEEPERS — NAMES LOGGED',
    flavor: 'Six sleepers, frozen mid-voyage. We cannot wake them — but the Hall pays for names, and names are a kind of rescue.',
    data: 130, verb: 'LOG SLEEPERS',
  },
  ghostSignal: {
    key: 'ghostSignal', name: 'GHOST SIGNAL', short: 'GHOST', color: '#e2e8f0', icon: 'ghost',
    answer: 'DATA +160 — SIGNAL FROM NOWHERE',
    flavor: 'A signal with no source, repeating a survey that has not happened yet.',
    data: 160, verb: 'CHASE GHOST',
  },
  fleetWreck: {
    key: 'fleetWreck', name: 'FLEET WRECK', short: 'FLEET', color: '#fbbf24', icon: 'hull',
    answer: 'SALVAGE: FLEET PLATES, HULL +15',
    flavor: 'Three hulls, locked together where they fell. A fleet that flew too close.',
    data: 150, hull: 15, verb: 'SALVAGE FLEET',
  },
  temple: {
    key: 'temple', name: 'CHOIR TEMPLE', short: 'TEMPLE', color: '#f0abfc', icon: 'temple',
    answer: 'IT IS LISTENING',
    flavor: 'A temple of the Choir, humming in a chord the ship almost knows.',
    choice: true, verb: 'ENTER TEMPLE',
  },
  cometTail: {
    key: 'cometTail', name: 'COMET TAIL', short: 'TAIL', color: '#7dd3fc', icon: 'comet',
    answer: 'FUEL +30 · DATA +50',
    flavor: 'Volatiles streaming off a comet — fly the tail and skim them.',
    data: 50, fuel: 30, verb: 'RIDE THE TAIL',
  },
  glacierShard: {
    key: 'glacierShard', name: 'GLACIER SHARD', short: 'SHARD', color: '#bae6fd', icon: 'crystal',
    answer: 'FUEL +25 · DATA +90',
    flavor: 'A calved shard of some greater ice, clean through.',
    data: 90, fuel: 25, verb: 'HARVEST SHARD',
  },
  dataWreck: {
    key: 'dataWreck', name: 'DATA WRECK', short: 'DATA WRECK', color: '#5eead4', icon: 'cube',
    answer: 'DATA +150 — BURNED ARCHIVE',
    flavor: 'An archive that burned and kept burning in vacuum. Half of it still reads.',
    data: 150, verb: 'SIFT WRECK',
  },
  navBuoy: {
    key: 'navBuoy', name: 'NAV BUOY', short: 'BUOY', color: '#fca5a5', icon: 'antenna',
    answer: 'DATA +60 — COURSE CORRECTIONS',
    flavor: 'A buoy still correcting courses for ships that no longer fly.',
    data: 60, verb: 'SYNC BUOY',
  },
  flareEcho: {
    key: 'flareEcho', name: 'FLARE ECHO', short: 'ECHO', color: '#fb923c', icon: 'star',
    answer: 'DATA +140 · STATIC BURNS, HULL -10',
    flavor: 'The storm\'s echo, bottled in a field coil. Reading it stings the hull.',
    data: 140, hull: -10, verb: 'DRINK THE ECHO',
  },
  heavyMine: {
    key: 'heavyMine', name: 'HEAVY MINE', short: 'HVY MINE', color: '#ef4444', icon: 'mine', mine: true, blast: 35,
    answer: 'DANGER: HEAVY CHARGE, EXPLODES IF UNSCANNED',
    flavor: 'A mine built to kill fleets, asleep on a hair trigger.',
    data: 160, verb: 'DISARM HEAVY MINE',
  },
  ionBloom: {
    key: 'ionBloom', name: 'ION BLOOM', short: 'BLOOM', color: '#fdba74', icon: 'bloom',
    answer: 'DATA +130 — CHARGED PETALS',
    flavor: 'A flower of pure charge, blooming where the currents cross.',
    data: 130, verb: 'READ BLOOM',
  },
  laceFragment: {
    key: 'laceFragment', name: 'LACE FRAGMENT', short: 'FRAGMENT', color: '#fb923c', icon: 'gear',
    answer: 'DATA +80 — TORN LATTICE',
    flavor: 'A torn piece of an ion lattice — too broken to fit, too rare to leave.',
    data: 80, verb: 'LOG FRAGMENT',
  },
  lensShard: {
    key: 'lensShard', name: 'LENS SHARD', short: 'LENS', color: '#a5b4fc', icon: 'eye',
    answer: 'DATA +80 — GROUND GLASS',
    flavor: 'Half a Long Eye, ground by a master. The other half is still out there.',
    data: 80, verb: 'LOG LENS SHARD',
  },
  tornChart: {
    key: 'tornChart', name: 'TORN CHART', short: 'TORN CHART', color: '#f0abfc', icon: 'chart',
    answer: 'DATA +80 — HALF A SAFE LANE',
    flavor: 'Half a storm chart. The other half went down with its captain.',
    data: 80, verb: 'READ TORN CHART',
  },
  lifeboat: {
    key: 'lifeboat', name: 'LIFEBOAT', short: 'LIFEBOAT', color: '#fda4af', icon: 'pod',
    answer: 'SURVIVORS, 2 SOULS',
    flavor: 'Two heartbeats this time, keeping time together in the dark.',
    choice: true, verb: 'OPEN LIFEBOAT',
  },
  idol: {
    key: 'idol', name: 'SILENT IDOL', short: 'IDOL', color: '#fde047', icon: 'relic',
    answer: 'UNKNOWN — IT DOES NOT HUM',
    flavor: 'An idol that does not hum. The silence is worse.',
    choice: true, verb: 'APPROACH IDOL',
  },
  choirStone: {
    key: 'choirStone', name: 'CHOIR STONE', short: 'STONE', color: '#c4b5fd', icon: 'orb',
    answer: 'DATA +170 — A HELD CHORD',
    flavor: 'A stone that holds one chord of the Choir, perfectly, forever.',
    data: 170, verb: 'LISTEN TO STONE',
  },
  voidWhale: {
    key: 'voidWhale', name: 'VOID WHALE', short: 'WHALE', color: '#93c5fd', icon: 'whale',
    answer: 'DATA +200 · FUEL +10',
    flavor: 'She is older than the Reach and curious about us. Her song is worth a fortune in data.',
    data: 200, fuel: 10, verb: 'SWIM WITH HER',
  },
  timeCapsule: {
    key: 'timeCapsule', name: 'TIME CAPSULE', short: 'CAPSULE', color: '#d6d3d1', icon: 'pod',
    answer: 'DATA +120 — LETTERS HOME',
    flavor: 'Letters home, never sent. The Hall archives what the dark kept.',
    data: 120, verb: 'OPEN CAPSULE',
  },
  mirrorSail: {
    key: 'mirrorSail', name: 'MIRROR SAIL', short: 'MIRROR', color: '#e7e5e4', icon: 'sail',
    answer: 'DATA +95 — A PERFECT REFLECTION',
    flavor: 'A sail polished to a mirror. It has been watching the Reach reflect itself for years.',
    data: 95, verb: 'READ THE MIRROR',
  },
  fuelBloom: {
    key: 'fuelBloom', name: 'FUEL BLOOM', short: 'FUEL BLOOM', color: '#fcd34d', icon: 'bloom',
    answer: 'FUEL +35 · DATA +45',
    flavor: 'A bloom that sweats volatiles. The tanks can drink straight from the petals.',
    data: 45, fuel: 35, verb: 'SIP THE BLOOM',
  },
  darkComet: {
    key: 'darkComet', name: 'DARK COMET', short: 'DARK COMET', color: '#a8a29e', icon: 'comet',
    answer: 'FUEL +50 · DATA +80',
    flavor: 'A comet with no tail and no shine — all of its wealth is inside.',
    data: 80, fuel: 50, verb: 'HARVEST DARK ICE',
  },
  pilgrimShip: {
    key: 'pilgrimShip', name: 'PILGRIM SHIP', short: 'PILGRIM', color: '#fcd34d', icon: 'hull',
    answer: 'DATA +110 · HULL +10 — PILGRIM PLATES',
    flavor: 'She flew toward the light on purpose, candles in the windows. Her plates are blessed and her log is scripture.',
    data: 110, hull: 10, verb: 'BOARD PILGRIM',
  },
  silentBell: {
    key: 'silentBell', name: 'SILENT BELL', short: 'BELL', color: '#c4b5fd', icon: 'orb',
    answer: 'DATA +150 — IT RINGS IN THE LOG',
    flavor: 'A bell that rings only in the ship\'s log. Nobody hears it. Everybody reads it.',
    data: 150, verb: 'READ THE BELL',
  },
  sunkenCrown: {
    key: 'sunkenCrown', name: 'SUNKEN CROWN', short: 'CROWN', color: '#fde047', icon: 'relic',
    answer: 'DATA +170 — A CROWN FOR NO HEAD',
    flavor: 'A crown in the dark, sized for no head the Hall has a name for. The Hall pays anyway.',
    data: 170, verb: 'TAKE THE CROWN',
  },
  glassGarden: {
    key: 'glassGarden', name: 'GLASS GARDEN', short: 'GARDEN', color: '#86efac', icon: 'bloom',
    answer: 'DATA +120 · FUEL +10',
    flavor: 'A garden grown in vacuum glass. It photosynthesises starlight and patience.',
    data: 120, fuel: 10, verb: 'TEND THE GARDEN',
  },
};

// The forty-four icons, in the order the bottom bar shows them: the original
// nine first, then the expansion kinds.
export const DISCOVERY_ORDER = ['ice', 'dataCore', 'derelict', 'ionLace', 'longEye', 'stormChart', 'pod', 'artifact', 'mine',
  'fuelDepot', 'naniteCache', 'aegisCell', 'starChart', 'deepCore', 'probeRelic', 'deadBeacon', 'seedVault', 'solarSail',
  'cryoPod', 'ghostSignal', 'fleetWreck', 'temple', 'cometTail', 'glacierShard', 'dataWreck', 'navBuoy', 'flareEcho',
  'heavyMine', 'ionBloom', 'laceFragment', 'lensShard', 'tornChart', 'lifeboat', 'idol', 'choirStone', 'voidWhale',
  'timeCapsule', 'mirrorSail', 'fuelBloom', 'darkComet',
  'pilgrimShip', 'silentBell', 'sunkenCrown', 'glassGarden'];

// The branched choices. Each option is a real trade, not a free pick,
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
  lifeboat: {
    title: 'LIFEBOAT — TWO SOULS ABOARD',
    text: 'Two survivors, keeping each other warm in the dark. The tow costs the same fuel as one — the boat was built for it — but the storm will not wait for sentiment.',
    options: [
      {
        key: '1', label: 'TOW THEM HOME', detail: 'DATA +150 · TWO SOULS SAVED · FUEL -12',
        effects: ['SURVEY DATA +150', 'FUEL -12 FOR THE TOW', 'TWO SURVIVORS ABOARD — THE GRADE REMEMBERS'],
      },
      {
        key: '2', label: 'LEAVE THE BOAT', detail: 'DATA +20 · THE LOG REMEMBERS',
        effects: ['SURVEY DATA +20', 'NO FUEL SPENT — THE GATE STAYS REACHABLE', 'THE LOG REMEMBERS THEM — NO SURVIVOR BONUS'],
      },
    ],
  },
  idol: {
    title: 'SILENT IDOL — IT DOES NOT HUM',
    text: 'The idol offers the same fortune as its humming kin — but who knows what its silence is holding back? Take it, and the storm may stir the same way. Seal it, and whatever it was waiting for waits on.',
    options: [
      {
        key: '1', label: 'TAKE THE IDOL', detail: 'DATA +300 · STORM +25% FASTER',
        effects: ['SURVEY DATA +300 — A FORTUNE', 'FLARE FRONT +25% FASTER, FOR THE REST OF THE RUN', 'THE SILENCE FOLLOWS YOU HOME'],
      },
      {
        key: '2', label: 'SEAL IT & LEAVE', detail: 'DATA +60 · STORM UNCHANGED',
        effects: ['SURVEY DATA +60 — SAFE AND SMALL', 'THE STORM KEEPS ITS PACE', 'THE IDOL WAITS ON, UNSPEAKING'],
      },
    ],
  },
  temple: {
    title: 'CHOIR TEMPLE — IT IS LISTENING',
    text: 'The temple offers its chord: take it whole and the storm will hear the echo in you; or record a single verse and leave the song where it sleeps.',
    options: [
      {
        key: '1', label: 'TAKE THE CHORD', detail: 'DATA +260 · STORM +15% FASTER',
        effects: ['SURVEY DATA +260 — THE WHOLE CHORD', 'FLARE FRONT +15% FASTER, FOR THE REST OF THE RUN', 'THE TEMPLE GOES DARK BEHIND YOU'],
      },
      {
        key: '2', label: 'RECORD A VERSE & LEAVE', detail: 'DATA +90 · THE SONG SLEEPS ON',
        effects: ['SURVEY DATA +90 — ONE VERSE, SAFELY KEPT', 'THE STORM KEEPS ITS PACE', 'THE CHOIR KEEPS SINGING'],
      },
    ],
  },
};

export function interactionRange(signal) {
  const def = DISCOVERY_TYPES[signal.type];
  return def && def.mine ? 110 : 105;
}

// What the E prompt says when the ship is in range.
export function promptFor(signal, state) {
  const def = DISCOVERY_TYPES[signal.type];
  if (def.mine && !signal.identified) return null; // never prompt blind
  if (def.mine && !signal.closeScanned) return 'SCAN CLOSE FIRST — MINE ARMED';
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
  if (def.mine) {
    // A mine only pays if it was close-scanned first; otherwise it blows.
    if (!signal.closeScanned) {
      signal.done = true;
      state.hull -= def.blast || 25;
      state.addLog(def.name + ' — DETONATED, HULL -' + (def.blast || 25), 'bad', signal.type);
      state.audio.explosion();
      state.shake = 14;
      return 'mine-blast';
    }
    signal.done = true;
    state.data += def.data;
    state.found.add(signal.type);
    state.addLog(def.name + ' — DISARMED, DATA +' + def.data, 'good', signal.type);
    state.audio.discovery(signal.type);
    return 'mine-disarm';
  }
  signal.done = true;
  state.found.add(signal.type);
  if (def.fuel) state.fuel = Math.min(100, state.fuel + def.fuel);
  if (def.hull) state.hull = Math.max(0, Math.min(100, state.hull + def.hull));
  if (def.data) state.data += def.data;
  if (def.upgrade) state.upgrades[def.upgrade] = true;
  const bits = [];
  if (def.data) bits.push('DATA +' + def.data);
  if (def.fuel) bits.push('FUEL +' + def.fuel);
  if (def.hull) bits.push('HULL ' + (def.hull > 0 ? '+' : '') + def.hull);
  state.addLog(def.name + ' — ' + bits.join(' · '), 'good', signal.type);
  state.audio.discovery(signal.type);
  return signal.type;
}

// Resolve a branched choice (keys 1 / 2 in the modal). The lifeboat shares
// the pod's numbers, the idol shares the artifact's, the temple has its own.
export function resolveChoice(state, index) {
  const choice = state.choice;
  if (!choice) return;
  const signal = choice.signal;
  const def = DISCOVERY_TYPES[signal.type];
  signal.done = true;
  state.found.add(signal.type);
  state.mode = 'playing';
  state.choice = null;
  const group = signal.type === 'lifeboat' ? 'pod'
    : signal.type === 'idol' ? 'artifact' : signal.type;
  if (group === 'pod') {
    if (index === 0) {
      state.data += 150;
      state.fuel = Math.max(0, state.fuel - 12);
      state.survivor = true;
      remember(state, signal.type === 'lifeboat' ? 'THE LIFEBOAT — TWO SOULS ABOARD' : 'THE POD — SHE CAME ABOARD');
      state.addLog(def.name + (signal.type === 'lifeboat' ? ' — TWO SOULS RESCUED, DATA +150' : ' — SURVIVOR RESCUED, DATA +150'), 'good', signal.type);
      state.audio.discovery('pod');
    } else {
      state.data += 20;
      remember(state, signal.type === 'lifeboat' ? 'THE LIFEBOAT — LEFT ADRIFT' : 'THE POD — LEFT ADRIFT');
      state.addLog(def.name + ' — LEFT ADRIFT, DATA +20', 'warn', signal.type);
      state.audio.discovery('pod-left');
    }
  } else if (group === 'artifact') {
    if (index === 0) {
      state.data += 300;
      state.artifactTaken = true;
      state.storm.speedMult = 1.25; // the storm answers the hum
      remember(state, signal.type === 'idol' ? 'THE IDOL — TAKEN ABOARD' : 'THE ARTIFACT — TAKEN, HUMMING');
      state.addLog(def.name + ' — TAKEN, DATA +300 · STORM QUICKENS', 'warn', signal.type);
      state.audio.discovery('artifact');
    } else {
      state.data += 60;
      remember(state, signal.type === 'idol' ? 'THE IDOL — SEALED & LEFT' : 'THE ARTIFACT — SEALED & LEFT');
      state.addLog(def.name + ' — SEALED & LEFT, DATA +60', 'good', signal.type);
      state.audio.discovery('artifact-sealed');
    }
  } else if (group === 'temple') {
    if (index === 0) {
      state.data += 260;
      state.templeCommuned = true;
      state.storm.speedMult = 1.15; // the storm hears the echo
      remember(state, 'THE TEMPLE — THE CHORD TAKEN');
      state.addLog(def.name + ' — CHORD TAKEN, DATA +260 · STORM STIRS', 'warn', signal.type);
      state.audio.discovery('artifact');
    } else {
      state.data += 90;
      remember(state, 'THE TEMPLE — A VERSE ONLY');
      state.addLog(def.name + ' — VERSE RECORDED, DATA +90', 'good', signal.type);
      state.audio.discovery('artifact-sealed');
    }
  }
}

// A mine arms itself if the ship blunders in unscanned. A rescued
// survivor remembers what mines do: inside 340 units she names the
// danger before it can wake (memory.js), and the mine wears the
// REMEMBERED DANGER marker from then on.
export function mineProximity(state, signal) {
  const def = DISCOVERY_TYPES[signal.type];
  if (!def || !def.mine || signal.done || signal.swallowed) return;
  const d = Math.hypot(signal.x - state.ship.x, signal.y - state.ship.y);
  if (d < 80 && !signal.identified) {
    applyDiscovery(state, signal); // detonates
  } else if (d < 210 && signal.identified) {
    signal.closeScanned = true;
  } else if (d < 340 && survivorWarning(state, signal)) {
    state.addLog('SURVIVOR\'S WARNING — A MINE SHE REMEMBERS, UNCHARTED AHEAD', 'warn', signal.type);
  }
}

// ---- signal icons: the painted sprite per type where one exists (the
// original nine), used in-world, in the log, on the chart and in the
// bottom discovery bar; every kind also has a vector glyph below, keyed
// by the def's icon name, so the forty kinds all read at a glance. -----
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
  const glyph = def && def.icon ? def.icon : type;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = lit ? 1 : 0.45;
  ctx.lineWidth = Math.max(1.5, s * 0.09);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  switch (glyph) {
    case 'crystal': // faceted crystal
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
    case 'cube': // glowing cube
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
    case 'hull': // broken hull, two plates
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
    case 'gear': // gear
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
    case 'eye': // eye / target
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
    case 'chart': // folded chart fragment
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
    case 'relic': // golden relic, three lobes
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
    case 'tank': // fuel tank with gauge
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, -s * 0.5);
      ctx.lineTo(s * 0.3, -s * 0.5);
      ctx.lineTo(s * 0.3, s * 0.5);
      ctx.lineTo(-s * 0.3, s * 0.5);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, s * 0.05);
      ctx.lineTo(s * 0.3, s * 0.05);
      ctx.stroke();
      ctx.fillRect(-s * 0.3, s * 0.05, s * 0.6, s * 0.45);
      break;
    case 'cross': // repair cross in a ring
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillRect(-s * 0.09, -s * 0.3, s * 0.18, s * 0.6);
      ctx.fillRect(-s * 0.3, -s * 0.09, s * 0.6, s * 0.18);
      break;
    case 'shield': // shield plate
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.55);
      ctx.lineTo(s * 0.42, -s * 0.3);
      ctx.lineTo(s * 0.42, s * 0.1);
      ctx.quadraticCurveTo(s * 0.42, s * 0.45, 0, s * 0.55);
      ctx.quadraticCurveTo(-s * 0.42, s * 0.45, -s * 0.42, s * 0.1);
      ctx.lineTo(-s * 0.42, -s * 0.3);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'star': // four-point star
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.55);
      ctx.quadraticCurveTo(s * 0.08, -s * 0.08, s * 0.55, 0);
      ctx.quadraticCurveTo(s * 0.08, s * 0.08, 0, s * 0.55);
      ctx.quadraticCurveTo(-s * 0.08, s * 0.08, -s * 0.55, 0);
      ctx.quadraticCurveTo(-s * 0.08, -s * 0.08, 0, -s * 0.55);
      ctx.closePath();
      ctx.fill();
      break;
    case 'orb': // held chord: ring with a sounding core
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.56, Math.PI * 0.15, Math.PI * 0.45);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.56, Math.PI * 1.15, Math.PI * 1.45);
      ctx.stroke();
      break;
    case 'antenna': // beacon mast with rings
      ctx.beginPath();
      ctx.moveTo(0, s * 0.55);
      ctx.lineTo(0, -s * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -s * 0.32, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -s * 0.32, s * 0.26, Math.PI * 1.15, Math.PI * 1.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -s * 0.32, s * 0.26, Math.PI * 0.15, Math.PI * 0.65);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.3, s * 0.55);
      ctx.lineTo(s * 0.3, s * 0.55);
      ctx.stroke();
      break;
    case 'seed': // seed with a sprout
      ctx.beginPath();
      ctx.ellipse(0, s * 0.12, s * 0.3, s * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.25);
      ctx.quadraticCurveTo(s * 0.05, -s * 0.45, s * 0.3, -s * 0.5);
      ctx.quadraticCurveTo(s * 0.28, -s * 0.25, 0, -s * 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.25);
      ctx.lineTo(0, s * 0.05);
      ctx.stroke();
      break;
    case 'sail': // triangular sail
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.55);
      ctx.lineTo(0, s * 0.5);
      ctx.lineTo(s * 0.5, s * 0.5);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.35);
      ctx.lineTo(-s * 0.38, s * 0.5);
      ctx.lineTo(0, s * 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, s * 0.55);
      ctx.lineTo(s * 0.55, s * 0.55);
      ctx.stroke();
      break;
    case 'ghost': // wavering spectre
      ctx.beginPath();
      ctx.moveTo(-s * 0.35, s * 0.5);
      ctx.lineTo(-s * 0.35, -s * 0.1);
      ctx.quadraticCurveTo(-s * 0.35, -s * 0.55, 0, -s * 0.55);
      ctx.quadraticCurveTo(s * 0.35, -s * 0.55, s * 0.35, -s * 0.1);
      ctx.lineTo(s * 0.35, s * 0.5);
      ctx.lineTo(s * 0.18, s * 0.32);
      ctx.lineTo(0, s * 0.5);
      ctx.lineTo(-s * 0.18, s * 0.32);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-s * 0.14, -s * 0.15, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s * 0.14, -s * 0.15, s * 0.06, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'temple': // pillared temple
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, -s * 0.2);
      ctx.lineTo(0, -s * 0.55);
      ctx.lineTo(s * 0.5, -s * 0.2);
      ctx.closePath();
      ctx.stroke();
      for (const px of [-0.34, 0, 0.34]) {
        ctx.beginPath();
        ctx.moveTo(s * px, -s * 0.05);
        ctx.lineTo(s * px, s * 0.35);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, s * 0.5);
      ctx.lineTo(s * 0.5, s * 0.5);
      ctx.moveTo(-s * 0.5, -s * 0.05);
      ctx.lineTo(s * 0.5, -s * 0.05);
      ctx.stroke();
      break;
    case 'comet': // comet head with streaming tail
      ctx.beginPath();
      ctx.arc(-s * 0.22, s * 0.22, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.05, s * 0.02);
      ctx.lineTo(s * 0.55, -s * 0.5);
      ctx.moveTo(-s * 0.02, s * 0.3);
      ctx.lineTo(s * 0.5, -s * 0.28);
      ctx.moveTo(-s * 0.3, s * 0.02);
      ctx.lineTo(s * 0.28, -s * 0.55);
      ctx.stroke();
      break;
    case 'bloom': // five-petal bloom
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * s * 0.26, Math.sin(a) * s * 0.26, s * 0.2, s * 0.13, a, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'whale': // the great swimmer
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, 0);
      ctx.quadraticCurveTo(-s * 0.2, -s * 0.35, s * 0.25, -s * 0.2);
      ctx.quadraticCurveTo(s * 0.5, -s * 0.1, s * 0.55, -s * 0.35);
      ctx.lineTo(s * 0.62, s * 0.05);
      ctx.quadraticCurveTo(s * 0.4, s * 0.3, 0, s * 0.28);
      ctx.quadraticCurveTo(-s * 0.35, s * 0.26, -s * 0.55, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-s * 0.32, -s * 0.08, s * 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.1, s * 0.28);
      ctx.quadraticCurveTo(0, s * 0.45, s * 0.12, s * 0.3);
      ctx.stroke();
      break;
    default:
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2);
      ctx.stroke();
  }
  ctx.restore();
}
