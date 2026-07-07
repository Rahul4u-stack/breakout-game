import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getHighScore, saveScoreIfHigh } from './scores.js';

const GAME_ID = 'breakout';

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('scores.js — getHighScore', () => {
  it('returns 0 when nothing is stored for the game', () => {
    expect(getHighScore(GAME_ID)).toBe(0);
  });
});

describe('scores.js — save/load round-trip', () => {
  it('persists a new high score and getHighScore reflects it', () => {
    const result = saveScoreIfHigh(GAME_ID, 42);

    expect(result).toBe(42);
    expect(getHighScore(GAME_ID)).toBe(42);
  });

  it('does not overwrite an existing higher score, and returns the existing higher value', () => {
    saveScoreIfHigh(GAME_ID, 50);

    const result = saveScoreIfHigh(GAME_ID, 10);

    expect(result).toBe(50);
    expect(getHighScore(GAME_ID)).toBe(50);
  });
});

describe('scores.js — localStorage unavailable fallback', () => {
  it('returns the previous best (not the attempted new score) when localStorage.setItem throws', () => {
    saveScoreIfHigh(GAME_ID, 30);

    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    const result = saveScoreIfHigh(GAME_ID, 99);

    expect(result).toBe(30);
    // The failed write must not have corrupted the stored value either.
    vi.restoreAllMocks();
    expect(getHighScore(GAME_ID)).toBe(30);
  });
});
