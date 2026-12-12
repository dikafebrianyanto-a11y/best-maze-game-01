// Keyboard and mouse input. Keys steer the cartographer directly; a click
// on the maze asks for a path, a click on a button presses it.

export function createInput(canvas, viewW, viewH) {
  const keys = new Set();
  const input = {
    dx: 0,
    dy: 0,
    sprint: false,
    click: null, // { x, y } in view coordinates, consumed by the game
    pressed: new Set(), // one-shot keys: enter, 1-6, r, m, esc
  };

  const steer = () => {
    input.dx = (keys.has("arrowright") || keys.has("d") ? 1 : 0) - (keys.has("arrowleft") || keys.has("a") ? 1 : 0);
    input.dy = (keys.has("arrowdown") || keys.has("s") ? 1 : 0) - (keys.has("arrowup") || keys.has("w") ? 1 : 0);
    input.sprint = keys.has("shift");
  };

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    keys.add(key);
    if (!event.repeat) input.pressed.add(key === " " ? "space" : key);
    steer();
  });
  window.addEventListener("keyup", (event) => {
    keys.delete(event.key.toLowerCase());
    steer();
  });
  window.addEventListener("blur", () => {
    keys.clear();
    steer();
  });

  const toView = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * viewW,
      y: ((event.clientY - rect.top) / rect.height) * viewH,
    };
  };
  canvas.addEventListener("pointerdown", (event) => {
    input.click = toView(event);
  });
  canvas.addEventListener("pointermove", (event) => {
    input.hover = toView(event);
  });

  input.consumePressed = () => {
    const out = new Set(input.pressed);
    input.pressed.clear();
    return out;
  };
  input.consumeClick = () => {
    const click = input.click;
    input.click = null;
    return click;
  };
  return input;
}
