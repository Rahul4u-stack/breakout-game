import { describe, it, expect } from 'vitest';
import {
  init,
  update,
  isGameOver,
  getScore,
  getLives,
  getLevel,
  WIDTH,
  HEIGHT,
  PADDLE_WIDTH,
  PADDLE_HEIGHT,
  PADDLE_SPEED,
  BALL_RADIUS,
  BRICK_WIDTH,
  BRICK_HEIGHT,
  BRICK_COLS,
  BRICK_ROWS,
  BALL_BASE_SPEED,
  START_LIVES,
} from './logic.js';

const STEP = 16.67;
const midRng = () => 0.5; // launchVelocity: angle = -PI/2 + (0.5 - 0.5) * 0.6 = -PI/2 -> straight up

function serve(state, rng = midRng) {
  // A serve is triggered by left/right/serve action while serving === true.
  return update(state, { serve: true }, STEP, rng);
}

function launchStraightUp(state) {
  return serve(state, midRng);
}

describe('logic.js — paddle movement', () => {
  it('moves left and right with keyboard actions', () => {
    const s0 = init();
    const startX = s0.paddle.x;

    const sLeft = update(s0, { left: true }, STEP);
    expect(sLeft.paddle.x).toBe(startX - PADDLE_SPEED);

    const sRight = update(s0, { right: true }, STEP);
    expect(sRight.paddle.x).toBe(startX + PADDLE_SPEED);
  });

  it('clamps the paddle at the left wall', () => {
    let s = init();
    for (let i = 0; i < 500; i++) {
      s = update(s, { left: true }, STEP);
    }
    expect(s.paddle.x).toBe(0);
  });

  it('clamps the paddle at the right wall', () => {
    let s = init();
    for (let i = 0; i < 500; i++) {
      s = update(s, { right: true }, STEP);
    }
    expect(s.paddle.x).toBe(WIDTH - PADDLE_WIDTH);
  });

  it('numeric actions.paddleX overrides key input and still clamps', () => {
    const s0 = init();
    const s = update(s0, { left: true, paddleX: 200 }, STEP);
    expect(s.paddle.x).toBe(200);

    // Out-of-range override still gets clamped to the walls.
    const sOver = update(s0, { paddleX: 99999 }, STEP);
    expect(sOver.paddle.x).toBe(WIDTH - PADDLE_WIDTH);

    const sUnder = update(s0, { paddleX: -99999 }, STEP);
    expect(sUnder.paddle.x).toBe(0);
  });
});

describe('logic.js — serve state', () => {
  it('ball rides the paddle center while serving and is not moving', () => {
    const s0 = init();
    expect(s0.serving).toBe(true);
    expect(s0.ball.vx).toBe(0);
    expect(s0.ball.vy).toBe(0);

    // A no-op frame (no serve-triggering action) should keep the ball glued
    // to the paddle center and still serving.
    const s1 = update(s0, {}, STEP);
    expect(s1.serving).toBe(true);
    expect(s1.ball.x).toBe(s1.paddle.x + PADDLE_WIDTH / 2);
    expect(s1.ball.y).toBe(HEIGHT - PADDLE_HEIGHT - 4 - BALL_RADIUS);
  });

  it('moving the paddle left/right while serving repositions the ball with it, pre-launch', () => {
    const s0 = init();
    // left/right double as both "move paddle" and "serve" in one frame — verify
    // the ball is repositioned to the paddle's new x before launch velocity is applied.
    const s1 = update(s0, { right: true }, STEP, () => 0.5);
    expect(s1.ball.x).toBe(s1.paddle.x + PADDLE_WIDTH / 2);
    expect(s1.serving).toBe(false); // right also serves, by design
  });

  it('a serve action launches the ball deterministically with an injected rng', () => {
    const s0 = init();
    const launched = serve(s0, () => 0.5);

    expect(launched.serving).toBe(false);
    expect(launched.ball.vy).toBeLessThan(0);
    expect(launched.ball.vx).toBeCloseTo(0, 5);
    expect(launched.ball.vy).toBeCloseTo(-BALL_BASE_SPEED, 5);
  });

  it('left/right actions also serve the ball while in the serving state', () => {
    const s0 = init();
    const launched = update(s0, { right: true }, STEP, () => 0.5);
    expect(launched.serving).toBe(false);
    expect(launched.ball.vy).toBeLessThan(0);
  });

  it('re-enters serving state (ball rides paddle again) after a life is lost', () => {
    let s = launchStraightUp(init());
    // Force the ball well below the floor (clear of the paddle's collision band) to trigger a life loss.
    s = { ...s, ball: { ...s.ball, y: HEIGHT + 100, vy: 1 } };
    const after = update(s, {}, STEP);
    expect(after.lives).toBe(START_LIVES - 1);
    expect(after.serving).toBe(true);
    expect(after.ball.vx).toBe(0);
    expect(after.ball.vy).toBe(0);
  });
});

describe('logic.js — wall reflections', () => {
  it('reflects off the left wall preserving speed and flips vx sign', () => {
    let s = launchStraightUp(init());
    const speed = s.ball.speed;
    s = { ...s, ball: { ...s.ball, x: 2, vx: -5, vy: -3 } };
    const after = update(s, {}, STEP);
    expect(after.ball.vx).toBeGreaterThan(0);
    expect(Math.hypot(after.ball.vx, after.ball.vy)).toBeCloseTo(Math.hypot(5, 3), 5);
    expect(after.ball.speed).toBe(speed);
  });

  it('reflects off the right wall preserving speed and flips vx sign', () => {
    let s = launchStraightUp(init());
    s = { ...s, ball: { ...s.ball, x: WIDTH - 2, vx: 5, vy: -3 } };
    const after = update(s, {}, STEP);
    expect(after.ball.vx).toBeLessThan(0);
    expect(Math.hypot(after.ball.vx, after.ball.vy)).toBeCloseTo(Math.hypot(5, 3), 5);
  });

  it('reflects off the top wall preserving speed and flips vy sign, and the ball never escapes above y=0', () => {
    let s = launchStraightUp(init());
    s = { ...s, ball: { ...s.ball, x: WIDTH / 2, y: 2, vx: 1, vy: -6 } };
    const after = update(s, {}, STEP);
    expect(after.ball.vy).toBeGreaterThan(0);
    expect(after.ball.y).toBeGreaterThanOrEqual(BALL_RADIUS);
  });

  it('ball never escapes past the top boundary across many frames', () => {
    let s = launchStraightUp(init());
    s = { ...s, ball: { ...s.ball, x: WIDTH / 2, y: BALL_RADIUS + 1, vx: 0, vy: -20 } };
    for (let i = 0; i < 5; i++) {
      s = update(s, {}, STEP);
      expect(s.ball.y).toBeGreaterThanOrEqual(BALL_RADIUS - 0.001);
    }
  });
});

describe('logic.js — paddle english (bounce angle)', () => {
  it('a dead-center hit sends the ball straight up (vx ~ 0, vy < 0)', () => {
    let s = launchStraightUp(init());
    const paddleCenterX = s.paddle.x + PADDLE_WIDTH / 2;
    s = {
      ...s,
      ball: {
        ...s.ball,
        x: paddleCenterX,
        y: HEIGHT - PADDLE_HEIGHT - 4 - BALL_RADIUS,
        vx: 0,
        vy: 5,
      },
    };
    const after = update(s, {}, STEP);
    expect(after.ball.vx).toBeCloseTo(0, 5);
    expect(after.ball.vy).toBeLessThan(0);
  });

  it('a right-edge hit sends the ball rightward, clamped to <= 60 degrees off vertical', () => {
    let s = launchStraightUp(init());
    const rightEdgeX = s.paddle.x + PADDLE_WIDTH; // hit exactly at the paddle's right edge
    s = {
      ...s,
      ball: {
        ...s.ball,
        x: rightEdgeX,
        y: HEIGHT - PADDLE_HEIGHT - 4 - BALL_RADIUS,
        vx: 1,
        vy: 5,
      },
    };
    const after = update(s, {}, STEP);
    expect(after.ball.vx).toBeGreaterThan(0);
    expect(after.ball.vy).toBeLessThan(0);

    const angleFromVertical = Math.atan2(after.ball.vx, -after.ball.vy);
    expect(angleFromVertical).toBeLessThanOrEqual((Math.PI / 180) * 60 + 1e-6);
  });

  it('a left-edge hit sends the ball leftward, clamped to <= 60 degrees off vertical', () => {
    let s = launchStraightUp(init());
    const leftEdgeX = s.paddle.x;
    s = {
      ...s,
      ball: {
        ...s.ball,
        x: leftEdgeX,
        y: HEIGHT - PADDLE_HEIGHT - 4 - BALL_RADIUS,
        vx: -1,
        vy: 5,
      },
    };
    const after = update(s, {}, STEP);
    expect(after.ball.vx).toBeLessThan(0);
    expect(after.ball.vy).toBeLessThan(0);

    const angleFromVertical = Math.atan2(-after.ball.vx, -after.ball.vy);
    expect(angleFromVertical).toBeLessThanOrEqual((Math.PI / 180) * 60 + 1e-6);
  });

  it('always exits upward (vy < 0) after any paddle contact, regardless of strike position', () => {
    let s = launchStraightUp(init());
    const positions = [0, 0.25, 0.5, 0.75, 1];
    positions.forEach((t) => {
      const x = s.paddle.x + t * PADDLE_WIDTH;
      const hitState = {
        ...s,
        ball: { ...s.ball, x, y: HEIGHT - PADDLE_HEIGHT - 4 - BALL_RADIUS, vx: 0, vy: 5 },
      };
      const after = update(hitState, {}, STEP);
      expect(after.ball.vy).toBeLessThan(0);
    });
  });
});

describe('logic.js — brick collisions', () => {
  it('a hit kills exactly one brick and increments score by 10', () => {
    let s = launchStraightUp(init());
    const brick = s.bricks[0];
    s = {
      ...s,
      ball: {
        ...s.ball,
        x: brick.x + BRICK_WIDTH / 2,
        y: brick.y + BRICK_HEIGHT / 2,
        vx: 0,
        vy: -1,
      },
    };
    const before = getScore(s);
    const after = update(s, {}, STEP);

    const aliveCountBefore = s.bricks.filter((b) => b.alive).length;
    const aliveCountAfter = after.bricks.filter((b) => b.alive).length;

    expect(aliveCountAfter).toBe(aliveCountBefore - 1);
    expect(after.bricks[0].alive).toBe(false);
    expect(getScore(after)).toBe(before + 10);
  });

  it('flips vx (side hit) when the horizontal overlap is smaller than vertical overlap', () => {
    let s = launchStraightUp(init());
    const brick = s.bricks[0];
    // Position the ball just outside the brick's left edge, vertically centered on the brick
    // so the closest point's horizontal overlap dominates -> vx flips.
    s = {
      ...s,
      ball: {
        ...s.ball,
        x: brick.x - 1,
        y: brick.y + BRICK_HEIGHT / 2,
        vx: 3,
        vy: 0.001,
      },
    };
    const after = update(s, {}, STEP);
    expect(after.ball.vx).toBeLessThan(0);
  });

  it('flips vy (top/bottom hit) when the vertical overlap is smaller than horizontal overlap', () => {
    let s = launchStraightUp(init());
    const brick = s.bricks[0];
    s = {
      ...s,
      ball: {
        ...s.ball,
        x: brick.x + BRICK_WIDTH / 2,
        y: brick.y - 1,
        vx: 0.001,
        vy: 3,
      },
    };
    const after = update(s, {}, STEP);
    expect(after.ball.vy).toBeLessThan(0);
  });

  it('dead bricks are skipped and cannot be hit again', () => {
    let s = launchStraightUp(init());
    const brick = s.bricks[0];
    const deadBricks = s.bricks.map((b, i) => (i === 0 ? { ...b, alive: false } : b));
    s = {
      ...s,
      bricks: deadBricks,
      ball: {
        ...s.ball,
        x: brick.x + BRICK_WIDTH / 2,
        y: brick.y + BRICK_HEIGHT / 2,
        vx: 0,
        vy: -1,
      },
    };
    const scoreBefore = getScore(s);
    const after = update(s, {}, STEP);
    expect(getScore(after)).toBe(scoreBefore);
    expect(after.bricks[0].alive).toBe(false);
  });
});

describe('logic.js — lives and game over', () => {
  it('ball falling below the floor costs one life and re-serves', () => {
    let s = launchStraightUp(init());
    s = { ...s, ball: { ...s.ball, y: HEIGHT + 100, vy: 1 } };
    const after = update(s, {}, STEP);
    expect(after.lives).toBe(START_LIVES - 1);
    expect(after.serving).toBe(true);
    expect(isGameOver(after)).toBe(false);
  });

  it('losing the last life triggers game over', () => {
    let s = launchStraightUp(init());
    s = { ...s, lives: 1, ball: { ...s.ball, y: HEIGHT + 100, vy: 1 } };
    const after = update(s, {}, STEP);
    expect(after.lives).toBe(0);
    expect(isGameOver(after)).toBe(true);
  });

  it('update() is a no-op once gameOver is true', () => {
    let s = launchStraightUp(init());
    s = { ...s, gameOver: true, score: 40 };
    const after = update(s, { left: true }, STEP);
    expect(after).toBe(s);
  });

  it('getScore/getLives/getLevel accessors reflect current state', () => {
    const s = { ...init(), score: 30, lives: 2, level: 3 };
    expect(getScore(s)).toBe(30);
    expect(getLives(s)).toBe(2);
    expect(getLevel(s)).toBe(3);
  });
});

describe('logic.js — level clear', () => {
  it('clearing the last brick rebuilds the full grid, bumps speed by 1.1x, and increments level', () => {
    let s = launchStraightUp(init());
    const lastAliveBricks = s.bricks.map((b, i) => (i === 0 ? b : { ...b, alive: false }));
    const brick = lastAliveBricks[0];
    s = {
      ...s,
      bricks: lastAliveBricks,
      ball: {
        ...s.ball,
        x: brick.x + BRICK_WIDTH / 2,
        y: brick.y + BRICK_HEIGHT / 2,
        vx: 0,
        vy: -1,
      },
    };
    const speedBefore = s.ball.speed;
    const levelBefore = getLevel(s);

    const after = update(s, {}, STEP);

    expect(after.bricks.length).toBe(BRICK_COLS * BRICK_ROWS);
    expect(after.bricks.every((b) => b.alive)).toBe(true);
    expect(getLevel(after)).toBe(levelBefore + 1);
    expect(after.ball.speed).toBeCloseTo(speedBefore * 1.1, 5);
    expect(after.serving).toBe(true);
  });
});

describe('logic.js — determinism via injectable rng', () => {
  it('the same rng seed produces an identical serve trajectory every time', () => {
    const seededRng = () => 0.1;
    const trajectory1 = serve(init(), seededRng);
    const trajectory2 = serve(init(), seededRng);

    expect(trajectory1.ball.vx).toBe(trajectory2.ball.vx);
    expect(trajectory1.ball.vy).toBe(trajectory2.ball.vy);
  });

  it('different rng seeds produce different serve trajectories', () => {
    const trajectoryA = serve(init(), () => 0);
    const trajectoryB = serve(init(), () => 1);

    expect(trajectoryA.ball.vx).not.toBeCloseTo(trajectoryB.ball.vx, 5);
  });

  it('defaults to Math.random when no rng is injected (real gameplay path)', () => {
    const s0 = init();
    const after = update(s0, { serve: true }, STEP);
    expect(after.serving).toBe(false);
    expect(after.ball.vy).toBeLessThan(0);
  });
});
