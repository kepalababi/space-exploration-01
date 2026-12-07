// Ember Reach — the game itself. One clear job: own the loop, the
// phases and the wiring between input, physics, scanning and drawing.

import { VIEW, WORLD, MISSION_SECONDS, UPGRADES, clamp, dist } from './config.js';
import { createWorld, updateWorld, scannedCount, collectedCount } from './world.js';
import { createShip, updateShip, nearestSite, inOrbitRange, dockedAtStation } from './physics.js';
import {
  createExpedition, logLine, tryScan, startCollect, updateCollect,
  dock, buyUpgrade, missionComplete, expeditionScore,
} from './scan.js';
import { createInput, consumePress } from './input.js';
import { drawWorld, drawHUD, BUTTONS } from './render.js';
import { readShot, stageShot } from './shots.js';
import { sfx, toggleMute, isMuted } from './audio.js';

export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const input = createInput(canvas);
  const game = {
    phase: 'title', // title | playing | paused | complete | debrief
    world: createWorld(),
    ship: createShip(),
    exp: createExpedition(),
    input,
    target: null,
    waypoint: null,
    finalStats: null,
    time: 0,
    last: 0,
  };
  game.exp.timeLeft = MISSION_SECONDS;
  logLine(game.exp, 'Expedition launched from Harborlight. Chart 7 sites.', MISSION_SECONDS);

  function screenToWorld(mx, my) {
    const camX = clamp(game.ship.x - VIEW.W / 2, 0, WORLD.W - VIEW.W);
    const camY = clamp(game.ship.y - VIEW.H / 2, 0, WORLD.H - VIEW.H);
    return { x: mx + camX, y: my + camY };
  }

  function handleClick(mx, my) {
    if (game.phase === 'title') {
      game.phase = 'playing';
      sfx.click();
      return;
    }
    if (game.phase === 'complete' || game.phase === 'debrief') return;
    // HUD buttons first.
    for (const key of Object.keys(BUTTONS)) {
      const b = BUTTONS[key];
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        if (key === 'scan') doScan();
        if (key === 'harvest') doHarvest();
        if (key === 'dock') doDock();
        return;
      }
    }
    // Otherwise: click a site to target it, else set a nav beacon.
    const w = screenToWorld(mx, my);
    let best = null;
    let bestD = 120;
    for (const s of game.world.sites) {
      const d = dist(w.x, w.y, s.x, s.y);
      if (d < s.r + 40 && d < bestD + s.r) { best = s; bestD = d; }
    }
    if (best) {
      game.target = best;
      game.waypoint = { x: best.x, y: best.y };
      sfx.click();
    } else {
      game.waypoint = w;
      sfx.click();
    }
  }

  function doScan() {
    if (game.phase !== 'playing') return;
    const r = tryScan(game.exp, game.ship, game.world);
    if (r.ok && r.found) sfx.discover();
    else if (r.ok) sfx.scan();
    else if (r.why) game.exp.toast = { text: r.why, sub: '', t: 1.6 };
  }

  function doHarvest() {
    if (game.phase !== 'playing') return;
    const r = startCollect(game.exp, game.ship, game.world);
    if (r.ok) sfx.collect();
    else if (r.why) game.exp.toast = { text: r.why, sub: '', t: 1.8 };
  }

  function doDock() {
    if (game.phase !== 'playing' || !dockedAtStation(game.ship, game.world)) return;
    const r = dock(game.exp, game.ship);
    sfx.dock();
    game.exp.toast = {
      text: 'DOCKED AT HARBORLIGHT',
      sub: `Sold ${r.sold} salvage for ${r.earned}cr — refuelled ${Math.round(r.fuelBought)} fuel — hull repaired`,
      t: 3,
    };
  }

  function doUpgrade() {
    if (game.phase !== 'playing' || !dockedAtStation(game.ship, game.world)) return;
    // Buy the cheapest upgrade not yet owned.
    const next = UPGRADES.find((u) => !game.exp.upgrades[u.id]);
    if (!next) {
      game.exp.toast = { text: 'All upgrades installed', sub: '', t: 1.6 };
      return;
    }
    const r = buyUpgrade(game.exp, game.ship, next.id, next);
    if (r.ok) sfx.discover();
    else game.exp.toast = { text: r.why, sub: '', t: 1.8 };
  }

  function finish(win) {
    const s = expeditionScore(game.exp, game.world);
    game.finalStats = {
      ...s, timeLeft: Math.max(0, game.exp.timeLeft), flares: game.exp.flaresSurvived,
    };
    game.phase = win ? 'complete' : 'debrief';
    if (win) sfx.win();
  }

  function reset() {
    game.world = createWorld();
    game.ship = createShip();
    game.exp = createExpedition();
    game.exp.timeLeft = MISSION_SECONDS;
    game.target = null;
    game.waypoint = null;
    game.finalStats = null;
    game.phase = 'playing';
    logLine(game.exp, 'Expedition launched from Harborlight. Chart 7 sites.', MISSION_SECONDS);
  }

  game.update = function update(dt) {
    game.time += dt;
    if (consumePress(input, 'KeyM')) toggleMute();
    if (game.phase === 'title') {
      if (consumePress(input, 'Enter') || consumePress(input, 'Click')) {
        game.phase = 'playing';
        sfx.click();
      }
      return;
    }
    if (game.phase === 'complete' || game.phase === 'debrief') {
      if (consumePress(input, 'Enter')) reset();
      return;
    }
    if (consumePress(input, 'KeyP')) {
      game.phase = game.phase === 'paused' ? 'playing' : 'paused';
      return;
    }
    if (game.phase === 'paused') return;
    // Clicks: one per press.
    if (consumePress(input, 'Click')) handleClick(input.mouse.clickX, input.mouse.clickY);
    if (consumePress(input, 'KeyE')) doScan();
    if (consumePress(input, 'Space')) doHarvest();
    if (consumePress(input, 'KeyR')) doDock();
    if (consumePress(input, 'KeyU')) doUpgrade();

    updateWorld(game.world, dt);
    if (game.world.flareState === 'flare' && game.exp.flaresSurvived !== undefined) {
      // Count a flare once, when it starts.
      if (!game._flareCounted) {
        game.exp.flaresSurvived += 1;
        game._flareCounted = true;
        sfx.flare();
      }
    } else if (game.world.flareState === 'calm') {
      game._flareCounted = false;
    }
    const hit = updateShip(game.ship, input, game.world, dt);
    if (hit.hit) {
      sfx.hit();
      logLine(game.exp, `IMPACT: struck ${hit.what} — hull ${Math.round(game.ship.hull)}%`, game.exp.timeLeft);
    }
    if (game.exp.scanCooldown > 0) game.exp.scanCooldown -= dt;
    if (game.exp.scanPulse > 0) game.exp.scanPulse += dt * 1.4;
    if (game.exp.scanPulse > 1) game.exp.scanPulse = 0;
    if (game.exp.toast) {
      game.exp.toast.t -= dt;
      if (game.exp.toast.t <= 0) game.exp.toast = null;
    }
    const done = updateCollect(game.exp, game.ship, dt);
    if (done && done.done) sfx.collect();
    else if (done && done.why) game.exp.toast = { text: done.why, sub: '', t: 1.6 };
    // Out of fuel near nothing: Harborlight sends a rescue tug.
    if (game.ship.fuel <= 0 && game.exp.credits >= 30 && !dockedAtStation(game.ship, game.world)) {
      game.exp.credits -= 30;
      game.ship.x = 1800;
      game.ship.y = 1180;
      game.ship.vx = 0;
      game.ship.vy = 0;
      game.ship.fuel = 30;
      logLine(game.exp, 'RESCUE: tug towed the Kestrel home — 30cr', game.exp.timeLeft);
      game.exp.toast = { text: 'RESCUED BY HARBORLIGHT TUG', sub: '30cr — watch the fuel gauge', t: 3 };
    }
    game.exp.timeLeft -= dt;
    if (missionComplete(game.exp, game.world)) finish(true);
    else if (game.exp.timeLeft <= 0) finish(false);
    else if (game.ship.hull <= 0) finish(false);
  };

  game.render = function render() {
    drawWorld(ctx, game, game.time);
    drawHUD(ctx, game, game.time);
    if (isMuted()) {
      ctx.fillStyle = 'rgba(8,14,28,0.8)';
      ctx.fillRect(VIEW.W - 92, 64, 76, 26);
      ctx.fillStyle = '#9fb0c8';
      ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MUTED (M)', VIEW.W - 54, 78);
    }
  };

  game.loop = function loop(now) {
    const dt = Math.min(0.05, (now - game.last) / 1000 || 0.016);
    game.last = now;
    game.update(dt);
    game.render();
    requestAnimationFrame(game.loop);
  };

  // Screenshot poses: ?shot=title|explore|discovery|complete
  const shot = readShot();
  if (shot) {
    stageShot(shot, game);
    game.render();
    return game;
  }
  game.last = performance.now();
  requestAnimationFrame(game.loop);
  return game;
}
