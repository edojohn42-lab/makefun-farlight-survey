// landing.js — setting the Moth down on a world. The skill is the
// approach: come in slow and the E key lands her; come in fast and the
// planet is what it always was — a collision that costs hull (see
// collidePlanet in ship.js, untouched). Touchdown enters the surface
// (surface.js): she drives the ground, gathers its material at the
// nodes scattered over it, and lifts off from the beacon she set down
// on. Every number here is quoted verbatim by the surface bar and the
// chart before the player commits to it.

import { SHIP } from './ship.js';
import { createSurface } from './surface.js';
import { matSummary } from './map.js';
import { remember } from './memory.js';

export const LANDING = {
  maxSpeed: 55,      // approach speed at or under which she can set down
  zone: 130,         // how far past the limb the landing offer reaches
  landFuel: 3,       // fuel to set down
  takeoffFuel: 4,    // fuel to lift off again
  minFuel: 7,        // she will not land without the fuel to lift again
};

// The world the ship could set down on right now, or null: near a
// planet's limb, slow, and carrying the round-trip fuel.
export function landingCandidate(state) {
  if (state.landed) return null;
  if (state.fuel < LANDING.minFuel) return null;
  const ship = state.ship;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > LANDING.maxSpeed) return null;
  let best = null;
  let bestGap = Infinity;
  for (const p of state.system.planets) {
    const d = Math.hypot(ship.x - p.x, ship.y - p.y);
    const gap = d - p.radius;
    if (gap < LANDING.zone && gap < bestGap) { bestGap = gap; best = p; }
  }
  return best ? { planet: best, gap: bestGap } : null;
}

export function landPrompt(planet) {
  return 'E — LAND ON ' + planet.name;
}

// Set down on the limb where she touched: nose along the ground, belly
// to the world, velocity gone — and the surface opens under her.
// Costs the stated landing fuel.
export function landOn(state, planet) {
  const ship = state.ship;
  const dx = ship.x - planet.x;
  const dy = ship.y - planet.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d;
  const ny = dy / d;
  state.fuel = Math.max(0, state.fuel - LANDING.landFuel);
  ship.x = planet.x + nx * (planet.radius + SHIP.radius - 2);
  ship.y = planet.y + ny * (planet.radius + SHIP.radius - 2);
  ship.vx = 0;
  ship.vy = 0;
  ship.throttle = 0;
  ship.plume = 0;
  // Belly toward the planet: the sprite's underside faces local +y, so
  // the hull is rotated until that side points down the normal.
  ship.angle = Math.atan2(nx, -ny);
  state.landed = { planet, dug: 0, haulValue: 0, haul: [], surface: createSurface(state, planet) };
  if (state.worldsLanded) {
    if (state.worldsLanded.size === 0) remember(state, 'FIRST GROUND — ' + planet.name);
    state.worldsLanded.add(planet.key);
  }
  const summary = matSummary(planet);
  state.addLog(planet.name + ' — TOUCHDOWN · ' + (summary ? summary.text + ' IN THE GROUND' : 'BARREN GROUND'), 'good');
  state.audio.choice();
}

// Lift off along the surface normal with a real burn behind her. The
// haul is written to the Survey Log as she leaves — the landing and
// what it earned are one record. surface.js only calls this back at
// the touchdown beacon with the fuel aboard; the cost is taken here.
export function takeOff(state) {
  const landed = state.landed;
  if (!landed) return;
  const planet = landed.planet;
  const ship = state.ship;
  const dx = ship.x - planet.x;
  const dy = ship.y - planet.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d;
  const ny = dy / d;
  state.fuel = Math.max(0, state.fuel - LANDING.takeoffFuel);
  ship.x = planet.x + nx * (planet.radius + SHIP.radius + 8);
  ship.y = planet.y + ny * (planet.radius + SHIP.radius + 8);
  ship.vx = nx * 95;
  ship.vy = ny * 95;
  ship.angle = Math.atan2(ship.vy, ship.vx);
  ship.invuln = 1.2; // no instant re-graze on the way up
  state.landed = null;
  if (landed.dug > 0) {
    state.addLog(planet.name + ' — HAULED ' + landed.dug + ' UNITS · +' +
      (landed.haulValue || 0) + ' SCORE', 'good');
  } else {
    state.addLog(planet.name + ' — LIFTED OFF EMPTY', 'warn');
  }
  state.audio.discovery('cargo');
}
