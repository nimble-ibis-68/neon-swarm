// Everything the player sees. Rendering only reads the world, never changes
// it, so a screenshot is just: build a world, step it, draw it twice.
// Colours are neon on near-black; the HUD is big and high-contrast so it
// still reads when the screenshot is shrunk to a contact-sheet thumbnail.

import { GAME_HEIGHT, GAME_WIDTH, PLAYER } from './config.js';
import { enemyPathPoints } from './enemies.js';
import { POWERUP_DEFS } from './powerups.js';

const FONT = '"Arial Black", "Segoe UI", sans-serif';
const BODY_FONT = 'bold 16px Arial, sans-serif';

/** Draw the whole world onto `ctx` (a 1280x720 canvas context). */
export function renderWorld(ctx, world) {
  ctx.save();
  // Screen shake after a hit: offset everything by a decaying random amount.
  if (world.time < world.shakeUntil) {
    const strength = 10 * ((world.shakeUntil - world.time) / 0.35);
    ctx.translate((Math.random() - 0.5) * strength, (Math.random() - 0.5) * strength);
  }
  drawBackground(ctx, world);
  drawPowerups(ctx, world);
  drawEnemies(ctx, world);
  drawEnemyBullets(ctx, world);
  if (world.ship.alive) drawShip(ctx, world);
  drawPlayerBullets(ctx, world);
  drawParticles(ctx, world);
  if (world.time < world.flashUntil) drawKillFlash(ctx);
  drawHud(ctx, world);
  if (world.message && world.time < world.messageUntil) drawBanner(ctx, world);
  if (world.screen === 'title') drawTitleScreen(ctx, world);
  if (world.screen === 'paused') drawPausedScreen(ctx, world);
  if (world.screen === 'gameover') drawGameOverScreen(ctx, world);
  ctx.restore();
}

function drawBackground(ctx, world) {
  const gradient = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
  gradient.addColorStop(0, '#05010d');
  gradient.addColorStop(0.6, '#0a0620');
  gradient.addColorStop(1, '#12082e');
  ctx.fillStyle = gradient;
  ctx.fillRect(-20, -20, GAME_WIDTH + 40, GAME_HEIGHT + 40);

  // A faint nebula: two big soft radial glows, cheap and static.
  drawNebula(ctx, 220, 180, 320, 'rgba(177, 75, 255, 0.10)');
  drawNebula(ctx, 1060, 540, 360, 'rgba(0, 240, 255, 0.08)');

  for (const star of world.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(world.time * 2 + star.twinkle);
    ctx.globalAlpha = twinkle * star.depth;
    ctx.fillStyle = '#cfe8ff';
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawNebula(ctx, x, y, radius, color) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawShip(ctx, world) {
  const ship = world.ship;
  // Blinking while invulnerable after a hit.
  if (world.time < ship.invulnerableUntil && Math.floor(world.time * 12) % 2 === 0) return;
  ctx.save();
  ctx.translate(ship.x, ship.y);

  // Engine glow and trail.
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 18;
  const flame = 10 + Math.sin(world.time * 30) * 4;
  ctx.fillStyle = '#ff9d00';
  ctx.beginPath();
  ctx.moveTo(-6, 14);
  ctx.lineTo(0, 14 + flame);
  ctx.lineTo(6, 14);
  ctx.closePath();
  ctx.fill();

  // The ship: a cyan dart with a magenta cockpit.
  ctx.fillStyle = '#00f0ff';
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(-14, 14);
  ctx.lineTo(-6, 8);
  ctx.lineTo(6, 8);
  ctx.lineTo(14, 14);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ff2fb3';
  ctx.beginPath();
  ctx.arc(0, -4, 5, 0, Math.PI * 2);
  ctx.fill();

  // The shield ring, when a shield is held.
  if (ship.shield) {
    ctx.strokeStyle = 'rgba(57, 255, 106, 0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + Math.sin(world.time * 4) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEnemies(ctx, world) {
  for (const enemy of world.enemies) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.shadowColor = enemy.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = enemy.color;
    ctx.beginPath();
    const points = enemyPathPoints(enemy);
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    // A dark core and a bright eye so each kind reads at a glance.
    ctx.fillStyle = 'rgba(5, 1, 13, 0.85)';
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // A health bar over tough enemies.
    if (enemy.maxHp > 1 && enemy.hp < enemy.maxHp) {
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(-enemy.radius, -enemy.radius - 12, enemy.radius * 2, 4);
      ctx.fillStyle = enemy.color;
      ctx.fillRect(-enemy.radius, -enemy.radius - 12, enemy.radius * 2 * (enemy.hp / enemy.maxHp), 4);
    }
    ctx.restore();
  }
}

function drawPlayerBullets(ctx, world) {
  ctx.save();
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#aefcff';
  for (const bullet of world.playerBullets) {
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawEnemyBullets(ctx, world) {
  ctx.save();
  ctx.shadowColor = '#ff2fb3';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#ff5cc8';
  for (const bullet of world.enemyBullets) {
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5cc8';
  }
  ctx.restore();
}

function drawPowerups(ctx, world) {
  for (const powerup of world.powerups) {
    const def = POWERUP_DEFS[powerup.kind];
    ctx.save();
    ctx.translate(powerup.x, powerup.y);
    const pulse = 1 + Math.sin(world.time * 6 + powerup.age) * 0.08;
    ctx.scale(pulse, pulse);
    ctx.shadowColor = def.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(5, 1, 13, 0.9)';
    ctx.strokeStyle = def.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, powerup.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = def.color;
    ctx.font = 'bold 18px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.letter, 0, 1);
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  ctx.save();
  for (const particle of world.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
  }
  ctx.restore();
}

function drawKillFlash(ctx) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
}

function drawHud(ctx, world) {
  // Top bar: a translucent strip so the text reads over any background.
  ctx.fillStyle = 'rgba(5, 1, 13, 0.55)';
  ctx.fillRect(0, 0, GAME_WIDTH, 64);

  // Lives, top left: little ships.
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#8fa8c8';
  ctx.font = BODY_FONT;
  ctx.fillText('LIVES', 20, 20);
  for (let i = 0; i < PLAYER.lives; i++) {
    const x = 96 + i * 30;
    const y = 44;
    ctx.fillStyle = i < world.ship.lives ? '#00f0ff' : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(x, y - 9);
    ctx.lineTo(x - 8, y + 8);
    ctx.lineTo(x + 8, y + 8);
    ctx.closePath();
    ctx.fill();
  }

  // Score, top centre: the biggest text on the screen.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `32px ${FONT}`;
  ctx.fillText(String(world.score).padStart(6, '0'), GAME_WIDTH / 2, 26);
  ctx.fillStyle = '#8fa8c8';
  ctx.font = BODY_FONT;
  ctx.fillText('SCORE', GAME_WIDTH / 2, 52);

  // Combo multiplier under the score.
  if (world.combo > 1) {
    ctx.fillStyle = world.combo >= 5 ? '#ffb400' : '#00f0ff';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText(`COMBO x${world.combo}`, GAME_WIDTH / 2, 78);
  }

  // Wave and best, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = `26px ${FONT}`;
  ctx.fillText(`WAVE ${world.wave}`, GAME_WIDTH - 20, 24);
  ctx.fillStyle = '#8fa8c8';
  ctx.font = BODY_FONT;
  ctx.fillText(`BEST ${world.best}`, GAME_WIDTH - 20, 50);

  // Active power-up timers, bottom left.
  let line = 0;
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px Arial, sans-serif';
  if (world.time < world.ship.spreadUntil) {
    ctx.fillStyle = '#00f0ff';
    ctx.fillText(`SPREAD ${Math.ceil(world.ship.spreadUntil - world.time)}s`, 20, GAME_HEIGHT - 44 - line * 22);
    line += 1;
  }
  if (world.time < world.ship.rapidUntil) {
    ctx.fillStyle = '#ffb400';
    ctx.fillText(`RAPID ${Math.ceil(world.ship.rapidUntil - world.time)}s`, 20, GAME_HEIGHT - 44 - line * 22);
    line += 1;
  }
  if (world.ship.shield) {
    ctx.fillStyle = '#39ff6a';
    ctx.fillText('SHIELD', 20, GAME_HEIGHT - 44 - line * 22);
  }
  if (world.muted) {
    ctx.fillStyle = '#8fa8c8';
    ctx.textAlign = 'right';
    ctx.fillText('MUTED (M)', GAME_WIDTH - 20, GAME_HEIGHT - 20);
  }
}

function drawBanner(ctx, world) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `44px ${FONT}`;
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(world.message, GAME_WIDTH / 2, 150);
  ctx.restore();
}

function drawTitleScreen(ctx, world) {
  ctx.fillStyle = 'rgba(5, 1, 13, 0.45)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.save();
  ctx.font = `84px ${FONT}`;
  ctx.shadowColor = '#ff2fb3';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('NEON SWARM', GAME_WIDTH / 2, 210);
  ctx.restore();

  ctx.fillStyle = '#00f0ff';
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillText('A NEON SPACE SHOOTER', GAME_WIDTH / 2, 272);

  ctx.fillStyle = '#e8f4ff';
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText('Move: mouse or WASD / arrows   •   Fire: hold Space or click (Space toggles auto-fire)', GAME_WIDTH / 2, 350);
  ctx.fillText('Dodge the swarm, chain kills for combo, grab S / H / R power-ups', GAME_WIDTH / 2, 382);
  ctx.fillText('P pause   •   M mute', GAME_WIDTH / 2, 414);

  ctx.save();
  ctx.font = `30px ${FONT}`;
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillText('PRESS SPACE OR CLICK TO START', GAME_WIDTH / 2, 500);
  ctx.restore();

  if (world.best > 0) {
    ctx.fillStyle = '#ffb400';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText(`BEST  ${world.best}`, GAME_WIDTH / 2, 556);
  }
}

function drawPausedScreen(ctx, world) {
  ctx.fillStyle = 'rgba(5, 1, 13, 0.6)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `56px ${FONT}`;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', GAME_WIDTH / 2, 320);
  ctx.fillStyle = '#8fa8c8';
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText('Press P or click to resume', GAME_WIDTH / 2, 380);
}

function drawGameOverScreen(ctx, world) {
  ctx.fillStyle = 'rgba(5, 1, 13, 0.55)';
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.save();
  ctx.font = `72px ${FONT}`;
  ctx.shadowColor = '#ff2fb3';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('GAME OVER', GAME_WIDTH / 2, 200);
  ctx.restore();

  ctx.fillStyle = '#8fa8c8';
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillText('FINAL SCORE', GAME_WIDTH / 2, 300);
  ctx.fillStyle = '#ffffff';
  ctx.font = `64px ${FONT}`;
  ctx.fillText(String(world.score), GAME_WIDTH / 2, 360);

  ctx.fillStyle = '#ffb400';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillText(`BEST  ${world.best}`, GAME_WIDTH / 2, 430);
  ctx.fillStyle = '#e8f4ff';
  ctx.font = '20px Arial, sans-serif';
  ctx.fillText(`Waves cleared: ${Math.max(0, world.wave - 1)}   •   Kills: ${world.kills}`, GAME_WIDTH / 2, 470);

  ctx.save();
  const blink = 0.65 + 0.35 * Math.sin(world.time * 4);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = `28px ${FONT}`;
  ctx.fillText('PRESS SPACE TO FLY AGAIN', GAME_WIDTH / 2, 550);
  ctx.restore();
}
