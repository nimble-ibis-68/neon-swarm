// NEON SWARM — every number that tunes the game lives here, so a balance
// change is one edit and the rest of the code never hard-codes a value.
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;

export const PLAYER = {
  radius: 16,
  speed: 460, // pixels per second while a move key is held
  fireInterval: 0.16, // seconds between shots at base fire rate
  rapidFireInterval: 0.085, // seconds between shots with the rapid power-up
  bulletSpeed: 720,
  bulletRadius: 5,
  lives: 3,
  invulnerableSeconds: 2.0, // flashing grace period after a hit
  startX: GAME_WIDTH / 2,
  startY: GAME_HEIGHT - 96,
};

export const ENEMY = {
  drifter: { radius: 18, hp: 1, speed: 95, score: 100, color: '#ff2fb3' },
  weaver: { radius: 17, hp: 2, speed: 130, score: 150, color: '#ffb400' },
  shooter: { radius: 20, hp: 3, speed: 70, score: 250, color: '#b14bff' },
  bulletSpeed: 240,
  bulletRadius: 6,
  contactDamage: 1,
};

// One entry per wave: how many enemies, how fast they arrive, and the mix.
// Later waves add shooters first, then weavers, and everything gets tougher.
export const WAVES = [
  { count: 8, spawnGap: 1.15, mix: { drifter: 1.0, weaver: 0.0, shooter: 0.0 }, speedMul: 1.0, hpBonus: 0 },
  { count: 12, spawnGap: 1.0, mix: { drifter: 0.7, weaver: 0.3, shooter: 0.0 }, speedMul: 1.05, hpBonus: 0 },
  { count: 16, spawnGap: 0.9, mix: { drifter: 0.55, weaver: 0.3, shooter: 0.15 }, speedMul: 1.1, hpBonus: 0 },
  { count: 20, spawnGap: 0.8, mix: { drifter: 0.45, weaver: 0.35, shooter: 0.2 }, speedMul: 1.18, hpBonus: 0 },
  { count: 26, spawnGap: 0.7, mix: { drifter: 0.4, weaver: 0.35, shooter: 0.25 }, speedMul: 1.25, hpBonus: 1 },
  { count: 32, spawnGap: 0.62, mix: { drifter: 0.35, weaver: 0.4, shooter: 0.25 }, speedMul: 1.32, hpBonus: 1 },
  { count: 38, spawnGap: 0.55, mix: { drifter: 0.3, weaver: 0.4, shooter: 0.3 }, speedMul: 1.4, hpBonus: 1 },
  { count: 46, spawnGap: 0.5, mix: { drifter: 0.3, weaver: 0.4, shooter: 0.3 }, speedMul: 1.48, hpBonus: 2 },
];

export const SCORING = {
  comboWindowSeconds: 2.5, // a kill inside this window after the last one keeps the chain
  maxCombo: 8, // the multiplier caps at x8
  closeKillDistance: 150, // a kill closer than this to the ship pays double
  closeKillBonus: 2,
  waveClearBonus: 500, // flat bonus when a wave is cleared, times the wave number
};

export const POWERUP = {
  dropChance: 0.14, // chance an enemy drops one when destroyed
  fallSpeed: 110,
  radius: 14,
  magnetRadius: 130, // inside this range a power-up drifts toward the ship
  spreadSeconds: 12, // three-way fire lasts this long
  rapidSeconds: 10, // rapid fire lasts this long
  types: ['spread', 'shield', 'rapid'],
};

export const FX = {
  shakeSeconds: 0.35, // screen shake after the ship is hit
  shakePixels: 10,
  flashSeconds: 0.12, // white flash on a kill
  particlesPerKill: 18,
};

export const STORAGE_BEST_KEY = 'neon-swarm-best';
