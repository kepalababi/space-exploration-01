// Ember Reach — shared constants: the sector, its sites, tuning.
// One clear job: every number and name the game tunes lives here.

export const VIEW = { W: 1280, H: 720 };
export const WORLD = { W: 3600, H: 2600 };
export const MISSION_SECONDS = 720; // 12:00 expedition clock
export const WIN_SALVAGE = 120;

export const SHIP = {
  ACCEL: 260,
  TURN: 3.4,
  DRAG: 0.45,
  MAX_SPEED: 360,
  FUEL_MAX: 100,
  FUEL_BURN_THRUST: 5.5, // per second while thrusting
  FUEL_BURN_SCAN: 2,
  HULL_MAX: 100,
  COLLECT_SECONDS: 2.5,
};

export const SCAN = { RANGE: 280, RANGE_UPGRADED: 440, COOLDOWN: 1.2 };

// The Ember Reach: one orange dwarf star and eight places worth reaching.
// Harborlight is home; the other seven are the expedition's chart list.
export const SITES = [
  {
    id: 'harborlight', name: 'HARBORLIGHT', kind: 'station',
    x: 1800, y: 1300, r: 46, color: '#ffd27a',
    blurb: 'Home station. Dock to refuel, repair and sell salvage.',
    resource: null, yield: 0,
  },
  {
    id: 'vesska', name: 'VESSKA', kind: 'planet',
    x: 820, y: 620, r: 74, color: '#d96a4a',
    blurb: 'Rust-red desert world. Ferric salvage litters its canyons.',
    resource: 'salvage', yield: 18, credit: 26,
    find: 'ferric salvage from the canyons.',
  },
  {
    id: 'iolanthe', name: 'IOLANTHE', kind: 'moon',
    x: 2920, y: 560, r: 52, color: '#9fd8ff',
    blurb: 'Ice moon. Cryo crystals grow in its crevasses.',
    resource: 'crystals', yield: 9, credit: 34,
    find: 'cryo crystals, humming at -180C.',
  },
  {
    id: 'kethra', name: 'KETHRA-3', kind: 'giant',
    x: 3050, y: 1980, r: 110, color: '#e8b25a', ring: true,
    blurb: 'Ringed gas giant. Helium-3 skims off its cloud tops.',
    resource: 'salvage', yield: 22, credit: 30,
    find: 'helium-3 from the storm bands.',
  },
  {
    id: 'hollow', name: 'THE HOLLOW', kind: 'derelict',
    x: 640, y: 1960, r: 40, color: '#b48cff',
    blurb: 'A derelict ark ship, dark for a century. Relic cores inside.',
    resource: 'crystals', yield: 12, credit: 48,
    find: 'a relic core, crew log intact.',
  },
  {
    id: 'myrrh', name: 'MYRRH GARDENS', kind: 'planet',
    x: 1780, y: 420, r: 62, color: '#7be0a3',
    blurb: 'Bioluminescent reef world. Spore samples glow in the dark.',
    resource: 'salvage', yield: 16, credit: 24,
    find: 'spore samples, glowing green.',
  },
  {
    id: 'cinder', name: 'CINDER BELT', kind: 'belt',
    x: 2550, y: 1350, r: 90, color: '#c9a27a',
    blurb: 'Asteroid field. Rich ore, and rocks that bite back.',
    resource: 'salvage', yield: 20, credit: 28,
    find: 'nickel-iron ore from a rock.',
  },
  {
    id: 'beacon', name: 'PALE BEACON', kind: 'relay',
    x: 1150, y: 2350, r: 34, color: '#f2f6ff',
    blurb: 'An ancient relay, still broadcasting. Signal fragments.',
    resource: 'crystals', yield: 14, credit: 52,
    find: 'a signal fragment from deep time.',
  },
];

export const UPGRADES = [
  { id: 'tank', name: 'AUX TANK', cost: 60, desc: '+40 max fuel' },
  { id: 'scanner', name: 'LONG SCANNER', cost: 50, desc: 'Scan range 280 -> 440' },
  { id: 'plating', name: 'HULL PLATING', cost: 70, desc: '+40 max hull' },
];

export const FLARE = { EVERY: 75, WARN: 8, DURATION: 12 };

export const PALETTE = {
  bg: '#070b16',
  panel: 'rgba(8, 14, 28, 0.82)',
  panelEdge: '#2a3a55',
  amber: '#ffb454',
  cyan: '#6ee7ff',
  green: '#7be0a3',
  red: '#ff6b6b',
  violet: '#b48cff',
  text: '#e8eef7',
  dim: '#9fb0c8',
};

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function fmtClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
