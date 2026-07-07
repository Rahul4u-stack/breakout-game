import {
  init,
  update,
  isGameOver,
  getScore,
  getLives,
  getLevel,
  BRICK_COLS,
  BRICK_ROWS,
} from './logic.js';
import { draw } from './render3d.js';

export default {
  meta: { id: 'breakout', title: 'Breakout', gridSize: { cols: BRICK_COLS, rows: BRICK_ROWS } },
  init,
  update,
  draw,
  isGameOver,
  getScore,
  getLives,
  getLevel,
};
