// Screenshot staging: when the page loads with `?shot=start|play|wave|end`,
// the game does not run its loop. Instead it builds a fixed scene for that
// shot, draws it twice (so glows and particles settle), and sets
// `window.__shotReady = true` for the screenshot tool. `?seed=N` fixes the
// random stream, so the same shot always renders the same frame.

import { GAME_HEIGHT, GAME_WIDTH } from './config.js';
import { makeRandom, range } from './random.js';
import { createWorld, stepWorld } from './world.js';
import { spawnEnemy } from './enemies.js';
import { spawnPowerup } from './powerups.js';
import { renderWorld } from './render.js';

/**
 * Stage one screenshot scene and draw it. Returns the world, so a test can
 * inspect it. `input` and `audio` are the live ones; staging never sounds.
 */
export function stageShot(ctx, kind, seed, input, audio) {
  const random = makeRandom(seed);
  const world = createWorld(seed);
  world.random = random;

  if (kind === 'start') {
    stageTitle(ctx, world, random);
  } else if (kind === 'play') {
    stagePlay(ctx, world, random, 2);
  } else if (kind === 'wave') {
    stagePlay(ctx, world, random, 5);
  } else if (kind === 'end') {
    stageEnd(ctx, world, random);
  } else {
    stageTitle(ctx, world, random);
  }

  // Draw twice: the first pass warms up gradients and shadows, the second is
  // the frame the screenshot takes.
  renderWorld(ctx, world);
  renderWorld(ctx, world);
  window.__shotReady = true;
  return world;
}

/** The title screen: the ship hovering over a drifting enemy field. */
function stageTitle(ctx, world, random) {
  world.screen = 'title';
  world.best = 12500;
  // Keep the staged enemies out of the text band (y 460–540) and the ship
  // below the BEST line, so nothing overlaps the title copy.
  const slots = [380, 410, 440, 580, 610, 640, 400];
  for (let i = 0; i < 7; i++) {
    const enemy = spawnEnemy(random, { count: 7, spawnGap: 1, mix: { drifter: 0.5, weaver: 0.3, shooter: 0.2 }, speedMul: 1, hpBonus: 0 });
    enemy.y = slots[i];
    world.enemies.push(enemy);
  }
  world.ship.x = GAME_WIDTH / 2;
  world.ship.y = GAME_HEIGHT - 80;
}

/**
 * Mid-action: wave `wave` in progress, the ship firing, bullets in the air,
 * a power-up on screen and a combo running, so the HUD shows everything.
 */
function stagePlay(ctx, world, random, wave) {
  world.screen = 'playing';
  world.wave = wave;
  world.waveActive = true;
  world.score = wave === 2 ? 18400 : 87250;
  world.best = 96400; // a previous best run, higher than the staged score
  world.combo = wave === 2 ? 4 : 8;
  world.comboTimer = 2.5;
  world.ship.x = GAME_WIDTH / 2 - 40;
  world.ship.y = GAME_HEIGHT - 120;

  const def = { count: 20, spawnGap: 0.7, mix: { drifter: 0.4, weaver: 0.35, shooter: 0.25 }, speedMul: 1.2, hpBonus: wave >= 5 ? 1 : 0 };
  const enemyCount = wave === 2 ? 8 : 14;
  for (let i = 0; i < enemyCount; i++) {
    const enemy = spawnEnemy(random, def);
    enemy.y = range(random, 90, wave === 2 ? 380 : 300);
    enemy.x = range(random, 70, GAME_WIDTH - 70);
    world.enemies.push(enemy);
  }
  // A spread power-up drifting down near the ship, and a shield one.
  const spread = spawnPowerup(random, GAME_WIDTH / 2 + 150, 420);
  spread.kind = 'spread';
  world.powerups.push(spread);
  if (wave >= 5) {
    const shield = spawnPowerup(random, GAME_WIDTH / 2 - 260, 300);
    shield.kind = 'shield';
    world.powerups.push(shield);
  }
  // Player bullets mid-flight and a few enemy bullets for tension.
  for (let i = 0; i < 6; i++) {
    world.playerBullets.push({
      x: world.ship.x + range(random, -30, 30),
      y: range(random, 300, 560),
      vx: 0,
      vy: -720,
      radius: 5,
    });
  }
  for (let i = 0; i < (wave >= 5 ? 10 : 3); i++) {
    world.enemyBullets.push({
      x: range(random, 200, GAME_WIDTH - 200),
      y: range(random, 180, 420),
      vx: range(random, -40, 40),
      vy: 240,
      radius: 6,
    });
  }
  // A fresh explosion so the frame has particles and a kill flash feel.
  world.particles.push(
    ...Array.from({ length: 16 }, () => ({
      x: GAME_WIDTH / 2 + range(random, -140, 140),
      y: range(random, 200, 320),
      vx: range(random, -200, 200),
      vy: range(random, -200, 200),
      life: 0.5,
      maxLife: 0.7,
      size: range(random, 2, 5),
      color: '#ff2fb3',
    })),
  );
  if (wave >= 5) world.ship.spreadUntil = world.time + 9;
}

/** The game-over screen with a final score worth showing. */
function stageEnd(ctx, world, random) {
  world.screen = 'gameover';
  world.ship.alive = false;
  world.ship.lives = 0;
  world.score = 96400;
  world.best = 96400;
  world.wave = 6;
  world.kills = 214;
  for (let i = 0; i < 4; i++) {
    const enemy = spawnEnemy(random, { count: 4, spawnGap: 1, mix: { drifter: 0.6, weaver: 0.4, shooter: 0 }, speedMul: 1, hpBonus: 0 });
    enemy.y = range(random, 120, 300);
    world.enemies.push(enemy);
  }
}
