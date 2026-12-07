// Ember Reach — drawing. One clear job: every pixel on the canvas,
// from the starfield and planets to the HUD, log and title screens.

import { VIEW, WORLD, PALETTE, clamp, dist, fmtClock } from './config.js';
import { scannedCount, collectedCount } from './world.js';
import { scanRange } from './scan.js';
import { nearestSite, inOrbitRange, dockedAtStation } from './physics.js';

export const BUTTONS = {
  scan: { x: 490, y: 668, w: 110, h: 34, label: 'SCAN  [E]' },
  harvest: { x: 610, y: 668, w: 130, h: 34, label: 'HARVEST  [Space]' },
  dock: { x: 750, y: 668, w: 110, h: 34, label: 'DOCK  [R]' },
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(255,255,255,0.12)';
  rr(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, x, y, Math.max(0, w * clamp(frac, 0, 1)), h, 4);
  ctx.fill();
}

function text(ctx, s, x, y, size, color, align, weight) {
  ctx.font = `${weight || 600} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color || PALETTE.text;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function camera(game) {
  const ship = game.ship;
  return {
    x: clamp(ship.x - VIEW.W / 2, 0, WORLD.W - VIEW.W),
    y: clamp(ship.y - VIEW.H / 2, 0, WORLD.H - VIEW.H),
  };
}

function drawSite(ctx, s, cam, t) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  if (x < -220 || x > VIEW.W + 220 || y < -220 || y > VIEW.H + 220) return;
  // Atmosphere glow.
  const glow = ctx.createRadialGradient(x, y, s.r * 0.6, x, y, s.r * 2.1);
  glow.addColorStop(0, s.color + '44');
  glow.addColorStop(1, s.color + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, s.r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  if (s.ring) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.4);
    ctx.strokeStyle = 'rgba(232, 178, 90, 0.75)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, s.r * 1.7, s.r * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Body: radial shade + craters.
  const body = ctx.createRadialGradient(x - s.r * 0.35, y - s.r * 0.35, s.r * 0.1, x, y, s.r);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.25, s.color);
  body.addColorStop(1, '#0a0d18');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, s.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (const c of s.craters) {
    ctx.beginPath();
    ctx.arc(x + c.dx, y + c.dy, c.r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (s.kind === 'station') {
    // Harborlight: a ring station with docking arms.
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, s.r * 0.62, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd27a';
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + t * 0.15;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * s.r * 0.62, y + Math.sin(a) * s.r * 0.62, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (s.kind === 'derelict' || s.kind === 'relay') {
    // Blinking beacon light on the odd sites.
    const on = Math.sin(t * 3) > 0;
    ctx.fillStyle = on ? '#ffffff' : s.color;
    ctx.beginPath();
    ctx.arc(x, y - s.r - 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Orbit ring: where harvest happens.
  if (s.id !== 'harborlight') {
    ctx.strokeStyle = s.collected ? 'rgba(123,224,163,0.5)' : 'rgba(110,231,255,0.35)';
    ctx.setLineDash([6, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, s.r + 110, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Label + status marker above the body.
  const label = s.scanned || s.id === 'harborlight' ? s.name : '???  UNCHARTED';
  text(ctx, label, x, y - s.r - 26, 13, s.scanned ? PALETTE.text : PALETTE.dim, 'center', 700);
  if (s.scanned && !s.collected && s.id !== 'harborlight') {
    const res = s.resource === 'salvage' ? '◆ SALVAGE' : '✦ CRYSTALS';
    text(ctx, `${res} x${s.yield}`, x, y + s.r + 20, 12, PALETTE.amber, 'center');
  }
  if (s.collected) text(ctx, '✓ HARVESTED', x, y + s.r + 20, 12, PALETTE.green, 'center', 700);
}

function drawShip(ctx, ship, cam, t) {
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  for (const p of ship.trail) {
    ctx.fillStyle = `rgba(255, 180, 84, ${Math.max(0, p.life)})`;
    ctx.beginPath();
    ctx.arc(p.x - cam.x, p.y - cam.y, 3.5 * p.life + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.moveTo(-12, -6);
    ctx.lineTo(-26 - Math.random() * 10, 0);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
  }
  if (ship.invuln > 0 && Math.sin(t * 20) > 0) {
    ctx.strokeStyle = 'rgba(110,231,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Kestrel skiff: a dart hull with a cyan cockpit.
  ctx.fillStyle = '#dfe9f5';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1b3a5e';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-4, -6);
  ctx.lineTo(-4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAsteroid(ctx, a, cam) {
  const x = a.x - cam.x;
  const y = a.y - cam.y;
  if (x < -60 || x > VIEW.W + 60 || y < -60 || y > VIEW.H + 60) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a.rot);
  ctx.fillStyle = '#8a7a68';
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const ang = (i / 8) * Math.PI * 2;
    const r = a.r * a.verts[i];
    if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
    else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.arc(-a.r * 0.25, -a.r * 0.2, a.r * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawWorld(ctx, game, t) {
  const cam = camera(game);
  const { world, ship, exp } = game;
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  // Nebulae (far layer, slow parallax).
  for (const n of world.nebulae) {
    const x = n.x - cam.x * 0.25;
    const y = n.y - cam.y * 0.25;
    const g = ctx.createRadialGradient(x, y, 0, x, y, n.r);
    g.addColorStop(0, n.color + '55');
    g.addColorStop(1, n.color + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Ember, the sector star, far corner of the map.
  const sx = 3350 - cam.x * 0.4;
  const sy = 280 - cam.y * 0.4;
  const sun = ctx.createRadialGradient(sx, sy, 0, sx, sy, 260);
  sun.addColorStop(0, 'rgba(255, 190, 90, 0.9)');
  sun.addColorStop(0.25, 'rgba(255, 140, 60, 0.35)');
  sun.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(sx, sy, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(sx, sy, 46, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'EMBER — SECTOR STAR', sx, sy + 66, 12, PALETTE.dim, 'center');
  // Stars, twinkling.
  for (const s of world.stars) {
    const par = [0.3, 0.6, 1][s.layer];
    const x = (s.x - cam.x * par) % VIEW.W;
    const y = (s.y - cam.y * par) % VIEW.H;
    const px = x < 0 ? x + VIEW.W : x;
    const py = y < 0 ? y + VIEW.H : y;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.4 * Math.abs(Math.sin(t * 0.8 + s.tw))})`;
    ctx.beginPath();
    ctx.arc(px, py, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Waypoint line from the ship.
  if (game.waypoint) {
    ctx.strokeStyle = 'rgba(110,231,255,0.7)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ship.x - cam.x, ship.y - cam.y);
    ctx.lineTo(game.waypoint.x - cam.x, game.waypoint.y - cam.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.cyan;
    ctx.beginPath();
    ctx.arc(game.waypoint.x - cam.x, game.waypoint.y - cam.y, 6, 0, Math.PI * 2);
    ctx.fill();
    const d = Math.round(dist(ship.x, ship.y, game.waypoint.x, game.waypoint.y));
    text(ctx, `NAV ${d}m`, game.waypoint.x - cam.x + 12, game.waypoint.y - cam.y - 10, 12, PALETTE.cyan, 'left', 700);
  }
  // Scan pulse.
  if (exp.scanPulse > 0) {
    const r = exp.scanPulse * 900;
    ctx.strokeStyle = `rgba(110,231,255,${Math.max(0, 0.8 - exp.scanPulse)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ship.x - cam.x, ship.y - cam.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(110,231,255,0.25)';
    ctx.beginPath();
    ctx.arc(ship.x - cam.x, ship.y - cam.y, scanRange(exp), 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const s of world.sites) drawSite(ctx, s, cam, t);
  for (const a of world.asteroids) drawAsteroid(ctx, a, cam);
  // Target ring on the selected site.
  if (game.target) {
    const s = game.target;
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(s.x - cam.x, s.y - cam.y, s.r + 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  drawShip(ctx, ship, cam, t);
  // Harvest channel ring around the ship.
  if (exp.collecting) {
    const frac = exp.collecting.t / 2.5;
    ctx.strokeStyle = PALETTE.green;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ship.x - cam.x, ship.y - cam.y, 34, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
    text(ctx, 'HARVESTING…', ship.x - cam.x, ship.y - cam.y - 48, 13, PALETTE.green, 'center', 700);
  }
  // Solar flare tint.
  if (world.flareState === 'flare') {
    ctx.fillStyle = 'rgba(255, 120, 40, 0.10)';
    ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  }
}

function drawTopBar(ctx, game) {
  const { ship, exp, world } = game;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, VIEW.W, 54);
  ctx.fillStyle = PALETTE.panelEdge;
  ctx.fillRect(0, 54, VIEW.W, 1);
  text(ctx, 'EMBER REACH', 16, 20, 18, PALETTE.amber, 'left', 800);
  text(ctx, 'survey skiff KESTREL', 16, 40, 11, PALETTE.dim, 'left');
  text(ctx, 'FUEL', 190, 20, 11, PALETTE.dim, 'left', 700);
  bar(ctx, 190, 28, 150, 12, ship.fuel / ship.fuelMax, ship.fuel < 25 ? PALETTE.red : PALETTE.amber);
  text(ctx, `${Math.round(ship.fuel)} / ${ship.fuelMax}`, 348, 34, 12, PALETTE.text, 'left', 700);
  text(ctx, 'HULL', 430, 20, 11, PALETTE.dim, 'left', 700);
  bar(ctx, 430, 28, 120, 12, ship.hull / ship.hullMax, ship.hull < 30 ? PALETTE.red : PALETTE.green);
  text(ctx, `${Math.round(ship.hull)}%`, 558, 34, 12, PALETTE.text, 'left', 700);
  text(ctx, `◆ SALVAGE ${exp.salvage}`, 640, 28, 15, PALETTE.amber, 'left', 700);
  text(ctx, `✦ CRYSTALS ${exp.crystals}`, 800, 28, 15, PALETTE.violet, 'left', 700);
  text(ctx, `${exp.credits} cr`, 950, 28, 15, PALETTE.text, 'left', 700);
  text(ctx, `⏱ ${fmtClock(exp.timeLeft)}`, 1040, 28, 15, exp.timeLeft < 120 ? PALETTE.red : PALETTE.text, 'left', 700);
  text(ctx, `CHARTED ${scannedCount(world)}/7   •   HARVESTED ${collectedCount(world)}/7`, VIEW.W - 16, 44, 11, PALETTE.cyan, 'right', 700);
}

function drawLog(ctx, game) {
  const { exp } = game;
  const x = VIEW.W - 316;
  const y = 64;
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, 300, 218, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  text(ctx, '— DISCOVERY LOG —', x + 14, y + 18, 13, PALETTE.cyan, 'left', 800);
  if (exp.log.length === 0) {
    text(ctx, 'No discoveries yet.', x + 14, y + 48, 13, PALETTE.dim, 'left');
    text(ctx, 'Fly to a site, press E to scan,', x + 14, y + 70, 13, PALETTE.dim, 'left');
    text(ctx, 'then SPACE to harvest it.', x + 14, y + 92, 13, PALETTE.dim, 'left');
  }
  exp.log.slice(0, 5).forEach((entry, i) => {
    const ey = y + 48 + i * 34;
    text(ctx, `[${entry.t}]`, x + 14, ey, 12, PALETTE.dim, 'left', 700);
    // Wrap into short lines that fit the panel; show at most two.
    const words = entry.text.split(' ');
    const lines = [''];
    for (const w of words) {
      if ((lines[lines.length - 1] + ' ' + w).trim().length <= 30) {
        lines[lines.length - 1] = (lines[lines.length - 1] + ' ' + w).trim();
      } else if (lines.length < 2) {
        lines.push(w);
      }
    }
    text(ctx, lines[0], x + 62, ey, 12, PALETTE.text, 'left');
    if (lines[1]) text(ctx, lines[1], x + 62, ey + 13, 12, PALETTE.text, 'left');
  });
}

function drawMinimap(ctx, game) {
  const { world, ship } = game;
  const x = 16;
  const y = VIEW.H - 158;
  const w = 200;
  const h = 140;
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  text(ctx, 'SECTOR MAP', x + 10, y + 14, 11, PALETTE.dim, 'left', 700);
  const sx = (wx) => x + 8 + (wx / WORLD.W) * (w - 16);
  const sy = (wy) => y + 24 + (wy / WORLD.H) * (h - 34);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(sx(camera(game).x), sy(camera(game).y), (VIEW.W / WORLD.W) * (w - 16), (VIEW.H / WORLD.H) * (h - 34));
  for (const s of world.sites) {
    ctx.fillStyle = s.collected ? PALETTE.green : s.scanned ? PALETTE.cyan : s.color;
    ctx.beginPath();
    ctx.arc(sx(s.x), sy(s.y), s.id === 'harborlight' ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(sx(ship.x), sy(ship.y) - 5);
  ctx.lineTo(sx(ship.x) - 4, sy(ship.y) + 4);
  ctx.lineTo(sx(ship.x) + 4, sy(ship.y) + 4);
  ctx.closePath();
  ctx.fill();
}

function drawBottomBar(ctx, game) {
  const { ship, world, exp } = game;
  const { site, gap } = nearestSite(ship, world);
  const docked = dockedAtStation(ship, world);
  let hint = 'WASD / arrows: fly   •   Click: set nav beacon   •   E: scan   •   SPACE: harvest';
  if (site && site.id !== 'harborlight') {
    const d = Math.round(gap);
    hint = `${site.scanned ? site.name : '??? UNCHARTED'} — ${d}m away — ${site.scanned ? (site.collected ? 'harvested ✓' : `in orbit range: SPACE to harvest ${site.resource === 'salvage' ? '◆ salvage' : '✦ crystals'}`) : 'press E to scan when close'}`;
  }
  if (docked) hint = 'DOCKED AT HARBORLIGHT — R: refuel + repair + sell salvage   •   U: upgrades';
  text(ctx, hint, VIEW.W / 2, 648, 13, PALETTE.text, 'center');
  for (const key of Object.keys(BUTTONS)) {
    const b = BUTTONS[key];
    const enabled = key === 'scan' ? exp.scanCooldown <= 0 : key === 'harvest' ? !!site && site.scanned && !site.collected && inOrbitRange(ship, site) : docked;
    ctx.fillStyle = enabled ? 'rgba(110,231,255,0.18)' : 'rgba(255,255,255,0.06)';
    rr(ctx, b.x, b.y, b.w, b.h, 6);
    ctx.fill();
    ctx.strokeStyle = enabled ? PALETTE.cyan : PALETTE.panelEdge;
    ctx.stroke();
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, 12, enabled ? PALETTE.cyan : PALETTE.dim, 'center', 700);
  }
  // (Upgrades are bought with U while docked; see main.js.)
}

function drawBanners(ctx, game) {
  const { world, exp } = game;
  if (world.flareState === 'warn') {
    ctx.fillStyle = 'rgba(255, 120, 40, 0.9)';
    rr(ctx, VIEW.W / 2 - 220, 64, 440, 34, 6);
    ctx.fill();
    text(ctx, `⚠ SOLAR FLARE IN ${Math.ceil(world.flareClock)}s — thrust halved, scan off`, VIEW.W / 2, 82, 14, '#1a0d02', 'center', 800);
  } else if (world.flareState === 'flare') {
    ctx.fillStyle = 'rgba(255, 80, 40, 0.9)';
    rr(ctx, VIEW.W / 2 - 190, 64, 380, 34, 6);
    ctx.fill();
    text(ctx, '⚠ SOLAR FLARE — thrust halved, fuel burns 2x', VIEW.W / 2, 82, 14, '#fff', 'center', 800);
  }
  if (exp.toast && exp.toast.t > 0) {
    const a = Math.min(1, exp.toast.t);
    ctx.fillStyle = `rgba(8, 14, 28, ${0.85 * a})`;
    rr(ctx, VIEW.W / 2 - 320, 210, 640, 84, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.amber;
    ctx.stroke();
    text(ctx, exp.toast.text, VIEW.W / 2, 238, 22, PALETTE.amber, 'center', 800);
    text(ctx, exp.toast.sub, VIEW.W / 2, 268, 13, PALETTE.text, 'center');
  }
  if (game.ship.fuel <= 0) {
    text(ctx, 'OUT OF FUEL — drift to Harborlight or wait for rescue (costs 30cr)', VIEW.W / 2, 120, 14, PALETTE.red, 'center', 800);
  }
}

function overlayPanel(ctx, title, titleColor, lines, foot) {
  ctx.fillStyle = 'rgba(4, 7, 14, 0.72)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, 290, 110, 700, 500, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, title, VIEW.W / 2, 160, 34, titleColor, 'center', 800);
  let y = 210;
  for (const line of lines) {
    text(ctx, line, VIEW.W / 2, y, 16, PALETTE.text, 'center');
    y += 30;
  }
  if (foot) text(ctx, foot, VIEW.W / 2, 560, 15, PALETTE.amber, 'center', 700);
}

export function drawHUD(ctx, game, t) {
  if (game.phase === 'title') {
    drawTitle(ctx, game);
    return;
  }
  drawTopBar(ctx, game);
  drawLog(ctx, game);
  drawMinimap(ctx, game);
  drawBottomBar(ctx, game);
  drawBanners(ctx, game);
  if (game.phase === 'paused') {
    overlayPanel(ctx, 'PAUSED', PALETTE.cyan, ['The Kestrel holds position.', 'P: resume   •   M: mute sound'], 'Press P to keep flying');
  }
  if (game.phase === 'complete') {
    const s = game.finalStats;
    overlayPanel(ctx, 'EXPEDITION COMPLETE', PALETTE.green, [
      'All seven sites charted and harvested.',
      `◆ Salvage banked: ${s.salvage}     ✦ Crystals: ${s.crystals}`,
      `Credits earned: ${s.credits}cr     Time to spare: ${fmtClock(s.timeLeft)}`,
      `Solar flares weathered: ${s.flares}`,
      'The Ember Reach is charted. Harborlight throws a party.',
    ], 'Press ENTER to fly again');
  }
  if (game.phase === 'debrief') {
    const s = game.finalStats;
    overlayPanel(ctx, 'EXPEDITION DEBRIEF', PALETTE.amber, [
      'The 12:00 clock ran out before the chart was finished.',
      `Charted ${s.scanned}/7 sites   •   Harvested ${s.collected}/7 sites`,
      `◆ Salvage: ${s.salvage}     ✦ Crystals: ${s.crystals}     Credits: ${s.credits}cr`,
      'Fuel discipline wins expeditions: coast more, burn less.',
    ], 'Press ENTER to try again');
  }
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(4, 7, 14, 0.55)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  text(ctx, 'EMBER REACH', VIEW.W / 2, 150, 64, PALETTE.amber, 'center', 800);
  text(ctx, 'Chart the sector. Harvest what you find. Mind your fuel.', VIEW.W / 2, 200, 18, PALETTE.text, 'center');
  const lines = [
    'WASD / ARROWS — thrust & steer      •      CLICK — set a nav beacon / target a site',
    'E — scan a site when close      •      SPACE — harvest in orbit      •      R — dock at Harborlight',
    'Fuel burns when you thrust. Coasting is free. Solar flares halve your thrust.',
    'Chart all 7 sites and harvest each one before the 12:00 clock runs out.',
  ];
  let y = 260;
  for (const line of lines) {
    text(ctx, line, VIEW.W / 2, y, 15, PALETTE.dim, 'center');
    y += 28;
  }
  text(ctx, 'THE CHART LIST — 7 SITES', VIEW.W / 2, 400, 14, PALETTE.cyan, 'center', 800);
  const names = game.world.sites.filter((s) => s.id !== 'harborlight').map((s) => `${s.name} — ${s.resource === 'salvage' ? '◆ salvage' : '✦ crystals'}`);
  y = 428;
  for (let i = 0; i < names.length; i += 1) {
    text(ctx, names[i], i % 2 === 0 ? VIEW.W / 2 - 260 : VIEW.W / 2 + 260, y, 14, PALETTE.text, 'center');
    if (i % 2 === 1) y += 26;
  }
  text(ctx, '— CLICK OR PRESS ENTER TO LAUNCH —', VIEW.W / 2, 600, 18, PALETTE.amber, 'center', 800);
}
