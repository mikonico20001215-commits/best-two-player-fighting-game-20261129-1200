// The screenshot scenes behind ?shot=title|fight|special|ko. Each one plays the real rules
// forward from a fresh match for a fixed number of steps, steered by a simple autopilot
// (walk toward the foe, attack when in range, block sometimes, jump sometimes), so the
// frame is what a short game really looks like and the same seed always gives the same
// frame. The special scene forces both meters full so the specials can fire; the ko scene
// lets the autopilot fight until a round ends.

import { STEP } from './config.js';
import { createWorld, resetMatch, stepWorld, PHASE_FIGHT, PHASE_KO, PHASE_WINNER } from './world.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WINNER } from './render.js';
import { ATTACK_KICK, ATTACK_PUNCH, ATTACK_SPECIAL } from './fighters.js';

const TITLE_SECONDS = 2;
const FIGHT_SECONDS = 6;
const SPECIAL_SECONDS = 10;
const KO_LIMIT_SECONDS = 90;

/** Per-fighter autopilot state, kept on the fighter so a scene stays deterministic. */
function pilotState(fighter) {
  if (!fighter._pilot) fighter._pilot = { blockSteps: 0 };
  return fighter._pilot;
}

/** One step of autopilot input for fighter `index` against its foe. */
function autopilotInput(world, index, random, aggressive) {
  const me = world.fighters[index];
  const foe = world.fighters[1 - index];
  const gap = Math.abs(foe.x - me.x) - (me.def.width + foe.def.width) / 2;
  const toward = foe.x > me.x ? 1 : -1;
  const input = { steer: 0, jump: false, block: false, attacks: [] };
  if (me.pose === 'hit' || me.pose === 'ko' || me.attack !== null) return input;
  const pilot = pilotState(me);
  // A held block: the pilot commits to it for several steps, so blocks actually read.
  if (pilot.blockSteps > 0) {
    pilot.blockSteps -= 1;
    input.block = true;
    return input;
  }
  if (gap > 60) {
    input.steer = toward;
    if (random.next() < 0.02) input.jump = true;
  } else {
    const roll = random.next();
    const punchRate = aggressive ? 0.2 : 0.09;
    const kickRate = aggressive ? 0.3 : 0.14;
    const specialRate = aggressive ? 0.36 : 0.18;
    if (roll < 0.12) {
      pilot.blockSteps = 8 + random.int(0, 14);
      input.block = true;
    } else if (roll < 0.12 + punchRate) input.attacks.push(ATTACK_PUNCH);
    else if (roll < 0.12 + kickRate) input.attacks.push(ATTACK_KICK);
    else if (roll < 0.12 + specialRate && me.meter >= 100) input.attacks.push(ATTACK_SPECIAL);
    else if (random.next() < 0.1) input.jump = true;
  }
  return input;
}

/** Slide both fighters so their midpoint is the arena's centre, keeping their gap. */
function recenter(world) {
  const [a, b] = world.fighters;
  const mid = (a.x + b.x) / 2;
  const shift = Math.max(-(Math.min(a.x, b.x) - 120), Math.min(640 - mid, 1160 - Math.max(a.x, b.x)));
  a.x += shift;
  b.x += shift;
}

/** Run the world forward `seconds` with both fighters on autopilot. */
function simulate(world, seconds, random, aggressive) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.phase === PHASE_WINNER) break;
    stepWorld(world, [autopilotInput(world, 0, random, aggressive), autopilotInput(world, 1, random, aggressive)]);
  }
}

/**
 * Set `world` to the named scene (title, fight, special or ko; any other name is title)
 * and return the screen to draw over it.
 */
export function stageShot(name, world, random) {
  resetMatch(world);
  if (name !== 'fight' && name !== 'special' && name !== 'ko') {
    simulate(world, TITLE_SECONDS, random, false);
    return SCREEN_TITLE;
  }
  if (name === 'special') {
    // Both meters full so the specials can fire; stop the moment a special is in its
    // active window, so the frame catches the move itself, sparks and all.
    world.fighters[0].meter = 100;
    world.fighters[1].meter = 100;
    const steps = Math.floor(SPECIAL_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      stepWorld(world, [autopilotInput(world, 0, random, true), autopilotInput(world, 1, random, true)]);
      const firing = world.fighters.some((f) => f.attack === ATTACK_SPECIAL
        && f.attackTime >= f.def.special.startup
        && f.attackTime < f.def.special.startup + f.def.special.active);
      if (firing) break;
    }
    recenter(world);
    return SCREEN_PLAY;
  }
  if (name === 'ko') {
    // Fight until a round ends, then let the KO slow-motion play out.
    const steps = Math.floor(KO_LIMIT_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (world.phase === PHASE_KO || world.phase === PHASE_WINNER) break;
      stepWorld(world, [autopilotInput(world, 0, random, true), autopilotInput(world, 1, random, true)]);
    }
    // If nobody won yet (a draw loop), force the ending: Ember takes the round.
    if (world.phase === PHASE_FIGHT) {
      world.fighters[1].health = 0;
      stepWorld(world, [{ steer: 0, jump: false, block: false, attacks: [] }, { steer: 0, jump: false, block: false, attacks: [] }]);
    }
    // Advance a little into the KO slow-motion so the K.O. banner and burst show.
    for (let i = 0; i < Math.floor(0.5 / STEP); i += 1) stepWorld(world, [{ steer: 0, jump: false, block: false, attacks: [] }, { steer: 0, jump: false, block: false, attacks: [] }]);
    return world.phase === PHASE_WINNER ? SCREEN_WINNER : SCREEN_PLAY;
  }
  simulate(world, FIGHT_SECONDS, random, true);
  recenter(world);
  return SCREEN_PLAY;
}
