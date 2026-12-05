// ship.js — the Moth, a survey skiff: thrust/drift physics with real inertia
// and the painted ship sprite (sleek coral coupe hull, teal glass canopy,
// one glowing gold ring drive at the stern with a cyan core).

import { drawAnchored, sprite } from './assets.js';

export const SHIP = {
  radius: 16,
  thrustAccel: 175,   // world units / s^2
  brakeAccel: 130,
  maxSpeed: 430,
  thrustBurn: 2.0,    // fuel / s at full throttle
  brakeBurn: 1.2,
  turnRate: 3.4,      // rad / s
};

export function createShip(system) {
  // Start in the Inner Reach, drifting slowly outward toward the Drift.
  const a = 0.6;
  return {
    x: Math.cos(a) * 620,
    y: Math.sin(a) * 620,
    vx: -18, vy: 26,
    angle: -0.5,
    throttle: 0,
    braking: false,
    plume: 0,
    invuln: 0,
    sprite: null,
    ringAngle: 0,
  };
}

// One input frame: rotate with A/D, thrust with W, brake with S.
// Thrust and braking burn fuel; drifting is free. Returns fuel burned.
export function updateShip(ship, input, dt, state) {
  const eff = state.upgrades.ionLace ? 0.75 : 1; // Ion Lace: 25% thriftier
  if (input.left) ship.angle -= SHIP.turnRate * dt;
  if (input.right) ship.angle += SHIP.turnRate * dt;

  let burned = 0;
  ship.throttle = 0;
  ship.braking = false;
  if (input.thrust && state.fuel > 0) {
    const burn = SHIP.thrustBurn * eff * dt;
    if (state.fuel >= burn) {
      state.fuel -= burn;
      burned = burn;
      ship.throttle = 1;
      ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
      ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    }
  }
  if (input.brake && state.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 4) {
      const burn = SHIP.brakeBurn * eff * dt;
      if (state.fuel >= burn) {
        state.fuel -= burn;
        burned += burn;
        ship.braking = true;
        const bx = -ship.vx / speed;
        const by = -ship.vy / speed;
        ship.vx += bx * SHIP.brakeAccel * dt;
        ship.vy += by * SHIP.brakeAccel * dt;
      }
    }
  }
  // Pure inertia: nothing slows the ship but the brake.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.plume += ((ship.throttle ? 1 : 0) - ship.plume) * Math.min(1, dt * 8);
  ship.ringAngle += dt * (0.8 + ship.throttle * 1.6);
  if (ship.invuln > 0) ship.invuln -= dt;
  return burned;
}

// Bounce off a planet: hard hit hurts, a gentle touch only scuffs.
export function collidePlanet(ship, planet, state) {
  const dx = ship.x - planet.x;
  const dy = ship.y - planet.y;
  const d = Math.hypot(dx, dy);
  const min = planet.radius + SHIP.radius;
  if (d >= min || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  const speed = Math.hypot(ship.vx, ship.vy);
  const into = ship.vx * nx + ship.vy * ny;
  if (into < 0) {
    ship.vx -= 2 * into * nx;
    ship.vy -= 2 * into * ny;
    ship.vx *= 0.55;
    ship.vy *= 0.55;
  }
  ship.x = planet.x + nx * (min + 1);
  ship.y = planet.y + ny * (min + 1);
  if (ship.invuln <= 0) {
    const hard = speed > 130;
    state.hull -= hard ? 20 : 3;
    state.addLog(hard ? 'HULL BREACH — IMPACT ' + planet.name : 'GRAZE — ' + planet.name, hard ? 'bad' : 'warn');
    ship.invuln = 1.2;
    return true;
  }
  return false;
}

export function collideAsteroid(ship, rock, state) {
  const dx = ship.x - rock.x;
  const dy = ship.y - rock.y;
  const d = Math.hypot(dx, dy);
  const min = rock.radius + SHIP.radius;
  if (d >= min || d === 0) return false;
  const nx = dx / d;
  const ny = dy / d;
  const into = ship.vx * nx + ship.vy * ny;
  if (into < 0) {
    ship.vx -= 1.6 * into * nx;
    ship.vy -= 1.6 * into * ny;
  }
  ship.x = rock.x + nx * (min + 1);
  ship.y = rock.y + ny * (min + 1);
  if (ship.invuln <= 0) {
    state.hull -= 8;
    state.addLog('DEBRIS STRIKE — HULL -8', 'bad');
    ship.invuln = 1.0;
    return true;
  }
  return false;
}

// ---- the Moth, painted once to an offscreen sprite ------------------------
// Silhouette: long asymmetric nose, stepped spine, wide stern with the gold
// scanner ring; coral gradient with a hot lit edge, teal glass cockpit.
export function paintMothSprite() {
  const w = 132;
  const h = 72;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.translate(w / 2, h / 2);

  // Engine glow at the stern (under the hull).
  const glow = ctx.createRadialGradient(-52, 0, 2, -52, 0, 26);
  glow.addColorStop(0, 'rgba(255,180,80,0.55)');
  glow.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-84, -28, 56, 56);

  // Hull silhouette, nose to the right.
  const hull = new Path2D();
  hull.moveTo(58, 0);            // nose tip
  hull.lineTo(38, -9);
  hull.lineTo(8, -13);
  hull.lineTo(-22, -15);
  hull.lineTo(-46, -12);         // stern top
  hull.lineTo(-52, -6);
  hull.lineTo(-52, 6);
  hull.lineTo(-46, 12);
  hull.lineTo(-22, 15);
  hull.lineTo(8, 13);
  hull.lineTo(38, 9);
  hull.closePath();
  const body = ctx.createLinearGradient(0, -15, 0, 15);
  body.addColorStop(0, '#ffb08a');
  body.addColorStop(0.35, '#ff7a59');
  body.addColorStop(0.7, '#e8543a');
  body.addColorStop(1, '#8f2a1c');
  ctx.fillStyle = body;
  ctx.fill(hull);
  ctx.strokeStyle = 'rgba(255,220,180,0.7)';
  ctx.lineWidth = 1.5;
  ctx.stroke(hull);

  // Belly shade and spine highlight.
  ctx.save();
  ctx.clip(hull);
  const shade = ctx.createLinearGradient(0, 2, 0, 15);
  shade.addColorStop(0, 'rgba(60,10,5,0)');
  shade.addColorStop(1, 'rgba(60,10,5,0.55)');
  ctx.fillStyle = shade;
  ctx.fillRect(-56, -16, 116, 32);
  ctx.fillStyle = 'rgba(255,230,200,0.35)';
  ctx.fillRect(-30, -15, 76, 3);
  // Panel lines.
  ctx.strokeStyle = 'rgba(120,30,15,0.5)';
  ctx.lineWidth = 1;
  for (const x of [-30, -12, 6, 24]) {
    ctx.beginPath();
    ctx.moveTo(x, -12);
    ctx.lineTo(x + 3, 12);
    ctx.stroke();
  }
  // Speckle wear.
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,240,210,0.25)' : 'rgba(80,15,5,0.3)';
    ctx.fillRect(-50 + Math.random() * 100, -12 + Math.random() * 24, 1.5, 1.5);
  }
  ctx.restore();

  // Teal glass cockpit.
  const glass = new Path2D();
  glass.moveTo(34, -5);
  glass.lineTo(14, -8);
  glass.lineTo(6, -4);
  glass.lineTo(14, 1);
  glass.lineTo(34, 2);
  glass.closePath();
  const g = ctx.createLinearGradient(10, -8, 30, 2);
  g.addColorStop(0, '#bff5ec');
  g.addColorStop(0.4, '#2dd4bf');
  g.addColorStop(1, '#0e7490');
  ctx.fillStyle = g;
  ctx.fill(glass);
  ctx.strokeStyle = 'rgba(220,255,245,0.8)';
  ctx.lineWidth = 1;
  ctx.stroke(glass);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(22, -5, 6, 1.6, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // Dorsal fin, asymmetric.
  ctx.fillStyle = '#d94a30';
  ctx.beginPath();
  ctx.moveTo(-6, -13);
  ctx.lineTo(2, -24);
  ctx.lineTo(10, -13);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,180,0.5)';
  ctx.stroke();

  // Gold scanner ring around the stern, drawn over the hull.
  ctx.save();
  ctx.translate(-40, 0);
  ctx.rotate(0.12);
  const ring = ctx.createLinearGradient(-8, -20, 8, 20);
  ring.addColorStop(0, '#ffe9a8');
  ring.addColorStop(0.5, '#f5b942');
  ring.addColorStop(1, '#9a6a14');
  ctx.strokeStyle = ring;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 7, 20, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 7, Math.sin(a) * 20, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Amber engine nozzle.
  ctx.fillStyle = '#3a1c10';
  ctx.fillRect(-56, -7, 6, 14);
  ctx.fillStyle = '#ffb454';
  ctx.fillRect(-57, -5, 2, 10);

  return cv;
}

// Draw the ship: the painted Moth (idle / thrusting paintings, chosen
// by the throttle) when loaded — big, so she reads at thumbnail
// size — else the procedural sprite below. Blink while invulnerable.
export function renderShip(ctx, ship, time) {
  if (ship.invuln > 0 && Math.floor(time * 12) % 2 === 0) return;
  const thrusting = ship.plume > 0.25;
  if (sprite(thrusting ? 'mothThrust' : 'mothIdle')) {
    ctx.save();
    ctx.translate(ship.x, ship.y);
    // A soft coral presence glow: the hero lifts off the backdrop
    // wherever she flies, lit like the paintings — warm from her drive.
    const presence = ctx.createRadialGradient(0, 0, 8, 0, 0, 150);
    presence.addColorStop(0, 'rgba(255,122,89,0.13)');
    presence.addColorStop(0.6, 'rgba(255,122,89,0.05)');
    presence.addColorStop(1, 'rgba(255,122,89,0)');
    ctx.fillStyle = presence;
    ctx.fillRect(-150, -150, 300, 300);
    ctx.rotate(ship.angle);
    // Soft engine glow under a lit drive, centred on the ring drive
    // (the thrust painting's ring sits ~120px behind the hull centre).
    if (ship.plume > 0.03) {
      const glow = ctx.createRadialGradient(-120, 0, 2, -120, 0, 52);
      glow.addColorStop(0, `rgba(255,180,80,${0.55 * ship.plume})`);
      glow.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-174, -54, 108, 108);
    }
    // Anchors are the hull centre inside each painting: the thrust
    // painting's hull sits right of centre, behind its baked trails.
    if (thrusting) drawAnchored(ctx, 'mothThrust', 0, 0, 400, 0.66, 0.51);
    else drawAnchored(ctx, 'mothIdle', 0, 0, 258, 0.48, 0.50);
    ctx.restore();
    return;
  }
  const S = 1.35; // the Moth reads at thumbnail size
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.plume > 0.03) {
    const len = (26 + ship.plume * 44 + Math.sin(time * 40) * 4) * S;
    const plume = ctx.createLinearGradient(-52 * S, 0, -52 * S - len, 0);
    plume.addColorStop(0, 'rgba(255,230,160,0.95)');
    plume.addColorStop(0.35, 'rgba(255,150,50,0.75)');
    plume.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.fillStyle = plume;
    ctx.beginPath();
    ctx.moveTo(-52 * S, -6 * S);
    ctx.lineTo(-52 * S - len, 0);
    ctx.lineTo(-52 * S, 6 * S);
    ctx.closePath();
    ctx.fill();
  }
  if (ship.sprite) {
    ctx.drawImage(ship.sprite, -66 * S, -36 * S, 132 * S, 72 * S);
  }
  // Scanner ring glint: a gold arc sweeping with the ring's rotation.
  ctx.save();
  ctx.translate(-40 * S, 0);
  ctx.rotate(ship.ringAngle);
  ctx.strokeStyle = 'rgba(255,233,168,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 21 * S, 0, 1.1);
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}
