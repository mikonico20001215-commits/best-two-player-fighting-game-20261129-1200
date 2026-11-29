// Keyboard and mouse input for two fighters sharing one keyboard, plus the menus.
// Held keys are read every frame as a direction; attack keys fire once per press and are
// queued as edge-triggered bits, so a press between two frames is never lost and never
// counted twice. Mouse clicks are reported as canvas coordinates for menu buttons.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

/** The key map for each player: move left/right, jump, block, punch, kick, special. */
export const PLAYER_KEYS = [
  { left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS', punch: 'KeyF', kick: 'KeyG', special: 'KeyH' },
  { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown', punch: 'Comma', kick: 'Period', special: 'Slash' },
];

const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MUTE_KEYS = new Set(['KeyM']);

/**
 * Build the input state. `target` is the canvas: clicks on it are reported with logical
 * coordinates, and keydown on the window feeds both fighters.
 */
export function createInput(target) {
  const held = new Set();
  const pressed = new Set();
  let actions = 0;
  const clicks = [];

  function codeOf(event) {
    return event.code;
  }

  window.addEventListener('keydown', (event) => {
    const code = codeOf(event);
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Slash'].includes(code)) event.preventDefault();
    if (event.repeat) return;
    held.add(code);
    pressed.add(code);
    if (CONFIRM_KEYS.has(code)) actions |= ACTION_CONFIRM;
    if (PAUSE_KEYS.has(code)) actions |= ACTION_PAUSE;
    if (MUTE_KEYS.has(code)) actions |= ACTION_MUTE;
  });

  window.addEventListener('keyup', (event) => {
    held.delete(codeOf(event));
  });

  window.addEventListener('blur', () => {
    held.clear();
  });

  target.addEventListener('mousedown', (event) => {
    const rect = target.getBoundingClientRect();
    clicks.push({
      x: (event.clientX - rect.left) * (target.width / rect.width),
      y: (event.clientY - rect.top) * (target.height / rect.height),
    });
  });

  return {
    /** -1, 0 or 1: which way player `index` is steering this frame. */
    steer(index) {
      const keys = PLAYER_KEYS[index];
      const left = held.has(keys.left) ? 1 : 0;
      const right = held.has(keys.right) ? 1 : 0;
      return right - left;
    },
    /** True while player `index` holds jump / block. */
    heldKey(index, name) {
      return held.has(PLAYER_KEYS[index][name]);
    },
    /** True once, on the frame the attack key was pressed, for player `index`. */
    pressedKey(index, name) {
      return pressed.has(PLAYER_KEYS[index][name]);
    },
    /** Take and clear the one-shot action flags queued since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Take and clear the clicks queued since the last call (logical canvas coords). */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    /** Forget this frame's edge-triggered presses; call once per simulation step. */
    endStep() {
      pressed.clear();
    },
    /** Forget everything (used when a match restarts). */
    reset() {
      held.clear();
      pressed.clear();
      actions = 0;
      clicks.length = 0;
    },
  };
}
