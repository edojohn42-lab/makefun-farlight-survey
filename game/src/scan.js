// scan.js — the scan pulse: hold to widen a ring from the Moth, and every
// signal inside it is identified — its kind and its contents, in one line —
// so the scan answers "is it worth burning fuel to go there?" before the
// fuel is burned. Signals outside range stay faint blips with no label.

export const SCAN = {
  baseRange: 460,        // world units at full pulse
  longEyeMult: 1.5,      // Long Eye upgrade
  growTime: 1.1,         // seconds to full radius
  closeRange: 210,       // a close scan disarms a pirate mine
};

export function createScan() {
  return {
    active: false,
    radius: 0,
    maxRadius: SCAN.baseRange,
    pulses: [],          // expanding rings still fading out
    lastPing: 0,
  };
}

// Hold-to-scan: the ring grows while held, collapses when released.
// Returns the signals newly identified this frame.
export function updateScan(scan, input, dt, state, time) {
  const newly = [];
  scan.maxRadius = SCAN.baseRange * (state.upgrades.longEye ? SCAN.longEyeMult : 1);
  if (input.scan && state.mode === 'playing') {
    if (!scan.active) {
      scan.active = true;
      scan.radius = 0;
      state.audio.ping();
    }
    scan.radius = Math.min(scan.maxRadius, scan.radius + (scan.maxRadius / SCAN.growTime) * dt);
    // Identify everything the ring has reached.
    for (const s of state.system.signals) {
      if (s.identified || s.done || s.swallowed) continue;
      const d = Math.hypot(s.x - state.ship.x, s.y - state.ship.y);
      if (d <= scan.radius) {
        s.identified = true;
        s.revealedAt = time;
        newly.push(s);
      }
    }
    if (time - scan.lastPing > 0.45) {
      scan.lastPing = time;
      state.audio.scanTick(scan.radius / scan.maxRadius);
    }
  } else {
    if (scan.active && scan.radius > 40) {
      scan.pulses.push({ r: scan.radius, a: 0.55 });
    }
    scan.active = false;
    scan.radius = Math.max(0, scan.radius - scan.maxRadius * 3 * dt);
  }
  for (const p of scan.pulses) {
    p.r += 260 * dt;
    p.a -= dt * 0.5;
  }
  scan.pulses = scan.pulses.filter((p) => p.a > 0);
  return newly;
}

export function renderScan(ctx, scan, ship, time) {
  if (!scan.active && scan.pulses.length === 0) return;
  ctx.save();
  // Fading rings from released pulses.
  for (const p of scan.pulses) {
    ctx.strokeStyle = `rgba(45,212,191,${Math.max(0, p.a)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, p.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (scan.active) {
    // Filled sweep inside the live ring, brighter near the rim.
    const g = ctx.createRadialGradient(ship.x, ship.y, scan.radius * 0.2, ship.x, ship.y, scan.radius);
    g.addColorStop(0, 'rgba(45,212,191,0.02)');
    g.addColorStop(0.85, 'rgba(45,212,191,0.06)');
    g.addColorStop(1, 'rgba(45,212,191,0.16)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, scan.radius, 0, Math.PI * 2);
    ctx.fill();
    // The rim itself, with a travelling dash.
    ctx.strokeStyle = 'rgba(94,234,212,0.9)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([26, 18]);
    ctx.lineDashOffset = -time * 60;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, scan.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Range readout at the rim.
    ctx.fillStyle = 'rgba(153,246,228,0.95)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SCAN ' + Math.round(scan.radius) + ' / ' + Math.round(scan.maxRadius), ship.x, ship.y - scan.radius - 10);
  }
  ctx.restore();
}
