// Ember Reach — keyboard and mouse. One clear job: turn raw input
// into one clean state the game reads each frame.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    thrust: false,
    left: false,
    right: false,
    brake: false,
    // Mouse in canvas pixels; click sets a nav waypoint / target.
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    pressed: new Set(), // edge-triggered actions, consumed by main.js
  };

  const KEYMAP = {
    ArrowUp: 'thrust', KeyW: 'thrust',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowDown: 'brake', KeyS: 'brake',
  };

  function onKeyDown(e) {
    if (e.code === 'Space') e.preventDefault();
    const action = KEYMAP[e.code];
    if (action) {
      input[action] = true;
      e.preventDefault();
    }
    if (['KeyE', 'Space', 'Enter', 'KeyP', 'KeyM', 'KeyU', 'KeyR'].includes(e.code)) {
      if (!e.repeat) input.pressed.add(e.code);
    }
  }
  function onKeyUp(e) {
    const action = KEYMAP[e.code];
    if (action) input[action] = false;
  }
  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  }
  function onMouseDown(e) {
    onMouseMove(e);
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
    input.pressed.add('Click');
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  return input;
}

// Read and clear one edge-triggered press. Returns true once per press.
export function consumePress(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}
