// Ember Reach — the sector itself. One clear job: build the world
// (starfield, sites, asteroids, anomalies) and hold its live state.

import { SITES, WORLD, FLARE } from './config.js';
import { mulberry32, range, hashSeed } from './random.js';

export const SEED = 20261204;

export function createWorld(seed = SEED) {
  const rng = mulberry32(seed);
  // Three parallax star layers, plus soft nebula blobs.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [260, 170, 90][layer];
    for (let i = 0; i < count; i += 1) {
      stars.push({
        x: rng() * WORLD.W, y: rng() * WORLD.H,
        r: range(rng, 0.5, 1.4 + layer * 0.5),
        tw: range(rng, 0, Math.PI * 2),
        layer,
      });
    }
  }
  const nebulae = [];
  const nebColors = ['#1b3a6b', '#4a2a5e', '#0e4a3f', '#5e3a1a', '#243a6b'];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: rng() * WORLD.W, y: rng() * WORLD.H,
      r: range(rng, 320, 620), color: nebColors[i % nebColors.length],
    });
  }
  // Asteroids: a dense belt around Cinder, plus scattered strays.
  const asteroids = [];
  for (let i = 0; i < 30; i += 1) {
    const a = rng() * Math.PI * 2;
    const d = range(rng, 130, 330);
    asteroids.push({
      x: 2550 + Math.cos(a) * d, y: 1350 + Math.sin(a) * d,
      r: range(rng, 12, 30), rot: rng() * Math.PI * 2,
      vr: range(rng, -0.4, 0.4), vx: range(rng, -6, 6), vy: range(rng, -6, 6),
      verts: Array.from({ length: 8 }, () => range(rng, 0.7, 1.15)),
    });
  }
  for (let i = 0; i < 14; i += 1) {
    asteroids.push({
      x: range(rng, 200, WORLD.W - 200), y: range(rng, 200, WORLD.H - 200),
      r: range(rng, 10, 22), rot: rng() * Math.PI * 2,
      vr: range(rng, -0.4, 0.4), vx: range(rng, -4, 4), vy: range(rng, -4, 4),
      verts: Array.from({ length: 8 }, () => range(rng, 0.7, 1.15)),
    });
  }
  // Sites: fresh per-run state over the fixed definitions.
  const sites = SITES.map((s) => ({
    ...s,
    scanned: false,
    collected: false,
    craters: Array.from({ length: 9 }, (_, i) => {
      const cr = mulberry32(hashSeed(s.id) + i * 97);
      return { dx: (cr() - 0.5) * s.r * 1.2, dy: (cr() - 0.5) * s.r * 1.2, r: 3 + cr() * s.r * 0.16 };
    }),
  }));
  return {
    seed, stars, nebulae, asteroids, sites,
    flareT: FLARE.EVERY, // seconds until the next solar flare
    flareState: 'calm', // calm | warn | flare
    flareClock: 0,
    time: 0,
  };
}

// Advance the flare cycle and the drifting rocks by dt seconds.
export function updateWorld(world, dt) {
  world.time += dt;
  world.flareT -= dt;
  if (world.flareState === 'calm' && world.flareT <= 0) {
    world.flareState = 'warn';
    world.flareClock = FLARE.WARN;
  } else if (world.flareState === 'warn') {
    world.flareClock -= dt;
    if (world.flareClock <= 0) {
      world.flareState = 'flare';
      world.flareClock = FLARE.DURATION;
    }
  } else if (world.flareState === 'flare') {
    world.flareClock -= dt;
    if (world.flareClock <= 0) {
      world.flareState = 'calm';
      world.flareT = FLARE.EVERY;
    }
  }
  for (const a of world.asteroids) {
    a.rot += a.vr * dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    if (a.x < 60) a.x = WORLD.W - 60;
    if (a.x > WORLD.W - 60) a.x = 60;
    if (a.y < 60) a.y = WORLD.H - 60;
    if (a.y > WORLD.H - 60) a.y = 60;
  }
}

export function scannedCount(world) {
  return world.sites.filter((s) => s.scanned && s.id !== 'harborlight').length;
}

export function collectedCount(world) {
  return world.sites.filter((s) => s.collected && s.id !== 'harborlight').length;
}

export function chartableSites(world) {
  return world.sites.filter((s) => s.id !== 'harborlight');
}
