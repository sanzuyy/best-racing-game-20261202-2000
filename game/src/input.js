// Mirage GP — keyboard and mouse input. Arrow keys / WASD drive, Space confirms,
// P pauses, M mutes. A click on the canvas also confirms (start / restart).
// The game exposes the held keys so the race loop can read throttle and steering.
const KEYS = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function createInput(canvas) {
  const held = new Set();
  const actions = { confirm: false, pause: false, mute: false };

  window.addEventListener('keydown', (event) => {
    if (KEYS[event.code]) {
      held.add(KEYS[event.code]);
      event.preventDefault();
    } else if (event.code === 'Space' || event.code === 'Enter') {
      actions.confirm = true;
      event.preventDefault();
    } else if (event.code === 'KeyP') {
      actions.pause = true;
    } else if (event.code === 'KeyM') {
      actions.mute = true;
    }
  });
  window.addEventListener('keyup', (event) => {
    if (KEYS[event.code]) held.delete(KEYS[event.code]);
  });
  canvas.addEventListener('pointerdown', () => {
    actions.confirm = true;
  });

  return {
    /** { throttle: -1..1, steer: -1..1 } from the keys currently held. */
    drive() {
      const throttle = (held.has('up') ? 1 : 0) + (held.has('down') ? -1 : 0);
      const steer = (held.has('left') ? -1 : 0) + (held.has('right') ? 1 : 0);
      return { throttle, steer };
    },
    /** One-shot actions since the last read; reading clears them. */
    takeActions() {
      const out = { ...actions };
      actions.confirm = false;
      actions.pause = false;
      actions.mute = false;
      return out;
    },
  };
}
