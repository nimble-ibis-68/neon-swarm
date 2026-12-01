// Power-ups: what they are, how they fall, and what they do to the ship.
// Three kinds, each with its own colour and letter so the player reads them
// at a glance: spread shot, a shield that blocks one hit, rapid fire.

import { GAME_HEIGHT, POWERUP } from './config.js';
import { pick } from './random.js';

/** The look of each power-up kind: colour, letter, and what it grants. */
export const POWERUP_DEFS = {
  spread: { color: '#00f0ff', letter: 'S', label: 'SPREAD SHOT' },
  shield: { color: '#39ff6a', letter: 'H', label: 'SHIELD' },
  rapid: { color: '#ffb400', letter: 'R', label: 'RAPID FIRE' },
};

/** Roll a random power-up at (x, y); the kind is a fair pick of the three. */
export function spawnPowerup(random, x, y) {
  return {
    kind: pick(random, POWERUP.types),
    x,
    y,
    vx: 0,
    vy: POWERUP.fallSpeed,
    radius: POWERUP.radius,
    age: 0,
  };
}

/** Fall, and drift toward the ship when it is close enough to magnetise. */
export function stepPowerup(powerup, dt, ship) {
  powerup.age += dt;
  const dx = ship.x - powerup.x;
  const dy = ship.y - powerup.y;
  const distance = Math.hypot(dx, dy);
  if (distance < POWERUP.magnetRadius && distance > 1) {
    const pull = 260 * (1 - distance / POWERUP.magnetRadius);
    powerup.vx += (dx / distance) * pull * dt * 4;
    powerup.vy += (dy / distance) * pull * dt * 4;
  }
  powerup.x += powerup.vx * dt;
  powerup.y += powerup.vy * dt;
  powerup.vx *= 0.96;
  powerup.vy = Math.max(powerup.vy, POWERUP.fallSpeed * 0.6);
}

/** True once the power-up has fallen off the bottom of the screen. */
export function isPowerupGone(powerup) {
  return powerup.y > GAME_HEIGHT + 30;
}
