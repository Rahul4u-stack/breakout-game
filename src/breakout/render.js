import {
  WIDTH,
  HEIGHT,
  PADDLE_HEIGHT,
  BALL_RADIUS,
  BRICK_WIDTH,
  BRICK_HEIGHT,
} from './logic.js';

const ROW_COLORS = ['#f87171', '#fb923c', '#facc15', '#4ade80', '#3b82f6'];

export function draw(ctx, state) {
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  state.bricks.forEach((brick) => {
    if (!brick.alive) return;
    ctx.fillStyle = ROW_COLORS[brick.row % ROW_COLORS.length];
    ctx.fillRect(brick.x, brick.y, BRICK_WIDTH, BRICK_HEIGHT);
  });

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(state.paddle.x, HEIGHT - PADDLE_HEIGHT - 4, state.paddle.width, PADDLE_HEIGHT);

  ctx.fillStyle = '#60a5fa';
  ctx.beginPath();
  ctx.arc(state.ball.x, state.ball.y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
}
