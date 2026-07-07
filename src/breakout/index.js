import { init, update, isGameOver, getScore } from './logic.js';
import { draw } from './render.js';

export default {
  meta: { id: 'breakout', title: 'Breakout', gridSize: { cols: 8, rows: 5 } },
  init,
  update,
  draw,
  isGameOver,
  getScore,
};
