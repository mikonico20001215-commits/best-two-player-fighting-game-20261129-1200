// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// arena is drawn at its own size and the page scales the canvas to the window. The stage
// is a lantern-festival rooftop at dusk: a gradient sky, a low sun, far and near mountain
// ridges, pagoda roofs, swaying paper lanterns and a wooden floor. The fighters are
// vector shapes drawn for their pose — idle sway, walk cycle, jump tuck, punch and kick
// extensions, block crouch, hit recoil and a flat KO — so the picture always matches the
// rules. No image, font or sound is loaded from anywhere: everything is canvas and text.

import { ARENA, KO_SLOW_SECONDS, PALETTE, ROUND_SECONDS } from './config.js';
import { PHASE_INTRO, PHASE_KO, PHASE_WINNER, introBanner } from './world.js';
import { POSE_ATTACK, POSE_BLOCK, POSE_HIT, POSE_JUMP, POSE_KO, POSE_WALK } from './fighters.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WINNER = 'winner';

const FONT_TITLE = '900 92px "Trebuchet MS", Verdana, sans-serif';
const FONT_BANNER = '900 84px "Trebuchet MS", Verdana, sans-serif';
const FONT_HEADING = '900 40px "Trebuchet MS", Verdana, sans-serif';
const FONT_BODY = '600 20px "Trebuchet MS", Verdana, sans-serif';
const FONT_SMALL = '600 16px "Trebuchet MS", Verdana, sans-serif';
const FONT_HUD = '900 26px "Trebuchet MS", Verdana, sans-serif';
const FONT_TIMER = '900 44px "Trebuchet MS", Verdana, sans-serif';
const FONT_DAMAGE = '900 26px "Trebuchet MS", Verdana, sans-serif';

/** Round a rectangle path (no roundRect dependency on older canvases). */
function roundRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

/** The dusk sky, sun, mountain ridges and pagoda roofs, with a slow parallax sway. */
function drawStage(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA.groundY);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA.width, ARENA.groundY + 4);

  // Low sun with a warm halo.
  const sunX = 640;
  const sunY = 330;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255, 210, 62, 0.85)');
  halo.addColorStop(1, 'rgba(255, 210, 62, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
  ctx.fill();

  // Far and near mountain ridges.
  ctx.fillStyle = PALETTE.mountainFar;
  ctx.beginPath();
  ctx.moveTo(0, 470);
  ctx.lineTo(180, 330);
  ctx.lineTo(360, 440);
  ctx.lineTo(560, 320);
  ctx.lineTo(780, 450);
  ctx.lineTo(980, 340);
  ctx.lineTo(1280, 460);
  ctx.lineTo(1280, ARENA.groundY);
  ctx.lineTo(0, ARENA.groundY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.mountainNear;
  ctx.beginPath();
  ctx.moveTo(0, 520);
  ctx.lineTo(220, 420);
  ctx.lineTo(430, 510);
  ctx.lineTo(660, 410);
  ctx.lineTo(900, 520);
  ctx.lineTo(1100, 430);
  ctx.lineTo(1280, 510);
  ctx.lineTo(1280, ARENA.groundY);
  ctx.lineTo(0, ARENA.groundY);
  ctx.closePath();
  ctx.fill();

  // Pagoda roofs along the back, dark against the sky.
  drawRoof(ctx, 120, 520, 260);
  drawRoof(ctx, 900, 505, 300);
  drawRoof(ctx, 560, 540, 180);

  // Wooden floor and its front edge.
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, ARENA.groundY, ARENA.width, ARENA.height - ARENA.groundY);
  ctx.fillStyle = PALETTE.groundLine;
  ctx.fillRect(0, ARENA.groundY, ARENA.width, 6);
  ctx.strokeStyle = 'rgba(255, 210, 62, 0.14)';
  ctx.lineWidth = 2;
  for (let x = 40; x < ARENA.width; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, ARENA.groundY + 18);
    ctx.lineTo(x + 46, ARENA.groundY + 118);
    ctx.stroke();
  }

  // Paper lanterns on poles, swaying gently, with a warm glow.
  drawLantern(ctx, 90, 470, time, 0);
  drawLantern(ctx, 1190, 470, time, 2.1);
  drawLantern(ctx, 330, 500, time, 1.2);
  drawLantern(ctx, 950, 500, time, 3.4);
}

/** One upturned pagoda roof at (x, y) with width `w`. */
function drawRoof(ctx, x, y, w) {
  ctx.fillStyle = PALETTE.roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 26, y);
  ctx.quadraticCurveTo(x, y - 46, x + w / 2 + 26, y);
  ctx.lineTo(x + w / 2 - 8, y + 12);
  ctx.lineTo(x - w / 2 + 8, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.roofEdge;
  ctx.fillRect(x - w / 2, y + 10, w, 8);
}

/** One paper lantern hanging from a pole at (x, y), swaying with `time`. */
function drawLantern(ctx, x, y, time, phase) {
  const sway = Math.sin(time * 0.9 + phase) * 5;
  ctx.strokeStyle = '#1c1220';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y - 150);
  ctx.lineTo(x + sway, y - 8);
  ctx.stroke();
  const glow = ctx.createRadialGradient(x + sway, y + 26, 4, x + sway, y + 26, 70);
  glow.addColorStop(0, 'rgba(255, 179, 71, 0.5)');
  glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x + sway - 70, y - 44, 140, 140);
  ctx.fillStyle = PALETTE.lantern;
  ctx.beginPath();
  ctx.ellipse(x + sway, y + 26, 26, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.lanternGlow;
  ctx.beginPath();
  ctx.ellipse(x + sway, y + 26, 26, 34, 0, -0.6, 0.6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90, 20, 10, 0.55)';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.ellipse(x + sway, y + 26, 26, 34, 0, 0, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + sway - 24, y + 26 + i * 12);
    ctx.lineTo(x + sway + 24, y + 26 + i * 12);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(x + sway - 8, y - 12, 16, 8);
  ctx.fillRect(x + sway - 8, y + 52, 16, 8);
}

/** A soft ground shadow under a fighter. */
function drawShadow(ctx, fighter) {
  const heightFactor = 1 - Math.min(0.5, (ARENA.groundY - fighter.y) / 500);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * heightFactor})`;
  ctx.beginPath();
  ctx.ellipse(fighter.x, ARENA.groundY + 10, fighter.def.width * 0.62 * heightFactor, 9, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Draw one fighter at its position. The pose drives the limbs: the idle sway, the walk
 * cycle, the jump tuck, the punch and kick extensions, the block crouch, the hit recoil
 * and the flat KO. Everything is drawn facing right and flipped by the fighter's facing.
 */
function drawFighter(ctx, fighter, time) {
  const def = fighter.def;
  const h = def.height;
  const w = def.width;
  const isEmber = def.id === 'ember';
  const t = time + (isEmber ? 0 : 1.7);

  ctx.save();
  ctx.translate(fighter.x, fighter.y);
  ctx.scale(fighter.facing, 1);

  // KO: flat on the floor, stars circling.
  if (fighter.pose === POSE_KO) {
    drawKoBody(ctx, fighter);
    ctx.restore();
    return;
  }

  const crouch = fighter.pose === POSE_BLOCK ? 0.82 : 1;
  const bob = fighter.pose === POSE_WALK ? 0 : Math.sin(t * 3.2) * 2.5;
  const recoil = fighter.pose === POSE_HIT ? -14 : 0;
  const lean = fighter.pose === POSE_WALK ? 6 : fighter.pose === POSE_JUMP ? -8 : 2;
  ctx.translate(recoil, bob);
  ctx.rotate((lean * Math.PI) / 180);

  // Ember's tail, drooping low behind the body and wagging.
  if (isEmber) {
    const wag = Math.sin(t * 4) * 8;
    ctx.strokeStyle = def.bodyDark;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-w * 0.32, -h * 0.42);
    ctx.quadraticCurveTo(-w * 0.9, -h * 0.3 + wag, -w * 0.78, -h * 0.16 + wag);
    ctx.stroke();
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(-w * 0.72, -h * 0.2 + wag * 0.8);
    ctx.quadraticCurveTo(-w * 0.9, -h * 0.3 + wag, -w * 0.78, -h * 0.16 + wag);
    ctx.stroke();
  }

  // Legs: walk cycle, jump tuck, or a kick extension.
  const kickOut = fighter.attack === 'kick' && fighter.pose === POSE_ATTACK
    ? attackProgress(fighter, 0.75) : 0;
  drawLegs(ctx, fighter, kickOut, crouch);

  // Torso.
  ctx.fillStyle = def.body;
  if (isEmber) {
    roundRectPath(ctx, -w * 0.32, -h * 0.62 * crouch, w * 0.64, h * 0.42 * crouch, 14);
    ctx.fill();
    ctx.fillStyle = def.trim;
    roundRectPath(ctx, -w * 0.2, -h * 0.56 * crouch, w * 0.4, h * 0.3 * crouch, 10);
    ctx.fill();
  } else {
    // Boulder's torso is a stack of rock plates.
    roundRectPath(ctx, -w * 0.42, -h * 0.66 * crouch, w * 0.84, h * 0.46 * crouch, 10);
    ctx.fill();
    ctx.fillStyle = def.bodyDark;
    roundRectPath(ctx, -w * 0.42, -h * 0.5 * crouch, w * 0.84, h * 0.12 * crouch, 6);
    ctx.fill();
    roundRectPath(ctx, -w * 0.42, -h * 0.34 * crouch, w * 0.84, h * 0.12 * crouch, 6);
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.arc(w * 0.1, -h * 0.58 * crouch, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Belt / sash.
  ctx.fillStyle = isEmber ? def.accent : '#3a2b1e';
  ctx.fillRect(-w * 0.36, -h * 0.24 * crouch, w * 0.72, h * 0.05);

  // Arms: back arm tucked, front arm punching or guarding.
  drawArms(ctx, fighter, crouch);

  // Head with the fighter's own silhouette.
  drawHead(ctx, fighter, crouch, t);

  // Special-move glow: Ember's dash leaves a flame trail, Boulder's slam glows green
  // and cracks the ground with an expanding shockwave ring.
  if (fighter.attack === 'special' && fighter.pose === POSE_ATTACK) {
    ctx.globalAlpha = 0.5 + Math.sin(time * 20) * 0.2;
    ctx.fillStyle = isEmber ? '#ff9a3c' : '#7fe0a8';
    ctx.beginPath();
    ctx.arc(w * 0.1, -h * 0.5 * crouch, 26 + attackProgress(fighter, 10), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (!isEmber) {
      const ring = 30 + attackProgress(fighter, 150);
      ctx.strokeStyle = 'rgba(127, 224, 168, 0.8)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(0, 2, ring, ring * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/** 0..1 progress of the current attack's active window, for limb extension. */
function attackProgress(fighter, scale) {
  const move = fighter.def[fighter.attack];
  if (!move) return 0;
  const p = (fighter.attackTime - move.startup) / move.active;
  return Math.max(0, Math.min(1, p)) * scale;
}

/** Legs: two feet that walk, tuck in the air, or kick out. */
function drawLegs(ctx, fighter, kickOut, crouch) {
  const def = fighter.def;
  const h = def.height;
  const w = def.width;
  const isEmber = def.id === 'ember';
  ctx.strokeStyle = def.bodyDark;
  ctx.lineWidth = isEmber ? 13 : 20;
  ctx.lineCap = 'round';
  const step = Math.sin(fighter.walkCycle) * (fighter.pose === POSE_WALK ? 12 : 0);
  const tuck = fighter.pose === POSE_JUMP ? 26 : 0;

  // Back leg.
  ctx.beginPath();
  ctx.moveTo(-w * 0.14, -h * 0.24 * crouch);
  ctx.lineTo(-w * 0.2 - step, -tuck * 0.4);
  ctx.stroke();
  // Front leg, or the kick.
  ctx.beginPath();
  ctx.moveTo(w * 0.14, -h * 0.24 * crouch);
  if (kickOut > 0) {
    ctx.lineTo(w * 0.2 + kickOut, -h * 0.34 * crouch);
  } else {
    ctx.lineTo(w * 0.2 + step, -tuck * 0.4);
  }
  ctx.stroke();
  // Feet.
  ctx.fillStyle = def.bodyDark;
  ctx.beginPath();
  ctx.ellipse(-w * 0.2 - step, -tuck * 0.4, 12, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (kickOut > 0) {
    ctx.beginPath();
    ctx.ellipse(w * 0.2 + kickOut, -h * 0.34 * crouch, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(w * 0.2 + step, -tuck * 0.4, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Arms: the front arm extends on a punch, both guard on a block. */
function drawArms(ctx, fighter, crouch) {
  const def = fighter.def;
  const h = def.height;
  const w = def.width;
  const isEmber = def.id === 'ember';
  const punchOut = fighter.attack === 'punch' && fighter.pose === POSE_ATTACK
    ? attackProgress(fighter, 0.6) : 0;
  const guard = fighter.pose === POSE_BLOCK ? 1 : 0;
  ctx.strokeStyle = def.body;
  ctx.lineWidth = isEmber ? 12 : 17;
  ctx.lineCap = 'round';
  // Back arm, tucked.
  ctx.beginPath();
  ctx.moveTo(-w * 0.2, -h * 0.56 * crouch);
  ctx.lineTo(-w * 0.3 - guard * 8, -h * 0.3 * crouch);
  ctx.stroke();
  // Front arm: punch, guard, or resting at the hip.
  ctx.beginPath();
  ctx.moveTo(w * 0.2, -h * 0.56 * crouch);
  if (punchOut > 0) {
    ctx.lineTo(w * 0.24 + punchOut, -h * 0.5 * crouch);
  } else if (guard) {
    ctx.lineTo(w * 0.3, -h * 0.42 * crouch);
  } else {
    ctx.lineTo(w * 0.3, -h * 0.3 * crouch);
  }
  ctx.stroke();
  // Fist.
  ctx.fillStyle = isEmber ? def.accent : def.trim;
  ctx.beginPath();
  if (punchOut > 0) ctx.arc(w * 0.24 + punchOut, -h * 0.5 * crouch, 10, 0, Math.PI * 2);
  else if (guard) ctx.arc(w * 0.3, -h * 0.42 * crouch, 9, 0, Math.PI * 2);
  else ctx.arc(w * 0.3, -h * 0.3 * crouch, 9, 0, Math.PI * 2);
  ctx.fill();
  // Ember's special: a flame blade on the fist while dashing.
  if (fighter.attack === 'special' && fighter.pose === POSE_ATTACK && isEmber) {
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(w * 0.3, -h * 0.62 * crouch);
    ctx.quadraticCurveTo(w * 0.62, -h * 0.5 * crouch, w * 0.3, -h * 0.38 * crouch);
    ctx.closePath();
    ctx.fill();
  }
}

/** Head: Ember's fox face with ears and headband; Boulder's small rock head with a heavy brow. */
function drawHead(ctx, fighter, crouch, t) {
  const def = fighter.def;
  const h = def.height;
  const w = def.width;
  const isEmber = def.id === 'ember';
  const headY = -h * 0.66 * crouch;
  if (isEmber) {
    // Fox ears.
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.moveTo(-w * 0.24, headY - 6);
    ctx.lineTo(-w * 0.3, headY - 34);
    ctx.lineTo(-w * 0.06, headY - 14);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.08, headY - 14);
    ctx.lineTo(w * 0.26, headY - 34);
    ctx.lineTo(w * 0.3, headY - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.accent;
    ctx.beginPath();
    ctx.moveTo(-w * 0.22, headY - 12);
    ctx.lineTo(-w * 0.26, headY - 26);
    ctx.lineTo(-w * 0.12, headY - 16);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.12, headY - 16);
    ctx.lineTo(w * 0.26, headY - 26);
    ctx.lineTo(w * 0.22, headY - 12);
    ctx.closePath();
    ctx.fill();
    // Head.
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.arc(w * 0.02, headY, 24, 0, Math.PI * 2);
    ctx.fill();
    // Muzzle.
    ctx.fillStyle = def.trim;
    ctx.beginPath();
    ctx.ellipse(w * 0.16, headY + 8, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Headband tails fluttering behind the head.
    ctx.strokeStyle = def.accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-w * 0.2, headY - 8);
    ctx.quadraticCurveTo(-w * 0.5, headY + 2 + Math.sin(t * 5) * 4, -w * 0.62, headY + 16);
    ctx.stroke();
    // Eye: a determined slit, narrowed when hit.
    ctx.fillStyle = '#1c0f08';
    const eyeH = fighter.pose === POSE_HIT ? 2 : 5;
    ctx.fillRect(w * 0.08, headY - 4, 10, eyeH);
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.arc(w * 0.26, headY + 8, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Heavy brow and small rock head.
    ctx.fillStyle = def.bodyDark;
    roundRectPath(ctx, -w * 0.2, headY - 26, w * 0.46, 22, 6);
    ctx.fill();
    ctx.fillStyle = def.body;
    roundRectPath(ctx, -w * 0.16, headY - 22, w * 0.38, 34, 8);
    ctx.fill();
    // Glowing green eyes under the brow.
    ctx.fillStyle = def.accent;
    ctx.fillRect(w * 0.02, headY - 8, 8, 4);
    ctx.fillRect(w * 0.14, headY - 8, 8, 4);
    // Moss on the head.
    ctx.fillStyle = '#5fae7a';
    ctx.beginPath();
    ctx.arc(-w * 0.06, headY - 22, 7, 0, Math.PI * 2);
    ctx.arc(w * 0.08, headY - 24, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The KO body: lying flat, with dizzy stars circling the head. */
function drawKoBody(ctx, fighter) {
  const def = fighter.def;
  const w = def.width;
  const h = def.height;
  ctx.translate(0, -8);
  ctx.fillStyle = def.body;
  roundRectPath(ctx, -w * 0.7, -h * 0.18, w * 1.4, h * 0.18, 12);
  ctx.fill();
  ctx.fillStyle = def.bodyDark;
  ctx.beginPath();
  ctx.arc(w * 0.72, -h * 0.1, def.id === 'ember' ? 22 : 18, 0, Math.PI * 2);
  ctx.fill();
  if (def.id === 'ember') {
    ctx.fillStyle = def.body;
    ctx.beginPath();
    ctx.moveTo(w * 0.62, -h * 0.24);
    ctx.lineTo(w * 0.56, -h * 0.42);
    ctx.lineTo(w * 0.72, -h * 0.26);
    ctx.closePath();
    ctx.fill();
  }
  // Dizzy stars.
  ctx.fillStyle = '#ffd23e';
  for (let i = 0; i < 3; i += 1) {
    const angle = fighter.poseTime * 2 + (i * Math.PI * 2) / 3;
    const sx = w * 0.72 + Math.cos(angle) * 34;
    const sy = -h * 0.28 + Math.sin(angle) * 12;
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The HUD: names, health bars, round pips, timer and special meters. */
function drawHud(ctx, world) {
  const [a, b] = world.fighters;
  ctx.fillStyle = PALETTE.hudBack;
  roundRectPath(ctx, 24, 18, 1232, 96, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 2;
  roundRectPath(ctx, 24, 18, 1232, 96, 12);
  ctx.stroke();

  drawHealthBar(ctx, 48, 34, 470, 26, a, false);
  drawHealthBar(ctx, 762, 34, 470, 26, b, true);
  drawName(ctx, a, 48, 78, false);
  drawName(ctx, b, 1232, 78, true);
  drawMeterBar(ctx, 48, 88, 470, 10, a);
  drawMeterBar(ctx, 762, 88, 470, 10, b);

  // Round pips under each name.
  drawPips(ctx, 48, 104, world.wins[0]);
  drawPips(ctx, 1232, 104, world.wins[1], true);

  // Timer in the middle.
  ctx.fillStyle = PALETTE.timerBack;
  ctx.beginPath();
  ctx.arc(640, 66, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(640, 66, 40, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = world.timer <= 10 ? '#ff5a3c' : PALETTE.text;
  ctx.font = FONT_TIMER;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.ceil(world.timer)), 640, 68);
}

/** One health bar, draining from the middle out; red flashes when low. */
function drawHealthBar(ctx, x, y, width, height, fighter, flip) {
  const ratio = Math.max(0, fighter.health / fighter.def.health);
  ctx.fillStyle = '#1a1024';
  roundRectPath(ctx, x, y, width, height, 6);
  ctx.fill();
  const color = ratio < 0.25 ? PALETTE.healthLow : PALETTE.healthFull;
  ctx.fillStyle = color;
  const fillWidth = width * ratio;
  if (flip) roundRectPath(ctx, x + width - fillWidth, y, fillWidth, height, 6);
  else roundRectPath(ctx, x, y, fillWidth, height, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 243, 214, 0.5)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, x, y, width, height, 6);
  ctx.stroke();
}

/** A fighter's name above its health bar. */
function drawName(ctx, fighter, x, y, right) {
  ctx.font = FONT_HUD;
  ctx.textAlign = right ? 'right' : 'left';
  ctx.textBaseline = 'middle';
  const nameWidth = ctx.measureText(fighter.def.name.toUpperCase()).width;
  ctx.fillStyle = fighter.def.accent;
  ctx.fillText(fighter.def.name.toUpperCase(), x, y);
  ctx.font = FONT_SMALL;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText(fighter.def.title, right ? x - nameWidth - 10 : x + nameWidth + 10, y);
}

/** The special meter: fills gold; a full meter glows and reads READY. */
function drawMeterBar(ctx, x, y, width, height, fighter) {
  const ratio = fighter.meter / 100;
  ctx.fillStyle = PALETTE.meterEmpty;
  roundRectPath(ctx, x, y, width, height, 5);
  ctx.fill();
  if (ratio > 0) {
    ctx.fillStyle = ratio >= 1 ? PALETTE.meterFull : '#c9a227';
    roundRectPath(ctx, x, y, width * ratio, height, 5);
    ctx.fill();
  }
  if (ratio >= 1) {
    ctx.font = '900 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1c0f08';
    ctx.fillText('SPECIAL READY', x + width / 2, y + height / 2 + 0.5);
  }
}

/** Round-win pips: filled gold dots for rounds won. */
function drawPips(ctx, x, y, wins, right = false) {
  for (let i = 0; i < 2; i += 1) {
    const px = right ? x - i * 22 : x + i * 22;
    ctx.fillStyle = i < wins ? PALETTE.hudEdge : 'rgba(255, 243, 214, 0.25)';
    ctx.beginPath();
    ctx.arc(px, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Sparks, damage numbers and the special flash, drawn over the fighters. */
function drawEffects(ctx, world) {
  for (const spark of world.sparks) {
    ctx.globalAlpha = Math.max(0, spark.life / spark.maxLife);
    ctx.fillStyle = spark.color;
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, spark.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = FONT_DAMAGE;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const n of world.damageNumbers) {
    ctx.globalAlpha = Math.max(0, n.life / 0.7);
    ctx.fillStyle = n.color;
    ctx.fillText(n.text, n.x, n.y);
  }
  ctx.globalAlpha = 1;
  if (world.specialFlash > 0) {
    ctx.fillStyle = `rgba(255, 210, 62, ${world.specialFlash * 1.2})`;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  }
}

/** Centre banner text with a dark outline so it reads over the stage. */
function drawBanner(ctx, text, y, font, color) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20, 8, 28, 0.85)';
  ctx.strokeText(text, 640, y);
  ctx.fillStyle = color;
  ctx.fillText(text, 640, y);
}

/** A clickable button; returns its rect for hit testing. */
function drawButton(ctx, x, y, width, height, label, font = FONT_HEADING) {
  ctx.fillStyle = '#e8641c';
  roundRectPath(ctx, x, y, width, height, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 3;
  roundRectPath(ctx, x, y, width, height, 12);
  ctx.stroke();
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(label, x + width / 2, y + height / 2 + 1);
  return { x, y, width, height };
}

/** The title screen: the name, both fighters posed at the flanks, the controls, and the start prompt. */
function drawTitle(ctx, world, time, muted) {
  drawStage(ctx, time);

  ctx.fillStyle = 'rgba(12, 8, 20, 0.55)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  drawBanner(ctx, 'LANTERN CLASH', 120, FONT_TITLE, '#ffd23e');
  ctx.font = FONT_HEADING;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('Ember  vs  Boulder  —  best of three rounds', 640, 190);

  // Controls card.
  ctx.fillStyle = 'rgba(12, 8, 20, 0.78)';
  roundRectPath(ctx, 290, 250, 700, 250, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 2;
  roundRectPath(ctx, 290, 250, 700, 250, 14);
  ctx.stroke();
  ctx.font = FONT_BODY;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const rows = [
    ['PLAYER 1 — EMBER', 'A / D move · W jump · S block'],
    ['', 'F punch · G kick · H special (Foxfire Dash)'],
    ['PLAYER 2 — BOULDER', '← / → move · ↑ jump · ↓ block'],
    ['', ', punch · . kick · / special (Mountain Slam)'],
  ];
  rows.forEach((row, i) => {
    const y = 288 + i * 42;
    ctx.fillStyle = row[0] ? '#ffd23e' : PALETTE.text;
    ctx.fillText(row[0], 320, y);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(row[1], row[0] ? 560 : 560, y);
  });
  ctx.font = FONT_SMALL;
  ctx.fillStyle = PALETTE.textDim;
  ctx.textAlign = 'center';
  ctx.fillText('Special needs a full gold meter — it fills as you fight.  M mutes sound.  P pauses.', 640, 478);

  const pulse = 0.7 + Math.sin(time * 4) * 0.3;
  ctx.globalAlpha = pulse;
  drawBanner(ctx, 'CLICK OR PRESS SPACE TO FIGHT', 560, FONT_HEADING, '#fff3d6');
  ctx.globalAlpha = 1;

  // Both fighters posed at the flanks, in front of the dim, so the title shows them.
  const left = { ...world.fighters[0], x: 150, y: ARENA.groundY, facing: 1, pose: 'idle', poseTime: time };
  const right = { ...world.fighters[1], x: 1130, y: ARENA.groundY, facing: -1, pose: 'idle', poseTime: time };
  drawShadow(ctx, left);
  drawShadow(ctx, right);
  drawFighter(ctx, left, time);
  drawFighter(ctx, right, time);

  ctx.font = FONT_SMALL;
  ctx.textAlign = 'right';
  ctx.fillStyle = muted ? '#ff5a3c' : PALETTE.textDim;
  ctx.fillText(muted ? 'SOUND OFF (M)' : 'SOUND ON (M)', 1256, 700);
}

/** The winner screen: the champion posed large, the score, and the rematch button. */
function drawWinner(ctx, world, time) {
  drawStage(ctx, time);
  const winner = world.fighters[world.matchWinner];
  const loser = world.fighters[1 - world.matchWinner];
  // Winner posed large in the middle, loser flat at the side.
  const posed = { ...winner, x: 640, y: ARENA.groundY, facing: 1, pose: 'idle', poseTime: time };
  ctx.save();
  ctx.translate(640, ARENA.groundY);
  ctx.scale(1.35, 1.35);
  ctx.translate(-640, -ARENA.groundY);
  drawShadow(ctx, posed);
  drawFighter(ctx, posed, time);
  ctx.restore();
  const flat = { ...loser, x: 1020, y: ARENA.groundY };
  drawShadow(ctx, flat);
  drawFighter(ctx, flat, time);

  ctx.fillStyle = 'rgba(12, 8, 20, 0.45)';
  ctx.fillRect(0, 0, ARENA.width, 190);
  drawBanner(ctx, `${winner.def.name.toUpperCase()} WINS!`, 90, FONT_BANNER, '#ffd23e');
  ctx.font = FONT_HEADING;
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(`${world.wins[0]} — ${world.wins[1]}   ·   ${winner.def.name}, ${winner.def.title}`, 640, 158);
  drawButton(ctx, 490, 612, 300, 64, 'REMATCH');
  ctx.font = FONT_SMALL;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('Click REMATCH or press Space', 640, 700);
}

/** Create the renderer for a canvas fixed at the arena's logical size. */
export function createRenderer(canvas) {
  canvas.width = ARENA.width;
  canvas.height = ARENA.height;
  const ctx = canvas.getContext('2d');

  return {
    /**
     * Draw the frame. `screen` is one of the SCREEN_* constants; `time` is seconds since
     * the page loaded (drives idle sway and lanterns); `muted` shows the sound state.
     */
    draw(world, screen, time, muted) {
      ctx.save();
      // Screen shake: a random offset scaled by the world's shake, fading every step.
      if (world.shake > 0.4) {
        const mag = Math.min(world.shake, 18);
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }
      if (screen === SCREEN_TITLE) {
        drawTitle(ctx, world, time, muted);
        ctx.restore();
        return;
      }
      if (screen === SCREEN_WINNER) {
        drawWinner(ctx, world, time);
        ctx.restore();
        return;
      }
      drawStage(ctx, time);
      drawShadow(ctx, world.fighters[0]);
      drawShadow(ctx, world.fighters[1]);
      drawFighter(ctx, world.fighters[0], time);
      drawFighter(ctx, world.fighters[1], time);
      drawEffects(ctx, world);
      drawHud(ctx, world);
      if (world.phase === PHASE_INTRO) {
        const banner = introBanner(world);
        if (banner) drawBanner(ctx, banner, 330, FONT_BANNER, banner === 'FIGHT!' ? '#ff5a3c' : '#ffd23e');
      }
      if (world.phase === PHASE_KO && world.phaseTime < KO_SLOW_SECONDS) {
        const scale = 1 + Math.min(0.25, world.phaseTime * 0.4);
        ctx.save();
        ctx.translate(640, 330);
        ctx.scale(scale, scale);
        ctx.translate(-640, -330);
        drawBanner(ctx, world.roundWinner < 0 ? 'DRAW!' : 'K.O.!', 330, FONT_BANNER, '#ff5a3c');
        ctx.restore();
      }
      if (screen === SCREEN_PAUSED) {
        ctx.fillStyle = 'rgba(12, 8, 20, 0.6)';
        ctx.fillRect(0, 0, ARENA.width, ARENA.height);
        drawBanner(ctx, 'PAUSED', 330, FONT_BANNER, '#fff3d6');
        ctx.font = FONT_BODY;
        ctx.textAlign = 'center';
        ctx.fillStyle = PALETTE.textDim;
        ctx.fillText('Press P or Esc to keep fighting', 640, 420);
      }
      ctx.restore();
    },
  };
}
