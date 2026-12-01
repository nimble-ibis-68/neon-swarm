// The world: one plain state object and the step that advances it. This is
// where the game happens — the ship, the enemies, the bullets, the pickups,
// the particles, the score and the combo. Rendering lives in render.js and
// only reads this state, never changes it.

import {
  ENEMY,
  FX,
  GAME_HEIGHT,
  GAME_WIDTH,
  PLAYER,
  POWERUP,
  SCORING,
  STORAGE_BEST_KEY,
  WAVES,
} from './config.js';
import { makeRandom, range } from './random.js';
import { isOffScreen, spawnEnemy, stepEnemy } from './enemies.js';
import { isPowerupGone, spawnPowerup, stepPowerup } from './powerups.js';
import { clearEdgeTriggers, moveVector, wasPressed } from './input.js';
import { ensureAudio, playExplosion, playPickup, playPlayerHit, playShoot, playWaveClear, toggleMute } from './audio.js';

/** A fresh world. `seed` fixes the random stream; omit it for live play. */
export function createWorld(seed) {
  const random = makeRandom(seed ?? (Date.now() % 2147483647));
  return {
    screen: 'title', // title | playing | paused | gameover
    random,
    time: 0,
    ship: {
      x: PLAYER.startX,
      y: PLAYER.startY,
      radius: PLAYER.radius,
      lives: PLAYER.lives,
      invulnerableUntil: 0,
      shield: false,
      spreadUntil: 0,
      rapidUntil: 0,
      fireTimer: 0,
      autoFire: true,
      alive: true,
    },
    enemies: [],
    playerBullets: [],
    enemyBullets: [],
    powerups: [],
    particles: [],
    stars: makeStars(random),
    wave: 1,
    waveSpawned: 0,
    waveTimer: 0,
    waveActive: false,
    score: 0,
    best: readBest(),
    combo: 0,
    comboTimer: 0,
    kills: 0,
    shakeUntil: 0,
    flashUntil: 0,
    message: '', // a short banner, e.g. "WAVE 2" or "SHIELD!"
    messageUntil: 0,
    muted: false,
  };
}

/** Three layers of stars at different depths for the parallax background. */
export function makeStars(random) {
  const stars = [];
  for (let i = 0; i < 110; i++) {
    stars.push({
      x: random() * GAME_WIDTH,
      y: random() * GAME_HEIGHT,
      depth: 0.25 + random() * 0.75,
      size: 0.6 + random() * 1.8,
      twinkle: random() * Math.PI * 2,
    });
  }
  return stars;
}

function readBest() {
  try {
    return Number(window.localStorage.getItem(STORAGE_BEST_KEY) ?? 0) || 0;
  } catch {
    return 0;
  }
}

function saveBest(world) {
  try {
    window.localStorage.setItem(STORAGE_BEST_KEY, String(world.best));
  } catch {
    // Storage may be unavailable (private mode); the best score just won't persist.
  }
}

function waveDef(wave) {
  return WAVES[Math.min(wave - 1, WAVES.length - 1)];
}

function showMessage(world, text, seconds = 1.6) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

function startWave(world) {
  world.waveActive = true;
  world.waveSpawned = 0;
  world.waveTimer = 0.6;
  showMessage(world, `WAVE ${world.wave}`);
}

function clearWave(world) {
  world.waveActive = false;
  const bonus = SCORING.waveClearBonus * world.wave;
  world.score += bonus;
  showMessage(world, `WAVE ${world.wave} CLEAR  +${bonus}`, 2.0);
  return bonus;
}

function gameOver(world) {
  world.screen = 'gameover';
  world.ship.alive = false;
  if (world.score > world.best) {
    world.best = world.score;
    saveBest(world);
  }
  showMessage(world, '', 0);
}

function firePlayerBullets(world) {
  const ship = world.ship;
  const interval = world.time < ship.rapidUntil ? PLAYER.rapidFireInterval : PLAYER.fireInterval;
  ship.fireTimer -= interval;
  const angles = world.time < ship.spreadUntil ? [-0.16, 0, 0.16] : [0];
  for (const angle of angles) {
    world.playerBullets.push({
      x: ship.x + Math.sin(angle) * 10,
      y: ship.y - 22,
      vx: Math.sin(angle) * PLAYER.bulletSpeed,
      vy: -Math.cos(angle) * PLAYER.bulletSpeed,
      radius: PLAYER.bulletRadius,
    });
  }
  return interval;
}

function explode(world, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const angle = world.random() * Math.PI * 2;
    const speed = range(world.random, 60, 320);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: range(world.random, 0.3, 0.7),
      maxLife: 0.7,
      size: range(world.random, 2, 5),
      color,
    });
  }
}

function awardKill(world, enemy) {
  const distance = Math.hypot(enemy.x - world.ship.x, enemy.y - world.ship.y);
  const close = distance < SCORING.closeKillDistance;
  world.combo = Math.min(world.combo + 1, SCORING.maxCombo);
  world.comboTimer = SCORING.comboWindowSeconds;
  let points = enemy.score * world.combo;
  if (close) points *= SCORING.closeKillBonus;
  world.score += points;
  world.kills += 1;
  explode(world, enemy.x, enemy.y, enemy.color, FX.particlesPerKill);
  world.flashUntil = world.time + FX.flashSeconds;
  if (world.random() < POWERUP.dropChance) {
    world.powerups.push(spawnPowerup(world.random, enemy.x, enemy.y));
  }
  return points;
}

function hitShip(world) {
  const ship = world.ship;
  if (world.time < ship.invulnerableUntil) return;
  if (ship.shield) {
    ship.shield = false;
    ship.invulnerableUntil = world.time + 1.0;
    showMessage(world, 'SHIELD DOWN', 1.2);
    explode(world, ship.x, ship.y, '#39ff6a', 14);
    return;
  }
  ship.lives -= 1;
  world.combo = 0;
  world.comboTimer = 0;
  world.shakeUntil = world.time + FX.shakeSeconds;
  explode(world, ship.x, ship.y, '#00f0ff', 26);
  if (ship.lives <= 0) {
    gameOver(world);
  } else {
    ship.invulnerableUntil = world.time + PLAYER.invulnerableSeconds;
    showMessage(world, 'HIT!', 1.0);
  }
}

function applyPowerup(world, powerup) {
  const ship = world.ship;
  if (powerup.kind === 'spread') {
    ship.spreadUntil = world.time + POWERUP.spreadSeconds;
    showMessage(world, 'SPREAD SHOT!', 1.4);
  } else if (powerup.kind === 'shield') {
    ship.shield = true;
    showMessage(world, 'SHIELD UP!', 1.4);
  } else if (powerup.kind === 'rapid') {
    ship.rapidUntil = world.time + POWERUP.rapidSeconds;
    showMessage(world, 'RAPID FIRE!', 1.4);
  }
}

/** Advance the world one fixed step of `dt` seconds, reading `input` and `audio`. */
export function stepWorld(world, input, audio, dt) {
  world.time += dt;

  // The starfield always drifts, whatever the screen.
  for (const star of world.stars) {
    star.y += star.depth * 26 * dt;
    if (star.y > GAME_HEIGHT) {
      star.y = -2;
      star.x = world.random() * GAME_WIDTH;
    }
  }

  // Mute works on every screen.
  if (wasPressed(input, 'mute')) {
    world.muted = toggleMute(audio);
  }

  if (world.screen === 'title') {
    if (wasPressed(input, 'fire') || wasPressed(input, 'confirm') || input.clicked) {
      ensureAudio(audio);
      world.screen = 'playing';
      world.wave = 1;
      startWave(world);
    }
    clearEdgeTriggers(input);
    return;
  }

  if (world.screen === 'gameover') {
    if (wasPressed(input, 'fire') || wasPressed(input, 'confirm') || input.clicked) {
      ensureAudio(audio);
      const fresh = createWorld();
      fresh.best = world.best;
      Object.assign(world, fresh);
      world.screen = 'playing';
      startWave(world);
    }
    clearEdgeTriggers(input);
    return;
  }

  if (world.screen === 'paused') {
    if (wasPressed(input, 'pause') || wasPressed(input, 'fire') || input.clicked) {
      world.screen = 'playing';
    }
    clearEdgeTriggers(input);
    return;
  }

  // ---- playing ----
  if (wasPressed(input, 'pause')) {
    world.screen = 'paused';
    clearEdgeTriggers(input);
    return;
  }

  const ship = world.ship;

  // Steering: the mouse steers whenever it moved last; the keys steer once
  // a move key is pressed. Whichever the player touched last wins.
  const move = moveVector(input);
  if (input.pointerActive && input.pointerX !== null) {
    const dx = input.pointerX - ship.x;
    const dy = input.pointerY - ship.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 4) {
      const pull = Math.min(distance, PLAYER.speed * dt * 1.6);
      ship.x += (dx / distance) * pull;
      ship.y += (dy / distance) * pull;
    }
  } else {
    ship.x += move.x * PLAYER.speed * dt;
    ship.y += move.y * PLAYER.speed * dt;
  }
  ship.x = Math.max(24, Math.min(GAME_WIDTH - 24, ship.x));
  ship.y = Math.max(60, Math.min(GAME_HEIGHT - 24, ship.y));

  // Firing: hold Space or the mouse, or leave auto-fire on (Space toggles it).
  if (wasPressed(input, 'fire')) {
    ship.autoFire = !ship.autoFire;
  }
  const firing = ship.autoFire || input.keys.has('fire') || input.pointerDown;
  ship.fireTimer -= dt;
  if (firing && ship.fireTimer <= 0) {
    ship.fireTimer = firePlayerBullets(world);
    playShoot(audio);
  }

  // Wave spawning.
  const def = waveDef(world.wave);
  if (world.waveActive) {
    world.waveTimer -= dt;
    if (world.waveSpawned < def.count && world.waveTimer <= 0) {
      world.enemies.push(spawnEnemy(world.random, def));
      world.waveSpawned += 1;
      world.waveTimer = def.spawnGap * range(world.random, 0.8, 1.25);
    }
    if (world.waveSpawned >= def.count && world.enemies.length === 0) {
      playWaveClear(audio);
      clearWave(world);
      world.wave += 1;
      startWave(world);
    }
  }

  // Enemies move; shooters fire aimed shots at the ship.
  for (const enemy of world.enemies) {
    const fired = stepEnemy(enemy, dt, def);
    if (fired === 'fire') {
      const dx = ship.x - enemy.x;
      const dy = ship.y - enemy.y;
      const distance = Math.hypot(dx, dy) || 1;
      world.enemyBullets.push({
        x: enemy.x,
        y: enemy.y + enemy.radius,
        vx: (dx / distance) * ENEMY.bulletSpeed,
        vy: (dy / distance) * ENEMY.bulletSpeed,
        radius: ENEMY.bulletRadius,
      });
    }
  }
  world.enemies = world.enemies.filter((enemy) => !isOffScreen(enemy));

  // Bullets fly.
  for (const bullet of world.playerBullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
  }
  world.playerBullets = world.playerBullets.filter((b) => b.y > -20 && b.x > -20 && b.x < GAME_WIDTH + 20);
  for (const bullet of world.enemyBullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
  }
  world.enemyBullets = world.enemyBullets.filter((b) => b.y < GAME_HEIGHT + 20 && b.x > -20 && b.x < GAME_WIDTH + 20);

  // Player bullets vs enemies.
  for (const bullet of world.playerBullets) {
    for (const enemy of world.enemies) {
      if (enemy.hp <= 0) continue;
      const dx = bullet.x - enemy.x;
      const dy = bullet.y - enemy.y;
      if (dx * dx + dy * dy < (bullet.radius + enemy.radius) * (bullet.radius + enemy.radius)) {
        bullet.y = -9999; // mark the bullet spent
        enemy.hp -= 1;
        if (enemy.hp <= 0) {
          awardKill(world, enemy);
          playExplosion(audio);
        }
        break;
      }
    }
  }
  world.playerBullets = world.playerBullets.filter((b) => b.y > -100);
  world.enemies = world.enemies.filter((enemy) => enemy.hp > 0);

  // Combo decay.
  if (world.combo > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }

  // Enemies and enemy bullets vs the ship.
  if (world.ship.alive) {
    for (const enemy of world.enemies) {
      const dx = enemy.x - ship.x;
      const dy = enemy.y - ship.y;
      if (dx * dx + dy * dy < (enemy.radius + ship.radius - 6) * (enemy.radius + ship.radius - 6)) {
        enemy.hp = 0;
        awardKill(world, enemy);
        playExplosion(audio);
        hitShip(world);
        playPlayerHit(audio);
      }
    }
    world.enemies = world.enemies.filter((enemy) => enemy.hp > 0);
    for (const bullet of world.enemyBullets) {
      const dx = bullet.x - ship.x;
      const dy = bullet.y - ship.y;
      if (dx * dx + dy * dy < (bullet.radius + ship.radius - 4) * (bullet.radius + ship.radius - 4)) {
        bullet.y = GAME_HEIGHT + 9999;
        hitShip(world);
        playPlayerHit(audio);
      }
    }
    world.enemyBullets = world.enemyBullets.filter((b) => b.y < GAME_HEIGHT + 100);
    if (world.screen !== 'playing') {
      clearEdgeTriggers(input);
      return; // the ship died this step: the game-over screen takes over
    }
  }

  // Power-ups fall, magnetise, and get collected.
  for (const powerup of world.powerups) stepPowerup(powerup, dt, ship);
  world.powerups = world.powerups.filter((p) => !isPowerupGone(p));
  for (const powerup of world.powerups) {
    const dx = powerup.x - ship.x;
    const dy = powerup.y - ship.y;
    if (dx * dx + dy * dy < (powerup.radius + ship.radius + 6) * (powerup.radius + ship.radius + 6)) {
      powerup.y = GAME_HEIGHT + 9999;
      applyPowerup(world, powerup);
      playPickup(audio);
    }
  }
  world.powerups = world.powerups.filter((p) => p.y < GAME_HEIGHT + 100);

  // Particles fade.
  for (const particle of world.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.98;
    particle.vy *= 0.98;
    particle.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);

  clearEdgeTriggers(input);
}
