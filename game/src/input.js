// EMBERFALL — input.js
// Keyboard + mouse state, kept in one plain object the game loop reads.
// Aim is the mouse position converted to a world-space angle by main.js.

export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    dodge: false,
    aimX: 0, aimY: 0, // mouse position in screen pixels
    aimAngle: -Math.PI / 2,
    clicked: false, // consumed by the loop each frame
    clickX: 0, clickY: 0,
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function attachInput(input, canvas, hooks) {
  const onKeyDown = (e) => {
    if (KEYMAP[e.code] !== undefined) {
      input[KEYMAP[e.code]] = true;
      e.preventDefault();
    }
    if (e.code === 'Space') { input.dodge = true; e.preventDefault(); }
    if (hooks.onKey) hooks.onKey(e.code, true);
  };
  const onKeyUp = (e) => {
    if (KEYMAP[e.code] !== undefined) input[KEYMAP[e.code]] = false;
    if (hooks.onKey) hooks.onKey(e.code, false);
  };
  const onMouseMove = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.aimX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.aimY = (e.clientY - rect.top) * (canvas.height / rect.height);
  };
  const onMouseDown = (e) => {
    onMouseMove(e);
    input.clicked = true;
    input.clickX = input.aimX;
    input.clickY = input.aimY;
    if (hooks.onClick) hooks.onClick(input.aimX, input.aimY);
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
  };
}
