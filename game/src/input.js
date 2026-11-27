// Keyboard and pointer input. Duck is held; jump and confirm are one-shot presses, queued as
// bit flags and taken once by the loop, so a press between two frames is never lost and never
// counted twice. A click or tap jumps (and confirms on the title / end screens).

export const ACTION_JUMP = 1;
export const ACTION_CONFIRM = 2;
export const ACTION_PAUSE = 4;

const JUMP = new Set(['Space', 'ArrowUp', 'KeyW', 'Enter']);
const DUCK = new Set(['ArrowDown', 'KeyS']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let duck = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (JUMP.has(event.code)) {
      if (!event.repeat) {
        actions |= ACTION_JUMP;
        if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
      }
    } else if (DUCK.has(event.code)) {
      duck = true;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (DUCK.has(event.code)) duck = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    duck = false;
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_JUMP | ACTION_CONFIRM;
  });

  return {
    /** Whether the duck key is held right now. */
    ducking() {
      return duck;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
