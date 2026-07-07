export const WIDTH = 480;
export const HEIGHT = 600;
export const PADDLE_WIDTH = 80;
export const PADDLE_HEIGHT = 12;
export const PADDLE_SPEED = 6;
export const BALL_RADIUS = 8;
export const BALL_BASE_SPEED = 4;
export const BRICK_COLS = 8;
export const BRICK_ROWS = 5;
export const BRICK_WIDTH = 56;
export const BRICK_HEIGHT = 20;
export const BRICK_TOP_OFFSET = 48;
export const BRICK_GAP = 4;
export const START_LIVES = 3;
const MAX_BOUNCE_ANGLE = (Math.PI / 180) * 60;

function buildBricks() {
  const bricks = [];
  const totalBricksWidth = BRICK_COLS * (BRICK_WIDTH + BRICK_GAP) - BRICK_GAP;
  const startX = (WIDTH - totalBricksWidth) / 2;
  for (let row = 0; row < BRICK_ROWS; row++) {
    for (let col = 0; col < BRICK_COLS; col++) {
      bricks.push({
        x: startX + col * (BRICK_WIDTH + BRICK_GAP),
        y: BRICK_TOP_OFFSET + row * (BRICK_HEIGHT + BRICK_GAP),
        alive: true,
        row,
        col,
      });
    }
  }
  return bricks;
}

function launchVelocity(speed, rng = Math.random) {
  const angle = -Math.PI / 2 + (rng() - 0.5) * 0.6;
  return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed };
}

export function init() {
  const paddle = { x: (WIDTH - PADDLE_WIDTH) / 2, width: PADDLE_WIDTH };
  const speed = BALL_BASE_SPEED;
  return {
    paddle,
    ball: { x: paddle.x + PADDLE_WIDTH / 2, y: HEIGHT - PADDLE_HEIGHT - 4 - BALL_RADIUS, vx: 0, vy: 0, speed },
    bricks: buildBricks(),
    lives: START_LIVES,
    score: 0,
    level: 1,
    gameOver: false,
    serving: true,
  };
}

function resetBall(speed) {
  return {
    x: WIDTH / 2,
    y: HEIGHT - 80,
    vx: 0,
    vy: 0,
    speed,
  };
}

export function update(state, actions, dt, rng = Math.random) {
  if (state.gameOver) return state;
  if (actions.pause) return state;

  let paddleX = state.paddle.x;
  if (actions.left) paddleX -= PADDLE_SPEED;
  if (actions.right) paddleX += PADDLE_SPEED;
  if (typeof actions.paddleX === 'number') paddleX = actions.paddleX;
  paddleX = Math.max(0, Math.min(WIDTH - PADDLE_WIDTH, paddleX));
  const paddle = { ...state.paddle, x: paddleX };

  let serving = state.serving;
  let ball = state.ball;

  if (serving) {
    ball = {
      ...ball,
      x: paddle.x + PADDLE_WIDTH / 2,
      y: HEIGHT - PADDLE_HEIGHT - 4 - BALL_RADIUS,
    };
    const wantsServe = actions.left || actions.right || actions.serve;
    if (wantsServe) {
      const { vx, vy } = launchVelocity(ball.speed, rng);
      ball = { ...ball, vx, vy };
      serving = false;
    }
    return { ...state, paddle, ball, serving };
  }

  ball = { ...ball, x: ball.x + ball.vx, y: ball.y + ball.vy };

  if (ball.x - BALL_RADIUS <= 0) {
    ball.x = BALL_RADIUS;
    ball.vx = Math.abs(ball.vx);
  } else if (ball.x + BALL_RADIUS >= WIDTH) {
    ball.x = WIDTH - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx);
  }
  if (ball.y - BALL_RADIUS <= 0) {
    ball.y = BALL_RADIUS;
    ball.vy = Math.abs(ball.vy);
  }

  if (
    ball.vy > 0 &&
    ball.y + BALL_RADIUS >= HEIGHT - PADDLE_HEIGHT - 4 &&
    ball.y + BALL_RADIUS <= HEIGHT + BALL_RADIUS &&
    ball.x >= paddle.x - BALL_RADIUS &&
    ball.x <= paddle.x + PADDLE_WIDTH + BALL_RADIUS
  ) {
    const rawHitPos = (ball.x - paddle.x) / PADDLE_WIDTH - 0.5;
    const hitPos = Math.max(-1, Math.min(1, rawHitPos * 2));
    const angle = hitPos * MAX_BOUNCE_ANGLE - Math.PI / 2;
    ball.vx = Math.cos(angle) * ball.speed;
    ball.vy = Math.sin(angle) * ball.speed;
    ball.y = HEIGHT - PADDLE_HEIGHT - 4 - BALL_RADIUS;
  }

  let bricks = state.bricks;
  let score = state.score;
  let brickHit = false;

  for (let i = 0; i < bricks.length; i++) {
    const brick = bricks[i];
    if (!brick.alive) continue;
    const closestX = Math.max(brick.x, Math.min(ball.x, brick.x + BRICK_WIDTH));
    const closestY = Math.max(brick.y, Math.min(ball.y, brick.y + BRICK_HEIGHT));
    const dx = ball.x - closestX;
    const dy = ball.y - closestY;
    if (dx * dx + dy * dy <= BALL_RADIUS * BALL_RADIUS) {
      bricks = bricks.map((b, idx) => (idx === i ? { ...b, alive: false } : b));
      score += 10;
      brickHit = true;

      const overlapX = Math.min(
        Math.abs(ball.x - brick.x),
        Math.abs(ball.x - (brick.x + BRICK_WIDTH))
      );
      const overlapY = Math.min(
        Math.abs(ball.y - brick.y),
        Math.abs(ball.y - (brick.y + BRICK_HEIGHT))
      );
      if (overlapX < overlapY) {
        ball.vx = -ball.vx;
      } else {
        ball.vy = -ball.vy;
      }
      break;
    }
  }

  let lives = state.lives;
  let gameOver = false;
  let level = state.level;

  if (ball.y - BALL_RADIUS > HEIGHT) {
    lives -= 1;
    if (lives <= 0) {
      gameOver = true;
    } else {
      ball = resetBall(state.ball.speed);
      serving = true;
    }
  }

  const bricksRemaining = bricks.some((b) => b.alive);
  let speed = state.ball.speed;
  if (brickHit && !bricksRemaining) {
    speed = state.ball.speed * 1.1;
    bricks = buildBricks();
    level += 1;
    ball = resetBall(speed);
    serving = true;
  }

  return {
    ...state,
    paddle,
    ball,
    bricks,
    lives,
    score,
    level,
    gameOver,
    serving,
  };
}

export function isGameOver(state) {
  return state.gameOver;
}

export function getScore(state) {
  return state.score;
}

export function getLives(state) {
  return state.lives;
}

export function getLevel(state) {
  return state.level;
}
