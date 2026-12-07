// Ember Reach — ship flight. One clear job: thrust, drift, fuel,
// hull, and what the ship bumps into. No decisions, just motion.

import { SHIP, WORLD, clamp, dist } from './config.js';

export function createShip() {
  return {
    x: 1800, y: 1180, // just off Harborlight's dock
    vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: SHIP.FUEL_MAX, fuelMax: SHIP.FUEL_MAX,
    hull: SHIP.HULL_MAX, hullMax: SHIP.HULL_MAX,
    thrusting: false,
    invuln: 0,
    trail: [], // {x, y, life} engine particles
  };
}

export function updateShip(ship, input, world, dt) {
  const flare = world.flareState === 'flare';
  const accel = SHIP.ACCEL * (flare ? 0.55 : 1);
  ship.thrusting = false;
  if (input.left) ship.angle -= SHIP.TURN * dt;
  if (input.right) ship.angle += SHIP.TURN * dt;
  if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.FUEL_BURN_THRUST * (flare ? 2 : 1) * dt);
    ship.thrusting = true;
    ship.trail.push({ x: ship.x - Math.cos(ship.angle) * 16, y: ship.y - Math.sin(ship.angle) * 16, life: 0.5 });
  }
  if (input.brake) {
    ship.vx *= Math.pow(0.12, dt);
    ship.vy *= Math.pow(0.12, dt);
  } else {
    const drag = Math.pow(1 - SHIP.DRAG * 0.25, dt * 60);
    ship.vx *= drag;
    ship.vy *= drag;
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP.MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP.MAX_SPEED;
  }
  ship.x = clamp(ship.x + ship.vx * dt, 40, WORLD.W - 40);
  ship.y = clamp(ship.y + ship.vy * dt, 40, WORLD.H - 40);
  if (ship.x <= 40 || ship.x >= WORLD.W - 40) ship.vx *= -0.5;
  if (ship.y <= 40 || ship.y >= WORLD.H - 40) ship.vy *= -0.5;
  if (ship.invuln > 0) ship.invuln -= dt;
  for (const p of ship.trail) p.life -= dt;
  ship.trail = ship.trail.filter((p) => p.life > 0);
  // Asteroid bumps: hull damage, a shove, and a second of grace.
  if (ship.invuln <= 0) {
    for (const a of world.asteroids) {
      if (dist(ship.x, ship.y, a.x, a.y) < a.r + 12) {
        ship.hull = Math.max(0, ship.hull - 8);
        ship.invuln = 1.0;
        const d = dist(ship.x, ship.y, a.x, a.y) || 1;
        ship.vx += ((ship.x - a.x) / d) * 160;
        ship.vy += ((ship.y - a.y) / d) * 160;
        return { hit: true, what: 'asteroid' };
      }
    }
    // Grazing a planet's surface is worse than a rock.
    for (const s of world.sites) {
      if (s.kind !== 'station' && dist(ship.x, ship.y, s.x, s.y) < s.r + 8) {
        ship.hull = Math.max(0, ship.hull - 12);
        ship.invuln = 1.2;
        const d = dist(ship.x, ship.y, s.x, s.y) || 1;
        ship.vx += ((ship.x - s.x) / d) * 220;
        ship.vy += ((ship.y - s.y) / d) * 220;
        return { hit: true, what: s.name };
      }
    }
  }
  // A slow solar scoop near the star: flying sunward of the belt trickles fuel.
  return { hit: false };
}

export function nearestSite(ship, world) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.sites) {
    const d = dist(ship.x, ship.y, s.x, s.y) - s.r;
    if (d < bestD) { bestD = d; best = s; }
  }
  return { site: best, gap: bestD };
}

export function inOrbitRange(ship, site) {
  return dist(ship.x, ship.y, site.x, site.y) < site.r + 110;
}

export function dockedAtStation(ship, world) {
  const home = world.sites[0];
  return dist(ship.x, ship.y, home.x, home.y) < home.r + 80;
}
