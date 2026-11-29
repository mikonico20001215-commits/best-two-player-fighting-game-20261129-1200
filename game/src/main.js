// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, fight, paused and winner.
//
// ?seed=N fixes the autopilot's pattern. ?shot=title|fight|special|ko (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetMatch, stepWorld, EVENT_BLOCK, EVENT_HIT, EVENT_KO, EVENT_KICK, EVENT_PUNCH, EVENT_ROUND_START, EVENT_SPECIAL, EVENT_TIME_UP, PHASE_WINNER } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WINNER } from './render.js';
import { stageShot } from './shots.js';
import { ATTACK_KICK, ATTACK_PUNCH, ATTACK_SPECIAL } from './fighters.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Where a click on the winner screen counts as the rematch button. */
const REMATCH_BUTTON = { x: 490, y: 612, width: 300, height: 64 };

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const screen = stageShot(name, world, createRandom(seed));
  let painted = 0;
  function paint() {
    renderer.draw(world, screen, 2, false);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let startedAt = last;

  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    audio.unlock();
    audio.click();
    resetMatch(world);
    screen = SCREEN_PLAY;
    announce('Lantern Clash. Ember versus Boulder. Fight!');
  }

  function playEvents(events) {
    if (events & EVENT_PUNCH) audio.punch();
    if (events & EVENT_KICK) audio.kick();
    if (events & EVENT_SPECIAL) audio.special();
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_HIT) audio.punch();
    if (events & EVENT_ROUND_START) audio.bell();
    if (events & EVENT_TIME_UP) audio.bell();
    if (events & EVENT_KO) {
      audio.ko();
      audio.cheer();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startMatch();
      else if (screen === SCREEN_WINNER) startMatch();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      if (screen === SCREEN_TITLE) {
        startMatch();
        return;
      }
      if (screen === SCREEN_WINNER) {
        if (click.x >= REMATCH_BUTTON.x && click.x <= REMATCH_BUTTON.x + REMATCH_BUTTON.width
          && click.y >= REMATCH_BUTTON.y && click.y <= REMATCH_BUTTON.y + REMATCH_BUTTON.height) {
          startMatch();
          return;
        }
      }
    }
  }

  function fighterInput(index) {
    const attacks = [];
    if (input.pressedKey(index, 'punch')) attacks.push(ATTACK_PUNCH);
    if (input.pressedKey(index, 'kick')) attacks.push(ATTACK_KICK);
    if (input.pressedKey(index, 'special')) attacks.push(ATTACK_SPECIAL);
    return {
      steer: input.steer(index),
      jump: input.pressedKey(index, 'jump'),
      block: input.heldKey(index, 'block'),
      attacks,
    };
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const events = stepWorld(world, [fighterInput(0), fighterInput(1)]);
    playEvents(events);
    input.endStep();
    if (world.phase === PHASE_WINNER && screen !== SCREEN_WINNER) {
      screen = SCREEN_WINNER;
      announce(`${world.fighters[world.matchWinner].def.name} wins the match.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClicks();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const time = (now - startedAt) / 1000;
    renderer.draw(world, screen, time, audio.muted);
  }

  // Leaving the tab pauses a running game rather than letting the timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lantern Clash. Press Space or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
