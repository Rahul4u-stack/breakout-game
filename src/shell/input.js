const PREVENT_DEFAULT_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  ' ',
  'Spacebar',
]);

const SWIPE_THRESHOLD = 24;

/**
 * createInputManager(actionMap)
 * actionMap: { [KeyboardEvent.key]: actionName }
 * Optional actionMap.__swipe__: { up, down, left, right } action names for swipe gestures
 * Optional actionMap.__tap__: action name fired on a plain tap (no swipe)
 *
 * Returns { getActions(), teardown(), bindTouchTarget(el), bindButton(el, actionName), bindPointerAxis(el, axisName, { toValue, tapAction }) }
 */
export function createInputManager(actionMap = {}) {
  const actions = {};
  const heldKeys = new Set();
  const buttonCleanups = [];
  const axisCleanups = [];
  let touchTarget = null;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchActive = false;

  function setAction(name, value) {
    if (!name) return;
    actions[name] = value;
  }

  function clearMomentaryActions() {
    // no-op placeholder for symmetry; momentary actions are cleared by consumer via getActions() read pattern
  }

  function onKeyDown(e) {
    if (PREVENT_DEFAULT_KEYS.has(e.key)) e.preventDefault();
    if (heldKeys.has(e.key)) return;
    heldKeys.add(e.key);
    const name = actionMap[e.key];
    if (name) setAction(name, true);
  }

  function onKeyUp(e) {
    if (PREVENT_DEFAULT_KEYS.has(e.key)) e.preventDefault();
    heldKeys.delete(e.key);
    const name = actionMap[e.key];
    if (name) setAction(name, false);
  }

  function onTouchStart(e) {
    if (!e.touches || e.touches.length === 0) return;
    e.preventDefault();
    touchActive = true;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }

  function onTouchMove(e) {
    if (!touchActive) return;
    e.preventDefault();
  }

  function onTouchEnd(e) {
    if (!touchActive) return;
    touchActive = false;
    const touch = e.changedTouches && e.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartX;
    const dy = touch.clientY - touchStartY;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    const swipeMap = actionMap.__swipe__;

    if (Math.max(absDx, absDy) < SWIPE_THRESHOLD) {
      if (actionMap.__tap__) pulse(actionMap.__tap__);
      return;
    }

    if (!swipeMap) return;
    if (absDx > absDy) {
      pulse(dx > 0 ? swipeMap.right : swipeMap.left);
    } else {
      pulse(dy > 0 ? swipeMap.down : swipeMap.up);
    }
  }

  function pulse(name) {
    if (!name) return;
    setAction(name, true);
    requestAnimationFrame(() => {
      setAction(name, false);
    });
  }

  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);

  return {
    getActions() {
      return actions;
    },
    bindTouchTarget(el) {
      if (!el) return;
      touchTarget = el;
      el.addEventListener('touchstart', onTouchStart, { passive: false });
      el.addEventListener('touchmove', onTouchMove, { passive: false });
      el.addEventListener('touchend', onTouchEnd, { passive: false });
    },
    bindPointerAxis(el, axisName, { toValue, tapAction } = {}) {
      if (!el || typeof toValue !== 'function') return;
      let pointerDownX = null;
      let pointerDownY = null;
      let dragged = false;

      const move = (clientX) => {
        setAction(axisName, toValue(clientX));
      };

      const onPointerDown = (e) => {
        pointerDownX = e.clientX;
        pointerDownY = e.clientY;
        dragged = false;
        move(e.clientX);
      };
      const onPointerMove = (e) => {
        if (pointerDownX !== null) {
          const dx = e.clientX - pointerDownX;
          const dy = e.clientY - pointerDownY;
          if (Math.sqrt(dx * dx + dy * dy) > 6) dragged = true;
        }
        move(e.clientX);
      };
      const onPointerUp = (e) => {
        if (!dragged && tapAction) pulse(tapAction);
        pointerDownX = null;
        pointerDownY = null;
      };
      const onPointerLeave = () => {
        pointerDownX = null;
        pointerDownY = null;
      };

      el.addEventListener('pointerdown', onPointerDown);
      el.addEventListener('pointermove', onPointerMove);
      el.addEventListener('pointerup', onPointerUp);
      el.addEventListener('pointerleave', onPointerLeave);
      el.addEventListener('pointercancel', onPointerLeave);

      axisCleanups.push(() => {
        el.removeEventListener('pointerdown', onPointerDown);
        el.removeEventListener('pointermove', onPointerMove);
        el.removeEventListener('pointerup', onPointerUp);
        el.removeEventListener('pointerleave', onPointerLeave);
        el.removeEventListener('pointercancel', onPointerLeave);
      });
    },
    bindButton(el, actionName, { momentary = false } = {}) {
      if (!el) return;
      const start = (e) => {
        e.preventDefault();
        setAction(actionName, true);
        if (momentary) {
          requestAnimationFrame(() => setAction(actionName, false));
        }
      };
      const end = (e) => {
        e.preventDefault();
        if (!momentary) setAction(actionName, false);
      };
      el.addEventListener('touchstart', start, { passive: false });
      el.addEventListener('touchend', end, { passive: false });
      el.addEventListener('touchcancel', end, { passive: false });
      el.addEventListener('mousedown', start);
      el.addEventListener('mouseup', end);
      el.addEventListener('mouseleave', end);
      buttonCleanups.push(() => {
        el.removeEventListener('touchstart', start);
        el.removeEventListener('touchend', end);
        el.removeEventListener('touchcancel', end);
        el.removeEventListener('mousedown', start);
        el.removeEventListener('mouseup', end);
        el.removeEventListener('mouseleave', end);
      });
    },
    teardown() {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      if (touchTarget) {
        touchTarget.removeEventListener('touchstart', onTouchStart);
        touchTarget.removeEventListener('touchmove', onTouchMove);
        touchTarget.removeEventListener('touchend', onTouchEnd);
      }
      buttonCleanups.forEach((fn) => fn());
      buttonCleanups.length = 0;
      axisCleanups.forEach((fn) => fn());
      axisCleanups.length = 0;
      heldKeys.clear();
      clearMomentaryActions();
    },
  };
}
