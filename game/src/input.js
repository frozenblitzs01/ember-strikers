// Keyboard and pointer input. Held keys give a steering direction; one-shot
// presses (shoot, pass, pause, confirm) are consumed once per frame.

export const ACTION_SHOOT = 1;
export const ACTION_PASS = 2;
export const ACTION_PAUSE = 4;
export const ACTION_CONFIRM = 8;

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let mouse = { x: 0, y: 0, inside: false };
  let sprint = false;

  function onKeyDown(e) {
    if (e.code in MOVE_KEYS) {
      held.add(e.code);
      e.preventDefault();
    } else if (e.code === 'Space') {
      queued |= ACTION_SHOOT;
      e.preventDefault();
    } else if (e.code === 'KeyX') {
      queued |= ACTION_PASS;
    } else if (e.code === 'KeyP' || e.code === 'Escape') {
      queued |= ACTION_PAUSE;
    } else if (e.code === 'Enter') {
      queued |= ACTION_CONFIRM;
    } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      sprint = true;
    }
  }
  function onKeyUp(e) {
    held.delete(e.code);
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') sprint = false;
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse = {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height),
      inside: true,
    };
  }
  function onMouseDown(e) {
    onMouseMove(e);
    if (e.button === 0) queued |= ACTION_SHOOT;
    if (e.button === 2) queued |= ACTION_PASS;
  }
  function onContextMenu(e) {
    e.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    /** Normalised steering direction from the held movement keys. */
    steer() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const d = MOVE_KEYS[code];
        if (d) {
          x += d[0];
          y += d[1];
        }
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    sprinting() {
      return sprint;
    },
    mouse() {
      return mouse;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
  };
}
