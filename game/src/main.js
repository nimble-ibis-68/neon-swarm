// Entry point: sizes the canvas, wires input and audio, and runs the fixed
// 1/60-second step loop. With `?shot=` in the URL it stages one screenshot
// scene instead of running the loop; with `?seed=` it fixes the random
// stream so live play is reproducible too.

import { GAME_HEIGHT, GAME_WIDTH } from './config.js';
import { attachInput, createInput } from './input.js';
import { createAudio, ensureAudio } from './audio.js';
import { createWorld, stepWorld } from './world.js';
import { renderWorld } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
canvas.width = GAME_WIDTH;
canvas.height = GAME_HEIGHT;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const seed = seedParam === null ? undefined : Number(seedParam) || 0;
const shotKind = params.get('shot');

const input = createInput();
const audio = createAudio();
attachInput(canvas, input);

// The first gesture unlocks audio (browsers block it before one).
window.addEventListener('pointerdown', () => ensureAudio(audio), { once: true });
window.addEventListener('keydown', () => ensureAudio(audio), { once: true });

const world = createWorld(seed);

// A debug handle for automated play-tests only: `?debug=1` exposes the world
// on window so a test can read score, lives and entity counts. Never on by
// default, and the game never reads it.
if (params.get('debug')) window.__world = world;

if (shotKind) {
  // Screenshot mode: stage the scene, draw it, and stop. No loop runs.
  stageShot(ctx, shotKind, seed ?? 1, input, audio);
  announceStatus(world);
} else {
  // Live play: a fixed 1/60 step, rendering after every step, with the
  // accumulator capped so a background tab never spirals.
  const STEP = 1 / 60;
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min((now - last) / 1000, 0.25);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepWorld(world, input, audio, STEP);
      accumulator -= STEP;
    }
    renderWorld(ctx, world);
    announceStatus(world);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/** Keep the screen-reader status line in step with the game screen. */
function announceStatus(world) {
  const text =
    world.screen === 'title'
      ? 'NEON SWARM title screen. Press Space to start.'
      : world.screen === 'paused'
        ? 'Paused. Press P to resume.'
        : world.screen === 'gameover'
          ? `Game over. Final score ${world.score}. Best ${world.best}. Press Space to play again.`
          : `Wave ${world.wave}, score ${world.score}, ${world.ship.lives} lives left.`;
  if (statusLine.textContent !== text) statusLine.textContent = text;
}
