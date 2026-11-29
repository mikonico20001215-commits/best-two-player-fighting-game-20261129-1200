// One fighter: its body, its state machine and its attacks. A fighter is a small object the
// world moves each step: position, velocity, facing, health, meter, and a pose (idle, walk,
// jump, attack, hit, block, ko) with a timer. Attacks are data from config.js: startup,
// active and recover windows, a range from the fighter's front edge, damage, hit-stop and
// knockback. The attack's hitbox only exists during its active window, and only once per
// swing, so a punch cannot hit twice.

import { ARENA, FIGHTERS, GRAVITY, JUMP_VELOCITY, STEP } from './config.js';

/** Poses the renderer draws differently. */
export const POSE_IDLE = 'idle';
export const POSE_WALK = 'walk';
export const POSE_JUMP = 'jump';
export const POSE_ATTACK = 'attack';
export const POSE_HIT = 'hit';
export const POSE_BLOCK = 'block';
export const POSE_KO = 'ko';

/** Attack kinds, keyed by the config entry of the same name. */
export const ATTACK_PUNCH = 'punch';
export const ATTACK_KICK = 'kick';
export const ATTACK_SPECIAL = 'special';

/** How long a fighter staggers after being hit (seconds). */
const HIT_STAGGER_LIGHT = 0.22;
const HIT_STAGGER_HEAVY = 0.34;
const HIT_STAGGER_SPECIAL = 0.5;

/** Create a fighter from a config id ('ember' or 'boulder') at x, facing `facing` (1 right, -1 left). */
export function createFighter(id, x, facing) {
  const def = FIGHTERS[id];
  return {
    def,
    x,
    y: ARENA.groundY,
    vx: 0,
    vy: 0,
    facing,
    health: def.health,
    meter: 0,
    pose: POSE_IDLE,
    poseTime: 0,
    attack: null,
    attackHasHit: false,
    attackTime: 0,
    onGround: true,
    blocking: false,
    walkCycle: 0,
  };
}

/** The fighter's front edge, in world x, for measuring attack range. */
export function frontEdge(fighter) {
  return fighter.x + fighter.facing * (fighter.def.width / 2);
}

/** The fighter's body box, used for attack overlap tests. */
export function bodyBox(fighter) {
  const half = fighter.def.width / 2;
  const crouch = fighter.pose === POSE_BLOCK ? 0.78 : 1;
  return {
    x: fighter.x - half,
    y: fighter.y - fighter.def.height * crouch,
    width: fighter.def.width,
    height: fighter.def.height * crouch,
  };
}

/** Start an attack of `kind` if the fighter is free to act; returns true when it started. */
export function startAttack(fighter, kind) {
  if (fighter.pose === POSE_KO || fighter.pose === POSE_HIT) return false;
  if (fighter.attack !== null) return false;
  const move = fighter.def[kind];
  if (kind === ATTACK_SPECIAL && fighter.meter < 100) return false;
  if (kind === ATTACK_SPECIAL) fighter.meter = 0;
  fighter.attack = kind;
  fighter.attackHasHit = false;
  fighter.attackTime = 0;
  fighter.pose = POSE_ATTACK;
  fighter.poseTime = 0;
  fighter.vx = 0;
  return true;
}

/** The attack's hitbox while it is in its active window, or null. */
export function attackHitbox(fighter) {
  if (fighter.attack === null) return null;
  const move = fighter.def[fighter.attack];
  if (fighter.attackTime < move.startup || fighter.attackTime >= move.startup + move.active) return null;
  const reach = move.range;
  const front = frontEdge(fighter);
  const top = fighter.y - fighter.def.height * 0.85;
  return {
    x: fighter.facing > 0 ? front : front - reach,
    y: top,
    width: reach,
    height: fighter.def.height * 0.55,
  };
}

/** Apply a hit to `fighter`: damage, stagger, knockback away from `fromX`. Returns the stagger time. */
export function takeHit(fighter, damage, knockback, fromX, blocked) {
  if (fighter.pose === POSE_KO) return 0;
  fighter.health = Math.max(0, fighter.health - damage);
  fighter.attack = null;
  const dir = fighter.x >= fromX ? 1 : -1;
  fighter.vx = dir * knockback;
  if (blocked) {
    fighter.pose = POSE_BLOCK;
    fighter.poseTime = 0;
    return 0.12;
  }
  fighter.pose = POSE_HIT;
  fighter.poseTime = 0;
  if (knockback >= 700) fighter.hitStagger = HIT_STAGGER_SPECIAL;
  else if (knockback >= 400) fighter.hitStagger = HIT_STAGGER_HEAVY;
  else fighter.hitStagger = HIT_STAGGER_LIGHT;
  return fighter.hitStagger;
}

/** Whether the fighter is in a state that can start moving or attacking. */
export function canAct(fighter) {
  return fighter.pose !== POSE_KO && fighter.pose !== POSE_HIT && fighter.attack === null;
}

/**
 * Advance one fighter one fixed step. `move` is -1/0/1 steering, `jump` and `block` are held
 * keys, `attacks` are edge-triggered kinds to try, and `timeScale` slows the world during
 * KO slow-motion. Returns the attack kind that just entered its active window, or null.
 */
export function stepFighter(fighter, move, jump, block, attacks, timeScale) {
  const dt = STEP * timeScale;
  fighter.poseTime += dt;

  // A hit staggers: the fighter cannot act until the pose timer passes its stagger length.
  // The knockback decays fast, so a heavy hit shoves the fighter back without sliding
  // them across the whole arena.
  if (fighter.pose === POSE_HIT) {
    const stagger = fighter.hitStagger ?? HIT_STAGGER_LIGHT;
    fighter.vx *= Math.pow(0.001, dt);
    if (fighter.poseTime < stagger) {
      applyPhysics(fighter, dt);
      return null;
    }
    fighter.pose = POSE_IDLE;
    fighter.poseTime = 0;
  }

  if (fighter.pose === POSE_KO) {
    fighter.vx *= Math.pow(0.02, dt);
    applyPhysics(fighter, dt);
    return null;
  }

  // An attack runs through startup, active and recover, then the fighter is free again.
  if (fighter.attack !== null) {
    const prevTime = fighter.attackTime;
    fighter.attackTime += dt;
    const moveDef = fighter.def[fighter.attack];
    const total = moveDef.startup + moveDef.active + moveDef.recover;
    // Ember's special dashes forward through its active window.
    if (fighter.attack === ATTACK_SPECIAL && fighter.def.special.dashSpeed > 0
      && fighter.attackTime >= moveDef.startup && fighter.attackTime < moveDef.startup + moveDef.active) {
      fighter.vx = fighter.facing * fighter.def.special.dashSpeed;
    } else if (fighter.attackTime < total) {
      fighter.vx *= Math.pow(0.001, dt);
    }
    let enteredActive = null;
    if (!fighter.attackHasHit && prevTime < moveDef.startup && fighter.attackTime >= moveDef.startup) {
      enteredActive = fighter.attack;
    }
    if (fighter.attackTime >= total) {
      fighter.attack = null;
      fighter.pose = POSE_IDLE;
      fighter.poseTime = 0;
      fighter.vx = 0;
    }
    applyPhysics(fighter, dt);
    return enteredActive;
  }

  // Block: crouch in place, facing the foe. A block only reads while held on the ground.
  fighter.blocking = block && fighter.onGround;
  if (fighter.blocking) {
    fighter.pose = POSE_BLOCK;
    fighter.vx = 0;
    applyPhysics(fighter, dt);
    return null;
  }

  // Jump, once, from the ground.
  if (jump && fighter.onGround) {
    fighter.vy = -JUMP_VELOCITY * fighter.def.jumpFactor;
    fighter.onGround = false;
    fighter.pose = POSE_JUMP;
    fighter.poseTime = 0;
  }

  // Walk toward the steering, or idle.
  if (move !== 0 && fighter.onGround) {
    fighter.vx = move * fighter.def.walkSpeed;
    fighter.pose = POSE_WALK;
    fighter.walkCycle += dt * 10;
  } else if (fighter.onGround) {
    fighter.vx = 0;
    if (fighter.pose !== POSE_JUMP) fighter.pose = POSE_IDLE;
  }

  // Attacks fire on a press.
  for (const kind of attacks) {
    if (startAttack(fighter, kind)) break;
  }

  applyPhysics(fighter, dt);
  return null;
}

/** Gravity, landing and the arena walls, shared by every pose. */
function applyPhysics(fighter, dt) {
  if (!fighter.onGround) {
    fighter.vy += GRAVITY * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y >= ARENA.groundY) {
      fighter.y = ARENA.groundY;
      fighter.vy = 0;
      fighter.onGround = true;
      if (fighter.pose === POSE_JUMP) {
        fighter.pose = POSE_IDLE;
        fighter.poseTime = 0;
      }
    }
  }
  fighter.x += fighter.vx * dt;
  const half = fighter.def.width / 2;
  if (fighter.x < ARENA.leftWall + half) fighter.x = ARENA.leftWall + half;
  if (fighter.x > ARENA.rightWall - half) fighter.x = ARENA.rightWall - half;
}

/** Drop a fighter to the floor for the KO pose. */
export function knockOut(fighter) {
  fighter.attack = null;
  fighter.pose = POSE_KO;
  fighter.poseTime = 0;
  fighter.vx = 0;
  fighter.vy = 0;
}

/** Reset a fighter to its start spot for a new round, keeping its wins. */
export function resetFighter(fighter, x, facing) {
  fighter.x = x;
  fighter.y = ARENA.groundY;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.facing = facing;
  fighter.health = fighter.def.health;
  fighter.meter = 0;
  fighter.pose = POSE_IDLE;
  fighter.poseTime = 0;
  fighter.attack = null;
  fighter.attackHasHit = false;
  fighter.attackTime = 0;
  fighter.onGround = true;
  fighter.blocking = false;
}
