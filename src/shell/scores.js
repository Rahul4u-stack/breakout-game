const PREFIX = 'arcade:scores:v1:';

export function getHighScore(gameId) {
  try {
    const raw = localStorage.getItem(PREFIX + gameId);
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

export function saveScoreIfHigh(gameId, score) {
  const current = getHighScore(gameId);
  if (score > current) {
    try {
      localStorage.setItem(PREFIX + gameId, String(score));
      return score;
    } catch {
      return current;
    }
  }
  return current;
}
