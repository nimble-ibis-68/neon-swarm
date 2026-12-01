// The three enemy kinds. Each one is a plain object with a `kind`, a
// position, a velocity and a behaviour clock; `stepEnemy` moves it one step
// and may fire. Behaviour is readable at a glance: drifters fall straight,
// weavers sine across the screen, shooters stop and shoot.

import { ENEMY, GAME_HEIGHT, GAME_WIDTH } from './config.js';
import { pickWeighted, range } from './random.js';

/** Spawn one enemy of a random kind from the wave's mix, just above the screen. */
export function spawnEnemy(random, waveDef) {
  const kind = pickWeighted(random, waveDef.mix);
  const spec = ENEMY[kind];
  const enemy = {
    kind,
    x: range(random, 60, GAME_WIDTH - 60),
    y: -30,
    vx: 0,
    vy: spec.speed * waveDef.speedMul,
    radius: spec.radius,
    hp: spec.hp + waveDef.hpBonus,
    maxHp: spec.hp + waveDef.hpBonus,
    score: spec.score,
    color: spec.color,
    age: 0,
    phase: random() * Math.PI * 2, // sine phase for weavers
    fireTimer: range(random, 1.2, 2.4), // shooters only
    hoverY: range(random, 110, 300), // the height where a shooter stops
    state: 'entering',
  };
  return enemy;
}

/**
 * Move one enemy a step of `dt` seconds. Returns 'fire' when a shooter lets
 * a bullet go (the world then spawns it), otherwise null.
 */
export function stepEnemy(enemy, dt, waveDef) {
  enemy.age += dt;
  const spec = ENEMY[enemy.kind];
  if (enemy.kind === 'drifter') {
    enemy.y += enemy.vy * dt;
  } else if (enemy.kind === 'weaver') {
    enemy.y += enemy.vy * dt;
    enemy.x += Math.sin(enemy.age * 2.6 + enemy.phase) * 190 * dt;
    if (enemy.x < 40) enemy.x = 40;
    if (enemy.x > GAME_WIDTH - 40) enemy.x = GAME_WIDTH - 40;
  } else if (enemy.kind === 'shooter') {
    if (enemy.state === 'entering') {
      enemy.y += enemy.vy * dt;
      if (enemy.y >= enemy.hoverY) enemy.state = 'hovering';
    } else {
      // Hover in place, drifting slowly sideways, and shoot on a timer.
      enemy.x += Math.sin(enemy.age * 1.4 + enemy.phase) * 45 * dt;
      enemy.fireTimer -= dt;
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = range(Math.random, 1.6, 2.6);
        return 'fire';
      }
    }
  }
  return null;
}

/** True once the enemy has drifted off the bottom (drifters and weavers only). */
export function isOffScreen(enemy) {
  return enemy.y > GAME_HEIGHT + 60;
}

/** The three points of a drifter's triangle, the weaver's dart, the shooter's hex. */
export function enemyPathPoints(enemy) {
  const r = enemy.radius;
  if (enemy.kind === 'drifter') {
    return [
      [0, r],
      [-r * 0.9, -r * 0.7],
      [r * 0.9, -r * 0.7],
    ];
  }
  if (enemy.kind === 'weaver') {
    return [
      [0, -r],
      [r * 0.8, 0],
      [0, r],
      [-r * 0.8, 0],
    ];
  }
  // shooter: a hexagon
  const points = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
    points.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }
  return points;
}
