import './style.css';
import { createGameLoop } from './shell/gameLoop.js';
import { createInputManager } from './shell/input.js';
import { getHighScore, saveScoreIfHigh } from './shell/scores.js';
import { createOverlay } from './shell/overlay.js';
import { beep } from './shell/sound.js';

import breakout from './breakout/index.js';

const CANVAS_SIZE = { width: 480, height: 600 };

const ACTION_MAP = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  a: 'left',
  d: 'right',
  Escape: 'pause',
  p: 'pause',
  Enter: 'restart',
  r: 'restart',
};

const app = document.querySelector('#app');

let currentInput = null;
let currentLoop = null;
let currentOverlay = null;
let currentState = null;
let lastFrameActionsSnapshot = {};

function teardownCurrentGame() {
  if (currentLoop) {
    currentLoop.stop();
    currentLoop = null;
  }
  if (currentInput) {
    currentInput.teardown();
    currentInput = null;
  }
  if (currentOverlay) {
    currentOverlay.destroy();
    currentOverlay = null;
  }
  currentState = null;
}

function buildTouchControls() {
  const el = document.createElement('div');
  el.className = 'touch-controls';
  el.innerHTML = `
    <button type="button" class="touch-btn" data-dir="left">&larr;</button>
    <button type="button" class="touch-btn" data-dir="right">&rarr;</button>
  `;
  return el;
}

function showStartScreen() {
  teardownCurrentGame();
  app.innerHTML = '';

  const wrapper = document.createElement('div');
  wrapper.className = 'start-screen';

  const card = document.createElement('div');
  card.className = 'start-card';

  const title = document.createElement('h1');
  title.className = 'start-title';
  title.textContent = breakout.meta.title;

  const subtitle = document.createElement('p');
  subtitle.className = 'start-subtitle';
  subtitle.textContent = 'Press any key or tap to start';

  const highScore = document.createElement('p');
  highScore.className = 'start-high-score';
  highScore.textContent = `High score: ${getHighScore('breakout')}`;

  card.appendChild(title);
  card.appendChild(subtitle);
  card.appendChild(highScore);
  wrapper.appendChild(card);
  app.appendChild(wrapper);

  function dismiss() {
    document.removeEventListener('keydown', dismiss);
    wrapper.removeEventListener('click', dismiss);
    wrapper.removeEventListener('touchstart', dismiss);
    mountGame();
  }

  document.addEventListener('keydown', dismiss);
  wrapper.addEventListener('click', dismiss);
  wrapper.addEventListener('touchstart', dismiss);
}

function mountGame() {
  teardownCurrentGame();

  const size = CANVAS_SIZE;

  app.innerHTML = '';
  const screen = document.createElement('div');
  screen.className = 'game-screen';

  const topbar = document.createElement('div');
  topbar.className = 'game-topbar';
  const title = document.createElement('h2');
  title.className = 'game-topbar-title';
  title.textContent = breakout.meta.title;
  const actionsWrap = document.createElement('div');
  actionsWrap.className = 'game-topbar-actions';

  const pauseBtn = document.createElement('button');
  pauseBtn.type = 'button';
  pauseBtn.className = 'icon-btn';
  pauseBtn.textContent = 'Pause';

  actionsWrap.appendChild(pauseBtn);
  topbar.appendChild(title);
  topbar.appendChild(actionsWrap);

  const canvasWrap = document.createElement('div');
  canvasWrap.className = 'canvas-wrap';
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  canvas.setAttribute('aria-label', `${breakout.meta.title} game canvas`);
  canvasWrap.appendChild(canvas);

  const touchControls = buildTouchControls();

  screen.appendChild(topbar);
  screen.appendChild(canvasWrap);
  screen.appendChild(touchControls);
  app.appendChild(screen);

  const ctx = canvas.getContext('2d');
  const overlay = createOverlay(canvasWrap);
  currentOverlay = overlay;

  const input = createInputManager(ACTION_MAP);
  currentInput = input;
  input.bindTouchTarget(canvas);

  touchControls.querySelectorAll('.touch-btn').forEach((btn) => {
    const dir = btn.dataset.dir;
    input.bindButton(btn, dir, { momentary: false });
  });

  let paused = false;
  let gameOverHandled = false;

  currentState = breakout.init(size.width, size.height);

  function endGame() {
    if (gameOverHandled) return;
    gameOverHandled = true;
    const score = breakout.getScore(currentState);
    const highScore = saveScoreIfHigh('breakout', score);
    beep({ frequency: 180, duration: 0.15, type: 'sawtooth' });
    overlay.render({ title: 'Game Over', score, highScore, showRestart: true, showMenu: false });
  }

  function restart() {
    gameOverHandled = false;
    paused = false;
    currentState = breakout.init(size.width, size.height);
    overlay.hide();
    currentLoop.start();
  }

  function togglePause() {
    if (gameOverHandled) return;
    paused = !paused;
    if (paused) {
      const score = breakout.getScore(currentState);
      overlay.render({
        title: 'Paused',
        score,
        highScore: getHighScore('breakout'),
        showResume: true,
        showRestart: true,
        showMenu: false,
      });
    } else {
      overlay.hide();
    }
  }

  overlay.onRestart(restart);
  overlay.onResume(() => {
    if (paused) togglePause();
  });
  pauseBtn.addEventListener('click', togglePause);

  const loop = createGameLoop({
    update(dt) {
      const actions = input.getActions();

      if (actions.pause && !lastFrameActionsSnapshot.pause) {
        togglePause();
      }
      if (actions.restart && !lastFrameActionsSnapshot.restart && (gameOverHandled || paused)) {
        restart();
      }
      lastFrameActionsSnapshot = { ...actions };

      if (paused || gameOverHandled) return;

      currentState = breakout.update(currentState, actions, dt);

      if (breakout.isGameOver(currentState)) {
        endGame();
      }
    },
    draw() {
      breakout.draw(ctx, currentState);
    },
  });

  currentLoop = loop;
  loop.start();
}

showStartScreen();
