// The match: two fighters, rounds, a timer, hit resolution and the effects that sell it
// (hit-stop, screen shake, sparks, floating damage numbers). No drawing and no browser in
// here: step() advances one fixed step and returns what happened as bit flags, so the
// caller can play sounds without the world knowing about audio.

import {
  ARENA, CHIP_DAMAGE, INTRO_SECONDS, KO_SLOW_SECONDS, KO_TIME_SCALE, METER_ON_HIT,
  METER_ON_TAKE, METER_PER_SECOND, ROUND_SECONDS, ROUNDS_TO_WIN, START_GAP, STEP,
} from './config.js';
import {
  ATTACK_KICK, ATTACK_PUNCH, ATTACK_SPECIAL, POSE_KO, attackHitbox, bodyBox,
  createFighter, knockOut, resetFighter, startAttack, stepFighter, takeHit,
} from './fighters.js';

/** Events step() can return, as bit flags. */
export const EVENT_NONE = 0;
export const EVENT_PUNCH = 1;
export const EVENT_KICK = 2;
export const EVENT_SPECIAL = 4;
export const EVENT_HIT = 8;
export const EVENT_BLOCK = 16;
export const EVENT_KO = 32;
export const EVENT_ROUND_START = 64;
export const EVENT_TIME_UP = 128;

/** Phases of a match. */
export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_KO = 'ko';
export const PHASE_WINNER = 'winner';

/** How long a floating damage number lives, and how fast it rises. */
const DAMAGE_NUMBER_LIFE = 0.7;
const DAMAGE_NUMBER_RISE = 70;

/** A spark particle: position, velocity, life, size and colour. */
function makeSpark(x, y, vx, vy, life, size, color) {
  return { x, y, vx, vy, life, maxLife: life, size, color };
}

/** Overlap test for two axis-aligned boxes. */
function boxesOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** Create a fresh match. `random` feeds the spark directions; live play passes Math.random-like. */
export function createWorld(random) {
  const fighters = [
    createFighter('ember', ARENA.width / 2 - START_GAP / 2, 1),
    createFighter('boulder', ARENA.width / 2 + START_GAP / 2, -1),
  ];
  return {
    random,
    fighters,
    wins: [0, 0],
    round: 1,
    phase: PHASE_INTRO,
    phaseTime: 0,
    timer: ROUND_SECONDS,
    hitStop: 0,
    shake: 0,
    timeScale: 1,
    sparks: [],
    damageNumbers: [],
    koWinner: -1,
    matchWinner: -1,
    roundWinner: -1,
    specialFlash: 0,
  };
}

/** Put both fighters back at their start spots for a new round. */
function startRound(world) {
  const [a, b] = world.fighters;
  resetFighter(a, ARENA.width / 2 - START_GAP / 2, 1);
  resetFighter(b, ARENA.width / 2 + START_GAP / 2, -1);
  world.timer = ROUND_SECONDS;
  world.phase = PHASE_INTRO;
  world.phaseTime = 0;
  world.hitStop = 0;
  world.shake = 0;
  world.timeScale = 1;
  world.sparks.length = 0;
  world.damageNumbers.length = 0;
  world.koWinner = -1;
  world.roundWinner = -1;
}

/** Reset the whole match (rematch): wins and round number back to zero. */
export function resetMatch(world) {
  world.wins = [0, 0];
  world.round = 1;
  world.matchWinner = -1;
  startRound(world);
}

/** Spawn a burst of sparks at (x, y) in the given colour. */
function burst(world, x, y, count, color, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.random.next() * Math.PI * 2;
    const v = speed * (0.4 + world.random.next() * 0.8);
    world.sparks.push(makeSpark(x, y, Math.cos(angle) * v, Math.sin(angle) * v - 60, 0.25 + world.random.next() * 0.25, 3 + world.random.next() * 4, color));
  }
}

/** Resolve one attacker's active hitbox against the other fighter. Returns an event flag. */
function resolveAttack(world, attacker, defender, kind) {
  if (attacker.attackHasHit) return EVENT_NONE;
  const hitbox = attackHitbox(attacker);
  if (hitbox === null) return EVENT_NONE;
  if (!boxesOverlap(hitbox, bodyBox(defender))) return EVENT_NONE;
  attacker.attackHasHit = true;
  const move = attacker.def[kind];
  const blocked = defender.blocking && defender.facing === -attacker.facing && defender.onGround;
  const damage = blocked ? CHIP_DAMAGE : move.damage;
  const stagger = takeHit(defender, damage, blocked ? move.knockback * 0.3 : move.knockback, attacker.x, blocked);
  void stagger;
  attacker.meter = Math.min(100, attacker.meter + METER_ON_HIT);
  defender.meter = Math.min(100, defender.meter + METER_ON_TAKE);
  world.hitStop = move.hitStop;
  world.shake = kind === ATTACK_SPECIAL ? 16 : kind === ATTACK_KICK ? 9 : 5;
  const hitX = defender.x - defender.facing * (defender.def.width / 2);
  const hitY = defender.y - defender.def.height * 0.6;
  burst(world, hitX, hitY, blocked ? 6 : kind === ATTACK_SPECIAL ? 26 : 14, blocked ? '#9fd8ff' : '#ffd23e', blocked ? 180 : 420);
  world.damageNumbers.push({ x: hitX, y: hitY - 10, text: blocked ? 'BLOCK' : String(damage), life: DAMAGE_NUMBER_LIFE, color: blocked ? '#9fd8ff' : '#ffd23e' });
  if (kind === ATTACK_SPECIAL) world.specialFlash = 0.18;
  return blocked ? EVENT_BLOCK : EVENT_HIT;
}

/** End a round: award the win, or end the match when someone has taken enough rounds. */
function endRound(world, winnerIndex) {
  world.roundWinner = winnerIndex;
  world.wins[winnerIndex] += 1;
  if (winnerIndex >= 0) {
    const loser = world.fighters[1 - winnerIndex];
    knockOut(loser);
    burst(world, loser.x, loser.y - loser.def.height * 0.5, 40, '#ffd23e', 520);
    burst(world, loser.x, loser.y - loser.def.height * 0.5, 20, '#ff5a3c', 360);
  }
  world.phase = PHASE_KO;
  world.phaseTime = 0;
  world.timeScale = KO_TIME_SCALE;
  world.shake = 18;
  return EVENT_KO;
}

/**
 * Advance the match one fixed step. `inputs` is an array of two per-fighter controls:
 * { steer, jump, block, attacks[] }. Returns event flags for sounds and announcements.
 */
export function stepWorld(world, inputs) {
  let events = EVENT_NONE;
  world.phaseTime += STEP;
  world.specialFlash = Math.max(0, world.specialFlash - STEP);

  // Particles and damage numbers always animate, even during hit-stop.
  for (const spark of world.sparks) {
    spark.x += spark.vx * STEP;
    spark.y += spark.vy * STEP;
    spark.vy += 900 * STEP;
    spark.life -= STEP;
  }
  world.sparks = world.sparks.filter((s) => s.life > 0);
  for (const n of world.damageNumbers) {
    n.y -= DAMAGE_NUMBER_RISE * STEP;
    n.life -= STEP;
  }
  world.damageNumbers = world.damageNumbers.filter((n) => n.life > 0);
  world.shake *= Math.pow(0.001, STEP);

  if (world.phase === PHASE_INTRO) {
    if (world.phaseTime >= INTRO_SECONDS) {
      world.phase = PHASE_FIGHT;
      world.phaseTime = 0;
      events |= EVENT_ROUND_START;
    }
    return events;
  }

  if (world.phase === PHASE_KO) {
    // Slow motion, then the winner screen (or the next round's intro).
    if (world.phaseTime >= KO_SLOW_SECONDS) {
      world.timeScale = 1;
      if (world.wins[world.koWinner] >= ROUNDS_TO_WIN) {
        world.matchWinner = world.koWinner;
        world.phase = PHASE_WINNER;
        world.phaseTime = 0;
      } else {
        world.round += 1;
        startRound(world);
      }
    }
    return events;
  }

  if (world.phase === PHASE_WINNER) return events;

  // Hit-stop freezes the fighters but not the effects.
  if (world.hitStop > 0) {
    world.hitStop -= STEP;
    return events;
  }

  // The clock runs only while the fighters can move.
  world.timer -= STEP;
  world.fighters[0].meter = Math.min(100, world.fighters[0].meter + METER_PER_SECOND * STEP);
  world.fighters[1].meter = Math.min(100, world.fighters[1].meter + METER_PER_SECOND * STEP);

  const [a, b] = world.fighters;
  // Fighters always face each other.
  a.facing = a.x < b.x ? 1 : -1;
  b.facing = b.x < a.x ? 1 : -1;

  const enteredA = stepFighter(a, inputs[0].steer, inputs[0].jump, inputs[0].block, inputs[0].attacks, world.timeScale);
  const enteredB = stepFighter(b, inputs[1].steer, inputs[1].jump, inputs[1].block, inputs[1].attacks, world.timeScale);
  if (enteredA === ATTACK_PUNCH) events |= EVENT_PUNCH;
  if (enteredA === ATTACK_KICK) events |= EVENT_KICK;
  if (enteredA === ATTACK_SPECIAL) events |= EVENT_SPECIAL;
  if (enteredB === ATTACK_PUNCH) events |= EVENT_PUNCH;
  if (enteredB === ATTACK_KICK) events |= EVENT_KICK;
  if (enteredB === ATTACK_SPECIAL) events |= EVENT_SPECIAL;

  // Keep the fighters from walking through each other.
  const minGap = (a.def.width + b.def.width) / 2 - 6;
  if (Math.abs(a.x - b.x) < minGap && a.onGround && b.onGround) {
    const mid = (a.x + b.x) / 2;
    const dir = a.x < b.x ? -1 : 1;
    a.x = mid + dir * (minGap / 2);
    b.x = mid - dir * (minGap / 2);
  }

  // A hit lands only while the attack is in its active window and has not hit yet.
  events |= resolveAttack(world, a, b, a.attack ?? ATTACK_PUNCH);
  events |= resolveAttack(world, b, a, b.attack ?? ATTACK_PUNCH);

  // A fighter at zero health loses the round; a fighter still standing at time-up wins on health.
  if (a.health <= 0 || b.health <= 0) {
    const winner = a.health <= 0 && b.health <= 0 ? -1 : a.health <= 0 ? 1 : 0;
    if (winner < 0) {
      // A double KO: nobody takes the round, play another.
      world.roundWinner = -1;
      world.phase = PHASE_KO;
      world.phaseTime = 0;
      world.timeScale = KO_TIME_SCALE;
      world.koWinner = -1;
      return events | EVENT_KO;
    }
    world.koWinner = winner;
    return events | endRound(world, winner);
  }
  if (world.timer <= 0) {
    world.timer = 0;
    const winner = a.health === b.health ? -1 : a.health > b.health ? 0 : 1;
    events |= EVENT_TIME_UP;
    if (winner < 0) {
      world.roundWinner = -1;
      world.phase = PHASE_KO;
      world.phaseTime = 0;
      world.timeScale = KO_TIME_SCALE;
      world.koWinner = -1;
      return events | EVENT_KO;
    }
    world.koWinner = winner;
    return events | endRound(world, winner);
  }
  return events;
}

/** The round's intro banner text for the current phase time. */
export function introBanner(world) {
  if (world.phase !== PHASE_INTRO) return null;
  if (world.phaseTime < INTRO_SECONDS * 0.6) return `ROUND ${world.round}`;
  return 'FIGHT!';
}
