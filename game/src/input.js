// Keyboard, mouse and touch input, kept as one plain state object the world
// reads each step. The ship follows the mouse when it moves, and the keys
// steer it the rest of the time; either works, both together is fine.

/** Fresh input state: which keys are down, where the pointer is, what was pressed. */
export function createInput() {
  return {
    keys: new Set(),
    pointerX: null, // canvas x of the mouse / touch, null until it moves
    pointerY: null,
    pointerDown: false,
    pointerActive: false, // true once the pointer moves; a move key takes over
    pressed: new Set(), // keys pressed since the last step (edge-triggered)
    clicked: false, // pointer pressed since the last step
  };
}

const KEY_ALIASES = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyW: 'up',
  KeyA: 'left',
  KeyS: 'down',
  KeyD: 'right',
  Space: 'fire',
  KeyP: 'pause',
  Escape: 'pause',
  KeyM: 'mute',
  Enter: 'confirm',
};

/** Wire the listeners onto the canvas; returns a function that removes them. */
export function attachInput(canvas, input) {
  const toCanvas = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const onKeyDown = (event) => {
    const action = KEY_ALIASES[event.code];
    if (action === undefined) return;
    event.preventDefault();
    if (!event.repeat) input.pressed.add(action);
    input.keys.add(action);
    // A move key takes steering back from the mouse.
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      input.pointerActive = false;
    }
  };
  const onKeyUp = (event) => {
    const action = KEY_ALIASES[event.code];
    if (action !== undefined) input.keys.delete(action);
  };
  const onPointerMove = (event) => {
    const point = toCanvas(event.clientX, event.clientY);
    input.pointerX = point.x;
    input.pointerY = point.y;
    input.pointerActive = true;
  };
  const onPointerDown = (event) => {
    const point = toCanvas(event.clientX, event.clientY);
    input.pointerX = point.x;
    input.pointerY = point.y;
    input.pointerDown = true;
    input.clicked = true;
  };
  const onPointerUp = () => {
    input.pointerDown = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
  };
}

/** Was this action pressed since the last step? (Edge trigger, for menus.) */
export function wasPressed(input, action) {
  return input.pressed.has(action);
}

/** Clear the edge-triggered flags after a step has read them. */
export function clearEdgeTriggers(input) {
  input.pressed.clear();
  input.clicked = false;
}

/** The steering vector from the held move keys, normalised to length 1. */
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('left')) x -= 1;
  if (input.keys.has('right')) x += 1;
  if (input.keys.has('up')) y -= 1;
  if (input.keys.has('down')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}
