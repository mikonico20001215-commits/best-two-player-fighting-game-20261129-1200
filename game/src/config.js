// Every tuning number and colour for Lantern Clash in one place. The arena is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size.

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The arena: width, height and the y of the ground the fighters stand on. */
export const ARENA = { width: 1280, height: 720, groundY: 600, leftWall: 70, rightWall: 1210 };

/** A round lasts this long; when it hits zero the fighter with more health takes the round. */
export const ROUND_SECONDS = 60;

/** Rounds to win the match (best of 3). */
export const ROUNDS_TO_WIN = 2;

/** How far apart the fighters stand when a round starts. */
export const START_GAP = 320;

/** Gravity, in pixels per second squared, and the jump velocity. */
export const GRAVITY = 2600;
export const JUMP_VELOCITY = 980;

/** How long a hit freezes both fighters, in seconds (hit-stop). */
export const HIT_STOP_LIGHT = 0.06;
export const HIT_STOP_HEAVY = 0.11;
export const HIT_STOP_SPECIAL = 0.14;

/** Knockback speeds applied to the fighter who is hit. */
export const KNOCKBACK_LIGHT = 260;
export const KNOCKBACK_HEAVY = 460;
export const KNOCKBACK_SPECIAL = 720;

/** Chip damage a blocked hit still deals. */
export const CHIP_DAMAGE = 1;

/** Meter gained when landing a hit, when taking one, and per second of fighting. */
export const METER_ON_HIT = 22;
export const METER_ON_TAKE = 10;
export const METER_PER_SECOND = 2;

/** How long the KO slow-motion lasts, and how slow time runs during it. */
export const KO_SLOW_SECONDS = 1.1;
export const KO_TIME_SCALE = 0.25;

/** Seconds of "ROUND N" banner before "FIGHT!" lets the fighters move. */
export const INTRO_SECONDS = 1.6;

/** Seconds the winner screen waits before it accepts a rematch click or key. */
export const WINNER_LOCK_SECONDS = 0.8;

/**
 * The two fighters. Each has a silhouette (height, width, colour), a walk speed, a jump
 * height factor, and three attacks: a fast short punch, a slower long kick, and a special
 * that spends a full meter. Times are in seconds; ranges in pixels from the fighter's
 * front edge; damage in health points (health is 100).
 */
export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'Ember',
    title: 'the Foxblade',
    body: '#e8641c',
    bodyDark: '#a83e08',
    accent: '#ffd23e',
    trim: '#fff3d6',
    height: 168,
    width: 74,
    walkSpeed: 330,
    jumpFactor: 1.0,
    health: 100,
    punch: { damage: 5, range: 78, startup: 0.07, active: 0.06, recover: 0.14, hitStop: HIT_STOP_LIGHT, knockback: KNOCKBACK_LIGHT },
    kick: { damage: 9, range: 118, startup: 0.13, active: 0.07, recover: 0.22, hitStop: HIT_STOP_HEAVY, knockback: KNOCKBACK_HEAVY },
    special: {
      name: 'Foxfire Dash',
      damage: 17, range: 150, startup: 0.16, active: 0.22, recover: 0.34,
      hitStop: HIT_STOP_SPECIAL, knockback: KNOCKBACK_SPECIAL, dashSpeed: 980,
    },
  },
  boulder: {
    id: 'boulder',
    name: 'Boulder',
    title: 'the Stone Monk',
    body: '#8d99ae',
    bodyDark: '#5a6478',
    accent: '#7fe0a8',
    trim: '#e8eef5',
    height: 196,
    width: 104,
    walkSpeed: 235,
    jumpFactor: 0.86,
    health: 100,
    punch: { damage: 7, range: 84, startup: 0.09, active: 0.06, recover: 0.18, hitStop: HIT_STOP_LIGHT, knockback: KNOCKBACK_LIGHT },
    kick: { damage: 12, range: 112, startup: 0.17, active: 0.08, recover: 0.28, hitStop: HIT_STOP_HEAVY, knockback: KNOCKBACK_HEAVY },
    special: {
      name: 'Mountain Slam',
      damage: 20, range: 132, startup: 0.24, active: 0.1, recover: 0.4,
      hitStop: HIT_STOP_SPECIAL, knockback: KNOCKBACK_SPECIAL, dashSpeed: 0,
    },
  },
};

/** Colours for the lantern-festival rooftop at dusk. */
export const PALETTE = {
  skyTop: '#2b1a4e',
  skyMid: '#7a2d5e',
  skyLow: '#e8641c',
  sun: '#ffd23e',
  mountainFar: '#4a2a63',
  mountainNear: '#33204a',
  roof: '#3a2430',
  roofEdge: '#5c3444',
  ground: '#241a26',
  groundLine: '#4a2f42',
  lantern: '#ff5a3c',
  lanternGlow: '#ffb347',
  hudBack: 'rgba(12, 8, 20, 0.72)',
  hudEdge: '#ffd23e',
  timerBack: '#1a1024',
  healthFull: '#7fe07f',
  healthLow: '#ff5a3c',
  meterFull: '#ffd23e',
  meterEmpty: '#3a2b4a',
  text: '#fff3d6',
  textDim: '#c9b8d6',
};
