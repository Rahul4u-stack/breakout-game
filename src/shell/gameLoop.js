const STEP = 16.67;
const MAX_ACCUMULATED = STEP * 10;

export function createGameLoop({ update, draw, onTick }) {
  let rafId = null;
  let lastTime = null;
  let acc = 0;
  let running = false;

  function frame(now) {
    if (!running) return;
    if (lastTime === null) lastTime = now;
    let frameDelta = now - lastTime;
    lastTime = now;
    if (frameDelta > MAX_ACCUMULATED) frameDelta = MAX_ACCUMULATED;

    acc += frameDelta;
    while (acc >= STEP) {
      update(STEP);
      if (onTick) onTick(STEP);
      acc -= STEP;
    }

    draw();
    rafId = requestAnimationFrame(frame);
  }

  return {
    start() {
      if (running) return;
      running = true;
      lastTime = null;
      acc = 0;
      rafId = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = null;
    },
  };
}
