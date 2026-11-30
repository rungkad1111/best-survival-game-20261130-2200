// Keyboard and pointer input. Held keys steer Ash; one-shot presses (axe swing,
// gather, build, eat, pause, mute, restart, confirm) are queued and taken once
// by the loop, so a press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const SWING = new Set(['Space']);
const GATHER = new Set(['KeyE']);
const BUILD_CAMPFIRE = new Set(['Digit1', 'Numpad1']);
const BUILD_WALL = new Set(['Digit2', 'Numpad2']);
const EAT = new Set(['KeyF']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);

/** A fresh step input: nothing held, nothing pressed. The sim takes one of these per fixed step. */
export function emptyStepInput() {
  return { moveX: 0, moveY: 0, swing: false, gather: false, eat: false, build: null };
}

export function createInput(target) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let swing = false;
  let gather = false;
  let eat = false;
  let build = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (SWING.has(event.code)) {
      if (!event.repeat) swing = true;
    } else if (GATHER.has(event.code)) {
      if (!event.repeat) gather = true;
    } else if (BUILD_CAMPFIRE.has(event.code)) {
      if (!event.repeat) build = 'campfire';
    } else if (BUILD_WALL.has(event.code)) {
      if (!event.repeat) build = 'wall';
    } else if (EAT.has(event.code)) {
      if (!event.repeat) eat = true;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
  });
  // Clicking the clearing chops what is nearest to Ash, and confirms on the title screen.
  target.addEventListener('pointerdown', () => {
    gather = true;
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The step input for this frame: held movement plus this frame's one-shot presses. */
    stepInput() {
      const moveX = (right ? 1 : 0) - (left ? 1 : 0);
      const moveY = (down ? 1 : 0) - (up ? 1 : 0);
      const taken = { moveX, moveY, swing, gather, eat, build };
      swing = false;
      gather = false;
      eat = false;
      build = null;
      return taken;
    },
    /** The one-shot screen actions since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
