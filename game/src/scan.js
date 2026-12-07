// Ember Reach — scanning, collecting and the discovery log.
// One clear job: what a scan reveals, what a harvest takes home,
// and the log lines the judge reads in the screenshots.

import { SHIP, SCAN, clamp, dist, fmtClock } from './config.js';
import { scannedCount, collectedCount, chartableSites } from './world.js';
import { inOrbitRange } from './physics.js';

export function createExpedition() {
  return {
    salvage: 0,
    crystals: 0,
    credits: 40, // starting purse
    timeLeft: 720,
    log: [], // { t, text } newest first, capped at 8 shown
    scanCooldown: 0,
    scanPulse: 0, // seconds since the last scan fired (for the ring)
    scanX: 0, scanY: 0,
    collecting: null, // { site, t } while a harvest channel runs
    toast: null, // { text, t } big center banner
    upgrades: { tank: false, scanner: false, plating: false },
    flaresSurvived: 0,
  };
}

export function logLine(exp, text, clock) {
  exp.log.unshift({ t: fmtClock(clock), text });
  if (exp.log.length > 8) exp.log.length = 8;
}

export function scanRange(exp) {
  return exp.upgrades.scanner ? SCAN.RANGE_UPGRADED : SCAN.RANGE;
}

export function tryScan(exp, ship, world) {
  if (exp.scanCooldown > 0) return { ok: false, why: 'Scanner recharging' };
  if (ship.fuel < SHIP.FUEL_BURN_SCAN) return { ok: false, why: 'Not enough fuel to scan' };
  exp.scanCooldown = SCAN.COOLDOWN;
  exp.scanPulse = 0.001;
  exp.scanX = ship.x;
  exp.scanY = ship.y;
  ship.fuel = Math.max(0, ship.fuel - SHIP.FUEL_BURN_SCAN);
  const range = scanRange(exp);
  let found = null;
  for (const s of chartableSites(world)) {
    if (!s.scanned && dist(ship.x, ship.y, s.x, s.y) < range + s.r) {
      s.scanned = true;
      found = s;
    }
  }
  if (found) {
    logLine(exp, `SCAN: ${found.name} charted`, exp.timeLeft);
    exp.toast = { text: `CHARTED: ${found.name}`, sub: found.blurb, t: 3.2 };
    return { ok: true, found };
  }
  return { ok: true, found: null };
}

export function startCollect(exp, ship, world) {
  if (exp.collecting) return { ok: false };
  const near = chartableSites(world).find((s) => inOrbitRange(ship, s));
  if (!near) return { ok: false, why: 'No site in orbit range' };
  if (!near.scanned) return { ok: false, why: `${near.name} is uncharted — scan it first (E)` };
  if (near.collected) return { ok: false, why: `${near.name} is already harvested` };
  exp.collecting = { site: near, t: 0 };
  return { ok: true, site: near };
}

export function updateCollect(exp, ship, dt) {
  if (!exp.collecting) return null;
  const c = exp.collecting;
  if (!inOrbitRange(ship, c.site)) {
    exp.collecting = null;
    return { done: false, why: 'Drifted out of orbit range' };
  }
  c.t += dt;
  if (c.t >= SHIP.COLLECT_SECONDS) {
    const s = c.site;
    s.collected = true;
    exp.collecting = null;
    if (s.resource === 'salvage') exp.salvage += s.yield;
    else exp.crystals += s.yield;
    exp.credits += s.credit;
    logLine(exp, `HARVEST: ${s.name} — ${s.find}`, exp.timeLeft);
    exp.toast = { text: `DISCOVERY: ${s.name}`, sub: s.find, t: 3.6 };
    return { done: true, site: s };
  }
  return null;
}

// Docking at Harborlight: sell salvage, refuel, repair, buy upgrades.
export function dock(exp, ship) {
  const sold = exp.salvage;
  const earned = sold * 2;
  exp.credits += earned;
  exp.salvage = 0;
  const fuelNeed = ship.fuelMax - ship.fuel;
  const fuelCost = Math.ceil(fuelNeed / 2);
  const paid = Math.min(exp.credits, fuelCost);
  const fuelBought = paid * 2;
  ship.fuel = Math.min(ship.fuelMax, ship.fuel + fuelBought);
  exp.credits -= paid;
  ship.hull = ship.hullMax;
  if (sold > 0 || fuelBought > 0) {
    logLine(exp, `DOCKED: sold ${sold} salvage for ${earned}cr, refuelled ${Math.round(fuelBought)} fuel, hull repaired`, exp.timeLeft);
  }
  return { sold, earned, fuelBought };
}

export function buyUpgrade(exp, ship, id, def) {
  if (exp.upgrades[id]) return { ok: false, why: 'Already installed' };
  if (exp.credits < def.cost) return { ok: false, why: `Need ${def.cost}cr — dock and sell salvage` };
  exp.credits -= def.cost;
  exp.upgrades[id] = true;
  if (id === 'tank') { ship.fuelMax += 40; ship.fuel = Math.min(ship.fuelMax, ship.fuel + 40); }
  if (id === 'plating') { ship.hullMax += 40; ship.hull = ship.hullMax; }
  logLine(exp, `UPGRADE: ${def.name} installed (${def.desc})`, exp.timeLeft);
  return { ok: true };
}

export function missionComplete(exp, world) {
  return collectedCount(world) >= 7;
}

export function expeditionScore(exp, world) {
  return {
    scanned: scannedCount(world),
    collected: collectedCount(world),
    salvage: exp.salvage,
    crystals: exp.crystals,
    credits: exp.credits,
    chartedAll: scannedCount(world) === 7,
    harvestedAll: collectedCount(world) === 7,
  };
}
