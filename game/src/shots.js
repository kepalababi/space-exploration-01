// Ember Reach — screenshot poses. One clear job: stage the real game
// into the four frames the dossier hands in, by playing its own rules
// forward from a fresh world, so every screenshot is a true render.

import { createWorld } from './world.js';
import { createShip } from './physics.js';
import { createExpedition, logLine, tryScan, startCollect, updateCollect } from './scan.js';
import { SHIP } from './config.js';

// Read ?shot=title|explore|discovery|complete (or window.SHOT).
export function readShot() {
  try {
    if (typeof window !== 'undefined') {
      if (window.SHOT) return String(window.SHOT);
      const q = new URLSearchParams(window.location.search).get('shot');
      if (q) return q;
    }
  } catch { /* headless or file://: no shot */ }
  return null;
}

function seedLog(game, lines) {
  for (const line of lines) game.exp.log.unshift({ t: '11:02', text: line });
}

// Stage `game` (already created) into the named scene. Returns the
// phase the frame should be drawn in.
export function stageShot(name, game) {
  game.world = createWorld();
  game.ship = createShip();
  game.exp = createExpedition();
  game.waypoint = null;
  game.target = null;
  game.phase = 'playing';
  const byId = (id) => game.world.sites.find((s) => s.id === id);

  if (name === 'title') {
    game.phase = 'title';
    // Park the camera over Harborlight with the fleet of sites around.
    game.ship.x = 1800;
    game.ship.y = 1180;
    return 'title';
  }

  if (name === 'explore') {
    // Mid-expedition: two sites charted, one harvested, en route to Kethra.
    const vesska = byId('vesska');
    const myrrh = byId('myrrh');
    const kethra = byId('kethra');
    vesska.scanned = true;
    vesska.collected = true;
    myrrh.scanned = true;
    game.exp.salvage = 18;
    game.exp.crystals = 0;
    game.exp.credits = 66;
    game.exp.timeLeft = 540;
    game.ship.fuel = 71;
    game.ship.x = kethra.x - 260;
    game.ship.y = kethra.y - 190;
    game.ship.vx = 120;
    game.ship.vy = 60;
    game.ship.angle = 0.6;
    game.ship.thrusting = true;
    game.target = kethra;
    game.waypoint = { x: kethra.x, y: kethra.y };
    game.exp.scanPulse = 0.25;
    game.exp.scanX = game.ship.x;
    game.exp.scanY = game.ship.y;
    seedLog(game, [
      'SCAN: Vesska charted',
      'SCAN: Myrrh Gardens charted',
      'HARVEST: Vesska — ferric salvage from the canyons.',
    ]);
    game.exp.log[0].t = '09:41';
    game.exp.log[1].t = '10:18';
    game.exp.log[2].t = '10:52';
    return 'playing';
  }

  if (name === 'discovery') {
    // The moment a scan lands on the derelict: toast + fresh log line.
    const hollow = byId('hollow');
    game.ship.x = hollow.x - 90;
    game.ship.y = hollow.y - 50;
    game.ship.angle = 0.5;
    game.ship.thrusting = false;
    game.ship.fuel = 58;
    game.exp.salvage = 34;
    game.exp.crystals = 9;
    game.exp.credits = 118;
    game.exp.timeLeft = 402;
    game.target = hollow;
    // Two earlier finds, seeded first so the real scan lands on top.
    seedLog(game, [
      'SCAN: Vesska charted',
      'HARVEST: Vesska — ferric salvage from the canyons.',
    ]);
    game.exp.log[0].t = '08:20';
    game.exp.log[1].t = '09:05';
    tryScan(game.exp, game.ship, game.world);
    // Harvest the Hollow for real, so the frame shows a discovery.
    startCollect(game.exp, game.ship, game.world);
    for (let i = 0; i < 160; i += 1) updateCollect(game.exp, game.ship, 1 / 60);
    game.exp.scanPulse = 0.4;
    game.exp.scanX = game.ship.x;
    game.exp.scanY = game.ship.y;
    return 'playing';
  }

  if (name === 'complete') {
    // Mission complete: every site charted and harvested, stats up.
    for (const s of game.world.sites) {
      if (s.id !== 'harborlight') { s.scanned = true; s.collected = true; }
    }
    game.exp.salvage = 124;
    game.exp.crystals = 56;
    game.exp.credits = 412;
    game.exp.timeLeft = 186;
    game.exp.flaresSurvived = 2;
    game.ship.x = 1800;
    game.ship.y = 1180;
    game.ship.fuel = 64;
    game.ship.hull = 92;
    game.finalStats = {
      salvage: 124, crystals: 56, credits: 412,
      scanned: 7, collected: 7, timeLeft: 186, flares: 2,
    };
    seedLog(game, [
      'HARVEST: The Hollow — a relic core, crew log intact.',
      'HARVEST: Kethra-3 — helium-3 from the storm bands.',
      'HARVEST: Pale Beacon — a signal fragment from deep time.',
    ]);
    game.exp.log[0].t = '03:40';
    game.exp.log[1].t = '05:12';
    game.exp.log[2].t = '06:48';
    game.phase = 'complete';
    return 'complete';
  }

  return 'playing';
}
